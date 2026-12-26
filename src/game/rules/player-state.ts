// The player's progression and condition, wrapped around a SaveData.
// Derived stats come from level + equipped gear + timed buffs. Every change
// the rest of the game cares about goes out on the bus.

import { bus } from '../../core/events';
import { fittedGun, fittings } from '../extras/fittings';
import type { GearDef, ItemDef, SaveData, WeaponDef } from '../defs';
import { BAG_UPGRADE_SLOTS, cooldownGroup, getDef, getGear, getItem, getWeapon, STARTER_WEAPON } from '../data';
import { poi } from '../../world/pois';
import { TACK_FLAG, tackOf } from '../data/tack';
import { BASE_BAG_SLOTS, type EquipResult, type EquipSlot, Inventory } from './inventory';
import { MAX_LEVEL, playerBaseHp, playerBaseStamina, xpToNext } from './leveling';
import { armsOf, armStrength } from './toughness';

/** The save's version (rules/save.ts): 2 is the enveloped save with its world stamp. */
import { SAVE_VERSION } from './slot';
export { SAVE_VERSION };

/** Flag key holding the extra saddlebag slots from used upgrades. */
export const BAG_SLOTS_FLAG = 'bag_slots';
/** Flag prefix for rewards held while the bags are full. */
const OWED = 'owed:';
const GEAR_SLOTS = ['hat', 'coat', 'boots', 'charm'] as const;

export type BuffStat = NonNullable<ItemDef['buff']>['stat'];

export interface Buff {
  stat: BuffStat;
  amount: number;
  remaining: number;
  /** Item / skill id; re-applying the same source refreshes instead of stacking. */
  source: string;
}

interface Hot {
  perSecond: number;
  remaining: number;
  source: string;
}

export type UseFail = 'missing' | 'unknown' | 'not-usable' | 'cooldown' | 'full' | 'dead';
export type UseResult = { ok: true } | { ok: false; reason: UseFail };

/** Stamina regen: fraction of max per second, after a short pause. */
const STAMINA_REGEN = 0.25;
const STAMINA_DELAY = 0.8;

/** A fresh save: level 1 drifter stepping off the stage at the North Trailhead. */
export function newGame(): SaveData {
  const start = poi('north_trailhead');
  return {
    version: SAVE_VERSION,
    level: 1,
    xp: 0,
    hp: playerBaseHp(1),
    money: 5,
    pos: [start.x, start.y ?? 250, start.z + 6],
    bags: [
      { id: 'tonic_small', count: 3 },
      { id: 'jerky', count: 3 },
      { id: 'coffee', count: 1 },
    ],
    equipped: {
      melee: STARTER_WEAPON,
      ranged: null,
      ranged2: null,
      thrown: null,
      tool: null,
      hat: 'hat_trail_stetson',
      coat: 'coat_homespun_vest',
      boots: 'boots_cracked',
      charm: null,
    },
    ammo: {},
    quests: {},
    flags: {},
    discovered: [],
    collected: [],
    bests: {},
    playSeconds: 0,
  };
}

export class PlayerState {
  readonly save: SaveData;
  readonly inv: Inventory;
  stamina: number;
  readonly buffs: Buff[] = [];
  private readonly hots: Hot[] = [];
  /** Remaining seconds per cooldown group. */
  private readonly cooldowns = new Map<string, number>();
  private staminaPause = 0;

  constructor(save: SaveData = newGame()) {
    this.save = save;
    if (save.equipped.thrown === undefined) save.equipped.thrown = null;
    if (save.equipped.tool === undefined) save.equipped.tool = null;
    this.inv = new Inventory(save.bags, save.equipped, this.bagCapacity);
    this.stamina = this.maxStamina;
    if (save.hp > this.maxHp) save.hp = this.maxHp;
  }

  // ------------------------------------------------------------ basics

