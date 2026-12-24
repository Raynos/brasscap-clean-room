// The horse. The drifter stares at her from behind for whole rides, so she
// gets a body of her own rather than the generic quadruped's: a deep chest
// and a tucked belly, hindquarters with stifles and hocks, fetlocks and
// hooves, an arched neck, a head with a jaw and ears that move, a mane and
// a tail that fly, and a western rig (blanket, saddle with horn and cantle,
// fenders and stirrups, two cinches, a breast collar, saddlebags, a bridle,
// and reins that go to the rider's hand). ?oldmare keeps the V2 comparison.
//
// One skinned mesh per distance, one material, bones resting unrotated like every other
// creature. Her feet are placed, not swung: each hoof follows the gait clock
// (gait.ts) along the ground and the leg is solved back to the hip, so a
// walk is four beats, a trot is diagonal pairs, and a gallop gathers and
// flies. She faces +z, her near (left) side is +x.
import * as THREE from 'three';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { Base, lerp, smooth } from './creature';
import { Stride } from './gait';
import { HoofPlant, MareStride } from './mareGait';
import { mareMesh, S } from './mareMesh';
import type { BoneDef } from './rig';

export interface SteedTack {
  leather: Col;
  /** Saddle blanket: the field, two stripes and the border. */
  blanket: [Col, Col, Col, Col];
  /** The bedroll behind the cantle. */
  roll: Col;
  /** Buckles, rings and tread, if they are not brass; and the line sewn round the blanket's foot. */
  metal?: Col;
  hem?: Col;
  /** Bought for her (game/data/tack.ts): worn in place of the Lazy K's own indigo. */
  bought?: boolean;
}

export interface SteedSpec {
  /** The Lazy K mare, with a star and indigo saddle cloth. */
  bay?: boolean;
  col: Col;
  /** Along the spine. */
  back: Col;
  belly: Col;
  /** Below the knees and hocks (a bay's black points). */
  points: Col;
  mane: Col;
  muzzle: Col;
  hoof: Col;
  /** A white stripe down the face. */
  blaze?: boolean;
  /** White socks, a bit per leg: 1 near fore, 2 off fore, 4 near hind, 8 off hind. */
  socks?: number;
  /** Saddled and bridled (and so with a seat), or bare. */
  tack?: SteedTack;
}

const RED: [Col, Col, Col, Col] = [0x8e2a1e, 0xb0a07c, 0x2c7a78, 0x1c1614];
const BLUE: [Col, Col, Col, Col] = [0x2f4a6a, 0xb0a07c, 0xa8402a, 0x1c1614];
const OCHRE: [Col, Col, Col, Col] = [0xa06e26, 0x2a2420, 0xb0a07c, 0x6a2a1c];
const GREY: [Col, Col, Col, Col] = [0x5a5650, 0xa89c80, 0x8a2f22, 0x1c1614];

export const STEEDS: Record<string, SteedSpec> = {
  // Kessler's bay: red-brown with black points, a blaze and one white sock
  horse_bay: { bay: true, col: 0x66391e, back: 0x522c16, belly: 0x744528, points: 0x1a1412, mane: 0x15100e, muzzle: 0x241a16, hoof: 0x1c1816, blaze: true, socks: 4, tack: { leather: 0x5a3a22, blanket: RED, roll: 0x56626e } },
  horse_palomino: { col: 0xae8848, back: 0x9c783c, belly: 0xbc9a5c, points: 0xa47e42, mane: 0xd6cab0, muzzle: 0x8a6a4a, hoof: 0x6a5a48, socks: 3, tack: { leather: 0x4a2a1a, blanket: BLUE, roll: 0x8a7a5a } },
  horse_black: { col: 0x231c1a, back: 0x191413, belly: 0x2c2422, points: 0x120e0d, mane: 0x0c0a09, muzzle: 0x161110, hoof: 0x100d0c, tack: { leather: 0x3a2618, blanket: OCHRE, roll: 0x6a5a48 } },
  horse_grey: { col: 0x8a857c, back: 0x76716a, belly: 0x9e9990, points: 0x4a4744, mane: 0x3a3836, muzzle: 0x3a3634, hoof: 0x2a2826, blaze: true, tack: { leather: 0x5a3a22, blanket: GREY, roll: 0x4a5a4a } },
  horse_wild: { col: 0x8a5a34, back: 0x74482a, belly: 0x9a6a42, points: 0x2a1c14, mane: 0x2a1c14, muzzle: 0x2e2018, hoof: 0x241c16, socks: 9 },
};

type Shapes = [THREE.BufferGeometry?, THREE.BufferGeometry?, THREE.BufferGeometry?];
const shapes = new WeakMap<SteedSpec, Shapes>();
const shared = new WeakSet<THREE.BufferGeometry>();
/** A horse's shape at a distance: made once for all horses of one spec. (All three take a slow phone 20 ms.) */
function steedShape(spec: SteedSpec, level: 0 | 1 | 2): THREE.BufferGeometry {
  let all = shapes.get(spec);
  if (!all) shapes.set(spec, (all = []));
  let g = all[level];
  if (!g) shared.add((g = all[level] = mareMesh(spec, level, STEED.stirrup).geometry({ skinned: true })));
  return g;
}
/** Make every coat's shapes now, before anybody plays: one came to the forge as he walked by, and that frame was 19 ms longer. */
export function readySteeds(): void {
  for (const spec of Object.values(STEEDS)) for (const level of [0, 1, 2] as const) steedShape(spec, level);
}

/** Where things are on her, in model space (x left, y up, z forward, metres). */
export const STEED = {
  /** Withers. */
  height: 1.52,
  /** Hooves on the ground at a stand: near fore, off fore, near hind, off hind, as [x, z]. */
  hooves: [
    [0.215, 0.53],
    [-0.215, 0.53],
    [0.215, -0.545],
    [-0.215, -0.545],
  ] as [number, number][],
  /** The seat: a rider's hips sit here. */
  seat: [0, 1.582, -0.06] as [number, number, number],
  /** The stirrup treads (the near one; the off one is mirrored in x). */
  stirrup: [0.37, 0.93, 0.1] as [number, number, number],
  /** A rider is placed by their feet: this far under the seat. */
  seatDrop: 0.92,
  /** Where the near stirrup holds a rider's ankle, in the rider's own space (HumanAnim.stirrup). */
  ankle: [0.36, 0.353, 0.09] as [number, number, number],
};


const PASTERN = [S.flp, S.frp, S.hlp, S.hrp];

type YZ = [number, number];
const BODY: YZ = [1.2, -0.1];
const CHEST: YZ = [1.2, 0.3];
const NECK1: YZ = [1.3, 0.58];
const NECK2: YZ = [1.6, 0.8];
const HEAD: YZ = [1.85, 0.96];
/** The head is modelled in its own frame: origin at the poll, z down the nose, y out of the forehead. */
const POLL: YZ = [1.9, 0.985];
const HEAD_TILT = 0.927;
const JAW: YZ = [1.724, 0.967];
const EAR: [number, number, number] = [0.058, 1.925, 0.985];
const DOCK: YZ = [1.42, -0.76];
const TAIL2: YZ = [1.22, -0.85];
const TAIL3: YZ = [0.88, -0.865];
const REIN: YZ = [1.6, 0.33];
// joints of the legs (the near side; x is mirrored for the off side)
const SHOULDER = [0.2, 1.22, 0.465] as const;
const KNEE = [0.215, 0.54, 0.485] as const;
const FFET = [0.215, 0.15, 0.485] as const;
const HIP = [0.19, 1.24, -0.42] as const;
const STIFLE = [0.21, 0.95, -0.3] as const;
const HOCK = [0.215, 0.58, -0.65] as const;
const HFET = [0.215, 0.15, -0.59] as const;
/** Stifle and hock fold together: per unit of flex the gaskin swings back this much, the cannon forward this much. */
const K_STIFLE = 1.0;
const K_HOCK = 1.5;

// ------------------------------------------------------------------ modelling

interface TRing {
  p: [number, number, number];
  /** Half width across x. */
  w: number;
  /** Reach along the ring's own up axis, and against it. */
  up: number;
  dn: number;
  /** The ring's up axis in the y-z plane (default straight up: a loft along z). */
  u?: YZ;
  /** Squareness of the upper and lower halves: under 1 is boxy, over 1 pinched to a ridge. */
  et?: number;
  eb?: number;
  col: Col;
  back?: Col;
  belly?: Col;
  skin: Skin;
  gloss?: number;
}

