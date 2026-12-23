// The Queen's six moves in the open, as shapes: docs/v3/art/bosses/queen-six.jpg.
// Each is known from its outline alone, a second or more before it lands:
//
//   spit    her head low and level, one drop at her lips
//   slam    a high arch, folded over, her snout straight down
//   sweep   no head at all: her tail drawn back in a low hook
//   coil    an open loop round one car, before it closes
//   breath  on the roofs at the end of the car, her throat blown round, wide open
//   below   her snout straight up beside the car, out of the ground
//
// A shape is a curve through a few points, laid out from the mark on the roof
// by the line: `a` metres along the train (to the side she works from), `h` up
// from the roof, `o` out toward her side. The first point is the hinge of her
// jaw, or for the two done with her tail the tip of it. Pure but for vectors.
//
// What a new body has to keep (game/mobs/queen-foe.ts and game/queen.ts use it
// all, and nothing else of her):
//
//   bones   `queen-skull` (0, the hinge of her jaw, nose +z, back +y), then
//           `queen-spine-1` .. `queen-spine-27` (the tip of her tail), 2.25 m
//           apart and none the child of another; `queen-jaw`, the skull's child
//   points  QUEEN_SIZE: `bite` (her biting teeth), `mouth` (its middle, where
//           silver and breath come from), `tooth`, `chin`, `shut`
//   pose    QueenPose. The move is `move`, one of the six names below, or null
//           (watching, or biting with `snap`). The stage is `warn` 0..1 while
//           it is only a warning, then `act` 0..1, the blow; `into` is how
//           much of her is in the shape, `dip` how much of her tail is still
//           under the ground, `jaw` the lower jaw's angle
//   flash   the material's `uFlash`, 0..1
//
// Her throat is bones 1 to 5: they are scaled across, not along, to swell. She
// has no plates of her own that can be hurt; `plateSpots` are brass on the cars.
import * as T from 'three';
import { count, pitch } from './queenShell';

export type QueenMove = 'spit' | 'slam' | 'sweep' | 'coil' | 'breath' | 'below';
export const QUEEN_MOVES: readonly QueenMove[] = ['spit', 'slam', 'sweep', 'coil', 'breath', 'below'];
/** Done with her tail, her head under the ground. */
export const BY_TAIL: ReadonlySet<QueenMove> = new Set<QueenMove>(['sweep', 'coil']);

type P3 = readonly [a: number, h: number, o: number];
export interface Shape {
  pts: P3[];
  /** Which way her nose points, (a, h, o); not for the tail's. */
  nose: P3;
  /** Which way her back is at the first point (for the coil, where she comes out of the ground); it is carried along her from there, so she never twists. */
  back: P3;
  /** How much bigger round her throat is. */
  swell: number;
}

const { sin, cos, PI, min, max, hypot } = Math;
const smooth = (a: number, b: number, t: number): number => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;

/** Where the tail swings from, out from the line, and how long it is from there to the tip, m. */
export const TAIL = { root: 16, long: 17.6, back: 1.12, low: 0.55 } as const;
/** The loop round a car: open, and closed on it, m from the middle of the car to the middle of her; and how far toward the far end of the car it is, so whoever is on it sees the whole of it. */
export const LOOP = { open: 8, shut: 4.3, middle: -2.1, wide: 2.4, end: 0.9, turn: 1.58 * Math.PI } as const;

/** The angle of the tail off square to the train, `act` of the way through its swing (+ on the side it was drawn back to). */
export const tailAngle = (act: number): number => mix(TAIL.back, -TAIL.back, act);

/**
 * `warn` 0..1: how far through the warning; `act` 0..1: the blow itself;
 * `half`: half the length of the car, for what is done to a whole one.
 */
