import { getDef } from '../game/data';
import type { GearSlot } from '../game/defs';
import { slotsFor, type Equipped, type EquipSlot } from '../game/rules/inventory';

export type GearLook = Record<GearSlot, string | null>;

/** Piece names for the dresser. The catalogue uses a single generic look
 * for charms, so their piece names are the actual pendants. */
export function gearLook(slots: Pick<Equipped, GearSlot>): GearLook {
  function piece(slot: GearSlot) {
    const item = getDef(slots[slot] ?? '');
    if (item?.type !== 'gear' || item.slot !== slot) return null;
    return slot === 'charm' ? item.id : item.look;
  }
  return { hat: piece('hat'), coat: piece('coat'), boots: piece('boots'), charm: piece('charm') };
}

/** A comparison can include gear above the rider's level. Only Wear calls
 * the inventory rules and they decide whether the exchange can happen. */
export function trialSlots(slots: Equipped, slot: EquipSlot, id: string): Equipped {
  const d = getDef(id);
  if (!d || !slotsFor(d).includes(slot)) return { ...slots };
  return { ...slots, [slot]: id };
}