/** A skin through rings that may each face their own way (necks, heads, legs, tails). */
function tube(m: MeshBuilder, rings: TRing[], sides: number, phase = 0, cap0 = true, cap1 = true): void {
  const start = m.count;
  for (const r of rings) {
    const u = r.u ?? [1, 0];
    for (let i = 0; i < sides; i++) {
      const a = ((i + phase) / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const e = s > 0 ? (r.et ?? 1) : (r.eb ?? 1);
      const x = Math.sign(c) * Math.pow(Math.abs(c), e) * r.w;
      const h = s > 0 ? s * r.up : s * r.dn;
      const col = s > 0.8 ? (r.back ?? r.col) : s < -0.8 ? (r.belly ?? r.col) : r.col;
      m.vert(r.p[0] + x, r.p[1] + h * u[0], r.p[2] + h * u[1], col, r.gloss ?? 0, r.skin);
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const a = start + k * sides + i;
      const b = start + k * sides + ((i + 1) % sides);
      m.idx.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const cap = (k: number) => {
    const r = rings[k]!;
    const u = r.u ?? [1, 0];
    const mid = (r.up - r.dn) / 2;
    const c = m.vert(r.p[0], r.p[1] + mid * u[0], r.p[2] + mid * u[1], r.col, r.gloss ?? 0, r.skin);
    for (let i = 0; i < sides; i++) m.idx.push(c, start + k * sides + i, start + k * sides + ((i + 1) % sides));
  };
  if (cap0) cap(0);
  if (cap1) cap(rings.length - 1);
}

/** A thin strand through points, each with its own skin (reins, ties). */
function strand(m: MeshBuilder, pts: { p: [number, number, number]; skin: Skin }[], r: number, col: Col): void {
  const start = m.count;
  for (const q of pts) {
    m.vert(q.p[0], q.p[1] + r, q.p[2], col, 0, q.skin);
    m.vert(q.p[0] - r * 0.87, q.p[1] - r * 0.5, q.p[2], col, 0, q.skin);
    m.vert(q.p[0] + r * 0.87, q.p[1] - r * 0.5, q.p[2], col, 0, q.skin);
  }
  for (let k = 0; k < pts.length - 1; k++) {
    for (let i = 0; i < 3; i++) {
      const a = start + k * 3 + i;
      const b = start + k * 3 + ((i + 1) % 3);
      m.idx.push(a, a + 3, b, b, a + 3, b + 3);
    }
  }
}

interface BRing {
  z: number;
  top: number;
  bot: number;
  /** Height of the widest point. */
  mid: number;
  w: number;
  et: number;
  eb: number;
}

// The barrel, tail to breast: a round croup, a tucked flank, the belly deepest behind the elbow, withers to a ridge.
const BARREL: BRing[] = [
  { z: -0.8, top: 1.31, bot: 1.1, mid: 1.22, w: 0.1, et: 1, eb: 1 },
  { z: -0.74, top: 1.405, bot: 0.97, mid: 1.22, w: 0.27, et: 0.8, eb: 0.9 },
  { z: -0.58, top: 1.495, bot: 0.92, mid: 1.22, w: 0.34, et: 0.7, eb: 0.9 },
  { z: -0.4, top: 1.515, bot: 0.95, mid: 1.22, w: 0.335, et: 0.7, eb: 1 },
  { z: -0.2, top: 1.48, bot: 0.985, mid: 1.22, w: 0.285, et: 0.9, eb: 1.1 },
  { z: 0.03, top: 1.46, bot: 0.86, mid: 1.16, w: 0.31, et: 1, eb: 0.8 },
  { z: 0.26, top: 1.475, bot: 0.82, mid: 1.14, w: 0.31, et: 1.2, eb: 0.85 },
  { z: 0.42, top: 1.535, bot: 0.825, mid: 1.14, w: 0.29, et: 1.5, eb: 0.9 },
  { z: 0.58, top: 1.53, bot: 0.89, mid: 1.16, w: 0.265, et: 1.4, eb: 0.95 },
  { z: 0.72, top: 1.43, bot: 0.97, mid: 1.2, w: 0.205, et: 1, eb: 0.9 },
  { z: 0.8, top: 1.33, bot: 1.07, mid: 1.2, w: 0.09, et: 1, eb: 1 },
];
/** The angles the barrel's ten facets turn at (tack laid on her follows the same ones). */
const FACET = [-18, 18, 54, 90, 126, 162, 198].map((d) => (d * Math.PI) / 180);

function ringAt(z: number): BRing {
  const n = BARREL.length;
  if (z <= BARREL[0]!.z) return BARREL[0]!;
  for (let i = 1; i < n; i++) {
    const a = BARREL[i - 1]!;
    const b = BARREL[i]!;
    if (z <= b.z) {
      const t = (z - a.z) / (b.z - a.z);
      return { z, top: lerp(a.top, b.top, t), bot: lerp(a.bot, b.bot, t), mid: lerp(a.mid, b.mid, t), w: lerp(a.w, b.w, t), et: lerp(a.et, b.et, t), eb: lerp(a.eb, b.eb, t) };
    }
  }
  return BARREL[n - 1]!;
}

/** A point on her hide at z, `a` radians round from her near side over her back, pushed `out` off the skin. */
function surf(z: number, a: number, out = 0): [number, number, number] {
  const r = ringAt(z);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const e = s > 0 ? r.et : r.eb;
  const x = Math.sign(c) * Math.pow(Math.abs(c), e) * r.w;
  const y = r.mid + (s > 0 ? s * (r.top - r.mid) : s * (r.mid - r.bot));
  return [x + c * out, y + s * out, z];
}

/** The barrel bends between the hindquarters and the forehand; what lies on it bends the same. */
function skinAt(z: number): Skin {
  const w = smooth(-0.2, 0.42, z);
  return w <= 0 ? S.body : w >= 1 ? S.chest : [S.body, S.chest, w];
}

/** A band of leather or cloth laid on the barrel between two z, through the given angles. */
function band(m: MeshBuilder, z0: number, z1: number, angles: number[], out: number, col: Col | ((i: number) => Col), gloss = 0): void {
  for (let i = 0; i < angles.length - 1; i++) {
    const a = surf(z0, angles[i]!, out);
    const b = surf(z0, angles[i + 1]!, out);
    const c = surf(z1, angles[i + 1]!, out);
    const d = surf(z1, angles[i]!, out);
    const cc = typeof col === 'function' ? col(i) : col;
    const i0 = m.vert(a[0], a[1], a[2], cc, gloss, skinAt(z0));
    const i1 = m.vert(b[0], b[1], b[2], cc, gloss, skinAt(z0));
    const i2 = m.vert(c[0], c[1], c[2], cc, gloss, skinAt(z1));
    const i3 = m.vert(d[0], d[1], d[2], cc, gloss, skinAt(z1));
    m.quadI(i0, i1, i2, i3);
  }
}

function legacyMesh(s: SteedSpec): MeshBuilder {
  const m = new MeshBuilder();
  const col = s.col;

  // ---- barrel
  tube(
    m,
    BARREL.map((r) => ({ p: [0, r.mid, r.z], w: r.w, up: r.top - r.mid, dn: r.mid - r.bot, et: r.et, eb: r.eb, col, back: s.back, belly: s.belly, skin: skinAt(r.z) })),
    10,
    0.5,
  );

  // ---- neck: each ring runs from the crest to the throat
  const NECK: { c: YZ; t: YZ; w: number; skin: Skin }[] = [
    { c: [1.5, 0.3], t: [0.96, 0.7], w: 0.225, skin: S.chest },
    { c: [1.625, 0.47], t: [1.09, 0.87], w: 0.19, skin: [S.chest, S.neck1, 0.55] },
    { c: [1.775, 0.62], t: [1.31, 0.975], w: 0.148, skin: S.neck1 },
    { c: [1.88, 0.775], t: [1.53, 1.035], w: 0.118, skin: [S.neck1, S.neck2, 0.55] },
    { c: [1.94, 0.9], t: [1.69, 1.06], w: 0.096, skin: S.neck2 },
    { c: [1.93, 0.99], t: [1.765, 1.078], w: 0.078, skin: [S.neck2, S.head, 0.6] },
  ];
  tube(
    m,
    NECK.map((r) => {
      const dy = r.c[0] - r.t[0];
      const dz = r.c[1] - r.t[1];
      const d = Math.hypot(dy, dz);
      return { p: [0, (r.c[0] + r.t[0]) / 2, (r.c[1] + r.t[1]) / 2], w: r.w, up: d / 2, dn: d / 2, u: [dy / d, dz / d] as YZ, et: 1.25, eb: 0.9, col, back: s.back, skin: r.skin };
    }),
    8,
    0,
    false,
    false,
  );

  // ---- head, in its own frame
  m.push().translate(0, POLL[0], POLL[1]).rotate(HEAD_TILT, 0, 0);
  const HEADR: { s: number; f: number; j: number; w: number; col: Col; skin?: Skin }[] = [
    { s: -0.04, f: 0.02, j: 0.07, w: 0.06, col, skin: [S.neck2, S.head, 0.7] },
    { s: 0.07, f: 0.055, j: 0.15, w: 0.1, col },
    { s: 0.17, f: 0.06, j: 0.185, w: 0.106, col },
    { s: 0.3, f: 0.045, j: 0.125, w: 0.08, col },
    { s: 0.43, f: 0.036, j: 0.082, w: 0.062, col: mixCol(col, s.muzzle, 0.5) },
    { s: 0.53, f: 0.04, j: 0.08, w: 0.067, col: s.muzzle },
    { s: 0.6, f: 0.022, j: 0.064, w: 0.05, col: s.muzzle },
  ];
  tube(
    m,
    HEADR.map((r) => ({ p: [0, 0, r.s], w: r.w, up: r.f, dn: r.j, et: 0.9, eb: 1.15, col: r.col, skin: r.skin ?? S.head })),
    8,
    0,
    false,
    true,
  );
  if (s.blaze) {
    // a stripe of white from between the eyes to the nostrils, laid on the face
    const B = [
      [0.09, 0.062, 0.016],
      [0.18, 0.066, 0.03],
      [0.32, 0.05, 0.024],
      [0.45, 0.041, 0.02],
      [0.54, 0.045, 0.03],
    ];
    for (let i = 0; i < B.length - 1; i++) {
      const a = B[i]!;
      const b = B[i + 1]!;
      m.poly(
        [
          [-a[2]!, a[1]!, a[0]!],
          [a[2]!, a[1]!, a[0]!],
          [b[2]!, b[1]!, b[0]!],
          [-b[2]!, b[1]!, b[0]!],
        ],
        0xe4dccb,
        0,
        S.head,
      );
    }
  }
  for (const sx of [-1, 1]) {
    // eyes, set wide, with a brow over each
    m.box(sx * 0.101, 0.0, 0.165, 0.016, 0.034, 0.05, 0x0c0908, 0.3, S.head);
    m.taper(sx * 0.098, 0.03, 0.16, 0.03, 0.022, 0.085, 0.5, 0.7, s.back, 0, S.head);
    // nostrils
    m.box(sx * 0.04, -0.012, 0.588, 0.026, 0.026, 0.03, 0x0a0706, 0, S.head);
  }
  // the lower jaw: a bar under the muzzle that drops when she calls
  tube(
    m,
    [
      { p: [0, -0.15, 0.2], w: 0.04, up: 0.03, dn: 0.03, col, skin: S.jaw },
      { p: [0, -0.1, 0.42], w: 0.045, up: 0.02, dn: 0.025, col: mixCol(col, s.muzzle, 0.6), skin: S.jaw },
      { p: [0, -0.078, 0.575], w: 0.04, up: 0.014, dn: 0.022, col: s.muzzle, skin: S.jaw },
    ],
    5,
    0.25,
  );
  m.poly(
    [
      [-0.03, -0.07, 0.4],
      [0.03, -0.07, 0.4],
      [0.03, -0.058, 0.585],
      [-0.03, -0.058, 0.585],
    ],
    0x3a1612,
    0,
    S.head,
  );
  if (s.tack) {
    const lea = shade(s.tack.leather, 0.55);
    // headstall: crown behind the ears, a browband, cheek pieces to the bit, a noseband
    const hoop = (z: number, w: number, f: number, j: number, wide: number, from: number, to: number) => {
      const n = 8;
      for (let i = from; i < to; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const pt = (a: number, zz: number): [number, number, number] => {
          const c = Math.cos(a);
          const si = Math.sin(a);
          return [Math.sign(c) * Math.pow(Math.abs(c), si > 0 ? 0.9 : 1.15) * (w + 0.008), si > 0 ? si * (f + 0.008) : si * (j + 0.008), zz];
        };
        m.poly([pt(a0, z - wide / 2), pt(a1, z - wide / 2), pt(a1, z + wide / 2), pt(a0, z + wide / 2)], lea, 0, S.head);
      }
    };
    hoop(0.045, 0.092, 0.05, 0.14, 0.028, 0, 8); // crown and throatlatch
    hoop(0.115, 0.102, 0.058, 0.165, 0.024, 0, 4); // browband
    hoop(0.37, 0.072, 0.042, 0.105, 0.026, 0, 8); // noseband
    for (const sx of [-1, 1]) {
      const C: [number, number, number][] = [
        [0.105, -0.01, 0.05],
        [0.114, -0.03, 0.17],
        [0.09, -0.035, 0.3],
        [0.074, -0.04, 0.47],
      ];
      for (let i = 0; i < C.length - 1; i++) {
        const a = C[i]!;
        const b = C[i + 1]!;
        m.poly(
          [
            [sx * a[0], a[1] + 0.012, a[2]],
            [sx * a[0], a[1] - 0.012, a[2]],
            [sx * b[0], b[1] - 0.012, b[2]],
            [sx * b[0], b[1] + 0.012, b[2]],
          ],
          lea,
          0,
          S.head,
        );
      }
      // the bit: a brass ring and shank at the corner of the mouth
      m.box(sx * 0.076, -0.05, 0.475, 0.01, 0.034, 0.03, 0xb08a3a, 0.5, S.head);
    }
  }
  m.pop();

  // ---- ears
  for (const sx of [-1, 1]) {
    const b = sx > 0 ? S.earL : S.earR;
    m.push().translate(sx * EAR[0], EAR[1], EAR[2]).rotate(0, 0, sx * -0.12);
    m.taper(0, 0.075, 0, 0.062, 0.15, 0.04, 0.12, 0.3, s.back, 0, b, 0, 0.012);
    m.taper(0, 0.07, 0.017, 0.034, 0.11, 0.012, 0.1, 0.5, mixCol(col, 0x1a1210, 0.7), 0, b, 0, 0.008);
    m.pop();
  }

  // ---- mane: a ridge along the crest and locks falling to the off side; forelock between the ears
  const crest = NECK.map((r) => r.c);
  const along = (t: number): YZ => {
    const k = Math.min(crest.length - 1.001, Math.max(0, t * (crest.length - 1)));
    const i = Math.floor(k);
    const f = k - i;
    return [lerp(crest[i]![0], crest[i + 1]![0], f), lerp(crest[i]![1], crest[i + 1]![1], f)];
  };
  const neckBone = (t: number): number => (t < 0.5 ? S.neck1 : S.neck2);
  const LOCKS = 9;
  for (let i = 0; i < LOCKS; i++) {
    const t0 = 0.16 + (i / LOCKS) * 0.82;
    const t1 = t0 + 0.82 / LOCKS + 0.03;
    const tm = (t0 + t1) / 2;
    const a = along(t0);
    const b = along(t1);
    const nb = neckBone(tm);
    const mb = tm < 0.56 ? S.mane1 : S.mane2;
    const len = 0.2 + 0.1 * Math.sin(Math.min(1, tm * 1.15) * Math.PI) + (i % 2) * 0.03;
    const wide = lerp(0.17, 0.085, tm) + 0.015;
    // the lock lies down the off side of the neck: over the crest, out past the neck, to a point
    const ridge = 0.022;
    const i0 = m.vert(0.012, a[0] + ridge, a[1] - ridge * 0.6, s.mane, 0, nb);
    const i1 = m.vert(0.012, b[0] + ridge, b[1] - ridge * 0.6, s.mane, 0, nb);
    const i2 = m.vert(-wide * 0.78, b[0] - len * 0.42, b[1] + 0.035, shade(s.mane, 1.25), 0, [nb, mb, 0.5]);
    const i3 = m.vert(-wide * 0.78, a[0] - len * 0.42, a[1] + 0.035, shade(s.mane, 1.25), 0, [nb, mb, 0.5]);
    const i4 = m.vert(-wide * 0.92, (a[0] + b[0]) / 2 - len, (a[1] + b[1]) / 2 + 0.03 - (i % 3) * 0.02, s.mane, 0, [nb, mb, 0.92]);
    m.quadI(i0, i1, i2, i3);
    m.tri(i3, i2, i4);
    // and a short lick of it stands on the near side, so the crest reads from both
    const j2 = m.vert(0.035 + wide * 0.18, (a[0] + b[0]) / 2 - 0.035, (a[1] + b[1]) / 2 + 0.03, s.mane, 0, [nb, mb, 0.35]);
    m.tri(i0, j2, i1);
  }
  {
    const p = along(1);
    const f0 = m.vert(-0.03, p[0] + 0.02, p[1] - 0.03, s.mane, 0, S.head);
    const f1 = m.vert(0.03, p[0] + 0.02, p[1] - 0.03, s.mane, 0, S.head);
    const f2 = m.vert(0.045, p[0] - 0.05, p[1] + 0.085, shade(s.mane, 1.25), 0, [S.head, S.mane2, 0.35]);
    const f3 = m.vert(-0.04, p[0] - 0.05, p[1] + 0.085, shade(s.mane, 1.25), 0, [S.head, S.mane2, 0.35]);
    const f4 = m.vert(0.012, p[0] - 0.19, p[1] + 0.16, s.mane, 0, [S.head, S.mane2, 0.7]);
    m.quadI(f0, f1, f2, f3);
    m.tri(f3, f2, f4);
  }

  // ---- tail: a short dock, then a fall of hair to the hocks
  const TAIL: { y: number; z: number; w: number; d: number; skin: Skin; c?: Col }[] = [
    { y: 1.41, z: -0.74, w: 0.045, d: 0.045, skin: S.body, c: s.back },
    { y: 1.365, z: -0.815, w: 0.058, d: 0.05, skin: S.tail1 },
    { y: 1.22, z: -0.86, w: 0.085, d: 0.06, skin: [S.tail1, S.tail2, 0.6] },
    { y: 1.02, z: -0.87, w: 0.105, d: 0.068, skin: S.tail2 },
    { y: 0.82, z: -0.865, w: 0.1, d: 0.064, skin: [S.tail2, S.tail3, 0.6] },
    { y: 0.62, z: -0.85, w: 0.075, d: 0.05, skin: S.tail3 },
    { y: 0.44, z: -0.83, w: 0.035, d: 0.028, skin: S.tail3 },
  ];
  tube(
    m,
    TAIL.map((r, i) => ({ p: [0, r.y, r.z], w: r.w, up: r.d, dn: r.d, u: [0, 1] as YZ, col: r.c ?? (i % 2 ? shade(s.mane, 1.2) : s.mane), skin: r.skin })),
    5,
    0.25,
  );
  for (const [x, y0, y1, z] of [
    [-0.06, 0.72, 0.34, -0.84],
    [0.055, 0.66, 0.38, -0.855],
    [0.0, 0.6, 0.29, -0.83],
  ] as [number, number, number, number][]) {
    m.poly(
      [
        [x - 0.028, y0, z],
        [x + 0.028, y0, z - 0.012],
        [x * 1.5, y1, z + 0.02],
      ],
      s.mane,
      0,
      S.tail3,
    );
  }

  // ---- legs
  const white: Col = 0xddd6c8;
  const legs = (sx: number, fore: boolean, sock: boolean) => {
    const pts = sock ? white : s.points;
    const hoof = sock ? mixCol(s.hoof, 0xb8a888, 0.6) : s.hoof;
    const X = (x: number) => sx * x;
    const U: YZ = [0, 1];
    if (fore) {
      const u = sx > 0 ? S.flu : S.fru;
      const l = u + 1;
      const p = u + 2;
      const z = FFET[2];
      const half = mixCol(col, s.points, 0.6);
      tube(
        m,
        [
          { p: [X(0.165), 1.4, z - 0.03], w: 0.05, up: 0.1, dn: 0.12, u: U, col: s.back, skin: [S.chest, u, 0.25] },
          { p: [X(0.215), 1.2, z + 0.03], w: 0.078, up: 0.15, dn: 0.14, u: U, col, skin: [S.chest, u, 0.7] },
          { p: [X(0.22), 1.0, z + 0.005], w: 0.08, up: 0.1, dn: 0.14, u: U, col, skin: u },
          { p: [X(0.215), 0.85, z + 0.012], w: 0.066, up: 0.086, dn: 0.092, u: U, col, skin: u },
          { p: [X(0.215), 0.63, z + 0.012], w: 0.047, up: 0.054, dn: 0.054, u: U, col: half, skin: u },
          { p: [X(0.215), 0.545, z + 0.008], w: 0.052, up: 0.066, dn: 0.05, u: U, col: s.points, skin: [u, l, 0.5] },
          { p: [X(0.215), 0.46, z], w: 0.041, up: 0.044, dn: 0.046, u: U, col: s.points, skin: l },
          { p: [X(0.215), 0.23, z], w: 0.039, up: 0.042, dn: 0.046, u: U, col: pts, skin: l },
          { p: [X(0.215), 0.15, z], w: 0.047, up: 0.05, dn: 0.066, u: U, col: pts, skin: [l, p, 0.5] },
          { p: [X(0.215), 0.085, z + 0.028], w: 0.043, up: 0.045, dn: 0.05, u: U, col: pts, skin: p },
        ],
        6,
        0,
        false,
        false,
      );
      tube(
        m,
        [
          { p: [X(0.215), 0.082, z + 0.03], w: 0.052, up: 0.055, dn: 0.056, u: U, col: hoof, gloss: 0.25, skin: p },
          { p: [X(0.215), 0.0, z + 0.04], w: 0.065, up: 0.078, dn: 0.062, u: U, col: hoof, gloss: 0.25, skin: p },
        ],
        6,
        0,
        true,
        true,
      );
    } else {
      const f = sx > 0 ? S.hlf : S.hrf;
      const g = f + 1;
      const c = f + 2;
      const p = f + 3;
      const half = mixCol(col, s.points, 0.6);
      tube(
        m,
        [
          { p: [X(0.13), 1.42, -0.5], w: 0.07, up: 0.16, dn: 0.14, u: U, col: s.back, skin: [S.body, f, 0.2] },
          { p: [X(0.225), 1.2, -0.46], w: 0.135, up: 0.23, dn: 0.26, u: U, col, skin: [S.body, f, 0.6] },
          { p: [X(0.245), 1.0, -0.42], w: 0.115, up: 0.2, dn: 0.225, u: U, col, skin: f },
          { p: [X(0.225), 0.84, -0.46], w: 0.082, up: 0.13, dn: 0.145, u: U, col, skin: [f, g, 0.5] },
          { p: [X(0.215), 0.7, -0.555], w: 0.058, up: 0.085, dn: 0.09, u: U, col: half, skin: g },
          { p: [X(0.215), 0.615, -0.62], w: 0.047, up: 0.06, dn: 0.08, u: U, col: s.points, skin: [g, c, 0.35] },
          { p: [X(0.215), 0.56, -0.635], w: 0.05, up: 0.06, dn: 0.088, u: U, col: s.points, skin: [g, c, 0.7] },
          { p: [X(0.215), 0.48, -0.625], w: 0.041, up: 0.046, dn: 0.052, u: U, col: s.points, skin: c },
          { p: [X(0.215), 0.23, -0.596], w: 0.039, up: 0.044, dn: 0.046, u: U, col: pts, skin: c },
          { p: [X(0.215), 0.15, -0.59], w: 0.047, up: 0.05, dn: 0.066, u: U, col: pts, skin: [c, p, 0.5] },
          { p: [X(0.215), 0.085, -0.568], w: 0.043, up: 0.045, dn: 0.05, u: U, col: pts, skin: p },
        ],
        6,
        0,
        false,
        false,
      );
      tube(
        m,
        [
          { p: [X(0.215), 0.082, -0.565], w: 0.052, up: 0.055, dn: 0.056, u: U, col: hoof, gloss: 0.25, skin: p },
          { p: [X(0.215), 0.0, -0.555], w: 0.065, up: 0.078, dn: 0.062, u: U, col: hoof, gloss: 0.25, skin: p },
        ],
        6,
        0,
        true,
        true,
      );
    }
  };
  const socks = s.socks ?? 0;
  legs(1, true, !!(socks & 1));
  legs(-1, true, !!(socks & 2));
  legs(1, false, !!(socks & 4));
  legs(-1, false, !!(socks & 8));

  if (s.tack) tack(m, s.tack);
  return m;
}

function steedBones(legacy: boolean): BoneDef[] {

  const rel = (a: YZ, b: YZ, x = 0): [number, number, number] => [x, a[0] - b[0], a[1] - b[1]];
  const rel3 = (a: readonly [number, number, number], b: readonly [number, number, number], sx: number): [number, number, number] => [sx * (a[0] - b[0]), a[1] - b[1], a[2] - b[2]];
  const chest3: [number, number, number] = [0, CHEST[0], CHEST[1]];
  const body3: [number, number, number] = [0, BODY[0], BODY[1]];
  const bones: BoneDef[] = [
    { name: 'body', parent: -1, pos: [0, BODY[0], BODY[1]] },
    { name: 'chest', parent: S.body, pos: rel(CHEST, BODY) },
    { name: 'neck1', parent: S.chest, pos: rel(NECK1, CHEST) },
    { name: 'neck2', parent: S.neck1, pos: rel(NECK2, NECK1) },
    { name: 'head', parent: S.neck2, pos: rel(HEAD, NECK2) },
    { name: 'jaw', parent: S.head, pos: rel(JAW, HEAD) },
    { name: 'earL', parent: S.head, pos: [EAR[0], EAR[1] - HEAD[0], EAR[2] - HEAD[1]] },
    { name: 'earR', parent: S.head, pos: [-EAR[0], EAR[1] - HEAD[0], EAR[2] - HEAD[1]] },
    { name: 'mane1', parent: S.neck1, pos: [0, 0.42, 0] },
    { name: 'mane2', parent: S.neck2, pos: [0, 0.3, 0.04] },
    { name: 'tail1', parent: S.body, pos: rel(DOCK, BODY) },
    { name: 'tail2', parent: S.tail1, pos: rel(TAIL2, DOCK) },
    { name: 'tail3', parent: S.tail2, pos: rel(TAIL3, TAIL2) },
  ];
  for (const sx of [1, -1]) {
    const o = sx > 0 ? 'l' : 'r';
    const u = sx > 0 ? S.flu : S.fru;
    bones.push({ name: `f${o}u`, parent: S.chest, pos: rel3(SHOULDER, chest3, sx) });
    bones.push({ name: `f${o}l`, parent: u, pos: rel3(KNEE, SHOULDER, sx) });
    bones.push({ name: `f${o}p`, parent: u + 1, pos: rel3(FFET, KNEE, sx) });
  }
  for (const sx of [1, -1]) {
    const o = sx > 0 ? 'l' : 'r';
    const f = sx > 0 ? S.hlf : S.hrf;
    bones.push({ name: `h${o}f`, parent: S.body, pos: rel3(HIP, body3, sx) });
    bones.push({ name: `h${o}g`, parent: f, pos: rel3(STIFLE, HIP, sx) });
    bones.push({ name: `h${o}c`, parent: f + 1, pos: rel3(HOCK, STIFLE, sx) });
    bones.push({ name: `h${o}p`, parent: f + 2, pos: rel3(HFET, HOCK, sx) });
  }
  bones.push({ name: 'rein', parent: S.body, pos: rel(legacy ? REIN : [1.693,.214], BODY) });
  if (!legacy) bones.push({ name: 'bight', parent: S.body, pos: rel([1.26,.73],BODY) });
  return bones;
}

/** The western rig. */
function tack(m: MeshBuilder, t: SteedTack): void {
  const lea = t.leather;
  const dark = shade(lea, 0.6);
  const lite = shade(lea, 1.35);
  const brass: Col = 0xc9973a;

  // ---- blanket: bands across her back, split wherever the barrel turns so it lies on the hide
  const [field, sa, sb, edge] = t.blanket;
  const bands: [number, number, Col][] = [
    [-0.39, -0.365, edge],
    [-0.365, -0.33, sa],
    [-0.33, -0.3, sb],
    [-0.3, -0.27, sa],
    [-0.27, -0.2, field],
    [-0.2, 0.03, field],
    [0.03, 0.2, field],
    [0.2, 0.26, field],
    [0.26, 0.29, sa],
    [0.29, 0.32, sb],
    [0.32, 0.355, sa],
    [0.355, 0.38, edge],
  ];
  for (const [z0, z1, c] of bands) band(m, z0, z1, FACET, 0.014, (i) => (i === 0 || i === FACET.length - 2 ? (c === field ? sa : edge) : c));
  // a row of diamonds along each side, where the blanket shows under the skirt
  for (const sx of [-1, 1]) {
    for (const z of [-0.14, 0.0, 0.14]) {
      const a = sx > 0 ? 0.12 : Math.PI - 0.12;
      const p = surf(z, a, 0.02);
      m.poly(
        [
          [p[0], p[1] + 0.045, p[2]],
          [p[0], p[1], p[2] + 0.04],
          [p[0] - sx * 0.01, p[1] - 0.045, p[2]],
          [p[0], p[1], p[2] - 0.04],
        ],
        sb,
        0,
        skinAt(z),
      );
    }
  }

  // ---- skirts: a plate of leather each side under the seat, rounded at the back
  const SK = [36, 54, 90, 126, 144].map((d) => (d * Math.PI) / 180);
  band(m, -0.31, -0.2, SK.slice(1, 4), 0.026, lea);
  band(m, -0.2, 0.03, SK, 0.026, lea);
  band(m, 0.03, 0.26, SK, 0.026, lea);
  band(m, 0.26, 0.3, SK.slice(1, 4), 0.026, lea);
  // a lighter border stitched round them
  for (const sx of [-1, 1]) {
    const a = sx > 0 ? SK[0]! : SK[4]!;
    for (const [z0, z1] of [
      [-0.2, 0.03],
      [0.03, 0.26],
    ] as [number, number][]) {
      const p0 = surf(z0, a, 0.03);
      const p1 = surf(z1, a, 0.03);
      m.poly(
        [
          [p0[0], p0[1] + 0.012, p0[2]],
          [p1[0], p1[1] + 0.012, p1[2]],
          [p1[0] + sx * 0.004, p1[1] - 0.012, p1[2]],
          [p0[0] + sx * 0.004, p0[1] - 0.012, p0[2]],
        ],
        lite,
        0,
        skinAt((z0 + z1) / 2),
      );
    }
  }

  // ---- the saddle: cantle, seat, swells and gullet in one skin
  tube(
    m,
    [
      { p: [0, 1.545, -0.315], w: 0.13, up: 0.02, dn: 0.045, col: dark, skin: skinAt(-0.3) },
      { p: [0, 1.6, -0.285], w: 0.175, up: 0.1, dn: 0.085, et: 0.75, col: lea, back: lite, skin: skinAt(-0.28) },
      { p: [0, 1.585, -0.23], w: 0.17, up: 0.06, dn: 0.075, et: 0.8, col: lea, skin: skinAt(-0.23) },
      { p: [0, 1.545, -0.08], w: 0.15, up: 0.026, dn: 0.05, et: 0.7, col: lite, skin: skinAt(-0.08) },
      { p: [0, 1.55, 0.07], w: 0.125, up: 0.034, dn: 0.05, et: 0.8, col: lea, skin: skinAt(0.07) },
      { p: [0, 1.575, 0.16], w: 0.135, up: 0.07, dn: 0.07, et: 0.7, col: lea, skin: skinAt(0.16) },
      { p: [0, 1.565, 0.225], w: 0.11, up: 0.055, dn: 0.07, col: lea, skin: skinAt(0.22) },
      { p: [0, 1.535, 0.275], w: 0.06, up: 0.02, dn: 0.04, col: dark, skin: skinAt(0.27) },
    ],
    8,
    0,
  );
  // horn: a neck and a rawhide cap
  const hs = skinAt(0.2);
  m.rod([0, 1.63, 0.185], [0, 1.725, 0.225], 0.024, 0.02, 5, dark, 0, hs);
  m.push().translate(0, 1.73, 0.228).rotate(0.4, 0, 0);
  m.cyl(0, 0, 0.02, 0, 0.036, 0.03, 6, 0xa89468, 0.1, hs);
  m.pop();

  // ---- fenders and stirrups
  for (const sx of [-1, 1]) {
    const F: [number, number, number, number][] = [
      // x, y, z, half width along z
      [0.215, 1.47, 0.03, 0.05],
      [0.305, 1.32, 0.05, 0.075],
      [0.345, 1.15, 0.08, 0.085],
      [0.36, 1.06, 0.095, 0.06],
    ];
    for (let i = 0; i < F.length - 1; i++) {
      const a = F[i]!;
      const b = F[i + 1]!;
      m.poly(
        [
          [sx * a[0], a[1], a[2] - a[3]],
          [sx * a[0], a[1], a[2] + a[3]],
          [sx * b[0], b[1], b[2] + b[3]],
          [sx * b[0], b[1], b[2] - b[3]],
        ],
        i === 1 ? lea : dark,
        0,
        skinAt(a[2]),
      );
    }
    // the stirrup: a bow of bent wood, a tread, a roller at the top
    const [stx, sty, stz] = STEED.stirrup;
    const sk = skinAt(stz);
    const wood: Col = 0x8a6a42;
    m.box(sx * stx, sty - 0.012, stz, 0.13, 0.024, 0.07, wood, 0.1, sk);
    m.box(sx * (stx - 0.062), sty + 0.06, stz, 0.016, 0.14, 0.055, wood, 0.1, sk);
    m.box(sx * (stx + 0.062), sty + 0.06, stz, 0.016, 0.14, 0.055, wood, 0.1, sk);
    m.box(sx * stx, sty + 0.135, stz, 0.14, 0.022, 0.04, dark, 0, sk);
  }

  // ---- cinches: the front one woven and pale, a flank strap behind, a brass ring where each ties off
  const UNDER = [162, 198, 234, 270, 306, 342, 378].map((d) => (d * Math.PI) / 180);
  band(m, 0.245, 0.31, UNDER, 0.012, 0x9c8f70);
  band(m, -0.13, -0.095, UNDER, 0.012, dark);
  for (const sx of [-1, 1]) {
    const p = surf(0.28, sx > 0 ? 0.15 : Math.PI - 0.15, 0.022);
    m.box(p[0], p[1], p[2], 0.014, 0.05, 0.05, brass, 0.8, skinAt(0.28));
    // latigo up to the rigging
    const q = surf(0.28, sx > 0 ? 0.62 : Math.PI - 0.62, 0.03);
    m.poly(
      [
        [p[0], p[1], p[2] - 0.016],
        [p[0], p[1], p[2] + 0.016],
        [q[0], q[1], q[2] + 0.016],
        [q[0], q[1], q[2] - 0.016],
      ],
      dark,
      0,
      skinAt(0.28),
    );
  }

  // ---- breast collar: from the swells round the front of her chest
  const BC: [number, number, number][] = [
    [0.265, 1.4, 0.3],
    [0.3, 1.33, 0.5],
    [0.24, 1.27, 0.7],
    [0.1, 1.235, 0.805],
    [0, 1.225, 0.825],
  ];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < BC.length - 1; i++) {
      const a = BC[i]!;
      const b = BC[i + 1]!;
      m.poly(
        [
          [sx * a[0], a[1] + 0.022, a[2]],
          [sx * a[0], a[1] - 0.022, a[2]],
          [sx * b[0], b[1] - 0.022, b[2]],
          [sx * b[0], b[1] + 0.022, b[2]],
        ],
        i % 2 ? lea : dark,
        0,
        i === 0 ? [S.body, S.chest, 0.8] : S.chest,
      );
    }
  }
  m.box(0, 1.225, 0.832, 0.05, 0.05, 0.012, brass, 0.8, S.chest);

  // ---- saddlebags behind the cantle, a yoke between them
  band(m, -0.46, -0.36, [40, 54, 90, 126, 140].map((d) => (d * Math.PI) / 180), 0.02, dark);
  for (const sx of [-1, 1]) {
    m.push().translate(sx * 0.3, 1.33, -0.4).rotate(0, 0, sx * -0.2);
    const sk = S.body;
    m.taper(0, 0, 0, 0.1, 0.24, 0.2, 0.85, 0.92, lea, 0, sk);
    // the flap, its strap and buckle
    m.taper(sx * 0.056, 0.045, 0, 0.012, 0.16, 0.21, 1, 0.95, lite, 0, sk);
    m.box(sx * 0.066, 0.0, 0, 0.008, 0.2, 0.03, dark, 0, sk);
    m.box(sx * 0.072, -0.04, 0, 0.008, 0.035, 0.045, brass, 0.8, sk);
    m.pop();
  }

  // ---- bedroll across the back of the saddle, strapped down
  const RY = 1.6;
  const RZ = -0.385;
  m.push().translate(0, RY, RZ).rotate(0, 0, Math.PI / 2);
  const rc = t.roll;
  m.loft(
    [
      { p: [0, -0.27, 0], rx: 0.045, rz: 0.045, col: shade(rc, 0.6), skin: S.body },
      { p: [0, -0.26, 0], rx: 0.074, rz: 0.074, col: shade(rc, 0.8), skin: S.body },
      { p: [0, -0.2, 0], rx: 0.076, rz: 0.076, col: rc, skin: S.body },
      { p: [0, -0.2, 0], rx: 0.076, rz: 0.076, col: 0xa89c80, skin: S.body },
      { p: [0, -0.17, 0], rx: 0.076, rz: 0.076, col: 0xa89c80, skin: S.body },
      { p: [0, -0.17, 0], rx: 0.076, rz: 0.076, col: rc, skin: S.body },
      { p: [0, 0.17, 0], rx: 0.076, rz: 0.076, col: rc, skin: S.body },
      { p: [0, 0.17, 0], rx: 0.076, rz: 0.076, col: 0xa89c80, skin: S.body },
      { p: [0, 0.2, 0], rx: 0.076, rz: 0.076, col: 0xa89c80, skin: S.body },
      { p: [0, 0.2, 0], rx: 0.076, rz: 0.076, col: rc, skin: S.body },
      { p: [0, 0.26, 0], rx: 0.074, rz: 0.074, col: shade(rc, 0.8), skin: S.body },
      { p: [0, 0.27, 0], rx: 0.045, rz: 0.045, col: shade(rc, 0.6), skin: S.body },
    ],
    7,
    true,
    true,
    0.5,
  );
  for (const y of [-0.1, 0.1]) {
    m.loft(
      [
        { p: [0, y - 0.014, 0], rx: 0.083, rz: 0.083, col: dark, skin: S.body },
        { p: [0, y + 0.014, 0], rx: 0.083, rz: 0.083, col: dark, skin: S.body },
      ],
      7,
      false,
      false,
      0.5,
    );
  }
  m.pop();

  // ---- a coiled rope hung from the horn on the off side
  {
    const n = 9;
    const R = 0.08;
    const cx = -0.2;
    const cy = 1.47;
    const cz = 0.2;
    const ring = (rr: number, dx: number, c: Col) => {
      const rows = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const row = [];
        for (let j = 0; j < 3; j++) {
          const b = (j / 3) * Math.PI * 2;
          const rad = rr + Math.cos(b) * 0.014;
          // the coil leans against her shoulder
          const y = cy + Math.cos(a) * rad;
          row.push({ p: [cx + dx + Math.sin(b) * 0.014 - (cy + R - y) * 0.42, y, cz + Math.sin(a) * rad] as [number, number, number], col: c, skin: skinAt(0.2) });
        }
        rows.push(row);
      }
      m.grid(rows, true, false);
    };
    ring(R, 0, 0x7c6a44);
    ring(R * 0.82, -0.02, 0x64543a);
  }

  // ---- reins: from the bit, down each side of the neck, to wherever the rein bone is
  const toModel = (y: number, z: number): YZ => [POLL[0] - Math.sin(HEAD_TILT) * z + Math.cos(HEAD_TILT) * y, POLL[1] + Math.cos(HEAD_TILT) * z + Math.sin(HEAD_TILT) * y];
  const bit = toModel(-0.05, 0.475);
  for (const sx of [-1, 1]) {
    strand(
      m,
      [
        { p: [sx * 0.08, bit[0], bit[1]], skin: S.head },
        { p: [sx * 0.135, bit[0] - 0.02, bit[1] - 0.26], skin: [S.head, S.rein, 0.3] },
        { p: [sx * 0.15, 1.52, 0.72], skin: [S.head, S.rein, 0.62] },
        { p: [sx * 0.11, 1.57, 0.5], skin: [S.head, S.rein, 0.86] },
        { p: [sx * 0.025, REIN[0], REIN[1]], skin: S.rein },
      ],
      0.009,
      shade(lea, 0.5),
    );
  }
}

