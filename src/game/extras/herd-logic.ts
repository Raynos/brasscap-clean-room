// What a herd does when the stampede is over. (It was put away on the instant, won or lost: eleven steers
// went out like a lamp in front of whoever had just turned them.) Turned, they wheel where they are, walk
// off the way they came and stand; not turned, they go on over the rim.
export interface HerdEnd {
  /** Metres along the route when it ended, and since. */
  d: number;
  /** The route's length, and how fast they were running, m/s. */
  long: number;
  speed: number;
  won: boolean;
  t: number;
}

/** Seconds to wheel round, to walk before they stand, and how fast a turned herd walks. */
export const WHEEL = 1.8;
export const WALKS = 13;
export const WALK = 2.6;
/** Seconds the last of them needs to be over the edge and out of sight. */
export const OVER = 4;
const FALL = 14;

const ease = (u: number): number => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** On by `dt`. How far each has turned about (0..1), and how high they bob (1 a run, 0 at a stand). */
export function herdStep(h: HerdEnd, dt: number, out: { turn: number; gait: number }): typeof out {
  h.t += dt;
  if (!h.won) {
    h.d += h.speed * dt;
    out.turn = 0;
    out.gait = 1;
    return out;
  }
  out.turn = ease(h.t / WHEEL);
  const v = WALK * ease((h.t - WHEEL * 0.6) / 1.2) * (1 - ease((h.t - WALKS + 2) / 2));
  // (they lose their way first, then turn: the run is not stopped dead)
  h.d = Math.max(0, h.d + (h.speed * 0.5 * (1 - ease(h.t / 0.9)) - v) * dt);
  out.gait = h.t < WHEEL ? 1 - 0.55 * out.turn : 0.45 * (v / WALK);
  return out;
}

/** May they be put away? A turned herd stands for as long as there is somebody to see it. */
export function herdGone(h: HerdEnd, away: number): boolean {
  return h.won ? away > 75 : h.t > OVER;
}

/** The height of one of them `past` metres beyond the end of the route: along its fall, or on the ground if that is higher. */
export function overRim(past: number, speed: number, edge: number, ground: number): number {
  if (past <= 0) return ground;
  const s = past / Math.max(1, speed);
  return Math.max(ground, edge - 0.5 * FALL * s * s);
}
