// Damage maths. Pure functions; the callers own hit detection and feedback.

import { coneLands, emptied, nthWorth, runCone } from '../auto-fire';
import type { WeaponDef } from '../defs';
import { armorK, enemyBaseDamage, GROWTH } from './leveling';

/** Anything with a uniform [0,1) `next()` (core/noise Rng, or a stub in tests). */
export interface RandomSource {
  next(): number;
}

// ------------------------------------------------------------------ scaling

/**
 * Power of a weapon in hand. A weapon is full strength at its own level; as
 * the wielder outlevels it, it keeps only half the per-level growth, so old
 * guns fall behind the enemies (whose HP grows at the full rate).
 */
export function weaponLevelFactor(reqLevel: number, wielderLevel: number): number {
  const over = Math.max(0, wielderLevel - reqLevel);
  return Math.pow(GROWTH, reqLevel - 1 + 0.5 * over);
}

/** Damage dealt modifier by level difference (target above you: less). */
export function levelDiffDealt(attackerLevel: number, targetLevel: number): number {
  const d = targetLevel - attackerLevel;
  if (d > 0) return Math.max(0.5, 1 - 0.08 * d); // +3 → 0.76
  return Math.min(1.25, 1 - 0.05 * d); // -3 → 1.15
}

/** Damage taken modifier by level difference (enemy above you: more). */
export function levelDiffTaken(enemyLevel: number, playerLevel: number): number {
  const d = enemyLevel - playerLevel;
  if (d > 0) return Math.min(1.6, 1 + 0.08 * d); // +3 → 1.24
  return Math.max(0.5, 1 + 0.06 * d); // -3 → 0.82
}

/** Distance falloff: 1 inside falloff[0], linear to 0 at falloff[1]. */
export function falloffFactor(weapon: Pick<WeaponDef, 'falloff'>, distance: number): number {
  const f = weapon.falloff;
  if (!f) return 1;
  const [near, far] = f;
  if (distance <= near) return 1;
  if (distance >= far) return 0;
  return 1 - (distance - near) / (far - near);
}

/** Fraction of damage armour stops: armor / (armor + K(level)), capped at 75%. */
export function armorReduction(armor: number, level: number): number {
  if (armor <= 0) return 0;
  return Math.min(0.75, armor / (armor + armorK(level)));
}

// ------------------------------------------------------------------ player → enemy

export interface PlayerHitInput {
  weapon: WeaponDef;
  /** Player level. */
  level: number;
  targetLevel: number;
  /** Fractional damage bonus from gear and buffs (0.1 = +10%). */
  power?: number;
  /** Added to the weapon's crit chance. */
  critBonus?: number;
  /** Head shots always crit. */
  headshot?: boolean;
  /** Combo swing / skill multiplier. */
  swingMult?: number;
  /** Metres from muzzle to target (ignored without falloff). */
  distance?: number;
  /** Any further multiplier the caller wants folded in (skill mult, weak spot, sundered target). */
  extraMult?: number;
  rng: RandomSource;
}

export interface HitResult {
  damage: number;
  crit: boolean;
}

/** Variance band on every hit: ±5%. */
const HIT_SPREAD = 0.05;

/** Damage of one player hit (one pellet for the coach gun). */
export function playerHit(i: PlayerHitInput): HitResult {
  const w = i.weapon;
  const crit = i.headshot === true || i.rng.next() < w.critChance + (i.critBonus ?? 0);
  const variance = 1 - HIT_SPREAD + 2 * HIT_SPREAD * i.rng.next();
  const fall = falloffFactor(w, i.distance ?? 0);
  if (fall <= 0) return { damage: 0, crit: false };
  const raw =
    w.damage *
    weaponLevelFactor(w.reqLevel, i.level) *
    (1 + (i.power ?? 0)) *
    (i.swingMult ?? 1) *
    (i.extraMult ?? 1) *
    fall *
    levelDiffDealt(i.level, i.targetLevel) *
    (crit ? w.critMult : 1) *
    variance;
  return { damage: Math.max(1, Math.round(raw)), crit };
}

/** Average non-crit damage of one hit at point blank (for tooltips & balance). */
export function weaponBaseHit(weapon: WeaponDef, level: number, power = 0): number {
  return weapon.damage * weaponLevelFactor(weapon.reqLevel, Math.max(level, weapon.reqLevel)) * (1 + power);
}

