// The quest records the instant the drifter gets on, even in a save
// made during the cut to the carriage. No separate boarding flag.
import type { SaveData } from './defs';

export type Crossing = 'platform' | 'hand' | 'aboard' | 'halt';

/** quest:objective names the step just finished, not the new step. */
export const pointsThrown = (questId: string, objective: number) => questId === 'mq13' && objective === 1;

export function crossing(quests: SaveData['quests']): Crossing | null {
  const q = quests.mq13;
  if (q) {
    if (q.state !== 'active' || q.objective >= 5) return 'halt';
    return q.objective < 2 ? 'platform' : q.objective === 2 ? 'hand' : 'aboard';
  }
  const mine = quests.mq12;
  return mine?.state === 'ready' || (mine?.state === 'active' && mine.objective === 10) ? 'platform' : null;
}

/** Sam and Wen are in the book. Sato drives. The NPCs lose their colliders,
 * prompts and map pins on boarding even with a stale platform flag. */
export function traveller(id: string, where: Crossing | null): string | undefined {
  if (!where || (id !== 'sam' && id !== 'wen' && id !== 'sato')) return;
  if (where === 'platform') return id + '_platform';
  if (where === 'hand' || where === 'aboard') return 'gone';
  return id === 'sam' ? 'sam_halt' : id === 'wen' ? 'candlewick' : 'brasscap_halt';
}