// ------------------------------------------------------------------ motion

const rotY = (th: number, y: number, z: number): number => y * Math.cos(th) - z * Math.sin(th);
const rotZ = (th: number, y: number, z: number): number => y * Math.sin(th) + z * Math.cos(th);
/** Angle of a (y, z) vector round x from straight down: back is positive. */
const ang = (y: number, z: number): number => Math.atan2(-z, -y);

/** A leg's reach against its fold, tabulated once: how long it is, and which way it points, at each flex. */
interface Reach {
  f0: number;
  f1: number;
  len: Float32Array;
  dir: Float32Array;
}
const REACH_N = 40;

function reach(f0: number, f1: number, at: (f: number) => YZ): Reach {
  const len = new Float32Array(REACH_N);
  const dir = new Float32Array(REACH_N);
  for (let i = 0; i < REACH_N; i++) {
    const v = at(lerp(f0, f1, i / (REACH_N - 1)));
    len[i] = Math.hypot(v[0], v[1]);
    dir[i] = ang(v[0], v[1]);
  }
  return { f0, f1, len, dir };
}

const FORE = reach(0, 2.3, (f) => {
  const ay = KNEE[1] - SHOULDER[1];
  const az = KNEE[2] - SHOULDER[2];
  const by = FFET[1] - KNEE[1];
  const bz = FFET[2] - KNEE[2];
  return [ay + rotY(f, by, bz), az + rotZ(f, by, bz)];
});
const HIND = reach(-0.4, 1.7, (f) => {
  const ay = STIFLE[1] - HIP[1];
  const az = STIFLE[2] - HIP[2];
  const by = HOCK[1] - STIFLE[1];
  const bz = HOCK[2] - STIFLE[2];
  const cy = HFET[1] - HOCK[1];
  const cz = HFET[2] - HOCK[2];
  // the cannon turns on the hock, the two of them on the stifle
  const ly = by + rotY(-K_HOCK * f, cy, cz);
  const lz = bz + rotZ(-K_HOCK * f, cy, cz);
  return [ay + rotY(K_STIFLE * f, ly, lz), az + rotZ(K_STIFLE * f, ly, lz)];
});

