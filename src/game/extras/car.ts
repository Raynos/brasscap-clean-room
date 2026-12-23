import type { SaveData } from '../defs';

/** Train displays stages 0..4. Until the first purchase there is no private car. */
export function railwayCarStage(save: Pick<SaveData, 'flags'>): number {
  const stage = save.flags['rail:car'];
  return typeof stage === 'number' && Number.isInteger(stage) && stage >= 0 && stage <= 4 ? stage : -1;
}
