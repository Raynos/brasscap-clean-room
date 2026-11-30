// One door into the catalogues.

import type { AnyItemDef } from '../defs';
import { GEAR } from './gear';
import { ITEMS } from './items';
import { WEAPONS } from './weapons';

export * from './rarity';
export * from './weapons';
export * from './skills';
export * from './gear';
export * from './items';
export * from './enemies';
export * from './loot';
export * from './shops';
export * from './npcs';

const ALL = new Map<string, AnyItemDef>();
for (const w of WEAPONS) ALL.set(w.id, { ...w, type: 'weapon' });
for (const g of GEAR) ALL.set(g.id, { ...g, type: 'gear' });
for (const i of ITEMS) ALL.set(i.id, { ...i, type: 'item' });

/** Resolve any weapon / gear / item id. */
export function getDef(id: string): AnyItemDef | undefined {
  return ALL.get(id);
}

/** Like getDef but throws on an unknown id (catalogue bugs fail loudly). */
export function mustDef(id: string): AnyItemDef {
  const d = ALL.get(id);
  if (!d) throw new Error(`unknown item id "${id}"`);
  return d;
}

/** Every bag-able id. */
export function allItemIds(): string[] {
  return [...ALL.keys()];
}

/** Max per saddlebag slot: weapons and gear never stack. */
export function stackSize(id: string): number {
  const d = ALL.get(id);
  if (!d) return 0;
  return d.type === 'item' ? Math.max(1, d.stack) : 1;
}

export function itemName(id: string): string {
  return ALL.get(id)?.name ?? id;
}
