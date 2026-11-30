// The authored shape of Brasscap Mesa. Pure data + pure functions: imported by
// the offline bake (node) and by the runtime, so no three.js / DOM in here.
//
// Coordinates: x = east, z = south, y = up. The zone is the cube
// [0,500]^3. Mesa tops sit at y ~ 250, the canyon floor at y ~ 18, the river
// at y ~ 8, the high rim and spires climb to ~490.

import { Path, sampleSpline, type P3 } from './spline';

export const ZONE = 500;
export const MESA_Y = 250;
export const BENCH_Y = 123;
export const FLOOR_Y = 18;
export const RIVER_Y = 8.2; // water surface
export const RAIL_Y = 20.6; // top of rail on the open floor

/** Visual-only terrain continues this far outside the cube. */
export const APRON = 110;

// ---------------------------------------------------------------- canyons

export interface CanyonDef {
  name: string;
  /** [x, z, halfWidthAtRim, floorY, benchLeft, benchRight] */
  ctrl: number[][];
}

export const CANYONS: CanyonDef[] = [
  {
    name: 'main',
    ctrl: [
      [700, 108, 72, 18, 0, 0],
      [600, 118, 72, 18, 0, 0],
      [500, 130, 72, 18, 0, 16],
      [410, 150, 74, 18, 20, 0],
      [345, 195, 76, 18, 0, 0],
      [310, 250, 80, 18, 0, 0],
      [265, 300, 76, 18, 0, 0],
      [195, 330, 74, 18, 30, 0],
      [115, 340, 74, 18, 34, 0],
      [45, 385, 72, 18, 0, 14],
      [-60, 432, 72, 18, 0, 0],
      [-180, 470, 72, 18, 0, 0],
    ],
  },
  {
    // Stagecoach Draw: the hanging side canyon the coach road climbs.
    name: 'draw',
    ctrl: [
      [236, 226, 34, 123, 0, 0],
      [178, 190, 30, 150, 0, 0],
      [118, 152, 28, 186, 0, 0],
      [62, 102, 26, 220, 0, 0],
      [12, 46, 22, 240, 0, 0],
      [-50, -20, 18, 247, 0, 0],
      [-120, -90, 16, 249, 0, 0],
    ],
  },
  {
    // Rattlesnake Gulch.
    name: 'gulch',
    ctrl: [
      [348, 322, 32, 123, 0, 0],
      [394, 380, 28, 150, 0, 0],
      [442, 440, 26, 190, 0, 0],
      [500, 502, 24, 226, 0, 0],
      [560, 566, 20, 244, 0, 0],
      [640, 640, 16, 249, 0, 0],
    ],
  },
];

/** Round basins that widen the canyon (smooth-unioned with the canyon field). */
export const BASINS: { x: number; z: number; r: number; floorY: number }[] = [
  { x: 300, z: 258, r: 102, floorY: 18 },
];

/** The river's meander along the canyon floor: [x, z]. */
export const RIVER_CTRL: number[][] = [
  [700, 112],
  [600, 120],
  [520, 122],
  [455, 150],
  [400, 136],
  [352, 178],
  [336, 236],
  [305, 286],
  [246, 306],
  [192, 314],
  [142, 352],
  [84, 350],
  [34, 392],
  [-60, 434],
  [-180, 472],
];

// ---------------------------------------------------------------- risers

/** Buttes, spires, fins and the high rim: anything that stands above. */
export interface RiserDef {
  name: string;
  /** Spine points [x, z, radius]. One point = round butte / spire. */
  spine: number[][];
  base: number;
  top: number;
  /** Width of the talus apron at the foot. */
  talus?: number;
}

export const RISERS: RiserDef[] = [
  // West mesa: the lone butte the mission stands on.
  { name: 'mission-butte', spine: [[92, 236, 30]], base: 250, top: 336, talus: 16 },
  { name: 'preacher', spine: [[30, 296, 7]], base: 250, top: 402, talus: 8 },
  // South mesa: the high rim and its spires.
  {
    name: 'high-rim',
    spine: [
      [262, 492, 20],
      [330, 486, 30],
      [400, 478, 34],
      [462, 468, 30],
    ],
    base: 250,
    top: 372,
    talus: 18,
  },
  {
    name: 'high-rim-crown',
    spine: [
      [352, 492, 14],
      [420, 484, 18],
    ],
    base: 368,
    top: 436,
    talus: 8,
  },
  { name: 'sentinel', spine: [[474, 478, 9]], base: 360, top: 492, talus: 8 },
  { name: 'sentinel-2', spine: [[448, 494, 7]], base: 360, top: 470, talus: 6 },
  { name: 'south-fin', spine: [[36, 476, 9], [96, 484, 12], [150, 478, 9]], base: 250, top: 322, talus: 10 },
  { name: 'south-knob', spine: [[205, 440, 13]], base: 250, top: 290, talus: 10 },
  // North mesa: the Needles in the north-east, Telegraph Hill in the north-west.
  { name: 'needle-1', spine: [[432, 28, 9]], base: 250, top: 452, talus: 9 },
  { name: 'needle-2', spine: [[462, 52, 12]], base: 250, top: 404, talus: 10 },
  { name: 'needle-3', spine: [[478, 16, 8]], base: 250, top: 486, talus: 8 },
  { name: 'needle-4', spine: [[402, 44, 8]], base: 250, top: 352, talus: 8 },
  { name: 'needle-5', spine: [[492, 70, 8]], base: 250, top: 418, talus: 7 },
  { name: 'needle-6', spine: [[376, 20, 6]], base: 250, top: 318, talus: 6 },
  { name: 'telegraph-hill', spine: [[70, 34, 20], [104, 26, 14]], base: 250, top: 298, talus: 12 },
  { name: 'chimney', spine: [[146, 22, 6]], base: 250, top: 334, talus: 7 },
  // East mesa.
  { name: 'anvil', spine: [[462, 286, 18], [476, 312, 14]], base: 250, top: 318, talus: 12 },
  { name: 'sister-1', spine: [[420, 352, 8]], base: 250, top: 376, talus: 8 },
  { name: 'sister-2', spine: [[436, 366, 7]], base: 250, top: 350, talus: 7 },
  // In the canyon: islands of rock the river runs round.
  { name: 'widow', spine: [[292, 244, 10]], base: 18, top: 168, talus: 9 },
  { name: 'widow-2', spine: [[276, 228, 6]], base: 18, top: 96, talus: 6 },
  { name: 'gate-rock', spine: [[160, 372, 7]], base: 18, top: 110, talus: 7 },
];

