// Fair fights, as numbers. Pure, so the rules are tested without a world.
//
//  - Nothing hurts the drifter that was not announced at least WARN seconds
//    before (`fairAttack` stretches a wind-up that is too short).
//  - One blow at a time: every attack books the moments it will land, and the
//    next may not start until it would land REST seconds after them
//    (`BlowClock`). A drifter who stands still takes under 40 blows a minute
//    however many foes stand round.
//  - At levels 1 to 3 one foe attacks at a time (`attackersFor`).
//  - A wyrm comes up only where there is room, always behind a full WARN of
//    warning (`clearSpot`).
import { ATTACKERS, landsIn } from './slots-logic';
import type { Attack, Hazard } from './types';

/** Seconds between the first sign of an attack and its first harm. */
export const WARN = 1.0;
/** Seconds of rest the drifter is owed for each blow booked. */
export const REST = 1.6;
/** ... and at levels 1 to 3. */
export const REST_NEW = 2.2;
/** Up to this level the drifter is learning. */
export const NEW_LEVEL = 3;
/** The wink on the weapon comes this long before the blow lands (the parry's cue). */
export const GLINT = 0.5;

/**
 * Seconds from the start of an attack to the first moment it could do harm. A
 * stoop and a gob of spit cross no ground at all to somebody close by, so
 * their flight is not counted as warning (a bat overhead was on them in 0.03 s).
 */
export function warningOf(a: Attack): number {
  return a.kind === 'swoop' || a.kind === 'spit' ? a.windup : landsIn(a, 0);
}

/** The same attack with its wind-up stretched so the warning is a full WARN. */
export function fairAttack(a: Attack): Attack {
  const short = WARN - warningOf(a);
  if (short <= 1e-6) return a;
  return { ...a, windup: a.windup + short };
}

/** How many blows an attack can land on somebody who does not move. */
export function blowsOf(a: Attack): number {
  return a.kind === 'shot' ? a.shots : 1;
}

/** Seconds between an attack's first blow and its last. */
export function spanOf(a: Attack): number {
  return a.kind === 'shot' ? (a.shots - 1) * a.interval : 0;
}

export function restFor(level: number): number {
  return level <= NEW_LEVEL ? REST_NEW : REST;
}

/** Attackers allowed on a drifter of this level at once. */
export function attackersFor(level: number): number {
  return level <= NEW_LEVEL ? 1 : ATTACKERS;
}

/**
 * When the drifter may next be hit. Each attack is asked for before it
 * starts and booked when it does; its blows are then spread over the time
 * they are owed, so a burst of three is followed by three rests.
 */
export class BlowClock {
  /** No blow may land before this time. */
  free = -Infinity;
  rest = REST;

  /** May an attack that starts now land its first blow when it says? */
  open(now: number, a: Attack): boolean {
    return now + warningOf(a) >= this.free - 1e-6;
  }

  book(now: number, a: Attack): void {
    this.owe(now + warningOf(a), blowsOf(a));
  }

  /** A hazard set where the drifter stands: it counts as the blow it is. */
  bookHazard(now: number, h: Hazard): void {
    this.owe(now + h.delay, 1 + Math.floor((h.linger ?? 0) / HAZARD_TICK));
  }

  /** `n` blows from time `at` on. */
  owe(at: number, n: number): void {
    this.free = Math.max(this.free, at + n * this.rest);
  }

  /** An attack called off before it landed gives its time back. */
  cancel(now: number): void {
    this.free = Math.min(this.free, now + this.rest);
  }
}

/** Seconds between two hurts from something that lingers (steam). */
export const HAZARD_TICK = 1.0;

// ------------------------------------------------------------------ where a wyrm comes up

