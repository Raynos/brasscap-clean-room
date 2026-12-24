// What a shop puts under the eye of whoever comes in: at Fitch's one or two guns better than the one in hand and not to be
// had today, and at Reed's the next bigger saddlebag. Both may be saved for (wants.ts). Pure.
import type { PlayerState } from '../rules/player-state';
import { weaponDps } from '../rules/combat';
import { bagFlag, shopStock, type StockLine } from '../rules/shop';
import { BAG_UPGRADE_SLOTS, getDef, getWeapon, SHOPS } from './index';
import { stageOf } from './town-stages';

type Holder = Pick<PlayerState, 'save'>;

const dps = (st: Holder, id: string | null | undefined): number => {
  const w = id ? getWeapon(id) : undefined;
  return w ? weaponDps(w, st.save.level) : 0;
};

/** How a weapon for sale stands to the best the drifter has in hand for the same work: over 1 is better. Null: it is no such thing. */
export function against(st: Holder, id: string): number | null {
  const w = getWeapon(id);
  if (!w || (w.slot !== 'melee' && w.slot !== 'ranged')) return null;
  const { melee, ranged, ranged2 } = st.save.equipped;
  const mine = w.slot === 'melee' ? dps(st, melee) : Math.max(dps(st, ranged), dps(st, ranged2));
  return mine > 0 ? dps(st, id) / mine : 2;
}

/** Enough better to be felt. */
const FELT = 1.05;

/** What stands under the glass: the next one or two weapons better than what is in hand, too dear today or a level or two away. */
export function glassCase(st: Holder, stock: readonly StockLine[]): StockLine[] {
  const later = stock.filter((l) => !l.wait && (l.locked || l.price > st.save.money) && against(st, l.id) !== null).sort((a, b) => a.level - b.level || a.price - b.price);
  const better = later.filter((l) => against(st, l.id)! >= FELT);
  // (for one who has the best of its kind: the next gun above their level, whatever kind it is)
  return better.length ? better.slice(0, 2) : later.filter((l) => l.level > st.save.level).slice(0, 1);
}

export const atFitchs = (st: Holder): StockLine[] => glassCase(st, shopStock('shop_gunsmith', st.save.level, true, stageOf(st.save.quests), st.save.flags));

/** The shelf in the order it is read: the case first, then the best that can be had today, and last what is worse than the one in hand. */
export function inOrder(st: Holder, stock: readonly StockLine[]): { glass: StockLine[]; rest: StockLine[] } {
  const glass = glassCase(st, stock);
  const gain = (l: StockLine): number => against(st, l.id) ?? 1;
  const rest = stock.filter((l) => !glass.includes(l)).sort((a, b) => gain(b) - gain(a));
  return { glass, rest };
}

export interface Bag { id: string; name: string; price: number; level: number; slots: number }

/** The next bigger saddlebag that Reed has: the cheapest one may have now, or else the first one may have later. */
export function nextBag(st: Holder): Bag | undefined {
  const reed = SHOPS.find((s) => s.id === 'shop_stable')!.stock;
  const all = reed.flatMap((l) => {
    const slots = BAG_UPGRADE_SLOTS[l.id];
    const def = getDef(l.id);
    return slots && def && !st.save.flags[bagFlag(l.id)] ? [{ id: l.id, name: def.name, price: def.price, level: l.level, slots }] : [];
  });
  const now = all.filter((b) => b.level <= st.save.level).sort((a, b) => a.price - b.price);
  return now[0] ?? all.sort((a, b) => a.level - b.level)[0];
}

/** Said when something does not fit, and where more room is to be had. */
export function fullWord(st: Holder): string {
  const b = nextBag(st);
  return b && b.level <= st.save.level ? `Saddlebags full. Reed has ${b.name}: ${b.slots} more slots, $${b.price}` : 'Saddlebags full';
}