const _fold = { f: 0, dir: 0 };
/** The flex that makes a leg `d` long (it is longest unflexed), and where it then points. */
function fold(r: Reach, d: number): { f: number; dir: number } {
  const L = r.len;
  let i = 0;
  if (d >= L[0]!) {
    _fold.f = r.f0;
    _fold.dir = r.dir[0]!;
    return _fold;
  }
  while (i < REACH_N - 2 && L[i + 1]! > d) i++;
  const t = Math.min(1, Math.max(0, (L[i]! - d) / Math.max(1e-6, L[i]! - L[i + 1]!)));
  _fold.f = lerp(r.f0, r.f1, (i + t) / (REACH_N - 1));
  _fold.dir = lerp(r.dir[i]!, r.dir[i + 1]!, t);
  return _fold;
}

/** A damped spring toward a moving target: hair, tails, the settle of her back under a weight. */
class Lag {
  x = 0;
  v = 0;
  constructor(
    private k: number,
    private d: number,
  ) {}
  step(target: number, dt: number): number {
    const h = Math.min(dt, 1 / 30);
    this.v += ((target - this.x) * this.k - this.v * this.d) * h;
    this.x += this.v * h;
    return this.x;
  }
}

const TAU = Math.PI * 2;
const _m4 = new THREE.Matrix4();
const _v3 = new THREE.Vector3();