/** A melee combo's next swing may start this far (as a fraction) into the current one. */
export const COMBO_CHAIN = 0.8;
/** A held trigger on a gun that is not automatic fires again this long after its cooldown, s. */
export const TRIGGER_REPEAT = 0.12;

/** Seconds a full reload takes at a reload-speed multiplier (PlayerState.reloadSpeed: 1 = base). */
export function reloadSeconds(weapon: Pick<WeaponDef, 'reload'>, reloadSpeed = 1): number {
  return (weapon.reload ?? 2) / Math.max(0.5, reloadSpeed);
}

/** Tooltip DPS estimate (non-crit average, no reload for melee). */
export function weaponDps(weapon: WeaponDef, level: number, power = 0): number {
  const hit = weaponBaseHit(weapon, level, power) * (weapon.pellets ?? 1);
  const critAvg = 1 + weapon.critChance * (weapon.critMult - 1);
  if (weapon.swingTimes && weapon.swingMults) {
    const t = weapon.swingTimes.reduce((a, b) => a + b, 0);
    const m = weapon.swingMults.reduce((a, b) => a + b, 0);
    return (hit * m * critAvg) / t;
  }
  if (weapon.auto) {
    // (one that runs by itself is worth what gets there: its own spin-up, and the share of its cone a man fills at a dozen metres)
    const mag = weapon.mag ?? 1;
    const lands = (weapon.pellets ?? 1) > 1 ? 1 : coneLands(runCone(weapon), 12);
    return (hit * critAvg * mag * lands * (1 + nthWorth(weapon))) / (emptied(weapon.auto, weapon.rpm ?? 120, mag) + (weapon.reload ?? 0));
  }
  if (weapon.rpm) {
    const interval = 60 / weapon.rpm;
    const mag = weapon.mag ?? 0;
    const cycle = mag > 0 ? mag * interval + (weapon.reload ?? 0) : interval;
    const shots = mag > 0 ? mag : 1;
    return (hit * shots * critAvg) / cycle;
  }
  return hit * critAvg;
}

// ------------------------------------------------------------------ enemy → player

export interface EnemyHitInput {
  enemyLevel: number;
  dmgMult: number;
  playerLevel: number;
  /** Player's total armour. */
  armor: number;
  /** Skill / attack multiplier (a wyrm's eruption, a boss slam). */
  attackMult?: number;
  rng: RandomSource;
}

/** Variance band on enemy hits: ±10%. */
const ENEMY_SPREAD = 0.1;

export function enemyHit(i: EnemyHitInput): number {
  const variance = 1 - ENEMY_SPREAD + 2 * ENEMY_SPREAD * i.rng.next();
  const raw =
    enemyBaseDamage(i.enemyLevel) *
    i.dmgMult *
    (i.attackMult ?? 1) *
    levelDiffTaken(i.enemyLevel, i.playerLevel) *
    (1 - armorReduction(i.armor, i.playerLevel)) *
    variance;
  return Math.max(1, Math.round(raw));
}

// ------------------------------------------------------------------ stagger

export interface StaggerInput {
  /** Weapon / attack stagger 0..1. */
  stagger: number;
  /** Target poise 0..1. */
  poise: number;
  /** Heavy swing, skill or charged shot multiplier. */
  mult?: number;
  crit?: boolean;
}

export interface StaggerResult {
  /** Effective shove 0..1+. */
  amount: number;
  /** A short hit reaction (interrupts an attack wind-up). */
  flinch: boolean;
  /** Knocked off their feet. */
  knockdown: boolean;
  /** Seconds the target is out of action. */
  seconds: number;
}

export function resolveStagger(i: StaggerInput): StaggerResult {
  const amount = Math.max(0, i.stagger * (i.mult ?? 1) * (i.crit ? 1.3 : 1) * (1 - Math.min(1, i.poise)));
  const flinch = amount >= 0.12;
  const knockdown = amount >= 0.6;
  const seconds = knockdown ? 1.2 + amount : flinch ? 0.25 + amount * 0.5 : 0;
  return { amount, flinch, knockdown, seconds: Math.round(seconds * 100) / 100 };
}
