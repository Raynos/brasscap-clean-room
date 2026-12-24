// What level a spawned enemy is.

import type { EnemyDef } from '../defs';
import { BOSS_LEVELS, ELITE_LEVELS } from '../data/enemies';
import type { RandomSource } from './combat';
import { bandLevels, MAX_LEVEL } from './leveling';

/** Levels an elite sits above the top of its band. */
export const ELITE_LEVEL_BONUS = 2;

/** Whoever comes to Crowe late finds him no lower than themselves: with a level-20 gun he was half the man he is at 17. */
const KEEPS_UP: ReadonlySet<string> = new Set(['boss_crowe']);

/**
 * Bosses have fixed levels; elites sit two over their band's top; everything
 * else rolls uniformly inside its band.
 */
export function rollEnemyLevel(def: EnemyDef, rng: RandomSource, drifter = 1): number {
  const fixed = BOSS_LEVELS[def.id] ?? ELITE_LEVELS[def.id];
  if (fixed !== undefined) return KEEPS_UP.has(def.id) ? Math.max(fixed, Math.min(MAX_LEVEL, drifter)) : fixed;
  const [lo, hi] = bandLevels(def.band);
  if (def.elite) return Math.min(MAX_LEVEL, hi + ELITE_LEVEL_BONUS);
  return lo + Math.min(hi - lo, Math.floor(rng.next() * (hi - lo + 1)));
}
