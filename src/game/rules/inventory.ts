// Saddlebags and the equipped record. Works in place on the arrays/objects of
// a SaveData, so the save is always current.

import type { AnyItemDef, ItemKind, SaveData } from '../defs';
import { BAG_UPGRADE_SLOTS, getDef, RARITY_RANK, stackSize } from '../data';

export type Bags = SaveData['bags'];
export type Equipped = SaveData['equipped'];
export type EquipSlot = keyof Equipped;

export const BASE_BAG_SLOTS = 20;

export const EQUIP_SLOTS: readonly EquipSlot[] = [
  'melee',
  'ranged',
  'ranged2',
  'thrown',
  'tool',
  'hat',
  'coat',
  'boots',
  'charm',
];

/** Equipped slots an item may go in (empty = not equippable). */
export function slotsFor(def: AnyItemDef): EquipSlot[] {
  if (def.type === 'weapon') {
    switch (def.slot) {
      case 'melee':
        return ['melee'];
      case 'ranged':
        return ['ranged', 'ranged2'];
      case 'thrown':
        return ['thrown'];
      case 'tool':
        return ['tool'];
    }
  }
  if (def.type === 'gear') return [def.slot];
  return [];
}

export type EquipFail = 'unknown' | 'not-equippable' | 'wrong-slot' | 'level' | 'not-in-bags' | 'bags-full' | 'empty';
export type EquipResult = { ok: true; slot: EquipSlot; previous: string | null } | { ok: false; reason: EquipFail };

const KIND_ORDER: Record<ItemKind, number> = {
  consumable: 0,
  ammo: 1,
  material: 2,
  junk: 3,
  quest: 4,
  collectible: 5,
};

function sortKey(def: AnyItemDef | undefined): [number, number, number, string] {
  if (!def) return [99, 0, 0, ''];
  const group = def.type === 'weapon' ? 0 : def.type === 'gear' ? 1 : 2 + KIND_ORDER[def.kind];
  const level = def.type === 'item' ? 0 : def.reqLevel;
  return [group, -RARITY_RANK[def.rarity], -level, def.name];
}

/** Ordinary goods that a job asks for (questlog.test.ts checks every job). */
const ASKED = new Set(['wyrm_tooth']);
/** Not to be parted with by mistake: what a quest needs, and the caps and novels that nobody buys. */
const kept = (id: string): boolean => {
  const d = getDef(id);
  return d?.type === 'item' && (d.kind === 'quest' || d.kind === 'collectible' || ASKED.has(id));
};
/** Pelts, teeth, scrap and trinkets, which are only there to be sold: they hang from the saddle and fill no slot. */
const small = (id: string): boolean => {
  const d = getDef(id);
  return d?.type === 'item' && (d.kind === 'material' || d.kind === 'junk');
};
/** Takes no room. (Nor does a saddlebag that is not on the saddle yet: full bags could never be made bigger.) */
export const roomless = (id: string): boolean => kept(id) || small(id) || BAG_UPGRADE_SLOTS[id] !== undefined;
/** An ordinary thing, that no job asks for. */
export const ordinary = (id: string): boolean => !kept(id);

export class Inventory {
  constructor(
    readonly bags: Bags,
    readonly equipped: Equipped,
    public capacity: number = BASE_BAG_SLOTS,
  ) {}

  /** Slots in use. What a quest needs takes none: it always fits, or full bags could stop the story. Small goods take none either. */
  get used(): number {
    return this.bags.reduce((n, s) => n + (roomless(s.id) ? 0 : 1), 0);
  }

  get free(): number {
    return Math.max(0, this.capacity - this.used);
  }

  count(id: string): number {
    let n = 0;
    for (const s of this.bags) if (s.id === id) n += s.count;
    return n;
  }

  has(id: string, n = 1): boolean {
    return this.count(id) >= n;
  }

  /** How many of `id` would fit right now. */
  spaceFor(id: string): number {
    const max = stackSize(id);
    if (max <= 0) return 0;
    if (roomless(id)) return 9999;
    let room = this.free * max;
    for (const s of this.bags) if (s.id === id) room += Math.max(0, max - s.count);
    return room;
  }

  /** Add up to `count`, topping up existing stacks first. Returns what did not fit. */
  add(id: string, count = 1): number {
    if (!getDef(id)) throw new Error(`Inventory.add: unknown item "${id}"`);
    let left = Math.max(0, Math.floor(count));
    const max = stackSize(id);
    for (const s of this.bags) {
      if (left <= 0) break;
      if (s.id !== id || s.count >= max) continue;
      const put = Math.min(left, max - s.count);
      s.count += put;
      left -= put;
    }
    while (left > 0 && (roomless(id) || this.used < this.capacity)) {
      const put = Math.min(left, max);
      this.bags.push({ id, count: put });
      left -= put;
    }
    return left;
  }

