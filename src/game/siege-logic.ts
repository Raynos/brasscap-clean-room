import type { SaveData } from './defs';

export type RanchQuest = SaveData['quests'][string];

/** The gunfire is already audible on the crossing. The eighth kill releases the household. */
export function besieged(q?: RanchQuest): boolean {
  return q?.state === 'active' && q.objective < 3;
}
