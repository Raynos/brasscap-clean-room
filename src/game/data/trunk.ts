// The trunk in room nine: what is put in it stays there. Kept in the save as one flag, "id:count,id:count", so an older
// build only leaves it alone. Pure.
import { getDef } from '../data';
import { Inventory, ordinary, type Bags } from '../rules/inventory';
import type { PlayerState } from '../rules/player-state';
import { hasWant } from './wants';

export const TRUNK_FLAG = 'want-trunk';
/** Slots: more of them when the wall over the bed is up, whose boards have a shelf behind. */
export const TRUNK_SLOTS = 16;
export const SHELF_SLOTS = 16;

export const trunkRoom = (st: Pick<PlayerState, 'save'>): number => TRUNK_SLOTS + (hasWant(st, 'wall') ? SHELF_SLOTS : 0);

export function inTrunk(st: Pick<PlayerState, 'save'>): Bags {
  const v = st.save.flags[TRUNK_FLAG];
  if (typeof v !== 'string') return [];
  return v.split(',').flatMap((s) => {
    const at = s.lastIndexOf(':');
    const count = Number(s.slice(at + 1));
    return at > 0 && Number.isInteger(count) && count > 0 ? [{ id: s.slice(0, at), count }] : [];
  });
}

const keep = (st: PlayerState, bags: Bags): void => {
  if (bags.length) st.setFlag(TRUNK_FLAG, bags.map((b) => `${b.id}:${b.count}`).join(','));
  else delete st.save.flags[TRUNK_FLAG];
};
const chest = (st: PlayerState): Inventory => new Inventory(inTrunk(st), {} as Inventory['equipped'], trunkRoom(st));

/** Slots of it in use. */
export const trunkUsed = (st: PlayerState): number => chest(st).used;

/** What a job asks for is not to be put where one could forget it. */
export const stowable = (id: string): boolean => !!getDef(id) && ordinary(id);

/** Put slot `i` of the bags in the trunk, as much of it as fits. How many went. */
export function stow(st: PlayerState, i: number): number {
  const s = st.save.bags[i];
  if (!s || !stowable(s.id)) return 0;
  const { id } = s;
  const c = chest(st);
  const n = s.count - c.add(id, s.count);
  if (n <= 0 || !st.takeItem(id, n)) return 0;
  keep(st, c.bags);
  return n;
}

/** Take slot `i` out of the trunk, as much of it as the bags have room for. How many came. */
export function unstow(st: PlayerState, i: number): number {
  const bags = inTrunk(st);
  const s = bags[i];
  if (!s) return 0;
  const n = s.count - st.giveItem(s.id, s.count);
  if (n <= 0) return 0;
  s.count -= n;
  keep(st, bags.filter((b) => b.count > 0));
  return n;
}
