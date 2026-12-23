import type { QuestView } from '../game/quests/types';

/**
 * How many steps of a quest its card may list. A step not reached yet is never
 * shown: quest 4's third step says who dies in its second, and it stood in the
 * offer above the Accept button. An offer shows the first step only.
 */
export function stepsShown(q: Pick<QuestView, 'state' | 'current' | 'objectives'>): number {
  if (q.state === 'ready' || q.state === 'done') return q.objectives.length;
  return Math.min(q.objectives.length, q.state === 'active' ? q.current + 1 : 1);
}
