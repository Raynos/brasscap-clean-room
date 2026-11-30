// What level a spawned enemy is.

import type { EnemyDef } from '../defs';
import { BOSS_LEVELS, ELITE_LEVELS } from '../data/enemies';
import type { RandomSource } from './combat';
import { bandLevels, MAX_LEVEL } from './leveling';

/** Levels an elite sits above the top of its band. */
export const ELITE_LEVEL_BONUS = 2;

/**
 * Bosses have fixed levels; elites sit two over their band's top; everything
 * else rolls uniformly inside its band.
 */
export function rollEnemyLevel(def: EnemyDef, rng: RandomSource): number {
  const fixed = BOSS_LEVELS[def.id] ?? ELITE_LEVELS[def.id];
  if (fixed !== undefined) return fixed;
  const [lo, hi] = bandLevels(def.band);
  if (def.elite) return Math.min(MAX_LEVEL, hi + ELITE_LEVEL_BONUS);
  return lo + Math.min(hi - lo, Math.floor(rng.next() * (hi - lo + 1)));
}
