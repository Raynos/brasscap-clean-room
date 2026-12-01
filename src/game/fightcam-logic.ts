// The fight camera, as rules. On foot with a blade out, the camera does two
// quiet things for the player: it backs off for a big foe so the whole of it
// is in the picture, and (on a phone, where the right thumb is busy on the
// buttons) it turns just enough to keep the foe from slipping out of frame.
// It never fights the thumb. No three.js, no DOM.

export const FC = {
  /** A foe within this of the frame's middle is left alone, radians. */
  dead: 0.42,
  /** Past this it is behind the shoulder and the turn hurries. */
  behind: 1.75,
  /** Turn rates, per second of the angle left over. */
  turn: 2.4,
  hurry: 4.6,
  /** Seconds after the thumb last moved the view before the camera helps again. */
  rest: 0.9,
  /** How far off a foe may be and still be "the fight", metres; bosses reach further. */
  reach: 13,
  bossReach: 30,
  /** The most the boom backs off, and the look-at point rises, metres. */
  maxBack: 4.6,
  maxUp: 1.3,
} as const;

/** Wrap to -pi..pi. */
export function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * How far to turn this frame. `off` is the foe's bearing from the middle of
 * the frame (radians, signed), `quiet` the seconds since the thumb looked.
 */
export function turnBy(off: number, quiet: number, dt: number): number {
  if (quiet < FC.rest) return 0;
  const a = Math.abs(off);
  if (a <= FC.dead) return 0;
  const over = a - FC.dead;
  const rate = a > FC.behind ? FC.hurry : FC.turn;
  return Math.sign(off) * over * Math.min(1, dt * rate);
}

/** Extra boom and lift for a foe this tall and this wide (a man is about 1.8 by 0.4). */
export function frameFor(height: number, radius: number, dist: number): { back: number; up: number } {
  const big = Math.max(0, height - 2.2) * 0.85 + Math.max(0, radius - 0.7) * 1.5;
  if (big <= 0) return { back: 0, up: 0 };
  // right on top of you it needs the most room; far off, none
  const near = Math.max(0, Math.min(1, (26 - dist) / 14));
  return { back: Math.min(FC.maxBack, big) * near, up: Math.min(FC.maxUp, big * 0.3) * near };
}

/** Lower is the better foe to frame: near ones first, bosses as if they were closer. */
export function weigh(dist: number, boss: boolean, attacking: boolean): number {
  return dist * (boss ? 0.45 : 1) * (attacking ? 0.7 : 1);
}

/**
 * Bodies keep apart: how hard (m/s) a foe of this girth shoulders the drifter
 * out when they stand `dist` from its middle. Nothing once clear of it.
 */
export function shoulder(radius: number, dist: number): number {
  const keep = radius * 0.8 + 0.3;
  if (dist >= keep) return 0;
  return Math.min(10, (keep - dist) * 12 + 0.5);
}
