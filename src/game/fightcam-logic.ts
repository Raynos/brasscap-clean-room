// The fight camera, as rules. On foot with a blade out, the camera does two
// quiet things for the player: it backs off for a big foe so the whole of it
// is in the picture, and it turns just enough to keep the foe from slipping
// out of frame: soon on a phone, where the right thumb is busy on the buttons,
// later and less with a mouse. It never fights the hand. No three.js, no DOM.

export const FC = {
  /** A foe within this of the frame's middle is left alone, radians. */
  dead: 0.42,
  /** Past this it is behind the shoulder and the turn hurries. */
  behind: 1.75,
  /** Turn rates, per second of the angle left over. */
  turn: 3.2,
  hurry: 7,
  /** Seconds after the thumb last moved the view before the camera helps again. */
  rest: 0.9,
  /** How far off a foe may be and still be "the fight", metres; bosses reach further. */
  reach: 13,
  bossReach: 30,
  /** The most the boom backs off, and the look-at point rises, metres. */
  maxBack: 4.6,
  maxUp: 1.3,
} as const;

/**
 * With a mouse the hand is free to turn the view, so it is left alone for longer, and turned only for a foe about to
 * leave the picture (a desktop's half is 0.74 across). Without it a vulture gone behind the lens stayed there: 105 of
 * the 109 looks without the foe in four of the Judge's fights.
 */
export const MOUSE = { rest: 1.2, dead: 0.6 } as const;

/** Wrap to -pi..pi. */
export function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * How far to turn this frame. `off` is the foe's bearing from the middle of
 * the frame (radians, signed), `quiet` the seconds since the thumb looked.
 */
export function turnBy(off: number, quiet: number, dt: number, mouse = false): number {
  const rest = mouse ? MOUSE.rest : FC.rest;
  const dead = mouse ? MOUSE.dead : FC.dead;
  if (quiet < rest) return 0;
  const a = Math.abs(off);
  if (a <= dead) return 0;
  const over = a - dead;
  const rate = a > FC.behind ? FC.hurry : FC.turn;
  return Math.sign(off) * over * Math.min(1, dt * rate);
}

/** Walked away from: further round than this from the way the stick points, radians. */
const AWAY = 1.2;
/** With a mouse to look with, or on a train, where the way is one way, the way held is theirs: only a foe about ahead of it turns the view. */
export const HELD = 0.6;
/**
 * Are they going away from the foe, or past him? Then the view is let be. The way the view looks is the way they
 * walk: turned to the coyote at their heels, somebody who only held W ran in a ring round it, and never got away.
 * `x`, `y`: the stick (x to the right). `off`: the foe's bearing from the middle of the picture.
 */
export function leaving(x: number, y: number, off: number, away: number = AWAY): boolean {
  return Math.hypot(x, y) > 0.3 && Math.abs(wrap(off - Math.atan2(-x, y))) > away;
}

/**
 * On another floor than his: `up` metres above or under him and `d` away. Up on a boxcar's roof, the man left down on the
 * flatcar is no fight, and in a new game's first seconds the view went half round to him, so that forward led back to the
 * tail. (A slope is no floor: it rises with the way there.)
 */
export function otherFloor(up: number, d: number): boolean {
  return Math.abs(up) > Math.max(1.9, d * 0.8);
}

/** The same on a train, where a car's roof is a floor however far along it he stands. */
export const ROOF = 1.6;
/** And one further off than this on a train is on a car of his own, and no fight till he comes or strikes. */
export const CAR = 6;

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