  /** Remove exactly `count` (from the last stacks first), or nothing if short. */
  remove(id: string, count = 1): boolean {
    const n = Math.max(0, Math.floor(count));
    if (n === 0) return true;
    if (this.count(id) < n) return false;
    let left = n;
    for (let i = this.bags.length - 1; i >= 0 && left > 0; i--) {
      const s = this.bags[i]!;
      if (s.id !== id) continue;
      const take = Math.min(left, s.count);
      s.count -= take;
      left -= take;
      if (s.count <= 0) this.bags.splice(i, 1);
    }
    return true;
  }

  /** Drag a stack onto another slot: merges matching stacks, else swaps. */
  move(from: number, to: number): boolean {
    const a = this.bags[from];
    if (!a || from === to) return false;
    const b = this.bags[to];
    if (!b) {
      // Dropping past the end: move it to the end.
      this.bags.splice(from, 1);
      this.bags.push(a);
      return true;
    }
    if (a.id === b.id) {
      const max = stackSize(a.id);
      const put = Math.min(a.count, max - b.count);
      if (put > 0) {
        b.count += put;
        a.count -= put;
        if (a.count <= 0) this.bags.splice(from, 1);
        return true;
      }
    }
    this.bags[from] = b;
    this.bags[to] = a;
    return true;
  }

  /** Merge partial stacks and order: weapons, gear, then items by kind; best first. */
  sort(): void {
    const totals = new Map<string, number>();
    for (const s of this.bags) totals.set(s.id, (totals.get(s.id) ?? 0) + s.count);
    const merged: Bags = [];
    for (const [id, total] of totals) {
      const max = Math.max(1, stackSize(id));
      let left = total;
      while (left > 0) {
        const put = Math.min(left, max);
        merged.push({ id, count: put });
        left -= put;
      }
    }
    merged.sort((x, y) => {
      const a = sortKey(getDef(x.id));
      const b = sortKey(getDef(y.id));
      for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return (a[i] as number) - (b[i] as number);
      if (a[3] !== b[3]) return a[3] < b[3] ? -1 : 1;
      return y.count - x.count;
    });
    this.bags.length = 0;
    this.bags.push(...merged);
  }

  // ------------------------------------------------------------ equipment

  isEquipped(id: string): boolean {
    return EQUIP_SLOTS.some((s) => this.equipped[s] === id);
  }

  /** Whether `id` may be equipped by a player of `level` (ignores whether it is in the bags). */
  canEquip(id: string, level: number, slot?: EquipSlot): EquipResult {
    const def = getDef(id);
    if (!def) return { ok: false, reason: 'unknown' };
    const slots = slotsFor(def);
    if (slots.length === 0) return { ok: false, reason: 'not-equippable' };
    if (slot && !slots.includes(slot)) return { ok: false, reason: 'wrong-slot' };
    if (def.type !== 'item' && def.reqLevel > level) return { ok: false, reason: 'level' };
    const target = slot ?? this.pickSlot(slots);
    return { ok: true, slot: target, previous: this.equipped[target] ?? null };
  }

  /** Move `id` from the bags into its slot; whatever was there goes back to the bags. */
  equip(id: string, level: number, slot?: EquipSlot): EquipResult {
    const check = this.canEquip(id, level, slot);
    if (!check.ok) return check;
    const index = this.bags.findIndex((s) => s.id === id);
    if (index < 0) return { ok: false, reason: 'not-in-bags' };
    const stack = this.bags[index]!;
    const previous = this.equipped[check.slot] ?? null;
    if (stack.count > 1) {
      // Weapons and gear never stack, but be safe with hand-edited saves.
      if (previous && this.free < 1) return { ok: false, reason: 'bags-full' };
      stack.count -= 1;
      if (previous) this.bags.push({ id: previous, count: 1 });
    } else if (previous) {
      this.bags[index] = { id: previous, count: 1 };
    } else {
      this.bags.splice(index, 1);
    }
    this.equipped[check.slot] = id;
    return { ok: true, slot: check.slot, previous };
  }

  /** Put the item in `slot` back into the bags. */
  unequip(slot: EquipSlot): EquipResult {
    const id = this.equipped[slot];
    if (!id) return { ok: false, reason: 'empty' };
    if (this.free < 1) return { ok: false, reason: 'bags-full' };
    this.bags.push({ id, count: 1 });
    this.equipped[slot] = null;
    return { ok: true, slot, previous: id };
  }

  private pickSlot(slots: EquipSlot[]): EquipSlot {
    for (const s of slots) if (!this.equipped[s]) return s;
    return slots[0]!;
  }
}
