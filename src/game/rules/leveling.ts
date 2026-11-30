// Level curves: XP, hit points, damage and armour baselines. Pure numbers;
// every other rule and the catalogues scale off these.
//
// One growth constant drives the power curve: an at-level enemy's HP, the
// player's HP, enemy damage and the armour constant all grow by GROWTH per
// level, so "hits to kill" stays flat when gear keeps up and climbs when it
// does not.

import type { LevelBand } from '../defs';

export const MAX_LEVEL = 20;
/** Per-level growth of HP, damage and weapon power. */
export const GROWTH = 1.11;

export function clampLevel(level: number): number {
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(level) || 1));
}

/** GROWTH^(level-1), level clamped to 1..MAX_LEVEL. */
export function levelScale(level: number): number {
  return Math.pow(GROWTH, clampLevel(level) - 1);
}

// ------------------------------------------------------------------ enemies

/** HP of a standard (hpMult 1) enemy of this level. */
export function enemyBaseHp(level: number): number {
  return Math.round(60 * levelScale(level));
}

/** Damage per hit of a standard (dmgMult 1) enemy, before armour. */
export function enemyBaseDamage(level: number): number {
  // An unarmoured player of the same level takes 9 hits and falls to the 10th.
  return Math.round((playerBaseHp(level) / 9.5) * 10) / 10;
}

/** XP of a standard (xpMult 1) at-level kill. */
export function enemyBaseXp(level: number): number {
  return 40 + 10 * clampLevel(level);
}

// ------------------------------------------------------------------ player

export function playerBaseHp(level: number): number {
  return Math.round(100 * levelScale(level));
}

export function playerBaseStamina(level: number): number {
  return Math.round(100 + 2.5 * (clampLevel(level) - 1));
}

/** Armour equal to this value halves damage taken (diminishing returns). */
export function armorK(level: number): number {
  return Math.round(30 * levelScale(level));
}

// ------------------------------------------------------------------ xp

/**
 * Design target: standard at-level kills to clear `level` (16 early, ~29
 * late). The zone's quests kill plenty on their own (dungeon bosses, named
 * elites), so a level costs a few more kills than a bare grind would want;
 * the main quest's rewards carry the story's bigger jumps (data/pacing.test.ts).
 */
export function killsForLevel(level: number): number {
  const t = (clampLevel(level) - 1) / (MAX_LEVEL - 2);
  return 16 + 13 * Math.pow(t, 1.5);
}

/** XP needed to go from `level` to `level + 1` (0 at MAX_LEVEL). */
export function xpToNext(level: number): number {
  if (level >= MAX_LEVEL) return 0;
  return Math.round((killsForLevel(level) * enemyBaseXp(level)) / 10) * 10;
}

/** Total XP earned on reaching `level` from a fresh level 1. */
export function totalXpAt(level: number): number {
  let sum = 0;
  for (let l = 1; l < clampLevel(level); l++) sum += xpToNext(l);
  return sum;
}

/** Level-difference XP factor. 0 when grey (5+ levels under the player). */
export function xpFactor(enemyLevel: number, playerLevel: number): number {
  const d = enemyLevel - playerLevel;
  if (d <= -5) return 0;
  if (d < 0) return 1 + 0.15 * d; // -1 → .85 … -4 → .4
  return Math.min(1.2, 1 + 0.05 * d); // +4 or more → +20%
}

/** XP for killing an enemy (MMO level-difference scaling). */
export function killXp(enemyLevel: number, playerLevel: number, xpMult = 1): number {
  return Math.round(enemyBaseXp(enemyLevel) * xpFactor(enemyLevel, playerLevel) * xpMult);
}

/** Quest "kicker": a fraction of the level's XP bar. */
export function questXp(level: number, fraction = 0.25): number {
  const need = xpToNext(Math.min(level, MAX_LEVEL - 1));
  return Math.round((need * fraction) / 10) * 10;
}

/**
 * What a quest's reward pays a player of `playerLevel` on hand-in: in full at
 * or under the quest's level, then shrinking like kill XP the further the
 * player has outgrown it (nothing at 5 levels over).
 */
export function questRewardXp(xp: number, questLevel: number, playerLevel: number): number {
  return Math.round(xp * Math.min(1, xpFactor(questLevel, playerLevel)));
}

export type LevelColor = 'grey' | 'green' | 'yellow' | 'orange' | 'red';

/** Name-plate colour of an enemy relative to the player. */
export function levelColor(enemyLevel: number, playerLevel: number): LevelColor {
  const d = enemyLevel - playerLevel;
  if (d <= -5) return 'grey';
  if (d <= -3) return 'green';
  if (d <= 2) return 'yellow';
  if (d <= 4) return 'orange';
  return 'red';
}

// ------------------------------------------------------------------ bands

export function bandLevels(band: LevelBand): [number, number] {
  const [a, b] = band.split('-');
  const lo = Number(a);
  const hi = b === undefined ? lo : Number(b);
  return [lo, hi];
}

/** The band a level falls into (for picking chest tables etc). */
export function bandOf(level: number): LevelBand {
  const l = clampLevel(level);
  if (l <= 3) return '1-3';
  if (l <= 6) return '4-6';
  if (l <= 9) return '7-9';
  if (l <= 12) return '10-12';
  if (l <= 15) return '13-15';
  if (l <= 18) return '16-18';
  return '20';
}
