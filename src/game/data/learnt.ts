// What the drifter has learnt of each great one: one line, the one thing to do
// (script.ts, 58), said from the third fall on (boss-again.ts). It speaks of
// the fight with its big moment, so where that is off (boss-on.ts) nothing is
// said: a rope that is not there helps nobody. The bottle comes all the same.
import { BOSS_ON } from '../boss-on';

export const LEARNT: Record<string, string> = {
  boss_bess: '58.01',
  boss_old_thunder: '58.02',
  boss_ma_hobb: '58.03',
  boss_deacon: '58.04',
  elite_lariat_lou: '58.05',
  boss_crowe: '58.06',
  boss_silver_queen: '58.07',
};
const SWITCH: Record<string, string> = {
  boss_bess: 'bess', boss_old_thunder: 'thunder', boss_ma_hobb: 'hobb', boss_deacon: 'deacon', elite_lariat_lou: 'lou', boss_crowe: 'crowe', boss_silver_queen: 'queen',
};
/** The line for this one, or null while the fight it speaks of is off. */
export const lessonOf = (id: string, on: Readonly<Record<string, boolean>> = BOSS_ON): string | null => (on[SWITCH[id] ?? ''] === false ? null : (LEARNT[id] ?? null));
