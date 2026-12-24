// Lariat Lou's burning ring in numbers. No three.js, no DOM.

export const LOU_AT = { ring: 0.6, pull: 0.32, last: 0.05 } as const;

export const RING = {
  /** How wide he rides it, how wide it burns down to, and the seconds that takes, m and s. */
  r: 13, least: 9.5, shuts: 60,
  /** How fast he rides it with the log behind him, m/s, and how far behind the log is, radians of the ring. */
  pace: 15, behind: 0.42,
  /** How near the fire burns, m either side; how many tongues it has. */
  wide: 0.9, tongues: 120,
} as const;

/**
 * And then he has them: over the fire he goes, and from the far side of it he throws, and pulls (lou-ring.ts). `n` times, with
 * the ring shut in to `r` each time; `rest` s between, `whirl` s of the loop over his head, `fly` s of it in the air (a roll
 * then, and it closes on nothing). `pull` is what it takes them toward the fire at, m/s, whatever they do with their legs.
 * Three ways out of it: `rolls` rolls, `hurt` of his health, or the fire, that burns the rope through and them a little.
 * It lasts no longer than `most` s. He sits `out` m beyond the fire and goes round it at `pace` m/s. `gives` is what can be had off him each time.
 */
export const PULL = { n: 3, r: [9.5, 8, 6.5], rest: 2.2, whirl: 1.1, fly: 0.45, pull: 4.6, rolls: 2, hurt: 0.03, most: 7, out: 4.2, pace: 2.6, gives: 0.03, turn: 2.6 } as const;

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
