// Blows and what answers them, as numbers: where a clip's blade meets a body
// and how far off that is, which side a hit came from, how fast a guard
// breaks, and the windows for a parry and a perfect dodge. Pure.
import type { WeaponClass } from './defs';

/**
 * When in its clip the blade gets to what is in front of it (0..1 of the
 * clip). Read off the blade itself (docs/v3/build/beasts.md): the numbers
 * before these were a tenth late, and the blade had gone by.
 */
export const HIT_AT: Record<string, number> = { slash_1: 0.35, slash_2: 0.3, slash_3: 0.405, stab_1: 0.38, heavy_1: 0.497, heavy_2: 0.39, slam: 0.455, whirl: 0.4, throw: 0.5 };

/** How far in front of the swinger's middle the blade is then, m, for a body of a man's size. */
const CONTACT: Partial<Record<WeaponClass, Record<string, number>>> = {
  knife: { slash_1: 0.86, slash_2: 0.84, slash_3: 0.9, stab_1: 0.98 },
  hatchet: { slash_1: 0.88, slash_2: 0.86, slash_3: 1.08, stab_1: 0.98 },
  sabre: { slash_1: 1.05, slash_2: 1.1, slash_3: 1.45, stab_1: 1.4 },
  pick: { heavy_1: 1.25, heavy_2: 1.15, slam: 1.3 },
  maul: { heavy_1: 1.3, heavy_2: 1.2, slam: 1.38 },
};
export function contactOf(cls: WeaponClass | undefined, clip: string): number {
  return (cls && CONTACT[cls]?.[clip]) ?? 0.75;
}

/** And how far off his facing the blade is then, radians (+ on his left): he turns by as much to bring it onto them. */
const ASKEW: Record<string, number> = { slash_1: 0.2, slash_2: -0.07, stab_1: 0.17, heavy_1: -0.26, heavy_2: 0.24, slam: -0.18, slash_3: 0.02 };
export function askew(clip: string): number {
  return ASKEW[clip] ?? 0;
}

/** Speed (m/s) that closes from `gap` to `want` in `left` seconds, no faster than `max`, and a step back at a third of it. */
export function closeSpeed(gap: number, want: number, left: number, max: number): number {
  const v = (gap - want) / Math.max(left, 1 / 60);
  return Math.max(-max / 3, Math.min(max, v));
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Where a blow travelling along (dx, dz) came from, against a body's facing: 0 in front, + on its left, PI behind. */
export function cameFrom(yaw: number, dx: number, dz: number): number {
  return wrap(Math.atan2(-dx, -dz) - yaw);
}

export type Side = 'front' | 'back' | 'left' | 'right';
export function sideOf(from: number): Side {
  const a = Math.abs(from);
  return a < Math.PI / 4 ? 'front' : a > (Math.PI * 3) / 4 ? 'back' : from > 0 ? 'left' : 'right';
}

/** The clips for a blow from a side. `turn` breaks the tie of which shoulder goes back for one from in front. */
export function reactionOf(what: 'flinch' | 'stagger' | 'fall', from: number, turn: boolean, weak = false): { clip: string; mirror: boolean; rise: string } {
  const side = sideOf(from);
  if (what === 'fall') {
    if (weak) return { clip: 'death_crumple', mirror: turn, rise: 'rise_back' };
    if (side === 'front') return { clip: 'death_back', mirror: turn, rise: 'rise_back' };
    if (side === 'back') return { clip: 'death_fwd', mirror: turn, rise: 'rise_front' };
    return { clip: 'death_side', mirror: side === 'right', rise: 'rise_back' };
  }
  if (side === 'front') return { clip: what, mirror: Math.abs(from) < 0.12 ? turn : from < 0, rise: '' };
  if (side === 'back') return { clip: `${what}_back`, mirror: turn, rise: '' };
  return { clip: `${what}_side`, mirror: side === 'right', rise: '' };
}

// ------------------------------------------------------------------ guard

/** Seconds a broken guard stays open, and what the finisher is worth in ordinary blows. */
export const OPEN = { common: 2.6, boss: 3 } as const;
export const FINISH = { common: 4, boss: 3 } as const;
/** With nothing landing for this long a guard mends, at this much a second. */
export const MEND_AFTER = 2.5;
export const MEND = 0.14;

/** Share of a guard one blow takes (1 breaks it). */
export function strainOf(o: { stagger: number; mult?: number; crit?: boolean; poise: number; kind: 'melee' | 'bullet' | 'blast'; elite?: boolean; boss?: boolean }): number {
  const raw = o.stagger * (o.mult ?? 1) * (o.crit ? 1.3 : 1);
  const base = o.kind === 'melee' ? 0.1 : 0.03;
  const tough = o.boss ? 0.14 : o.elite ? 0.6 : 1;
  return (base + raw * 0.32) * (1 - 0.5 * o.poise) * tough;
}

// ------------------------------------------------------------------ timing

/** Real seconds of roll in which a blow that finds you gone counts as a perfect dodge. */
export const PERFECT = 0.26;
/** After one: how slow the foes go, for how long, and how long the answer is worth more. */
/**
 * How long the world holds when a ball finds somebody, s. The blade held for 40 to 150 ms and a gun for nothing at all
 * (30 ms if it killed), so a hit was told only by a number. A body hit from a light gun still does not hold: three in a
 * second would stutter. So would the heads a crank gun finds, at eight a second (`stream`): it holds only for a kill.
 */
export function gunHold(o: { cls: string; hits: number; head: boolean; kill: boolean; stream?: boolean }): number {
  if (!o.hits) return 0;
  const heavy = o.cls === 'coachgun' || o.cls === 'buffalo';
  return (heavy ? 0.045 : 0) + (o.head && !o.stream ? 0.035 : 0) + (o.kill ? 0.045 : 0);
}

export const REPRIEVE = { rate: 0.22, seconds: 0.9, counter: 1.6, mult: 1.5 } as const;
/** A press this long before a blow lands turns it (the white glint shows for all of it and a little more). */
export const PARRY = 0.42;
/** A press while the hands are busy is kept this long. */
export const BUFFER = 0.45;
/** Held past the swing it becomes a heavy blow: seconds to full weight, and what it is worth light and full. */
export const HEAVY = { from: 0.28, full: 0.6, most: 1.4, light: 1.5, heavy: 2.5, strike: 0.13 } as const;
export function heavyMult(held: number): number {
  return HEAVY.light + (HEAVY.heavy - HEAVY.light) * Math.min(1, held / HEAVY.full);
}