/**
 * May this be begun from where the lens has it (its place in the picture, -1 .. 1
 * across and up, z under 1 in front)? A dive is all the warning there is of a
 * bird, and 8 in 11 began behind the drifter or over the top of the picture: it
 * waits until it has wheeled round into it, clear of the bars along the top.
 * Anyone else has only to be in front and between the sides (a big one close to
 * goes out over the top); a mark painted on the ground is its own warning.
 */
export function inSight(a: Attack, at: { x: number; y: number; z: number }): boolean {
  if (a.kind === 'erupt' || a.kind === 'deck' || (a.kind === 'aoe' && a.at !== 'self')) return true;
  const ahead = at.z < 1 && at.z > -1;
  if (a.kind === 'swoop') return ahead && Math.abs(at.x) < 0.9 && at.y < 0.6 && at.y > -0.9;
  return ahead && Math.abs(at.x) < 1;
}

/** Out of the picture a foe on the ground holds its blow this long, s: time to turn and look. Then it may (the arrow at the edge says who). */
export const LOOK = 2.5;

/** How long each foe has wanted to strike from where it could not be seen. */
export class Unseen {
  private readonly since = new Map<number, { from: number; last: number }>();

  /** May foe `id` begin `a` now, seen or not? */
  may(id: number, a: Attack, seen: boolean, now: number): boolean {
    if (seen) {
      this.since.delete(id);
      return true;
    }
    if (a.kind === 'swoop') return false;
    const w = this.since.get(id);
    // (one that gave up asking for a while begins again)
    if (!w || now - w.last > 1.5) {
      this.since.set(id, { from: now, last: now });
      return false;
    }
    w.last = now;
    return now - w.from >= LOOK;
  }

  /** It has begun, or is gone. */
  done(id: number): void {
    this.since.delete(id);
  }
}

/** Metres of clear ground round the place a wyrm surfaces. */
export const CLEAR = 2;
/** How far from the drifter it may choose to come up. */
export const RISE_REACH = 4;

/**
 * The nearest point to (x, z) that `ok` accepts: the point itself, then rings
 * out to `reach`. Null if there is none. The rings start on the side `from`
 * (radians) is on, so a wyrm comes up on its own side of the drifter.
 */
export function clearSpot(x: number, z: number, reach: number, from: number, ok: (x: number, z: number) => boolean, step = 0.5): { x: number; z: number } | null {
  if (ok(x, z)) return { x, z };
  for (let r = step; r <= reach + 1e-6; r += step) {
    const n = Math.max(8, Math.round((Math.PI * 2 * r) / (step * 1.4)));
    for (let i = 0; i < n; i++) {
      // out from `from`, turn about: 0, +1, -1, +2, -2 ...
      const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
      const a = from + (k / n) * Math.PI * 2;
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      if (ok(px, pz)) return { x: px, z: pz };
    }
  }
  return null;
}

/** Seconds between a flyer's looks at what is in front of it. */
export const FEEL_EVERY = 0.2;
/** Metres over the drifter a flyer in a fight may be, and over whatever is under itself it must be. */
export const FLY_OVER = 5;
export const FLY_CLEAR = 1.2;

/** How high a flyer in a fight holds: measured from the drifter's ground, not from the top of the butte it happens to be over. */
export function flyHeight(own: number, theirs: number, alt: number): number {
  return Math.max(own + FLY_CLEAR, theirs + Math.min(alt, FLY_OVER));
}

/** Metres up or down a blade reaches between two of a man's size; past BIG metres tall, its own height and a bit. */
export const BLADE_UP = 1.6;
const BIG = 3;

/** Can a blade cross this much height (feet to feet)? The same both ways: who cannot be struck cannot strike. */
export function bladeReaches(dy: number, one: number, other = 1.8): boolean {
  const tall = Math.max(one, other);
  return Math.abs(dy) <= (tall > BIG ? tall + 0.8 : BLADE_UP);
}

/** Seconds one on a roof stands over a drifter it cannot reach before it jumps down, and how near they must be. */
export const DROP_AFTER = 1.2;
export const DROP_NEAR = 7;