export class Steed extends Base {
  /** Where the head is looking relative to the body (set by whoever drives her). */
  lookYaw = 0;
  lookPitch = 0;
  /** Reined in hard: she sits back on her hocks and slides (0..1). */
  brake = 0;
  /** How high a rear goes, 1 = all the way up. */
  rearHeight = 1;
  /** Ears pricked at something (0..1): called, or watching the drifter come. */
  alert = 0;
  /** The hooves that touched down in the last update (bits 1, 2, 4, 8: near fore, off fore, near hind, off hind). */
  struck = 0;
  /** Set on the frame she snorts by herself, for whoever makes the sound. */
  snorted = false;
  /** Metres her mouth has gone forward (+) of where a steady hand would be: a rider's rein hand follows it. */
  reinGive = 0;
  spec: SteedSpec;
  readonly legacy = typeof location !== 'undefined' && new URLSearchParams(location.search).has('oldmare');

  private st: Stride;
  /** Bits in hoof order for load-bearing feet. The skid is deliberately free. */
  contacts = 0;
  private plants = PASTERN.map(() => new HoofPlant());
  private targetZ = new Float64Array(4);
  private rearK = 0;
  private wasUp = false;
  private air = 0;
  private brakeK = 0;
  private sag = new Lag(120, 11);
  private maneB = [new Lag(70, 7), new Lag(52, 6)];
  private maneU = [new Lag(80, 7), new Lag(60, 6)];
  private maneS = [new Lag(60, 6), new Lag(46, 5)];
  private tailP = [new Lag(60, 7), new Lag(44, 6), new Lag(34, 5)];
  private tailS = [new Lag(40, 5), new Lag(30, 4.5), new Lag(24, 4)];
  private lastBob = 0;
  private heat = 0;
  // idle business
  private restSide = 0;
  private resting = false;
  private earTarget = 0;
  private attention = 0;
  private listening = [0, 0];

