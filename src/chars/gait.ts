// A horse's gaits as plain numbers: which hoof lands when, how long it stays
// down, how far a stride carries her. No three.js here, so the legs
// (steed.ts) and the hoofbeats (game/horse.ts) read one clock, and it is
// tested (gait.test.ts).
//
// Hooves are numbered near fore, off fore, near hind, off hind (bits 1, 2, 4,
// 8). The stride clock counts strides; a hoof touches down when the clock
// passes its offset, and the near hind lands on the whole number.

/** Speeds (m/s) across which one gait melts into the next. */
export const GAIT_BANDS = {
  walkTrot: [2.5, 3.4],
  trotCanter: [5.8, 7.2],
  canterGallop: [10, 11.8],
} as const;

export interface Gait {
  /** Touchdown of each hoof, as a fraction of the stride. */
  offs: [number, number, number, number];
  /** Fraction of the stride a hoof spends on the ground. */
  duty: number;
  /** Metres covered in one stride. */
  stride: number;
  /** How much of each gait this is: walk, trot, canter, gallop (sums to 1). */
  mix: [number, number, number, number];
}

// Each row keeps the near hind on the beat, and neighbouring rows are close,
// so a change of gait is a slide and never a skip:
//   walk    four beats, each hind followed by the fore on its own side
//   trot    two beats, the diagonal pairs together
//   canter  three beats on the near lead: off hind, the diagonal, near fore
//   gallop  four beats: off hind, near hind, off fore, near fore, then air. Timed as horses are
//           measured to: 0, 17, 30 and 50 hundredths of the stride (docs/v3/build/licences.md)
const OFFS: [number, number, number, number][] = [
  [0.25, 0.75, 0, 0.5],
  [0.5, 1.0, 0, 0.5],
  [0.25, 1.0, 0, 0.7],
  [0.33, 1.13, 0, 0.83],
];
const DUTY = [0.62, 0.44, 0.36, 0.27];
/**
 * How far before and behind its hip a planted hoof can be, metres. The body passes over it by twice
 * this and no more, so the faster she goes the shorter a hoof stays down (at a gallop, a fifth of the
 * stride, as horses do); held down longer it skated, 44 cm a stride.
 */
export const REACH = 0.5;
/** Stride length against speed, straight lines between these. */
const STRIDE: [number, number][] = [
  [0, 1.5],
  [1.9, 1.75],
  [4.6, 2.8],
  [8.6, 4.0],
  [13, 5.6],
  [15.5, 6.2],
];

const step = (a: number, b: number, x: number): number => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

/** Metres per stride at a speed. */
export function strideLength(speed: number): number {
  const s = Math.max(0, speed);
  for (let i = 1; i < STRIDE.length; i++) {
    const a = STRIDE[i - 1]!;
    const b = STRIDE[i]!;
    if (s <= b[0]) return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]);
  }
  return STRIDE[STRIDE.length - 1]![1];
}

/** The gait at a speed. Pass `out` to reuse an object. */
export function gaitAt(speed: number, out: Gait = { offs: [0, 0, 0, 0], duty: 0, stride: 0, mix: [0, 0, 0, 0] }): Gait {
  const t = step(GAIT_BANDS.walkTrot[0], GAIT_BANDS.walkTrot[1], speed);
  const c = step(GAIT_BANDS.trotCanter[0], GAIT_BANDS.trotCanter[1], speed);
  const g = step(GAIT_BANDS.canterGallop[0], GAIT_BANDS.canterGallop[1], speed);
  const mix = out.mix;
  mix[0] = 1 - t;
  mix[1] = t * (1 - c);
  mix[2] = c * (1 - g);
  mix[3] = g;
  let duty = 0;
  for (let k = 0; k < 4; k++) duty += DUTY[k]! * mix[k]!;
  for (let i = 0; i < 4; i++) {
    let o = 0;
    for (let k = 0; k < 4; k++) o += OFFS[k]![i]! * mix[k]!;
    out.offs[i] = o;
  }
  out.stride = strideLength(speed);
  out.duty = Math.min(duty, (2 * REACH) / out.stride);
  return out;
}

/**
 * Four hooves keeping time. Each has its own place in its own cycle (on the
 * ground while that is under the duty) and is drawn toward where the gait
 * wants it, a little faster or slower than the stride itself, so a change of
 * gait re-times the feet without any hoof skipping a beat or landing twice.
 */
export class Stride {
  /** Strides so far; the near hind lands on the whole numbers. */
  clock: number;
  /** Each hoof's own count of cycles. */
  readonly hoof: [number, number, number, number] = [0, 0, 0, 0];
  readonly gait: Gait = { offs: [0, 0, 0, 0], duty: 0, stride: 0, mix: [1, 0, 0, 0] };
  /** The hooves that touched down in the last step (a bit each, as numbered above). */
  struck = 0;

  constructor(clock = 0) {
    this.clock = clock;
    this.set(clock, 0);
  }

  /** Put the clock somewhere, every hoof in its place for the gait at `speed`. */
  set(clock: number, speed: number): void {
    this.clock = clock;
    gaitAt(speed, this.gait);
    for (let i = 0; i < 4; i++) this.hoof[i] = clock - this.gait.offs[i]!;
    this.struck = 0;
  }

  /** Where hoof `i` is in its cycle, 0..1. */
  cycle(i: number): number {
    const u = this.hoof[i]!;
    return u - Math.floor(u);
  }

  step(dt: number, speed: number): void {
    const g = gaitAt(speed, this.gait);
    const dc = (dt * Math.max(0, speed)) / g.stride;
    this.clock += dc;
    this.struck = 0;
    for (let i = 0; i < 4; i++) {
      const u0 = this.hoof[i]!;
      let e = this.clock - g.offs[i]! - u0;
      e -= Math.round(e);
      const u1 = u0 + dc * (1 + Math.min(0.3, Math.max(-0.3, e * 3)));
      this.hoof[i] = u1;
      if (speed >= 0.05 && Math.floor(u1) !== Math.floor(u0)) this.struck |= 1 << i;
    }
  }
}

/** How far forward out of the saddle a rider goes, 0 sitting tall .. 1 over her neck at a flat gallop. */
export function forwardSeat(speed: number): number {
  const t = Math.min(1, Math.max(0, (speed - GAIT_BANDS.trotCanter[1]) / (GAIT_BANDS.canterGallop[1] + 1 - GAIT_BANDS.trotCanter[1])));
  return t * t * (3 - 2 * t);
}
