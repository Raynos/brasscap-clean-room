// Getting along on legs, as numbers: when a body slides along what it met,
// which way round it goes, what it goes over, and the line of a vault. The
// casts that feed these live in physics/stride.ts; the drifter (player.ts) and
// the mare (horse.ts) both move through that.

export const SLIDE = {
  /** A step that makes this share of its way needs no help. */
  clear: 0.985,
  /** Making this much of it, whatever he brushes, he is left to it. */
  enough: 0.7,
  /** Clear this far ahead at a step's height, metres, there is nothing to go round, only to step over. */
  ahead: 0.3,
  /** Less than this share of a step made, with nothing to go round, and he takes the step himself. */
  stuck: 0.5,
  /** Ground less upright than this (the y of its normal: 54 degrees) is not walked up. */
  steep: 0.58,
  /** Kept between the body and what it steps past, metres (a hair over the controller's own). */
  skin: 0.03,
  thin: 0.006,
  /** How far off a wall he shifts to pass a length of it that stands proud, metres. */
  hand: 0.07,
  /** How much of the way to a newly met face's normal the slide turns each frame. */
  ease: 0.35,
  /** Within this of square on, radians, a wall is a wall: no sliding off it (a way round is still taken). */
  square: (4 * Math.PI) / 180,
  /** Past this off square the way along is the only way worth taking. */
  sure: (40 * Math.PI) / 180,
  /** Off square by this the slide is at its full speed. */
  full: (26 * Math.PI) / 180,
  /** The slowest slide, and the fastest, as shares of the speed asked for. */
  least: 0.42,
  most: 0.96,
  /** Going round the near end of something. */
  round: 0.92,
  /** How far to either side to look for the end of it, metres. */
  way: 2.7,
  /** The way chosen holds this long, seconds, so it does not flicker; and how often he looks again. */
  hold: 0.45,
  look: 0.12,
  /** How fast the speed along it is taken up, m/s². */
  accel: 30,
} as const;

export const VAULT = {
  /** Met within this of square on, radians. */
  off: (55 * Math.PI) / 180,
  /** Running at it, he goes over after touching it this long, seconds. */
  touch: 0.05,
  /** Something with a way round nearer than this is gone round, metres. */
  narrow: 0.75,
  /** The widest thing gone over, metres, and the deepest drop landed in on the far side. */
  deep: 1.5,
  drop: 1.4,
  /** Lower than this is a step. */
  low: 0.44,
  /** Seconds going up: this, and this much more for each metre; then across and down at a run. */
  lift: 0.07,
  perUp: 0.13,
  across: 5.6,
} as const;

/** What a look past one side of something found. */
export interface Way {
  /** Metres sideways to a clear lane on (Infinity: none near). */
  side: number;
  /** Metres clear straight on, from there. */
  ahead: number;
}

export const goRound = (w: Way): boolean => Number.isFinite(w.side) && w.ahead > 0;

/**
 * Which side to take: +1 (toward the perpendicular (-dz, dx) of travel), -1,
 * or 0 for neither. `lean` is the way the wall itself turns him (0 square on).
 * The near end wins; the way he is turned anyway is worth a metre.
 */
export function pickWay(left: Way, right: Way, lean: -1 | 0 | 1): -1 | 0 | 1 {
  const l = goRound(left) ? left.side - (lean === 1 ? 1 : 0) : Infinity;
  const r = goRound(right) ? right.side - (lean === -1 ? 1 : 0) : Infinity;
  if (l === Infinity && r === Infinity) return lean;
  return l <= r ? 1 : -1;
}

/**
 * Speed along a wall met `off` radians off square, as a share of the speed
 * asked for. The controller alone gives sin(off): at 10 degrees, a sixth, and
 * he crawls. `withIt` is false when he goes against the way the wall turns him
 * (round a near end on the other side).
 */
export function slideGain(off: number, withIt = true): number {
  if (!withIt || off < SLIDE.square) return 0;
  const t = Math.min(1, (off - SLIDE.square) / (SLIDE.full - SLIDE.square));
  return Math.max(Math.sin(off), SLIDE.least + (SLIDE.most - SLIDE.least) * t * (2 - t));
}