  /** Bearing in mare space. One ear follows the source, one guards ahead. */
  listen(bearing: number, strength = 1) {
    this.earTarget = THREE.MathUtils.clamp(bearing, -2.45, 2.45);
    this.attention = THREE.MathUtils.clamp(strength, 0, 1);
  }
  private restK = 0;
  private restT = 3;
  private ear = [0, 0];
  private earT = [1.5, 2.6];
  private earHold = [0, 0];
  private swishT = 4;
  private swish = 0;
  private snortT = 0;
  private selfSnort = 9;
  private reinW = 0;
  private reinHeld = false;
  private reinAt = new THREE.Vector3();

  constructor(spec: SteedSpec, seed = 1) {
    super();
    this.spec = spec;
    this.seed = seed;
    this.st = this.legacy ? new Stride(seed * 0.37) : new MareStride(seed * 0.37);
    this.restT = 2 + ((seed * 7) % 5);
    this.selfSnort = 6 + ((seed * 3) % 7);
    this.finish(this.legacy ? legacyMesh(spec) : steedShape(spec, 0), steedBones(this.legacy), 0.7);
    if (!this.legacy) {
      const lod = new THREE.LOD();
      lod.addLevel(this.mesh, 0);
      for (const level of [1, 2] as const) {
        const mesh = new THREE.SkinnedMesh(steedShape(spec, level), this.material);
        mesh.bind(this.rig.skeleton, this.mesh.bindMatrix);
        mesh.frustumCulled = false;
        mesh.visible = false;
        lod.addLevel(mesh, level === 1 ? 11 : 29, 0.1);
      }
      this.root.add(lod);
    }
    this.height = 1.85;
    this.radius = 0.525;
    this.headBone = S.head;
    this.headOff.set(0, -0.41, 0.37);
    if (spec.tack) {
      this.seat = new THREE.Object3D();
      this.seat.position.set(STEED.seat[0], STEED.seat[1] - BODY[0], STEED.seat[2] - BODY[1]);
      this.rig.bones[S.body]!.add(this.seat);
    }
  }

  /** Another saddle and blanket on her: the same points, coloured again. */
  dress(tack: SteedTack): void {
    this.spec = { ...this.spec, tack };
    if (this.legacy) return;
    const lod = this.mesh.parent as THREE.LOD;
    lod.levels.forEach(({ object }, level) => {
      const mesh = object as THREE.SkinnedMesh;
      // (the one she came in is every such horse's)
      if (!shared.has(mesh.geometry)) mesh.geometry.dispose();
      mesh.geometry = mareMesh(this.spec, level as 0 | 1 | 2, STEED.stirrup).geometry({ skinned: true });
    });
  }

  /** Where hoof `i` (near fore, off fore, near hind, off hind) is, in the world as last drawn. */
  hoof(i: number, out: THREE.Vector3): THREE.Vector3 {
    return this.rig.bones[PASTERN[i]!]!.getWorldPosition(out);
  }

  /** The stride clock: whole numbers are strides, and the near hind lands on each. */
  get stride(): number {
    return this.st.clock;
  }
  set stride(v: number) {
    this.st.set(v, this.speed);
    for (const plant of this.plants) plant.reset();
  }

  /** 0 running free .. 1 sat back on her hocks in a slide. */
  get sliding(): number {
    return this.brakeK;
  }

  /** 0 on all fours .. 1 standing on her hind legs. */
  get rearing(): number {
    return this.rearK;
  }

  /** A snort: the head drops and shakes, the lips flutter. */
  snort(): void {
    this.snortT = 0.55;
  }

  /** Weight coming onto her back (+) or off it (-): she gives under it and comes back. */
  load(k: number): void {
    this.sag.v -= 0.9 * k;
    this.ear[0] = this.ear[1] = -0.6;
    this.earHold[0] = this.earHold[1] = 0.5;
  }

  /**
   * Put the reins in a rider's hand. Call after her update and once the rider
   * is where they will be drawn; `w` is how firmly the hand has them (0 drops
   * them back on her neck).
   */
  reinTo(hand: THREE.Object3D, rider: THREE.Object3D, w: number, other?: THREE.Object3D): void {
    this.reinW = w;
    this.reinHeld = true;
    if (w <= 0.001) return;
    // where the hand is on the rider as last posed, carried to where the rider is now
    _m4.copy(rider.matrixWorld).invert();
    _v3.setFromMatrixPosition(hand.matrixWorld);
    if (other) {
      const m = other.matrixWorld.elements;
      _v3.set((_v3.x + m[12]) / 2, (_v3.y + m[13]) / 2, (_v3.z + m[14]) / 2);
    }
    _v3.applyMatrix4(_m4);
    rider.updateWorldMatrix(true, false);
    _v3.applyMatrix4(rider.matrixWorld);
    const body = this.rig.bones[S.body]!;
    body.updateWorldMatrix(true, false);
    _m4.copy(body.matrixWorld).invert();
    this.reinAt.copy(_v3).applyMatrix4(_m4);
    const rein = this.rig.bones[S.rein]!;
    const rest = this.rig.rest[S.rein]!;
    rein.position.set(lerp(rest.x, this.reinAt.x, w), lerp(rest.y, this.reinAt.y, w), lerp(rest.z, this.reinAt.z, w));
    if (!this.legacy && this.spec.tack) this.drapeReins();
  }

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    this.struck = 0;
    this.snorted = false;
    const sp = Math.max(0, this.speed);
    const st = this.st;
    st.step(dt, sp);
    const g = st.gait;
    const moving = smooth(0.05, 0.7, sp);
    const idle = 1 - moving;
    const [mw, mt, mc, mg] = g.mix;
    const t = this.t + this.seed * 1.3;

    // ---- the stride clock, and the hooves that land on it
    const grounded = !this.airborne && !this.dead;
    if (grounded && this.rearK < 0.3) this.struck = st.struck;
    const c = st.clock - Math.floor(st.clock);

    // ---- one-shots: the rear goes up through the windup, hangs, and comes down
    const act = this.curve(dt);
    let rearT = 0;
    if (act.name === 'rear' || act.name === 'claw' || act.name === 'slam') {
      rearT = (act.u < 0.5 ? smooth(0, 1, act.u * 2) : 1 - smooth(0.25, 1, (act.u - 0.5) * 2)) * this.rearHeight;
    }
    this.rearK += (rearT - this.rearK) * (1 - Math.exp(-dt * 16));
    const rear = this.dead ? 0 : this.rearK;
    if (rear > 0.35) this.wasUp = true;
    else if (this.wasUp && rear < 0.12) {
      // the forefeet come down
      this.wasUp = false;
      if (grounded) this.struck |= 3;
      this.sag.v -= 0.5;
    }
    this.air += ((this.airborne ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 10));
    this.brakeK += (Math.min(1, Math.max(0, this.brake)) - this.brakeK) * (1 - Math.exp(-dt * 9));
    const air = this.air;
    const bk = this.brakeK * (1 - rear);
    this.heat = Math.min(1, Math.max(0, this.heat + (sp > 9 ? dt / 7 : -dt / 12)));

    // ---- the barrel: a walk sways, a trot bounces, a canter rocks, a gallop gathers and flies
    const w2 = Math.cos(2 * TAU * (c - 0.1));
    const t2 = Math.cos(2 * TAU * (c - 0.47));
    const cant = Math.cos(TAU * (c - 0.92));
    const gal = Math.cos(TAU * (c - 0.95));
    const gather = mc * 0.5 * Math.cos(TAU * (c - 0.65)) + mg * Math.cos(TAU * (c - 0.77));
    let bob = mw * moving * (-0.012 * w2 - 0.012) + mt * (0.032 * t2 - 0.012) + mc * (0.045 * Math.cos(TAU * (c - 0.65)) - 0.02) + mg * (0.05 * Math.cos(TAU * (c - 0.77)) - 0.03);
    bob *= 1 - air;
    let pitch = (mc * -0.075 * cant + mg * -0.055 * gal) * (1 - air);
    const nod = mw * moving * (this.legacy ? .075 : .143) * Math.cos(2 * TAU * (c - 0.25)) + mt * (this.legacy ? .016 : .052) * t2
      + (this.legacy ? 0 : .086 * mc * Math.cos(TAU * (c - .35)));
    const sway = mw * moving * 0.022 * Math.sin(TAU * c) + mt * 0.012 * Math.sin(TAU * c);
    const breath = Math.sin(t * (1.5 + this.heat * 2.6));
    const bobVel = dt > 0 ? (bob - this.lastBob) / dt : 0;
    this.lastBob = bob;
    const sag = this.sag.step(0, dt);

