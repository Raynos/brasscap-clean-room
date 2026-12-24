// How a herd runs, how it is turned, and what it does when the stampede is over. (It went at one pace, a
// walk; a shot set it fourteen metres back between two frames; and it was put away on the instant, won or
// lost: eight steers went out like a lamp in front of whoever had just turned them.) They gather way as they
// go; turned, they wheel and run back; turned for good, they walk off the way they came and stand; and not
// turned, they go on over the rim.
export interface HerdEnd {
  /** Metres along the route when it ended, and since. */
  d: number;
  /** The route's length, and how fast they were running, m/s. */
  long: number;
  speed: number;
  won: boolean;
  t: number;
  /** Metres past the end of the route to the edge itself (`rimPast`). */
  rim: number;
}

/** Seconds they mill about before they go. */
export const GATHER = 14;
const FIRST = 0.9;
const LAST = 6.6;
/** How much of the route a turn costs them, and the seconds it takes: about, back, and about again. */
export const TURNED = 0.22;
export const WHEELS = 2.6;
/** Beside the lead's shoulder: how near, m, and for how long, s, before he gives way. */
export const SHOULDER = 6.5;
export const GIVES = 1.3;

/** Seconds to wheel round, to walk before they stand, and how fast a turned herd walks. */
export const WHEEL = 1.8;
export const WALKS = 13;
export const WALK = 2.6;
/** How far the last of them is behind the lead, m, and the seconds he needs to fall out of sight. */
export const TAIL = 30;
const FALLS = 1.8;
const FALL = 14;

const ease = (u: number): number => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** How fast they go `d` metres along, m/s: a walk at first, and a run by the rim. */
export function pace(d: number, long: number): number {
  return FIRST + (LAST - FIRST) * Math.min(1, Math.max(0, d / long));
}

/** `t` seconds after they are turned at `from` metres along: where they are, and how far each is turned about (0..1). */
export function wheeled(t: number, from: number, long: number, out: { d: number; turn: number }): typeof out {
  const to = Math.max(0, from - long * TURNED);
  out.d = from + (to - from) * ease((t - 0.3) / (WHEELS - 0.6));
  out.turn = ease(t / 0.7) * (1 - ease((t - WHEELS + 0.7) / 0.7));
  return out;
}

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
  return h.won ? away > 75 : h.t > (h.rim + TAIL) / Math.max(1, h.speed) + FALLS;
}

/** How far past the end of a route the ground goes from under them. (`at`: its height so many metres on.) */
export function rimPast(at: (past: number) => number): number {
  for (let d = 0.5; d < 40; d += 0.5) if (at(d) < at(d - 0.5) - 1.5) return d - 0.5;
  return 40;
}

/** The height of one of them `past` metres beyond the edge: along its fall, or on the ground if that is higher. */
export function overRim(past: number, speed: number, edge: number, ground: number): number {
  if (past <= 0) return ground;
  const s = past / Math.max(1, speed);
  return Math.max(ground, edge - 0.5 * FALL * s * s);
}