  get level(): number {
    return this.save.level;
  }
  get xp(): number {
    return this.save.xp;
  }
  get xpNeeded(): number {
    return xpToNext(this.save.level);
  }
  get hp(): number {
    return this.save.hp;
  }
  get money(): number {
    return this.save.money;
  }
  get dead(): boolean {
    return this.save.hp <= 0;
  }
  get bagCapacity(): number {
    return BASE_BAG_SLOTS + (Number(this.save.flags[BAG_SLOTS_FLAG]) || 0);
  }

  // ------------------------------------------------------------ derived stats

  /** Equipped hat / coat / boots / charm. */
  gear(): GearDef[] {
    const out: GearDef[] = [];
    for (const slot of GEAR_SLOTS) {
      const id = this.save.equipped[slot];
      const def = id ? getGear(id) : undefined;
      if (def) out.push(def);
    }
    return out;
  }

  weapon(slot: 'melee' | 'ranged' | 'ranged2' | 'thrown' | 'tool'): WeaponDef | undefined {
    const id = this.save.equipped[slot];
    return id ? fittedGun(getWeapon(id), this.save) : undefined;
  }

  private gearSum(key: 'armor' | 'maxHp' | 'maxStamina' | 'power' | 'crit' | 'moveSpeed' | 'reloadSpeed'): number {
    let n = 0;
    for (const slot of GEAR_SLOTS) {
      const id = this.save.equipped[slot];
      if (id) n += getGear(id)?.[key] ?? 0;
    }
    return n;
  }

  private buffSum(stat: BuffStat): number {
    let n = 0;
    for (const b of this.buffs) if (b.stat === stat) n += b.amount;
    return n;
  }

  get maxHp(): number {
    return playerBaseHp(this.save.level) + this.gearSum('maxHp');
  }
  get maxStamina(): number {
    return playerBaseStamina(this.save.level) + this.gearSum('maxStamina');
  }
  /** Flat armour (see combat.armorReduction). */
  get armor(): number {
    return Math.max(0, this.gearSum('armor') + this.buffSum('armor'));
  }
  /** Fractional damage bonus. */
  get power(): number {
    return this.gearSum('power') + this.buffSum('power');
  }
  /** What the blade and the better gun they carry are worth, with what they wear for good (no tonic): foes are as tough as this asks (toughness.ts). */
  get arms(): number {
    const power = this.gearSum('power');
    const worth = (slot: 'melee' | 'ranged' | 'ranged2'): number => {
      const w = this.weapon(slot);
      const fits = w ? fittings(w) : 0;
      return w ? armStrength(w, this.save.level, power, (fits & 1) + ((fits >> 1) & 1) + ((fits >> 2) & 1)) : 0;
    };
    return armsOf(worth('melee'), Math.max(worth('ranged'), worth('ranged2')));
  }
  /** Added crit chance. */
  get crit(): number {
    return this.gearSum('crit') + this.buffSum('crit');
  }
  /** Movement speed multiplier (1 = base). */
  get moveSpeed(): number {
    return Math.max(0.5, 1 + this.gearSum('moveSpeed') + this.buffSum('moveSpeed'));
  }
  /** Reload speed multiplier (1 = base; divide reload time by it). */
  get reloadSpeed(): number {
    return Math.max(0.5, 1 + this.gearSum('reloadSpeed'));
  }

  // ------------------------------------------------------------ xp & money

  /** Add XP, levelling up as many times as it covers. Returns levels gained. */
  gainXp(amount: number): number {
    const add = Math.max(0, Math.round(amount));
    if (add === 0) return 0;
    let gained = 0;
    if (this.save.level >= MAX_LEVEL) {
      this.save.xp = 0;
    } else {
      this.save.xp += add;
      while (this.save.level < MAX_LEVEL && this.save.xp >= xpToNext(this.save.level)) {
        this.save.xp -= xpToNext(this.save.level);
        this.save.level += 1;
        gained++;
      }
      if (this.save.level >= MAX_LEVEL) this.save.xp = 0;
    }
    bus.emit('xp:gained', { amount: add, total: this.save.xp });
    if (gained > 0) {
      this.save.hp = this.maxHp;
      this.stamina = this.maxStamina;
      for (let l = this.save.level - gained + 1; l <= this.save.level; l++) bus.emit('player:levelup', { level: l });
    }
    return gained;
  }

