import type { SaveData } from '../defs';
import type { PlayerState } from '../rules/player-state';

export const CAR_STAGES = [
  { name: 'Salvage', price: 250, note: 'Claim the old railway car at the siding.' },
  { name: 'Bunk', price: 375, note: 'A dry bed and a stove that draws.' },
  { name: 'Workshop', price: 550, note: 'A workbench and a rack for tools.' },
  { name: 'Parlour', price: 750, note: 'Upholstery and lamps for company.' },
  { name: 'Home', price: 1100, note: 'Fresh paint, gold leaf and a roof of your own.' },
] as const;

export function buyCarStage(st: PlayerState, index: number): boolean {
  const next = CAR_STAGES[index];
  if (!st.getFlag('train_owned') || !next || railwayCarStage(st.save) + 1 !== index || !st.addMoney(-next.price)) return false;
  st.setFlag('rail:car', index);
  return true;
}

/** Train displays stages 0..4. Until the first purchase there is no private car. */
export function railwayCarStage(save: Pick<SaveData, 'flags'>): number {
  const stage = save.flags['rail:car'];
  return typeof stage === 'number' && Number.isInteger(stage) && stage >= 0 && stage <= 4 ? stage : -1;
}
