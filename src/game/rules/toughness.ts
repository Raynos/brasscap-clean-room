// Foes that keep up with the drifter's arms. A foe's level is its band's, and
// never moves, so every better gun made the whole mesa softer: with the kit of
// level 20 whoever is met on the Stage Road was dead of being looked at. Now
// whoever is outgunned has more health for it, by a part of what the weapon
// has gained: an upgrade is always felt, and never makes a fight of nothing.
//
// Only health. What they hit for, their level, and what they pay stay.
import type { EnemyDef, WeaponDef } from '../defs';
import { RARITY_DMG } from '../data/rarity';
import { weaponLevelFactor } from './combat';
import { levelScale } from './leveling';

export const TOUGH = {
  /** How much of what the weapon has gained goes to them: 1 is all of it, and an upgrade would be worth nothing. */
  share: 0.8,
  /** The same of one with a name, a rare or an elite: theirs is a long fight as it is. */
  shareNamed: 0.5,
  /** What the least of the arms a drifter fights with on the way is worth, as a share of a plain one of the foe's level: whatever is better counts. */
  least: 0.95,
  /** Counted in steps of this: a hair more on a hat is no better gun. */
  step: 0.02,
  /** Never more than this many times their own health: a common, or one with a name, and a boss (whose fight has its length). */
  most: 4,
  mostBoss: 2,
  /** What one of Fitch's fits is worth, as a share of the gun. */
  fit: 0.05,
  /** A boss is made for a drifter as well geared as the story has them at its level: this much better armed for each one. */
  storyArms: 0.03,
} as const;

/** How strong an arm is in this drifter's hands, whatever its kind: 1 is a plain one of level 1. `fits`: how many of Fitch's it has. */
export function armStrength(w: Pick<WeaponDef, 'rarity' | 'reqLevel'>, level: number, power = 0, fits = 0): number {
  return RARITY_DMG[w.rarity] * weaponLevelFactor(w.reqLevel, Math.max(level, w.reqLevel)) * (1 + power) * (1 + TOUGH.fit * fits);
}

/** The two of them together: the better blade and the better gun count alike. (By the best alone, a new hammer blunted the old pistol.) */
export function armsOf(blade: number, gun: number): number {
  return blade > 0 && gun > 0 ? Math.sqrt(blade * gun) : Math.max(blade, gun);
}

/** How many times its own health a foe of this level has against a drifter armed this well. */
export function toughness(def: Pick<EnemyDef, 'boss' | 'elite' | 'rareOf'>, level: number, arms: number): number {
  if (!(arms > 0)) return 1;
  const named = !!(def.elite || def.rareOf);
  const plain = levelScale(level) * (def.boss ? 1 + TOUGH.storyArms * (level - 1) : named ? 1 : TOUGH.least);
  const k = (arms / plain) ** (named ? TOUGH.shareNamed : TOUGH.share);
  return Math.min(def.boss ? TOUGH.mostBoss : TOUGH.most, Math.max(1, Math.round(k / TOUGH.step) * TOUGH.step));
}