  /** Add (or with a negative delta, spend) money. False and no change if it would go below zero. */
  addMoney(delta: number): boolean {
    const d = Math.round(delta);
    if (d === 0) return true;
    if (this.save.money + d < 0) return false;
    this.save.money += d;
    bus.emit('money:changed', { delta: d, total: this.save.money });
    return true;
  }

  canAfford(amount: number): boolean {
    return this.save.money >= amount;
  }

  // ------------------------------------------------------------ health & stamina

  /** Story owns this only while it holds the controls. Never saved. */
  sceneHeld = false;

  /** Take damage. Returns the HP actually lost. */
  damage(amount: number, source = 'unknown'): number {
    if (this.dead || this.sceneHeld) return 0;
    const n = Math.max(0, Math.round(amount));
    if (n === 0) return 0;
    const lost = Math.min(n, this.save.hp);
    this.save.hp -= lost;
    bus.emit('player:damaged', { amount: lost, source });
    if (this.save.hp <= 0) {
      this.save.hp = 0;
      this.hots.length = 0;
      bus.emit('player:died', { source });
    }
    return lost;
  }

  /** Restore HP (not while dead). Returns the HP actually restored. */
  heal(amount: number): number {
    if (this.dead) return 0;
    const gained = Math.min(Math.max(0, Math.round(amount)), this.maxHp - this.save.hp);
    if (gained <= 0) return 0;
    this.save.hp += gained;
    bus.emit('player:healed', { amount: gained });
    return gained;
  }

  /** Back on your feet at `fraction` of max HP. */
  revive(fraction = 1): void {
    this.save.hp = Math.max(1, Math.round(this.maxHp * fraction));
    this.stamina = this.maxStamina;
    this.buffs.length = 0;
    this.hots.length = 0;
  }

  spendStamina(cost: number): boolean {
    if (cost <= 0) return true;
    if (this.stamina < cost) return false;
    this.stamina -= cost;
    this.staminaPause = STAMINA_DELAY;
    return true;
  }

  // ------------------------------------------------------------ buffs & time

  addBuff(stat: BuffStat, amount: number, seconds: number, source: string): void {
    const existing = this.buffs.find((b) => b.source === source && b.stat === stat);
    if (existing) {
      existing.amount = amount;
      existing.remaining = seconds;
    } else {
      this.buffs.push({ stat, amount, remaining: seconds, source });
    }
  }

  cooldownLeft(group: string): number {
    return this.cooldowns.get(group) ?? 0;
  }

  /** Cooldown left on using item `id`. */
  itemCooldown(id: string): number {
    const def = getItem(id);
    return def ? this.cooldownLeft(cooldownGroup(def)) : 0;
  }