/** Can a body that goes over `over` metres go over this: `up` high, `deep` through? */
export function vaultFits(up: number, deep: number, over: number): boolean {
  return up >= VAULT.low && up <= over && deep <= VAULT.deep;
}

/** How long a vault takes, up and in all, seconds: `up` metres high, `far` metres to where the feet come down. */
export function vaultTime(up: number, far: number): { rise: number; all: number } {
  const rise = VAULT.lift + VAULT.perUp * Math.max(0, up);
  return { rise, all: rise + Math.max(0.14, far / VAULT.across) };
}

/** How far along he is (0..1) `t` seconds in: up first, close against it, then over. */
export function vaultX(t: number, rise: number, all: number, on: number): number {
  if (t >= all) return 1;
  if (t < rise) return on * (t / rise);
  return on + (1 - on) * ((t - rise) / (all - rise));
}

/**
 * The feet's height `t` seconds in: up to clear the near edge, level across
 * the top, down to the far side. `on` and `off` are how far along (0..1) the
 * top begins and ends, `clear` the hand's breadth kept over it.
 */
export function vaultY(t: number, rise: number, all: number, y0: number, y1: number, top: number, on: number, off: number, clear = 0.06): number {
  const hi = top + clear;
  if (t < rise) return y0 + (hi - y0) * Math.sin((Math.max(0, t) / rise) * (Math.PI / 2));
  const u = vaultX(t, rise, all, on);
  if (off >= 1) {
    const v = (u - on) / Math.max(1e-3, 1 - on);
    return hi + (y1 - hi) * v * v;
  }
  if (u <= off) return hi;
  const v = (u - off) / (1 - off);
  return hi + (y1 - hi) * v * v;
}

// ---- the first step-round, for things under 1.3 m wide: horse.ts still uses it until she moves over to physics/stride.ts

/** What a body found looking past one side of what stopped it. */
export interface SideRoom {
  /** Metres clear sideways from where it stands (up to `lateral`). */
  side: number;
  /** Metres clear straight on, from that side-stepped spot (up to `ahead`). */
  ahead: number;
}

export const ROUND = {
  /** How far to the side to look for a way round, and how much of it must be clear. */
  lateral: 0.8,
  sideNeed: 0.65,
  /** How far on, from the side-stepped spot, must be clear for the way round to count. */
  ahead: 1.2,
  aheadNeed: 1.0,
  /** Below this share of the wanted step actually made, the body counts as stopped. */
  stopped: 0.45,
} as const;

/**
 * +1 (toward the perpendicular (-dz, dx) of travel), -1 (the other way),
 * or 0 when neither side is open: a wall, not something to go round.
 * `lean` (-1..1) breaks a tie toward the side chosen a moment ago, so the choice does not flicker.
 */
export function pickSide(left: SideRoom, right: SideRoom, lean = 0): -1 | 0 | 1 {
  const open = (r: SideRoom) => r.side >= ROUND.sideNeed && r.ahead >= ROUND.aheadNeed;
  const l = open(left);
  const r = open(right);
  if (l && !r) return 1;
  if (r && !l) return -1;
  if (!l && !r) return 0;
  if (lean > 0.05) return 1;
  if (lean < -0.05) return -1;
  // both open, square on: the side with more room
  return left.ahead + left.side >= right.ahead + right.side ? 1 : -1;
}

/**
 * The step to take instead: mostly sideways round the obstacle, still a little
 * forward, at the speed that was wanted. (dx, dz) is the unit direction of travel.
 */
export function roundStep(dx: number, dz: number, side: -1 | 1, len: number): { x: number; z: number } {
  const px = -dz * side;
  const pz = dx * side;
  const x = dx * 0.35 + px * 0.94;
  const z = dz * 0.35 + pz * 0.94;
  const l = Math.hypot(x, z) || 1;
  return { x: (x / l) * len, z: (z / l) * len };
}