    // weight on a resting hind leg at a stand, changed every so often
    this.restT -= dt;
    if (this.restT <= 0) {
      this.restT = 6 + ((this.t * 13 + this.seed * 5) % 7);
      if (this.legacy) this.restSide = this.restSide === 0 ? (Math.floor(this.t * 3 + this.seed) % 2 ? 1 : -1) : 0;
      else {
        this.resting = !this.resting;
        if (this.resting) this.restSide = this.restSide ? -this.restSide : (this.seed % 2 ? 1 : -1);
      }
    }
    const wantRest = sp < 0.1 && rear < 0.05 && bk < 0.05 && !this.airborne ? 1 : 0;
    const weight = this.legacy ? Math.abs(this.restSide) : Number(this.resting);
    this.restK += (wantRest * weight - this.restK) * (1 - Math.exp(-dt * (wantRest ? 2.2 : 9)));
    const rest = this.restK;
    const restSide = this.restSide || 1;

    const lean = THREE.MathUtils.clamp(-this.turn * 0.07 * smooth(2, 12, sp), -0.28, 0.28);
    R[S.body * 3] = pitch - gather * 0.035 - bk * 0.26 + this.flinchX * 0.4;
    R[S.body * 3 + 2] = lean + sway + restSide * rest * 0.03 + this.flinchX * 0.3;
    O[S.body * 3 + 1] = bob + sag + Math.sin(t * 1.7) * 0.004 * idle - rest * 0.012 - bk * 0.1;
    O[S.body * 3 + 2] = -bk * 0.09;
    if (!this.legacy) {
      O[S.body * 3] = -0.04 * restSide * rest;
      O[S.chest * 3] = 0.031 * restSide * rest;
      R[S.body * 3 + 2] += 0.026 * restSide * rest;
    }
    R[S.chest * 3] = gather * 0.07 - pitch * 0.2;
    if (!this.legacy) {
      // Rock onto the trailing hind, lift the forehand, then fold the loin
      // as the hind feet pass underneath in suspension.
      R[S.chest * 3] += mc * .039 * cant + mg * .05 * gal;
      O[S.chest * 3 + 2] = -.042 * gather;
      O[S.body * 3 + 1] -= .032 * bk;
    }
    R[S.chest * 3 + 1] = THREE.MathUtils.clamp(this.turn * 0.1, -0.24, 0.24);
    R[S.chest * 3 + 2] = -sway * 1.6;
    // the ribs spread as she breathes, harder when she is blown
    const ribs = 1 + breath * (0.008 + this.heat * 0.022) * (1 - moving * 0.6);
    r.bones[S.chest]!.scale.set(ribs, 1, 1);

    if (rear > 0.001) {
      // up on the hocks: turn about the hips, sink a little onto them
      const th = -0.95 * rear;
      const hy = HIP[1] - BODY[0];
      const hz = HIP[2] - BODY[1];
      R[S.body * 3] += th;
      O[S.body * 3 + 1] += hy - rotY(th, hy, hz) - 0.09 * rear;
      O[S.body * 3 + 2] += hz - rotZ(th, hy, hz) - 0.06 * rear;
      R[S.chest * 3] += -0.08 * rear;
    }

    // ---- neck and head: carried proud at a stand, low and swinging at a walk, stretched flat out at a gallop
    const shake = this.snortT > 0 ? Math.sin(this.snortT * 44) * Math.sin(Math.min(1, this.snortT / 0.55) * Math.PI) : 0;
    const dip = this.snortT > 0 ? Math.sin((1 - this.snortT / 0.55) * Math.PI) : 0;
    if (this.snortT > 0) this.snortT -= dt;
    this.selfSnort -= dt * (idle > 0.9 ? 1 : 0);
    if (this.selfSnort <= 0) {
      this.selfSnort = 9 + ((this.t * 7 + this.seed * 3) % 11);
      this.snort();
      this.snorted = true;
    }
    const reachOut = mc * 0.07 * Math.cos(TAU * (c - 0.35)) + mg * (this.legacy ? .1 : .169) * Math.cos(TAU * (c - 0.3));
    const lp = this.lookPitch;
    const ly = this.lookYaw;
    const turnLook = THREE.MathUtils.clamp(this.turn * 0.14, -0.35, 0.35);
    R[S.neck1 * 3] = mw * moving * 0.16 + mt * 0.05 + mc * 0.12 + mg * 0.34 + nod * 0.6 - pitch * 0.6 + reachOut + Math.sin(t * 0.6) * 0.03 * idle + lp * 0.66 + rear * 0.42 - bk * 0.3 - this.flinchX * 0.8 + dip * 0.12 + this.heat * idle * 0.2;
    R[S.neck1 * 3 + 1] = Math.sin(t * 0.37) * 0.16 * idle * (1 - Math.abs(lp) * 0.6) + ly * 0.4 + turnLook;
    R[S.neck2 * 3] = mg * 0.1 + nod * 0.4 - pitch * 0.3 + lp * 0.22 + rear * 0.18 + dip * 0.1;
    R[S.neck2 * 3 + 1] = ly * 0.35 + turnLook * 0.6;
    R[S.head * 3] = -(mg * 0.3 + mc * 0.08) - nod * 0.3 + mt * 0.07 + Math.sin(t * 0.9) * 0.03 * idle - lp * 0.3 + rear * 0.22 + bk * 0.32 + dip * 0.1;
    R[S.head * 3 + 1] = ly * 0.25 + shake * 0.07;
    R[S.head * 3 + 2] = shake * 0.16 - turnLook * 0.3;
    R[S.jaw * 3] = rear * 0.34 + Math.max(0, shake) * 0.12 + bk * 0.14;
    // With the drifter away Horse.idle eases lookPitch up to 1.5. Fold
    // the neck at its root, open the poll and crop close to the ground.
    const graze = this.legacy ? 0 : idle * smooth(0.12, 1.5, lp) * (1 - rear);
    if (graze > 0) {
      R[S.neck1 * 3] += graze * (0.68 + 0.024 * Math.sin(t * 2.7));
      R[S.neck2 * 3] += graze * 0.07;
      R[S.head * 3] -= graze * 1.39;
      // Let the shoulder slide down over the leading foreleg. The neck
      // stretches along its own axis, keeping the lips clear of the toe.
      O[S.neck1 * 3 + 2] += 0.08 * graze;
      O[S.neck1 * 3 + 1] -= 0.055 * graze;
      O[S.neck2 * 3 + 2] += 0.10 * graze;
      O[S.head * 3 + 2] += 0.062 * graze;
      R[S.jaw * 3] += graze * (0.06 + 0.045 * Math.sin(t * 9));
      O[S.chest * 3 + 1] -= 0.05 * graze;
    }
    if (!this.legacy) {
      O[S.neck2*3+2] = .046*mg + .23*reachOut;
      R[S.head*3] -= .105*mg + .48*reachOut;
    }
    this.reinGive = THREE.MathUtils.clamp(R[S.neck1 * 3]! * 0.18 - bk * 0.12, -0.1, 0.12);

    // ---- ears: forward when something has her eye, flat back at a run or in a temper, and never still for long
    for (let i = 0; i < 2; i++) {
      this.earT[i]! -= dt;
      if (this.earT[i]! <= 0) {
        this.earT[i] = 1.2 + ((this.t * (11 + i * 6) + this.seed) % 4);
        this.ear[i] = -0.7;
        this.earHold[i] = 0.22 + ((this.t * 5 + i) % 3) * 0.12;
      }
      if (this.earHold[i]! > 0) this.earHold[i]! -= dt;
      else this.ear[i]! += (0 - this.ear[i]!) * (1 - Math.exp(-dt * 14));
      const flat = Math.max(mg * 0.7 + mc * 0.3, rear, bk, Math.min(1, Math.abs(this.flinchX) * 3));
      const b = i === 0 ? S.earL : S.earR;
      const side = i === 0 ? 1 : -1;
      R[b * 3] = lerp(0.12 + this.alert * 0.22, -0.95, flat) + this.ear[i]! * 0.5 * (1 - flat);
      R[b * 3 + 1] = side * (this.ear[i]! * -1.1 * (1 - flat) + shake * 0.2);
      R[b * 3 + 2] = side * (-0.1 - flat * 0.25) + shake * 0.3;
      if (!this.legacy) {
        const a = this.earTarget;
        const follow = side * a > 0 ? 1 : 0.18;
        const goal = this.attention * a * follow * (1 - flat * 0.72);
        this.listening[i] += (goal - this.listening[i]) * (1 - Math.exp(-dt * 12));
        R[b * 3 + 1] += this.listening[i];
        R[b * 3 + 2] -= 0.16 * this.listening[i];
        R[b * 3] -= Math.abs(this.listening[i]) * 0.14;
      }
    }
    this.attention *= Math.exp(-dt * 2.4);