  /** Advance timers: buffs, heal-over-time, cooldowns, stamina regen, play time. */
  update(dt: number): void {
    if (dt <= 0) return;
    this.save.playSeconds += dt;
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      const b = this.buffs[i]!;
      b.remaining -= dt;
      if (b.remaining <= 0) this.buffs.splice(i, 1);
    }
    let heal = 0;
    for (let i = this.hots.length - 1; i >= 0; i--) {
      const h = this.hots[i]!;
      const t = Math.min(dt, h.remaining);
      heal += h.perSecond * t;
      h.remaining -= dt;
      if (h.remaining <= 0) this.hots.splice(i, 1);
    }
    if (heal > 0) this.healFractional(heal);
    for (const [k, v] of this.cooldowns) {
      if (v - dt <= 0) this.cooldowns.delete(k);
      else this.cooldowns.set(k, v - dt);
    }
    const pause = Math.min(this.staminaPause, dt);
    this.staminaPause -= pause;
    const regenTime = dt - pause;
    if (regenTime > 0) this.stamina = Math.min(this.maxStamina, this.stamina + this.maxStamina * STAMINA_REGEN * regenTime);
    // Gear changes can lower the caps.
    if (this.save.hp > this.maxHp) this.save.hp = this.maxHp;
    if (this.stamina > this.maxStamina) this.stamina = this.maxStamina;
    this.owedT -= dt;
    if (this.owedT <= 0) {
      this.owedT = 0.5;
      this.deliverOwed();
    }
  }

  // ------------------------------------------------------------ held for you
  // Rewards that did not fit the bags wait here (in the save's flags, so they
  // survive a reload) and arrive as soon as there is room. Nothing is lost.
  private owedT = 0;

  /** Keep `count` of `id` for the drifter until the bags have room. */
  owe(id: string, count: number): void {
    if (count <= 0) return;
    const k = OWED + id;
    this.save.flags[k] = (Number(this.save.flags[k]) || 0) + count;
    bus.emit('toast', { text: 'Saddlebags full: the rest is held for you until you make room.', kind: 'warn' });
  }

  /** What is held for the drifter, by item id. */
  owed(): { id: string; count: number }[] {
    const out: { id: string; count: number }[] = [];
    for (const [k, v] of Object.entries(this.save.flags)) if (k.startsWith(OWED) && Number(v) > 0) out.push({ id: k.slice(OWED.length), count: Number(v) });
    return out;
  }

  /** Put what is held into the bags, as far as it fits. */
  deliverOwed(): void {
    for (const { id, count } of this.owed()) {
      let left = this.giveItem(id, count);
      // (no room, but an empty hand: Rosa's lariat waited in full bags, and her lesson with it)
      if (left > 0 && this.wearIfFree(id)) left -= 1;
      if (left > 0) this.save.flags[OWED + id] = left;
      else delete this.save.flags[OWED + id];
      if (left < count) bus.emit('toast', { text: 'Held for you: yours now.', kind: 'loot' });
    }
  }

  /** Give with nothing lost: what does not fit is held (see owe). */
  grant(id: string, count = 1): void {
    this.owe(id, this.giveItem(id, count));
  }

  /** Equip `id` from the bags if a slot it fits is empty (a quest's loaned gear). */
  equipIfFree(id: string): boolean {
    const check = this.inv.canEquip(id, this.save.level);
    if (!check.ok || check.previous !== null || !this.inv.has(id)) return false;
    return this.equip(id, check.slot).ok;
  }

  /** Straight into an empty slot it fits, whether or not the bags have room. */
  wearIfFree(id: string): boolean {
    const check = this.inv.canEquip(id, this.save.level);
    if (!check.ok || check.previous !== null) return false;
    this.inv.bags.push({ id, count: 1 });
    bus.emit('item:gained', { itemId: id, count: 1 });
    return this.equip(id, check.slot).ok;
  }

  /** Heal-over-time accrues fractions so small ticks are not lost to rounding. */
  private hotCarry = 0;
  private healFractional(amount: number): void {
    this.hotCarry += amount;
    const whole = Math.floor(this.hotCarry);
    if (whole >= 1) {
      this.hotCarry -= whole;
      this.heal(whole);
    }
  }

  // ------------------------------------------------------------ items

  /** Use a consumable from the bags. */
  useItem(id: string): UseResult {
    if (this.dead) return { ok: false, reason: 'dead' };
    const def = getItem(id);
    if (!def) return { ok: false, reason: getDef(id) ? 'not-usable' : 'unknown' };
    if (!this.inv.has(id)) return { ok: false, reason: 'missing' };

    const bagSlots = BAG_UPGRADE_SLOTS[id];
    if (bagSlots !== undefined) {
      this.takeItem(id, 1);
      this.save.flags[BAG_SLOTS_FLAG] = (Number(this.save.flags[BAG_SLOTS_FLAG]) || 0) + bagSlots;
      this.inv.capacity = this.bagCapacity;
      bus.emit('item:used', { itemId: id });
      return { ok: true };
    }

    if (tackOf(id)) {
      const on = tackOf(this.save.flags[TACK_FLAG]);
      this.takeItem(id, 1);
      this.save.flags[TACK_FLAG] = id;
      if (on) this.giveItem(on.id, 1);
      bus.emit('item:used', { itemId: id });
      return { ok: true };
    }

    if (def.kind !== 'consumable') return { ok: false, reason: 'not-usable' };
    const group = cooldownGroup(def);
    if (this.cooldownLeft(group) > 0) return { ok: false, reason: 'cooldown' };
    const onlyHeal = (def.heal || def.healOverTime) && !def.stamina && !def.buff;
    if (onlyHeal && this.save.hp >= this.maxHp) return { ok: false, reason: 'full' };
    if (def.stamina && !def.heal && !def.healOverTime && !def.buff && this.stamina >= this.maxStamina) {
      return { ok: false, reason: 'full' };
    }

    this.takeItem(id, 1);
    if (def.heal) this.heal(def.heal);
    if (def.healOverTime) {
      const { amount, seconds } = def.healOverTime;
      this.hots.push({ perSecond: amount / seconds, remaining: seconds, source: id });
    }
    if (def.stamina) this.stamina = Math.min(this.maxStamina, this.stamina + def.stamina);
    if (def.buff) this.addBuff(def.buff.stat, def.buff.amount, def.buff.seconds, id);
    if (def.cooldown) this.cooldowns.set(group, def.cooldown);
    bus.emit('item:used', { itemId: id });
    return { ok: true };
  }

  /** The strongest instant-heal tonic in the bags (for the heal_tonic skill). */
  bestTonic(): string | null {
    let best: ItemDef | null = null;
    for (const s of this.save.bags) {
      const d = getItem(s.id);
      if (d?.heal && (!best || d.heal > best.heal!)) best = d;
    }
    return best?.id ?? null;
  }

  /** Put items in the bags. Returns how many did not fit. */
  giveItem(id: string, count = 1): number {
    const left = this.inv.add(id, count);
    const added = count - left;
    if (added > 0) bus.emit('item:gained', { itemId: id, count: added });
    return left;
  }

  /** Take items from the bags; all or nothing. */
  takeItem(id: string, count = 1): boolean {
    if (!this.inv.remove(id, count)) return false;
    if (count > 0) bus.emit('item:lost', { itemId: id, count });
    return true;
  }

  hasItem(id: string, count = 1): boolean {
    return this.inv.has(id, count) || (count === 1 && this.inv.isEquipped(id));
  }

  equip(id: string, slot?: EquipSlot): EquipResult {
    const res = this.inv.equip(id, this.save.level, slot);
    if (res.ok) {
      bus.emit('item:equipped', { itemId: id, slot: res.slot });
      if (this.save.hp > this.maxHp) this.save.hp = this.maxHp;
    }
    return res;
  }

  unequip(slot: EquipSlot): EquipResult {
    const res = this.inv.unequip(slot);
    if (res.ok && this.save.hp > this.maxHp) this.save.hp = this.maxHp;
    return res;
  }

  // ------------------------------------------------------------ flags & bests

  getFlag(key: string): number | string | undefined {
    return this.save.flags[key];
  }

  setFlag(key: string, value: number | string): void {
    this.save.flags[key] = value;
  }

  /** Record an activity score. Returns true if it beat the old best. */
  setBest(id: string, score: number, higherIsBetter = true): boolean {
    const old = this.save.bests[id];
    const better = old === undefined || (higherIsBetter ? score > old : score < old);
    if (better) this.save.bests[id] = score;
    return better;
  }

  best(id: string): number | undefined {
    return this.save.bests[id];
  }
}