export function shapeOf(move: QueenMove, warn: number, act: number, half = 6): Shape {
  const breathe = 0.25 * sin(warn * 9);
  switch (move) {
    case 'spit': {
      // (a little recoil as it leaves her)
      const back = 1.6 * sin(min(1, act) * PI);
      return { pts: [[6 + back * 0.4, 1.7 + breathe * 0.4, 12 + back], [9.5, 2.6, 14.6], [15, 3.4, 16.4], [20.5, 1.6, 17.6], [23, -5, 18.4], [23.5, -22, 19]], nose: [-0.62, -0.08, -0.78], back: [0, 1, 0], swell: 1 };
    }
    case 'slam':
      // (out over her own side, where they are looking, not over their heads)
      return { pts: [[-1.5, 9.6 + breathe, 10.5], [-1, 14.4, 11], [2.6, 18.2, 11.8], [7.6, 17.4, 13], [11, 11, 14.4], [12, 2, 15.6], [12.2, -24, 16]], nose: [-0.12, -1, -0.1], back: [-1, 0.1, -0.15], swell: 1 };
    case 'sweep': {
      // from the root of it, square across the roofs in the middle of the swing. Drawn back, the tip curls up over
      const q = tailAngle(act) + 0.05 * breathe;
      const curl = smooth(0, 0.45, warn) * (1 - smooth(0, 0.38, act));
      const lag = 0.24 * sin(act * PI);
      const at = (r: number, h: number, late = 0): P3 => [r * sin(q + late), h, TAIL.root - r * cos(q + late)];
      const L = TAIL.long;
      return { pts: [at(L - 2.6 * curl, TAIL.low + 5.2 * curl, lag), at(L - 3.6 * curl * 0.4, TAIL.low + 2.4 * curl, lag * 0.8), at(L * 0.66, TAIL.low + 0.5, lag * 0.4), at(L * 0.36, 0.6), at(1.5, -3.2), [0, -9, TAIL.root + 0.6], [0, -40, TAIL.root + 1]], nose: [0, 1, 0], back: [0, 1, 0.01], swell: 1 };
    }
    case 'coil': {
      // a loop that stands open, and closes (she threads herself round it, tip first: `slip`)
      const r = mix(LOOP.open + 0.1 * breathe, LOOP.shut, act);
      const w = mix(LOOP.wide, 2, act);
      const pts: P3[] = [];
      const N = 13;
      for (let i = 0; i <= N; i++) {
        // from the tip, beside the car on her own side: behind it she goes down and under the car, up
        // the far side and over the top, and so down to the ground on her own side again
        const q = 0.5 + (i / N - 1) * LOOP.turn;
        pts.push([half * LOOP.end + mix(-w, w, i / N), LOOP.middle + r * cos(q), r * sin(q)]);
      }
      const e = pts[N]!;
      pts.push([e[0] + 0.8, e[1] - 0.6, e[2] + 3.4], [e[0] + 1.6, -6, 11.4], [e[0] + 2, -14, 13.4], [e[0] + 2, -60, 15]);
      return { pts, nose: [0, 1, 0], back: [0, 0, 1], swell: 1 };
    }
    case 'breath': {
      const e = half + 6.4;
      const full = 1 + 0.95 * smooth(0.1, 0.75, warn) * (1 - 0.75 * act);
      return { pts: [[e, 2.7 + breathe * 0.5, 0], [e + 3.4, 4.1, 0.5], [e + 7.6, 5, 3.4], [e + 11, 2.6, 8], [e + 12.4, -4, 12.6], [e + 12.6, -24, 14.6]], nose: [-1, -0.03, 0], back: [0, 1, 0], swell: full };
    }
    case 'below': {
      const go = act * act;
      const up = mix(mix(-13, -4.2, smooth(0, 0.5, warn)) + breathe * 2, 2.2, go);
      const o = mix(9, 5.4, go);
      return { pts: [[0, up, o], [0.3, up - 7, o + 0.6], [0.2, up - 16, o + 1.4], [0, up - 70, o + 2]], nose: [0, 1, mix(-0.04, -0.3, go)], back: [0, 0, 1], swell: 1 };
    }
  }
}

const _p = Array.from({ length: 16 }, () => new T.Vector3());
const _curve = new T.CatmullRomCurve3([], false, 'centripetal');

/**
 * Her 28 joints along a shape, a bone's length apart, in (a, h, o): from the
 * hinge of her jaw back, or from the tip of her tail forward to her skull.
 * `slip`: she is that many metres short of the front of it yet, still coming along the curve.
 */
export function jointsOf(s: Shape, byTail: boolean, out: T.Vector3[], slip = 0): void {
  const n = s.pts.length;
  while (_p.length < n) _p.push(new T.Vector3());
  _curve.points = _p.slice(0, n);
  s.pts.forEach((p, i) => _p[i]!.set(p[0], p[1], p[2]));
  // walked in short steps: the next joint is where the chord from the last one is a bone long
  const STEPS = 320;
  const last = _p[n - 1]!;
  const from = byTail ? count - 1 : 0;
  const dir = byTail ? -1 : 1;
  const q = new T.Vector3();
  const first = out[from]!.copy(_p[0]!);
  let j = 1;
  let i = 1;
  for (let left = slip; left > 0 && i <= STEPS; i++) {
    _curve.getPoint(i / STEPS, q);
    const d = q.distanceTo(first);
    if (d > left) {
      first.lerp(q, left / d);
      break;
    }
    left -= d;
    first.copy(q);
  }
  for (; i <= STEPS && j < count; i++) {
    _curve.getPoint(i / STEPS, q);
    const prev = out[from + dir * (j - 1)]!;
    let d = q.distanceTo(prev);
    while (d >= pitch && j < count) {
      const b = out[from + dir * j]!;
      b.copy(out[from + dir * (j - 1)]!).lerp(q, pitch / d);
      j++;
      d = q.distanceTo(b);
    }
  }
  // (what is left of her goes on down)
  for (; j < count; j++) {
    const prev = out[from + dir * (j - 1)]!;
    out[from + dir * j]!.set(mix(prev.x, last.x, 0.2), prev.y - pitch, mix(prev.z, last.z, 0.2));
  }
}

/** Does the tail, `act` of the way through its swing, cross somebody `a` metres along from the middle of it between `was` and now? */
export function tailCrosses(a: number, o: number, was: number, act: number): boolean {
  const reach = TAIL.root - o;
  if (hypot(a, reach) > TAIL.long + 0.6) return false;
  const at = Math.atan2(a, reach);
  return at <= tailAngle(was) && at > tailAngle(act);
}

export const swellAt = (i: number, swell: number): number => 1 + (swell - 1) * max(0, 1 - Math.abs(i - 2.4) / 2.9);