    // ---- the legs: each hoof on its own beat, on the ground while its cycle is under the duty
    const thb = R[S.body * 3]!;
    const By = BODY[0] + O[S.body * 3 + 1]!;
    const Bz = BODY[1] + O[S.body * 3 + 2]!;
    const thc = thb + R[S.chest * 3]!;
    const Cy = By + rotY(thb, CHEST[0] - BODY[0], CHEST[1] - BODY[1]);
    const Cz = Bz + rotZ(thb, CHEST[0] - BODY[0], CHEST[1] - BODY[1]);
    const run = mc + mg;
    const liftF = (mw * 0.1 + mt * 0.2 + mc * 0.27 + mg * 0.34) * moving;
    const liftH = (mw * 0.07 + mt * 0.15 + mc * 0.2 + mg * 0.26) * moving;
    const half = g.duty * g.stride * 0.5;
    const plant = smooth(0.02, 0.25, sp);
    this.contacts = 0;
    for (let i = 0; i < 4; i++) {
      const fore = i < 2;
      const left = i % 2 === 0;
      const u = fore ? (left ? S.flu : S.fru) : left ? S.hlf : S.hrf;
      const fet = fore ? FFET : HFET;
      // (as far as the ground goes by while it is down, so that it stays where it landed)
      const A = half * plant;
      const ci = st.cycle(i);
      let tz = fet[2] + (fore ? -0.012 * mw - 0.06 * (1 - mw) : 0.02 + 0.1 * run) * moving;
      let ty: number = fet[1];
      if (fore) {
        tz += (left ? 0.16 : -0.10) * graze;
        ty += Math.sin(graze * Math.PI) * 0.05;
      }
      let curl = 0;
      if (ci < g.duty) {
        const k = ci / g.duty;
        tz += A * (1 - 2 * k);
        if (this.legacy) {
          ty -= 0.012 * Math.sin(Math.PI * k) * moving;
          curl = smooth(0.78, 1, k) * 0.45 * moving;
        }
      } else {
        const k = (ci - g.duty) / (1 - g.duty);
        tz += -A + 2 * A * (k * k * (3 - 2 * k));
        const up = Math.sin(Math.PI * Math.pow(k, 0.8));
        ty += (fore ? liftF : liftH) * up;
        curl = (fore ? 1.0 : 0.7) * up * moving + 0.45 * moving * (1 - smooth(0, 0.2, k));
        if (!this.legacy) {
          // Break over the toe AFTER release, fold early and reach out
          // before touchdown. The hind limbs gather under the barrel.
          const sweep = Math.sin(TAU * k);
          tz -= sweep * (fore ? .09 + .145 * run : .055 + .105 * run) * moving;
          curl = (fore ? .96 : .68) * up * moving * (1 - smooth(.58,.94,k));
          ty += .04 * run * Math.sin(Math.PI*k);
        }
      }
      this.targetZ[i] = tz;
      if (grounded && ci < g.duty && rear < .01 && bk < .01 && air < .01 && sp >= .25) this.contacts |= 1 << i;
      if (!fore && rest > 0.001 && (left ? 1 : -1) === restSide) {
        // the resting leg: hock bent, the toe tipped on the ground
        ty += 0.045 * rest;
        tz += 0.07 * rest;
        curl += 0.7 * rest;
      }
      if (bk > 0.001) {
        // sliding: hind feet under her, forefeet braced out in front
        const sz = fet[2] + (fore ? 0.3 + 0.03 * Math.sin(this.t * 31 + i * 2) : 0.36 + (left ? 0.05 : -0.03));
        tz = lerp(tz, sz, bk);
        ty = lerp(ty, fet[1], bk);
        curl *= 1 - bk;
      }
      if (rear > 0.001 && !fore) {
        tz = lerp(tz, fet[2], Math.min(1, rear * 3));
        ty = lerp(ty, fet[1], Math.min(1, rear * 3));
        curl *= 1 - Math.min(1, rear * 3);
      }
      // parent of this leg: where its pivot is, and how it is turned
      const thp = fore ? thc : thb;
      const piv = fore ? SHOULDER : HIP;
      const base = fore ? CHEST : BODY;
      const py = (fore ? Cy : By) + rotY(thp, piv[1] - base[0], piv[2] - base[1]);
      const pz = (fore ? Cz : Bz) + rotZ(thp, piv[1] - base[0], piv[2] - base[1]);
      if (air > 0.001) {
        // over a jump: forelegs folded up under her, hind legs trailing
        const ay = py - (fore ? 0.62 : 0.86);
        const az = pz + (fore ? 0.2 : -0.36);
        ty = lerp(ty, ay, air);
        tz = lerp(tz, az, air);
        curl = lerp(curl, fore ? 0.9 : 0.5, air);
      }
      let vy = rotY(-thp, ty - py, tz - pz);
      let vz = rotZ(-thp, ty - py, tz - pz);
      let d = Math.hypot(vy, vz);
      const tab = fore ? FORE : HIND;
      const over = d - tab.len[0]!;
      if (over > 0) {
        // the shoulder (or the hip) gives a little toward a foot it cannot reach
        const give = Math.min(over, fore ? 0.11 : 0.08);
        O[u * 3 + 1] = (vy / d) * give;
        O[u * 3 + 2] = (vz / d) * give;
        vy -= (vy / d) * give;
        vz -= (vz / d) * give;
        d -= give;
      }
      const fl = fold(tab, d);
      let thu = ang(vy, vz) - fl.dir;
      let f = fl.f;
      if (fore && rear > 0.001) {
        // forefeet off the ground and striking at the air
        const paw = Math.sin(this.t * 10 + (left ? 0 : Math.PI));
        const k = Math.min(1, rear * 2.2);
        thu = lerp(thu, -0.75 - paw * 0.28, k);
        f = lerp(f, 1.35 + paw * 0.45, k);
        curl = lerp(curl, 0.7, k);
        O[u * 3 + 1] *= 1 - k;
        O[u * 3 + 2] *= 1 - k;
      }
      R[u * 3] = thu;
      let total = thp + thu;
      if (fore) {
        R[(u + 1) * 3] = f;
        total += f;
        R[(u + 2) * 3] = -total + curl;
      } else {
        R[(u + 1) * 3] = K_STIFLE * f;
        R[(u + 2) * 3] = -K_HOCK * f;
        total += (K_STIFLE - K_HOCK) * f;
        R[(u + 3) * 3] = -total + curl;
      }
    }

    // ---- mane: lifts off the neck and streams with speed, bounces with the stride, swings wide of a turn
    const fly = smooth(1.5, 11.5, sp);
    for (let i = 0; i < 2; i++) {
      const b = i === 0 ? S.mane1 : S.mane2;
      const fl = (Math.sin(t * (8.7 + i * 2.3) + i * 1.9) * 0.6 + Math.sin(t * 14.1 + i)) * 0.018 * fly;
      const back = this.maneB[i]!.step((this.legacy ? -0.27 : -0.14) * fly - 0.1 * rear + bk * 0.12, dt);
      const up = this.maneU[i]!.step((this.legacy ? 0.23 : 0.093) * smooth(3.5, 13, sp) + fl - bobVel * 0.035 + 0.02 * Math.sin(t * 0.8 + i) * idle, dt);
      const side = this.maneS[i]!.step(-this.turn * 0.05 * (0.3 + fly) + 0.07 * fly + shake * 0.03, dt);
      O[b * 3] = side;
      O[b * 3 + 1] = Math.max(-0.03, up);
      O[b * 3 + 2] = back;
    }

    // ---- tail: hangs and switches at a stand, lifts and streams at a run, trails to the inside of a turn
    this.swishT -= dt;
    if (this.swishT <= 0) {
      this.swishT = 2.5 + ((this.t * 9 + this.seed * 2) % 5);
      this.swish = (Math.floor(this.t * 5) % 2 ? 1 : -1) * 0.9;
    }
    this.swish *= Math.exp(-dt * (this.legacy ? 3.2 : 2.3));
    const stream = (this.legacy ? 1.3 : .91) * smooth(2, 12, sp) + rear * 0.5 + bk * 0.5 + air * 0.3;
    const sk = Math.min(1, stream);
    const whip = Math.sin(t * (2.2 + fly * 9)) * (0.05 + fly * 0.09);
    const inside = THREE.MathUtils.clamp(this.turn * 0.22, -0.6, 0.6);
    const tb = [S.tail1, S.tail2, S.tail3];
    const share = [0.5, 0.42, 0.3];
    for (let i = 0; i < 3; i++) {
      const b = tb[i]!;
      const px = this.tailP[i]!.step(stream * share[i]! + (i === 0 ? 0.06 : 0) - bobVel * 0.05 * (i + 1), dt);
      const lat = this.tailS[i]!.step(inside * (0.5 + i * 0.3) + this.swish * idle * (0.3 + i * 0.35) + whip * (i + 1) * 0.5 + this.flinchX, dt);
      R[b * 3] = px + Math.sin(t * (5 + fly * 6) - i * 1.3) * 0.05 * fly;
      if (!this.legacy) {
        R[b*3] += fly * ((i===0 ? .11 : i===1 ? -.055 : -.27) + (.11+.04*i)*Math.sin(TAU*c-i*1.55));
      }
      R[b * 3 + 1] = -lat * sk;
      R[b * 3 + 2] = lat * (1 - sk);
    }

    if (this.dead) {
      // down on her side
      const k = smooth(0, 0.5, this.deadT);
      const fall = k * k;
      const side = this.seed % 2 ? 1 : -1;
      R[S.body * 3] = 0;
      R[S.body * 3 + 2] = side * fall * 1.5;
      O[S.body * 3 + 1] = -fall * (BODY[0] - 0.3) + Math.sin(Math.min(1, this.deadT / 0.7) * Math.PI) * 0.07;
      R[S.chest * 3] = 0;
      for (const u of [S.flu, S.fru]) {
        R[u * 3] = lerp(R[u * 3]!, -0.5 + (u === S.flu ? 0.25 : 0), k);
        R[(u + 1) * 3] = lerp(R[(u + 1) * 3]!, 0.7, k);
        R[(u + 2) * 3] = lerp(R[(u + 2) * 3]!, 0.3, k);
        O[u * 3 + 1] = O[u * 3 + 2] = 0;
      }
      for (const u of [S.hlf, S.hrf]) {
        R[u * 3] = lerp(R[u * 3]!, 0.3 - (u === S.hlf ? 0.25 : 0), k);
        R[(u + 1) * 3] = lerp(R[(u + 1) * 3]!, 0.5, k);
        R[(u + 2) * 3] = lerp(R[(u + 2) * 3]!, -0.7, k);
        R[(u + 3) * 3] = lerp(R[(u + 3) * 3]!, 0.3, k);
        O[u * 3 + 1] = O[u * 3 + 2] = 0;
      }
      R[S.neck1 * 3] = lerp(R[S.neck1 * 3]!, 0.5, k);
      R[S.neck1 * 3 + 1] = 0;
      R[S.neck2 * 3] = lerp(R[S.neck2 * 3]!, 0.2, k);
    }
    r.apply();
    if (!this.legacy) {
      if (grounded && rear < .01 && bk < .01 && air < .01 && sp >= .25) {
        this.root.updateWorldMatrix(true, true);
        for (let i = 0; i < 4; i++) {
          const p = PASTERN[i];
          this.plants[i].solve(this.root, r.bones[p - (i < 2 ? 2 : 3)], r.bones[p],
            this.targetZ[i], i % 2 === 0, st.cycle(i), g.duty);
        }
      } else {
        for (const plant of this.plants) plant.reset();
      }
    }
    // with nobody holding them the reins fall back on her neck (whoever has them calls reinTo after this)
    if (!this.reinHeld) this.reinW *= Math.exp(-dt * 9);
    this.reinHeld = false;
    if (this.reinW > 0.001) {
      const rein = r.bones[S.rein]!;
      const rs = r.rest[S.rein]!;
      rein.position.set(lerp(rs.x, this.reinAt.x, this.reinW), lerp(rs.y, this.reinAt.y, this.reinW), lerp(rs.z, this.reinAt.z, this.reinW));
    }
    if (!this.legacy && this.spec.tack) this.drapeReins();
  }

  /** Keep slack below the midpoint of bit and hand. As she reaches forward
   * the span increases and the two reins pull straight. */
  private drapeReins(): void {
    const {bones,rest}=this.rig;
    const head=bones[S.head];
    head.updateWorldMatrix(true,false);
    _m4.copy(bones[S.body].matrixWorld).invert();
    const bit = _v3.set(0,-.375,.24).applyMatrix4(head.matrixWorld).applyMatrix4(_m4);
    const hand=bones[S.rein].position;
    const slack = .035 + .25*(1-smooth(.89,1.26,bit.distanceTo(hand)));
    const mid=bones[S.bight].position;
    mid.copy(bit).lerp(hand,.5);
    mid.y -= slack;
    mid.x *= .65;
    mid.z = lerp(mid.z,rest[S.bight].z,.1);
  }
}