/** Areas of mesa top levelled for building: [x, z, radius, y]. */
export const PADS: number[][] = [
  [226, 80, 78, 250.4], // Brasscap depot town
  [430, 250, 44, 250.6], // Lazy K ranch
  [92, 236, 78, 250.2], // graveyard ring round the mission butte
];

// ---------------------------------------------------------------- railroad

/** Closed loop. The first part runs in the open canyon, the rest in tunnel. */
export const TRACK_CTRL: P3[] = [
  [462, RAIL_Y, 210],
  [438, RAIL_Y, 180],
  [404, RAIL_Y, 162],
  [366, RAIL_Y, 172],
  [338, RAIL_Y, 212],
  [320, RAIL_Y, 254],
  [287, RAIL_Y, 292],
  [236, RAIL_Y, 316],
  [182, RAIL_Y, 330],
  [130, RAIL_Y, 346],
  [96, RAIL_Y, 376],
  [92, RAIL_Y, 412],
  [112, RAIL_Y, 446],
  [162, RAIL_Y, 470],
  [240, RAIL_Y, 479],
  [330, RAIL_Y, 477],
  [408, RAIL_Y, 462],
  [456, RAIL_Y, 422],
  [477, RAIL_Y, 362],
  [479, RAIL_Y, 300],
  [476, RAIL_Y, 250],
];

let _track: Path | null = null;
export function trackPath(): Path {
  return (_track ??= Path.fromControl(TRACK_CTRL, 2.5, true));
}

let _river: Path | null = null;
export function riverPath(): Path {
  if (!_river) {
    const pts = sampleSpline(RIVER_CTRL, 4).map((p) => [p[0]!, RIVER_Y, p[1]!] as P3);
    _river = new Path(pts);
  }
  return _river;
}

// ---------------------------------------------------------------- ops

export const MAT = {
  ROCK: 0,
  DIRT: 1,
  TUNNEL: 2,
  MINE: 3,
  SILVER: 4,
  RIVERBED: 5,
  PLANK: 6,
} as const;

/** Materials whose surfaces are underground (rendered as the "interior" set). */
export const INTERIOR_MATS = new Set<number>([MAT.TUNNEL, MAT.MINE, MAT.SILVER]);

/**
 * A graded path through the rock. Above the path the rock is cut away for
 * `h` metres (an arch when `arch`), and below it the ground is filled for
 * `fill` metres, so the path is a floor wherever it goes.
 */
export interface TubeOp {
  kind: 'tube';
  pts: P3[];
  w: number;
  h: number;
  fill: number;
  arch: boolean;
  mat: number;
}

/** A noisy ellipsoid cavern, optionally with a flat floor at floorY. */
export interface CavernOp {
  kind: 'cavern';
  c: P3;
  r: P3;
  floorY?: number;
  noise: number;
  mat: number;
}

/** A vertical shaft. */
export interface ShaftOp {
  kind: 'shaft';
  x: number;
  z: number;
  y0: number;
  y1: number;
  r: number;
  mat: number;
}

export type Op = TubeOp | CavernOp | ShaftOp;

function tube(pts: P3[], w: number, h: number, mat: number, opts: Partial<TubeOp> = {}): TubeOp {
  return { kind: 'tube', pts: sampleSpline(pts, 3) as P3[], w, h, fill: 0, arch: true, mat, ...opts };
}

let _ops: Op[] | null = null;
export function worldOps(): Op[] {
  if (_ops) return _ops;
  const ops: Op[] = [];
  // The railroad: a grade on the open floor, a bore through the mesas.
  const tr = trackPath();
  ops.push({ kind: 'tube', pts: tr.pts.concat([tr.pts[0]!]), w: 7.5, h: 8.2, fill: 5, arch: true, mat: MAT.TUNNEL });
  _ops = ops;
  return ops;
}
