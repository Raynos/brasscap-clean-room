// Lariat Lou's burning ring in numbers. No three.js, no DOM.

export const LOU_AT = { ring: 0.6, pass: 0.52, pull: 0.3, last: 0.05 } as const;

/**
 * Where he is in it: riding and roping, two of them once he has been thrown; shut in the ring; coming through the fire at them;
 * the ring again; over the fire with a rope on them; through the fire again, quicker; and what is left of him. Each is
 * played, however hard they hit: `keeps` says what he cannot be brought under till it has been.
 */
export const LOU = { free: 0, ring: 1, pass: 2, shut: 3, pull: 4, again: 5, spent: 6 } as const;

/** Through the fire: `n` times, `rest` s out of sight going round, then the fire sinks where he is coming for `warn` s, and he is over it, and across, at `speed` m/s. */
export const PASS = { n: [5, 5], rest: [1.8, 1.1], warn: [1.15, 0.95], speed: 15, wide: 1.45, mult: 1.1, gives: [0.07, 0.07], round: 11, hands: 24 } as const;

/** Come to a step sooner than this, s after it began, and there is more of it: `MORE` passes, or one more pull. (So a strong drifter has no shorter a fight of it.) */
export const PAR: Record<number, number> = { [LOU.pass]: 80, [LOU.pull]: 125, [LOU.again]: 160 };
export const MORE = { pass: 3, pull: 1 } as const;

/** The share of his health he cannot be brought under at step `s`, `u` (0 to 1) of the way through the passes or the pulls of it. */
export function keeps(s: number, u: number): number {
  const [a, b] = [LOU_AT.pass - PASS.gives[0], LOU_AT.pull - PULL.gives];
  if (s === LOU.free) return LOU_AT.ring;
  if (s === LOU.ring) return LOU_AT.pass;
  if (s === LOU.pass) return LOU_AT.pass + (a - LOU_AT.pass) * u;
  if (s === LOU.shut) return LOU_AT.pull;
  if (s === LOU.pull) return LOU_AT.pull + (b - LOU_AT.pull) * u;
  if (s === LOU.again) return b - PASS.gives[1] * u;
  return 0;
}

export const RING = {
  /** How wide he rides it, how wide it burns down to, and the seconds that takes, m and s. */
  r: 11, least: 8, shuts: 24,
  /** What it runs in at once he has had all he can have in it, m/s: it is always shut before he comes through it. */
  rush: 1.7,
  /** How fast he rides it with the log behind him, m/s, and how far behind the log is, radians of the ring. */
  pace: 14, behind: 0.46,
  /** How near the fire burns, m either side; how many tongues it has. */
  wide: 0.9, tongues: 96,
} as const;

/**
 * And then he has them: over the fire he goes, and from the far side of it he throws, and pulls (lou-ring.ts). `n` times, with
 * the ring shut in to `r` each time; `rest` s between, `whirl` s of the loop over his head, `fly` s of it in the air (a roll
 * then, and it closes on nothing). `pull` is what it takes them toward the fire at, m/s, whatever they do with their legs.
 * Three ways out of it: `rolls` rolls, `hurt` of his health, or the fire, that burns the rope through and them a little.
 * It lasts no longer than `most` s. He sits `out` m beyond the fire and goes round it at `pace` m/s. `gives` is what can be had off him in all of them.
 */
export const PULL = { n: 3, r: [8.5, 7.3, 6.2], rest: 2.2, whirl: 1.1, fly: 0.45, pull: 4.6, rolls: 2, hurt: 0.012, most: 7, out: 4.2, pace: 2.6, gives: 0.045, turn: 2 } as const;

/** Shut in with them he strays if he is `far` m beyond the fire, or `low` m above or below it, for `wait` s; and he comes in again if nobody has hit him for `idle` s. */
export const STRAY = { far: 7, low: 3.5, wait: 2.5, idle: 14 } as const;

/** How long it has burnt at that place, s, while he still rides round with the log. */
export function stood(dx: number, dz: number, lit: number, from: number, way: 1 | -1): number {
  const a = (Math.atan2(dx, dz) - from) * way;
  return Math.max(0, ((lit - (((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2))) * RING.r) / RING.pace);
}

/** Seconds he takes to close it. */
export const CLOSES = (Math.PI * 2 * RING.r) / RING.pace;

/** How far round the ring has burnt, `t` seconds after he set off with the log, radians. */
export const burnt = (t: number): number => Math.max(0, Math.min(Math.PI * 2, (t * RING.pace) / RING.r - RING.behind));

/** How wide the ring is `t` seconds after it closed. */
export const width = (t: number): number => RING.r - (RING.r - RING.least) * Math.min(1, Math.max(0, t) / RING.shuts);

/** Is somebody `dx, dz` from the middle in the part that burns? `from`: where he set off, radians; `way`: 1 or -1 round. */
export function inRing(dx: number, dz: number, r: number, lit: number, from: number, way: 1 | -1): boolean {
  if (Math.abs(Math.hypot(dx, dz) - r) > RING.wide) return false;
  const a = (Math.atan2(dx, dz) - from) * way;
  const u = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return u <= lit;
}
