// The lariat's rules: how long a throw takes, what a loop prefers to catch,
// and where a hauled climber goes. No three.js, no DOM.

export const ROPE = {
  /** Whirl before the cast, seconds. */
  whirl: 0.26,
  /** Loop speed through the air, m/s. */
  speed: 34,
  /** Cast time limits, seconds. */
  flyMin: 0.16,
  flyMax: 0.62,
  /** Seconds between throws. */
  cooldown: 1.5,
  /** Hauling up a rope, m/s. */
  haul: 15,
  /** Letting yourself down one, m/s. */
  drop: 13,
  /** How far a roped man is dragged, m/s at the snap. */
  pull: 13,
  /** Seconds a roped man stays down. */
  down: 1.7,
  /** Throw a loop over a snag from within this of its foot (m, flat). */
  footReach: 8,
  /** Or rope down from within this of its top. */
  topReach: 3.5,
  /** A miss goes this far. */
  miss: 11,
} as const;

/** Seconds the loop is in the air over `dist` metres. */
export function flyTime(dist: number): number {
  return Math.min(ROPE.flyMax, Math.max(ROPE.flyMin, dist / ROPE.speed));
}

/** Smallest angle between two headings, radians (0..PI). */
export function angleBetween(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

export interface Candidate<T> {
  what: T;
  /** Flat distance from the thrower, m. */
  dist: number;
  /** Heading from the thrower to it. */
  heading: number;
}

/**
 * The one the loop goes for: within reach and inside the cone, the nearest
 * to the middle of the view wins, with distance breaking near ties.
 */
export function choose<T>(list: Candidate<T>[], facing: number, reach: number, cone: number): Candidate<T> | null {
  let best: Candidate<T> | null = null;
  let score = Infinity;
  for (const c of list) {
    if (c.dist > reach) continue;
    const ang = angleBetween(c.heading, facing);
    // right on top of it, the heading means nothing
    if (c.dist > 1.5 && ang > cone) continue;
    const s = c.dist * (1 + ang * 1.5);
    if (s < score) {
      score = s;
      best = c;
    }
  }
  return best;
}

type V = readonly [number, number, number];

/**
 * A point on the way up a rope: out from the wall first, then in under the
 * lip (a quadratic curve whose middle is over the start, so the climber
 * stays clear of the talus at the foot of the face).
 */
export function haulPoint(from: V, lip: V, u: number, out: [number, number, number]): [number, number, number] {
  const mx = from[0] + (lip[0] - from[0]) * 0.25;
  const my = lip[1] - 1.5;
  const mz = from[2] + (lip[2] - from[2]) * 0.25;
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const c = u * u;
  out[0] = a * from[0] + b * mx + c * lip[0];
  out[1] = a * from[1] + b * my + c * lip[1];
  out[2] = a * from[2] + b * mz + c * lip[2];
  return out;
}

/** Ease for a haul: off the ground quick, slowing under the lip. */
export function haulEase(u: number): number {
  const t = Math.min(1, Math.max(0, u));
  return 1 - (1 - t) * (1 - t) * (1 - 0.35 * t);
}

/** Sag of a rope at `u` along it (0..1), metres down, for a slack of 0 (taut) to 1. */
export function sag(u: number, dist: number, slack: number): number {
  return Math.sin(u * Math.PI) * dist * 0.11 * slack;
}

/** The ring's middle line, as a part of its sheet's width; and the most of the picture's width it may take. */
const RING = 0.78;
const MOST = 0.2;

/**
 * How wide the ring on what a throw would catch is drawn, m, `d` metres off
 * where the picture is `across` metres wide. (At two metres it was half a
 * phone's width, thicker than the arm of the foe behind it.)
 */
export function markSize(kind: string, d: number, across: number): number {
  const size = (kind === 'mob' ? 1.5 : kind === 'anchor' ? 2.2 : 1.1) * Math.max(1, d / 14);
  return Math.min(size, (across * MOST) / RING);
}
