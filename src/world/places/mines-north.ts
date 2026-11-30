// The north workings under Brasscap: the Hollow and Candlewick, the Pump House, the Sump, the Singing Cave.
import * as THREE from 'three';
import type { MeshBuilder } from '../../chars/build';
import { shade, type Col } from '../../chars/build';
import { hash1 } from '../../core/noise';
import type { Dresser } from '../dress';
import { chamber, galleryPath } from '../mines';
import type { KeepOut } from '../scatter';
import { WOOD, barrel, bench, crate } from '../props/town';
import { chamberLamps, hang, oreCart } from './workings';

type V3 = [number, number, number];

const TIM: Col = 0x5a4130;
const TIM_D: Col = 0x46321f;
const PLANK: Col = 0x8a6a48;
const IRON: Col = 0x2f2c2a;
const RUST: Col = 0x6a3d2a;
const TIN: Col = 0x7f8388;
const CANVAS: Col = 0xcfc3a4;
const ROCK: Col = 0x8a7462;
const ROCK_D: Col = 0x5e4e44;
const ORE: Col = 0x6a5a52;
const BRASS: Col = 0xc9973a;
const FLAME: Col = [6.5, 3.4, 1.0];
const CANDLE: Col = [7.5, 4.4, 1.3];
const GLOW: Col = [3.4, 2.0, 0.75];
const GLOW_DIM: Col = [1.7, 0.95, 0.36];
const EMBER: Col = [5.5, 1.7, 0.4];
const FILL = 0xffc890;
const CLOTH: Col[] = [0x9a3a2c, 0x4f6478, 0xd8ccb4, 0xb8893a, 0x4f6b54, 0x6e5a7a, 0xc9bfa6, 0x7a4a3a];
const WALLS: Col[] = [WOOD.grey, WOOD.raw, WOOD.tan, 0x7a5a44, 0x6f6a5c, WOOD.red, 0x8a7a5e];
const DOORS: Col[] = [0x4f6b54, 0x4f6478, 0x8c3a2a, 0xb8893a, 0x3d5a5e, 0x6a4a34];

/** A steady random number in [0, 1) from any number. */
const R = (n: number): number => hash1(Math.round(n * 131.7) + 977);
const pick = <T>(a: T[], r: number): T => a[Math.min(a.length - 1, Math.floor(r * a.length))]!;

/** The builder with world x/z as its own x/z and y measured up from `y` (a chamber's floor). */
function stage(d: Dresser, x: number, z: number, y: number, fn: (m: MeshBuilder) => void): void {
  const m = d.at(x, z, 0, y);
  m.translate(-x, 0, -z);
  fn(m);
  m.pop();
}

/** Drop an instance of a kind at a point of the frame `m` is in. */
function put(d: Dresser, m: MeshBuilder, kind: string, x: number, y: number, z: number, scale = 1, tint = 1): void {
  const p = m.xf(x, y, z);
  d.put(kind, p.x, p.y, p.z, R(p.x * 3.1 + p.z * 1.7) * 6.28, scale, tint);
}

/** Upright boards on the plane z = 0 of the frame, facing +z, one quad each. `y1` may vary along x. */
function boards(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number | ((x: number) => number), col: Col, seed: number, bw = 0.3, ragged = 0, both = false): void {
  const n = Math.max(1, Math.round((x1 - x0) / bw));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const b = a + w;
    const c = shade(col, 0.72 + 0.42 * R(seed * 7.3 + i * 3.7));
    const drop = ragged * R(seed * 1.9 + i * 5.3);
    const ya = (typeof y1 === 'number' ? y1 : y1(a)) - drop;
    const yb = (typeof y1 === 'number' ? y1 : y1(b)) - drop;
    const i0 = m.vert(a, y0, 0, shade(c, 0.8), 0);
    const i1 = m.vert(b, y0, 0, shade(c, 0.8), 0);
    const i2 = m.vert(b, yb, 0, c, 0);
    const i3 = m.vert(a, ya, 0, c, 0);
    m.quadI(i0, i1, i2, i3);
    if (both) m.quadI(i1, i0, i3, i2);
  }
}

/** A plank floor with its top at y: boards `bw` wide laid side by side along x (or along z), each `len` long. */
function planks(m: MeshBuilder, x0: number, x1: number, z0: number, z1: number, y: number, alongZ: boolean, seed: number, col: Col = PLANK, bw = 0.32): void {
  const span = alongZ ? x1 - x0 : z1 - z0;
  const n = Math.max(1, Math.round(span / bw));
  const w = span / n;
  for (let i = 0; i < n; i++) {
    const c = shade(col, 0.7 + 0.4 * R(seed * 3.3 + i * 7.1));
    const j = (R(seed + i * 2.3) - 0.5) * 0.08;
    if (alongZ) m.box(x0 + (i + 0.5) * w, y - 0.04, (z0 + z1) / 2 + j, w - 0.02, 0.08, z1 - z0, c, 0);
    else m.box((x0 + x1) / 2 + j, y - 0.04, z0 + (i + 0.5) * w, x1 - x0, 0.08, w - 0.02, c, 0);
  }
}

/** A ladder between two points; `nx, nz` is the direction its rungs run. */
function ladder(m: MeshBuilder, a: V3, b: V3, nx: number, nz: number, w = 0.46): void {
  for (const s of [-1, 1]) m.rod([a[0] + nx * w * 0.5 * s, a[1], a[2] + nz * w * 0.5 * s], [b[0] + nx * w * 0.5 * s, b[1], b[2] + nz * w * 0.5 * s], 0.035, 0.035, 4, TIM, 0);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.floor(len / 0.32);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    m.rod([x - nx * w * 0.5, y, z - nz * w * 0.5], [x + nx * w * 0.5, y, z + nz * w * 0.5], 0.022, 0.022, 3, shade(PLANK, 0.9), 0);
  }
}

/** A solid flight of steps climbing along local +z from (x, y, z). Returns its run. */
function flight(d: Dresser, x: number, y: number, z: number, yaw: number, rise: number, width = 1.3, rail: -1 | 0 | 1 = 1, seed = 1): number {
  const n = Math.ceil(rise / 0.25);
  const RISE = rise / n;
  const RUN = 0.32;
  d.place(
    x,
    z,
    yaw,
    (m) => {
      for (let i = 0; i < n; i++) m.box(0, (i + 1) * RISE - 0.04, (i + 0.5) * RUN, width, 0.08, RUN + 0.05, shade(PLANK, 0.72 + 0.36 * R(seed * 9 + i * 3.1)), 0);
      for (const sx of [-1, 1]) {
        m.rod([(sx * width) / 2, -0.12, -0.1], [(sx * width) / 2, rise - 0.14, n * RUN], 0.09, 0.09, 4, TIM, 0);
        m.box((sx * width) / 2, rise * 0.25 - 0.2, n * RUN * 0.5, 0.11, rise * 0.5 + 0.4, 0.11, TIM_D, 0);
        m.box((sx * width) / 2, rise * 0.5 - 0.2, n * RUN - 0.1, 0.12, rise + 0.3, 0.12, TIM_D, 0);
      }
      if (rail !== 0) {
        const rx = (rail * width) / 2;
        m.rod([rx, 0.95, 0], [rx, rise + 0.98, n * RUN], 0.04, 0.04, 4, shade(TIM, 1.2), 0);
        for (let i = 0; i <= n; i += 4) m.box(rx, i * RISE + 0.45, i * RUN, 0.07, 1.0, 0.07, TIM, 0);
      }
    },
    y,
  );
  for (let i = 0; i < n; i++) d.solid(x, z, yaw, y, 0, (i + 1) * RISE - 0.3, (i + 0.5) * RUN, width / 2, 0.3, RUN / 2 + 0.02);
  return n * RUN;
}

/** A sagging rope from a to b (world, absolute y) with lanterns hung along it. */
function swag(d: Dresser, a: V3, b: V3, sag: number, step = 1.5, seed = 1, red = 0.14): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(3, Math.round(L / step));
  const m = d.at(a[0], a[2], 0, a[1]);
  m.translate(-a[0], -a[1], -a[2]);
  let prev: V3 = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    m.rod(prev, p, 0.018, 0.018, 3, 0x2a221c, 0);
    if (i < n) d.put(R(seed * 5.1 + i * 3.3) < red ? 'mn_bulb_r' : 'mn_bulb', p[0], p[1], p[2], R(i + seed) * 6, 0.9 + 0.45 * R(seed * 2.7 + i * 1.3));
    prev = p;
  }
  m.pop();
}

/** A washing line between two points of the frame, hung with shirts, sheets and long johns. */
function washing(m: MeshBuilder, a: V3, b: V3, seed: number, sag = 0.22): void {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const L = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz, dx);
  const n = Math.max(2, Math.round(L / 0.85));
  let prev: V3 = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p: V3 = [a[0] + dx * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + dz * t];
    m.rod(prev, p, 0.012, 0.012, 3, 0x8a7a5a, 0);
    if (i < n && R(seed * 3.7 + i) > 0.18) {
      const r = R(seed * 9.1 + i * 2.3);
      const c = shade(pick(CLOTH, R(seed * 1.3 + i * 7.7)), 0.85 + 0.25 * R(i + seed));
      m.push().translate(p[0], p[1], p[2]).rotate((R(i * 3 + seed) - 0.5) * 0.25, yaw, 0);
      if (r < 0.3) {
        // a sheet
        m.box(0, -0.48, 0, 0.74, 0.95, 0.02, shade(CANVAS, 0.8 + 0.25 * R(i)), 0);
      } else if (r < 0.62) {
        // a shirt: body and two sleeves
        m.box(0, -0.33, 0, 0.42, 0.62, 0.025, c, 0);
        for (const s of [-1, 1]) m.box(s * 0.3, -0.2, 0, 0.2, 0.34, 0.02, shade(c, 0.9), 0);
      } else if (r < 0.85) {
        // long johns
        m.box(0, -0.25, 0, 0.36, 0.48, 0.025, 0x9a3a2c, 0);
        for (const s of [-1, 1]) m.box(s * 0.11, -0.78, 0, 0.14, 0.6, 0.02, 0x8c3428, 0);
      } else {
        // a pair of socks, a rag
        for (const s of [-1, 1]) m.box(s * 0.12, -0.17, 0, 0.09, 0.32, 0.02, shade(c, 0.8), 0);
      }
      m.pop();
    }
    prev = p;
  }
}

/** A stalagmite standing on the frame's floor (faceted, a little crooked). */
function stalagmite(m: MeshBuilder, x: number, z: number, r: number, h: number, seed: number, col: Col = ROCK): void {
  const lean = (k: number) => (R(seed * 3.1 + k) - 0.5) * r * 0.5;
  m.loft(
    [
      { p: [x, -0.4, z], rx: r * 1.15, rz: r * 1.05, col: shade(col, 0.7) },
      { p: [x + lean(1), h * 0.16, z + lean(2)], rx: r * 0.82, rz: r * 0.78, col: shade(col, 0.86), twist: 0.3 },
      { p: [x + lean(3), h * 0.45, z + lean(4)], rx: r * 0.52, rz: r * 0.5, col, twist: 0.7 },
      { p: [x + lean(5), h * 0.78, z + lean(6)], rx: r * 0.26, rz: r * 0.24, col: shade(col, 1.15), twist: 1.0 },
      { p: [x + lean(7), h, z + lean(8)], rx: r * 0.05, rz: r * 0.05, col: shade(col, 1.3), twist: 1.2 },
    ],
    6,
    false,
    true,
  );
}

function sack(m: MeshBuilder, x: number, y: number, z: number, yaw = 0, col: Col = 0xb8a070): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.blob(0, 0.2, 0, 0.3, 0.2, 0.44, 6, 3, col, 0);
  m.box(0, 0.3, 0.44, 0.14, 0.1, 0.1, shade(col, 0.8), 0);
  m.pop();
}

// ====================================================================== instanced kinds

function kinds(d: Dresser): void {
  const bulb = (glass: Col) => (m: MeshBuilder) => {
    m.box(0, -0.1, 0, 0.016, 0.2, 0.016, IRON, 0.3);
    m.box(0, -0.2, 0, 0.17, 0.03, 0.17, IRON, 0.4);
    m.box(0, -0.33, 0, 0.13, 0.22, 0.13, glass, 0);
    m.box(0, -0.46, 0, 0.15, 0.03, 0.15, IRON, 0.4);
  };
  d.kind('mn_bulb', bulb(FLAME), 'none', false, 190);
  d.kind('mn_bulb_r', bulb([6.2, 1.2, 0.5]), 'none', false, 190);
  // a clutch of candle stubs in their own spilt wax
  d.kind(
    'mn_candles',
    (m) => {
      m.cyl(0, 0, 0.025, 0, 0.3, 0.24, 6, 0xcfc3a4, 0.25);
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4;
        const r = 0.05 + 0.045 * i;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r * 0.8;
        const h = 0.07 + 0.22 * R(i + 1);
        m.box(x, h / 2, z, 0.06, h, 0.06, shade(0xe0d6bc, 0.85 + 0.2 * R(i + 7)), 0.2);
        m.box(x, h + 0.05, z, 0.04, 0.085, 0.04, CANDLE, 0);
      }
    },
    'none',
    false,
    90,
  );
  d.kind(
    'mn_candle',
    (m) => {
      m.box(0, 0.09, 0, 0.06, 0.18, 0.06, 0xe0d6bc, 0.2);
      m.box(0, 0.23, 0, 0.04, 0.085, 0.04, CANDLE, 0);
    },
    'none',
    false,
    70,
  );
  // a shelf of rock standing out of a cave wall (flat on top, its back buried)
  d.kind(
    'mn_ledge',
    (m) => {
      m.loft(
        [
          { p: [0, -1.9, -0.5], rx: 0.75, rz: 0.7, col: shade(ROCK, 0.8) },
          { p: [0, -0.5, -0.1], rx: 0.8, rz: 0.7, col: shade(ROCK, 0.95), twist: 0.3 },
          { p: [0, 0, 0], rx: 0.62, rz: 0.52, col: shade(ROCK, 1.1), twist: 0.5 },
        ],
        6,
        false,
        true,
        0.5,
      );
    },
    'none',
    false,
    120,
  );
  d.kind('mn_stalag', (m) => stalagmite(m, 0, 0, 0.42, 1.6, 3), 'none', false, 120);
  d.kind(
    'mn_stalac',
    (m) => {
      m.loft(
        [
          { p: [0, 0.4, 0], rx: 0.4, rz: 0.36, col: shade(ROCK, 0.7) },
          { p: [0.05, -0.5, 0.03], rx: 0.25, rz: 0.22, col: shade(ROCK, 0.9), twist: 0.4 },
          { p: [0.02, -1.3, -0.04], rx: 0.11, rz: 0.1, col: ROCK, twist: 0.8 },
          { p: [0, -2.0, 0], rx: 0.02, rz: 0.02, col: shade(ROCK, 1.25), twist: 1.0 },
        ],
        5,
        false,
        true,
      );
    },
    'none',
    false,
    120,
  );
}

// ====================================================================== Candlewick

/** A shanty front on the frame's XY plane, facing +z: boards, a painted door, a lit window. */
function shackFront(d: Dresser, m: MeshBuilder, w: number, h: number, seed: number): void {
  const r = (k: number) => R(seed * 13.7 + k);
  const wall = pick(WALLS, r(1));
  boards(m, -w / 2, w / 2, 0, h, wall, seed, 0.24 + 0.1 * r(2));
  const side = r(3) < 0.5 ? -1 : 1;
  const dx = side * w * 0.22;
  const dc = pick(DOORS, r(4));
  m.box(dx, 1.0, 0.02, 1.0, 2.06, 0.05, TIM_D, 0);
  if (r(5) < 0.25) {
    // no door at all: a blanket hung in the hole
    m.box(dx, 0.98, 0.04, 0.84, 1.96, 0.03, 0x14100e, 0);
    m.box(dx - 0.08, 1.05, 0.07, 0.62, 1.8, 0.03, shade(pick(CLOTH, r(6)), 0.7), 0);
  } else {
    m.box(dx, 0.98, 0.05, 0.84, 1.96, 0.04, shade(dc, 0.85), 0);
    for (const y of [0.4, 1.0, 1.6]) m.box(dx, y, 0.075, 0.84, 0.1, 0.02, shade(dc, 0.62), 0);
    m.box(dx + side * -0.3, 1.02, 0.09, 0.05, 0.12, 0.04, BRASS, 0.8);
  }
  // window
  const wx = -side * w * 0.24;
  const lit = r(7) < 0.72;
  m.box(wx, 1.55, 0.02, 0.8, 0.8, 0.05, TIM_D, 0);
  m.box(wx, 1.55, 0.045, 0.64, 0.64, 0.03, lit ? (r(8) < 0.5 ? GLOW : GLOW_DIM) : 0x1a2028, lit ? 0 : 0.7);
  m.box(wx, 1.55, 0.065, 0.04, 0.64, 0.02, TIM_D, 0);
  m.box(wx, 1.55, 0.065, 0.64, 0.04, 0.02, TIM_D, 0);
  m.box(wx, 1.13, 0.08, 0.9, 0.05, 0.14, shade(wall, 0.7), 0);
  // patches: tin over a hole, a strip of canvas
  if (r(9) < 0.6) m.box(wx + (r(10) - 0.5) * 0.5, 2.3 + 0.2 * r(11), 0.02, 0.6 + 0.4 * r(12), 0.4, 0.02, r(13) < 0.5 ? shade(TIN, 0.8) : shade(RUST, 1.1), 0.3);
  if (r(14) < 0.45) m.box(dx, 2.22, 0.2, 1.1, 0.03, 0.4, shade(TIN, 0.7), 0.3);
  // a lantern on a nail by the door
  put(d, m, 'mn_bulb', dx + side * 0.62, 2.05, 0.16, 0.9);
}

/** An open bay of bunks three high. Frame: bay centre, floor of the level, z = 0 at the front. */
function bunkBay(d: Dresser, m: MeshBuilder, w: number, h: number, seed: number): void {
  m.push().translate(0, 0, -2.3);
  boards(m, -w / 2, w / 2, 0, h, 0x4a3a2e, seed, 0.3);
  m.pop();
  for (const sx of [-1, 1]) {
    m.push().translate(sx * (w / 2), 0, -1.15).rotate(0, (-sx * Math.PI) / 2, 0);
    boards(m, -1.15, 1.15, 0, h, 0x5a4636, seed + sx, 0.3);
    m.pop();
    const bx = sx * (w / 2 - 0.45);
    for (const pz of [-0.12, -2.15]) m.box(bx - sx * 0.38, h / 2, pz, 0.07, h, 0.07, TIM_D, 0);
    for (let t = 0; t < 3; t++) {
      const y = 0.36 + t * 0.82;
      m.box(bx, y, -1.13, 0.78, 0.06, 2.05, shade(PLANK, 0.72 + 0.25 * R(seed + t)), 0);
      m.box(bx - sx * 0.38, y + 0.08, -1.13, 0.04, 0.16, 2.05, TIM_D, 0);
      const c = pick(CLOTH, R(seed * 3.3 + t * 5.1 + sx));
      m.box(bx, y + 0.08, -0.85, 0.72, 0.1, 1.35, shade(c, 0.8), 0);
      m.box(bx, y + 0.09, -1.92, 0.5, 0.1, 0.3, CANVAS, 0);
      if (R(seed * 7.7 + t * 3 + sx * 2) < 0.45) m.blob(bx, y + 0.22, -1.0, 0.27, 0.17, 0.72, 5, 3, shade(c, 0.95), 0);
    }
  }
  crate(m, 0.05, -1.95, 0, 0.5, 0.2);
  put(d, m, 'mn_candles', 0.05, 0.5, -1.95, 0.9);
  m.box(-0.2, 0.1, -0.5, 0.12, 0.2, 0.3, 0x2c2420, 0);
  m.box(0.0, 0.1, -0.56, 0.12, 0.2, 0.3, 0x2c2420, 0);
  put(d, m, 'mn_bulb', 0, h - 0.02, -0.25, 0.9);
}

/** The lamp room: racks of miners' lamps behind a half door, and the tally board. */
function lampRoom(d: Dresser, m: MeshBuilder, w: number, h: number, seed: number): void {
  m.push().translate(0, 0, -1.6);
  boards(m, -w / 2, w / 2, 0, h, 0x54402f, seed, 0.3);
  m.pop();
  for (const sx of [-1, 1]) {
    m.push().translate(sx * (w / 2), 0, -0.8).rotate(0, (-sx * Math.PI) / 2, 0);
    boards(m, -0.8, 0.8, 0, h, 0x5a4636, seed + sx, 0.3);
    m.pop();
  }
  for (let s = 0; s < 3; s++) {
    const y = 0.9 + s * 0.56;
    m.box(0.3, y, -1.42, w - 0.9, 0.05, 0.3, shade(PLANK, 0.85), 0);
    for (let k = 0; k < 6; k++) {
      const x = -0.55 + k * 0.33;
      if (R(seed + s * 7 + k * 3) < 0.2) continue; // out on shift
      m.box(x, y + 0.06, -1.42, 0.13, 0.07, 0.13, IRON, 0.4);
      m.box(x, y + 0.18, -1.42, 0.09, 0.17, 0.09, R(seed * 2 + s * 5 + k) < 0.3 ? FLAME : 0x4a4a40, 0.3);
      m.box(x, y + 0.29, -1.42, 0.12, 0.05, 0.12, BRASS, 0.7);
    }
  }
  // the tally board: one brass tag a man, gone below or come up
  m.box(-w / 2 + 0.06, 1.55, -0.8, 0.05, 0.9, 1.1, 0x2c2420, 0);
  for (let i = 0; i < 20; i++) {
    if (R(seed + i * 5.5) < 0.45) continue;
    m.box(-w / 2 + 0.1, 1.25 + Math.floor(i / 5) * 0.2, -1.2 + (i % 5) * 0.2, 0.02, 0.08, 0.08, BRASS, 0.8);
  }
  // the half door, a can of lamp oil, a funnel
  boards(m, -w / 2 + 0.1, w / 2 - 0.1, 0, 1.05, WOOD.green, seed + 3, 0.28);
  m.box(0, 1.08, -0.02, w - 0.1, 0.06, 0.3, shade(PLANK, 1.05), 0);
  m.cyl(0.8, 1.11, 1.45, -0.05, 0.14, 0.14, 7, 0x7a2a22, 0.4);
  m.cyl(0.8, 1.45, 1.55, -0.05, 0.04, 0.03, 5, IRON, 0.4);
  put(d, m, 'mn_bulb', -0.6, h - 0.02, -0.4, 1);
}

/** The company store: two bays, a counter, and everything forty people need. Frame as bunkBay, centred on the pair. */
function companyStore(d: Dresser, m: MeshBuilder, W: number, h: number, seed: number): void {
  m.push().translate(0, 0, -2.5);
  boards(m, -W / 2, W / 2, 0, h, 0x5a4636, seed, 0.3);
  m.pop();
  for (const sx of [-1, 1]) {
    m.push().translate(sx * (W / 2), 0, -1.25).rotate(0, (-sx * Math.PI) / 2, 0);
    boards(m, -1.25, 1.25, 0, h, 0x64503c, seed + sx, 0.3);
    m.pop();
  }
  for (let s = 0; s < 4; s++) {
    const y = 0.5 + s * 0.56;
    m.box(0, y, -2.3, W - 0.2, 0.05, 0.36, shade(PLANK, 0.8), 0);
    let x = -W / 2 + 0.25;
    for (let k = 0; x < W / 2 - 0.4; k++) {
      const r = R(seed + s * 17.3 + k * 3.1);
      const w = 0.14 + 0.24 * R(seed + s * 5.9 + k * 7.7);
      const gh = 0.14 + 0.3 * R(seed + s * 9.1 + k * 1.3);
      const col: Col = r < 0.25 ? pick(CLOTH, R(k * 3.3 + s)) : r < 0.45 ? 0xb8a070 : r < 0.65 ? 0x8a8f94 : r < 0.82 ? 0x8c2a22 : 0x3d5a5e;
      if (r > 0.07) m.box(x + w / 2, y + 0.025 + gh / 2, -2.3 + (R(k * 1.1 + s) - 0.5) * 0.08, w, gh, 0.22, col, r > 0.45 ? 0.45 : 0);
      x += w + 0.04 + 0.12 * R(k * 3.7 + s * 2.1);
    }
  }
  // the counter, with a flap at the left end
  m.push().translate(0, 0, -0.08);
  boards(m, -W / 2 + 1.0, W / 2, 0, 1.0, 0x7a3a2c, seed + 5, 0.24);
  m.pop();
  m.box(0.5, 1.03, -0.3, W - 0.9, 0.07, 0.72, shade(PLANK, 1.08), 0);
  m.box(-W / 2 + 1.02, 0.5, -0.3, 0.08, 1.0, 0.6, TIM_D, 0);
  // on it: the scales, the ledger, a cash box, a jar of boiled sweets, a lamp
  m.box(-0.9, 1.1, -0.3, 0.3, 0.06, 0.18, IRON, 0.4);
  m.box(-0.9, 1.3, -0.3, 0.04, 0.4, 0.04, BRASS, 0.8);
  m.box(-0.9, 1.5, -0.3, 0.56, 0.03, 0.03, BRASS, 0.8);
  for (const s of [-1, 1]) m.cyl(-0.9 + s * 0.26, 1.34, 1.36, -0.3, 0.1, 0.1, 6, BRASS, 0.8);
  m.push().translate(0.2, 1.08, -0.28).rotate(0, 0.25, 0);
  m.box(0, 0.02, 0, 0.5, 0.04, 0.36, 0x3a2a22, 0);
  m.box(0, 0.045, 0, 0.46, 0.02, 0.32, 0xe0d6bc, 0);
  m.pop();
  m.box(1.1, 1.14, -0.35, 0.3, 0.16, 0.2, 0x4a4e52, 0.5);
  m.cyl(1.8, 1.07, 1.37, -0.3, 0.1, 0.1, 7, 0x9a5a4a, 0.7);
  m.box(2.4, 1.2, -0.4, 0.12, 0.26, 0.12, FLAME, 0);
  m.box(2.4, 1.08, -0.4, 0.16, 0.04, 0.16, IRON, 0.4);
  // hung from the joists: lanterns, a coil of fuse, a side of bacon
  for (const x of [-1.9, 0.4, 2.2]) put(d, m, 'mn_bulb', x, h - 0.02, -0.75, 1.05);
  m.cyl(-0.8, h - 0.5, h - 0.42, -1.2, 0.2, 0.2, 7, 0x2a221c, 0);
  m.box(1.3, h - 0.45, -1.3, 0.22, 0.5, 0.1, 0x7a3a34, 0.2);
  // out front: barrels, sacks, picks in a keg
  barrel(m, W / 2 - 0.4, 0.45);
  barrel(m, W / 2 - 1.15, 0.5);
  sack(m, W / 2 - 0.8, 0.92, 0.5, 0.4);
  sack(m, -W / 2 + 0.5, 0, 0.55, 1.2);
  sack(m, -W / 2 + 0.45, 0.3, 0.5, 0.2);
  barrel(m, -W / 2 + 1.5, 0.5, 0, WOOD.dark);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    m.rod([-W / 2 + 1.5 + Math.cos(a) * 0.1, 0.5, 0.5 + Math.sin(a) * 0.1], [-W / 2 + 1.5 + Math.cos(a) * 0.32, 1.65, 0.5 + Math.sin(a) * 0.3], 0.025, 0.025, 4, WOOD.tan, 0);
    m.box(-W / 2 + 1.5 + Math.cos(a) * 0.32, 1.66, 0.5 + Math.sin(a) * 0.3, 0.5, 0.05, 0.06, IRON, 0.5);
  }
}

/** The timber stagings against the west wall: three storeys of shanties, bunks and the company store. */
function tenement(d: Dresser, FY: number): void {
  const OX = 124.6;
  const OZ = 57.5;
  const YAW = Math.PI / 2; // local +z is east (out into the cavern), local +x is north
  const BAY = 3;
  const NB = 6;
  const H = 3;
  const WALK = 1.9;
  const DEPTH = 4.2;
  const X0 = -(NB * BAY) / 2;
  const PLAN: string[][] = [
    ['shack', 'lamps', 'bunks', 'shack', 'store', ''],
    ['shack', 'shack', 'bunks', 'shack', 'shack', 'tank'],
    ['shack', 'wash', 'shack', 'bunks', 'shack', ''],
  ];
  const world = (lx: number, lz: number): [number, number] => [OX + lz, OZ - lx];

  d.place(
    OX,
    OZ,
    YAW,
    (m) => {
      // ---- the frame: posts up the front, joists and knee braces at every floor
      for (let i = 0; i <= NB; i++) {
        const x = X0 + i * BAY;
        const levels = i === NB ? 2 : 3;
        const top = levels * H + (i % 3 === 0 ? 2.0 : 0.3 + 0.3 * R(i));
        m.box(x, top / 2 - 0.15, WALK, 0.2, top + 0.3, 0.2, shade(TIM, 0.85 + 0.3 * R(i + 3)), 0);
        m.box(x, (levels * H) / 2 - 0.1, -0.03, 0.16, levels * H + 0.2, 0.16, shade(TIM_D, 0.9 + 0.3 * R(i + 9)), 0);
        for (let lv = 1; lv <= Math.min(2, levels); lv++) {
          if (lv === 2 && i === NB) continue;
          m.box(x, lv * H - 0.2, (WALK - DEPTH) / 2, 0.16, 0.24, WALK + DEPTH + 0.3, TIM_D, 0);
          m.rod([x, lv * H - 1.0, WALK], [x, lv * H - 0.3, WALK - 0.75], 0.05, 0.05, 4, shade(TIM, 0.8), 0);
        }
      }
      // ---- floors, plank walks and rails
      for (let lv = 1; lv <= 2; lv++) {
        const nb = lv === 1 ? NB : NB - 1;
        const len = nb * BAY;
        m.box(X0 + len / 2, lv * H - 0.17, WALK, len + 0.3, 0.26, 0.16, shade(TIM, 1.05), 0);
        m.box(X0 + len / 2, lv * H - 0.17, 0, len + 0.2, 0.22, 0.14, TIM_D, 0);
        m.box(X0 + len / 2, lv * H - 0.09, -DEPTH / 2, len, 0.12, DEPTH, shade(TIM_D, 0.8), 0);
        for (let b = 0; b < nb; b++) {
          const xc = X0 + (b + 0.5) * BAY;
          for (let k = 0; k < 6; k++) m.box(xc + (R(b * 7 + k + lv) - 0.5) * 0.06, lv * H - 0.035, 0.16 + k * 0.315, BAY - 0.03, 0.07, 0.3, shade(PLANK, 0.7 + 0.38 * R(b * 13 + k * 5 + lv * 31)), 0);
          if (lv === 1 && b === 1) continue; // the stair comes up here
          m.box(xc, lv * H + 1.0, WALK, BAY - 0.2, 0.08, 0.1, shade(TIM, 1.2), 0);
          m.box(xc, lv * H + 0.52, WALK, BAY - 0.2, 0.06, 0.06, shade(TIM, 0.9), 0);
          m.box(xc, lv * H + 0.5, WALK, 0.07, 1.0, 0.07, TIM, 0);
        }
        for (const xe of [X0, X0 + len]) {
          m.box(xe, lv * H + 1.0, WALK / 2, 0.08, 0.08, WALK, shade(TIM, 1.2), 0);
          m.box(xe, lv * H + 0.52, WALK / 2, 0.06, 0.06, WALK, shade(TIM, 0.9), 0);
        }
      }
      // ---- the ends of the block, boarded up
      m.push().translate(X0, 0, -DEPTH / 2).rotate(0, -Math.PI / 2, 0);
      boards(m, -DEPTH / 2, DEPTH / 2, 0, 3 * H + 0.4, WOOD.grey, 41, 0.3, 0.5, true);
      m.pop();
      m.push().translate(X0 + NB * BAY, 0, -DEPTH / 2).rotate(0, Math.PI / 2, 0);
      boards(m, -DEPTH / 2, DEPTH / 2, 0, 2 * H, WOOD.raw, 43, 0.3, 0, true);
      m.pop();
      m.push().translate(X0 + (NB - 1) * BAY, 2 * H, -DEPTH / 2).rotate(0, Math.PI / 2, 0);
      boards(m, -DEPTH / 2, DEPTH / 2, 0, H + 0.4, 0x7a5a44, 47, 0.3, 0.4, true);
      m.pop();

      // ---- what is in each bay
      for (let lv = 0; lv < 3; lv++) {
        for (let b = 0; b < NB; b++) {
          const kind = PLAN[lv]![b]!;
          const seed = lv * 10 + b + 1;
          m.push().translate(X0 + (b + 0.5) * BAY, lv * H, 0);
          const w = BAY - 0.2;
          const h = H - 0.26;
          if (kind === 'shack') shackFront(d, m, w, h, seed);
          else if (kind === 'bunks') bunkBay(d, m, w, h, seed);
          else if (kind === 'lamps') lampRoom(d, m, w, h, seed);
          else if (kind === 'store') {
            m.translate(BAY / 2, 0, 0);
            companyStore(d, m, 2 * BAY - 0.2, h, seed);
          } else if (kind === 'tank') {
            // the camp's water, pumped up from the spring a bucket at a time
            for (const s of [-1, 1]) m.box(0, 0.16, -1.3 + s * 0.7, 2.4, 0.2, 0.2, TIM, 0);
            m.cyl(0, 0.28, 2.1, -1.3, 1.15, 1.2, 12, shade(WOOD.raw, 0.9), 0);
            for (const y of [0.5, 1.2, 1.9]) m.cyl(0, y, y + 0.07, -1.3, 1.2, 1.2, 12, IRON, 0.45);
            m.cyl(0, 2.1, 2.16, -1.3, 1.26, 1.26, 12, shade(WOOD.dark, 0.9), 0);
            m.rod([0.9, 0.5, -0.5], [0.9, -0.2, 0.1], 0.05, 0.05, 5, IRON, 0.4);
            m.rod([0.9, -0.2, 0.1], [0.9, -2.2, 0.1], 0.05, 0.05, 5, IRON, 0.4);
            m.cyl(-0.9, 0.02, 0.36, 0.5, 0.17, 0.2, 7, 0x7f8388, 0.4);
            put(d, m, 'mn_candles', 0.7, 0.03, 0.6, 0.9);
          } else if (kind === 'wash') {
            m.push().translate(0, 0, -2.3);
            boards(m, -w / 2, w / 2, 0, h, 0x4a3a2e, seed, 0.3);
            m.pop();
            washing(m, [-w / 2, 2.25, -0.25], [w / 2, 2.2, -0.3], seed);
            washing(m, [-w / 2, 2.3, -1.2], [w / 2, 2.35, -1.25], seed + 5);
            m.cyl(0.5, 0.3, 0.7, -1.7, 0.42, 0.46, 9, shade(WOOD.raw, 0.85), 0);
            m.cyl(0.5, 0.62, 0.66, -1.7, 0.4, 0.4, 9, 0x4a5a60, 0.8);
            m.box(0.5, 0.15, -1.7, 0.7, 0.3, 0.5, TIM_D, 0);
            m.box(0.72, 0.9, -1.9, 0.3, 0.5, 0.05, shade(TIN, 0.9), 0.4);
            put(d, m, 'mn_bulb', -0.7, h - 0.02, -0.5, 1);
          }
          m.pop();
        }
      }

      // ---- roofs: rusting tin over the top row, canvas over the wash bay, tin over the tank
      for (let b = 0; b < NB - 1; b++) {
        const xc = X0 + (b + 0.5) * BAY;
        if (PLAN[2]![b] === 'wash') {
          m.push().translate(xc, 3 * H + 0.16, (WALK + 0.3 - DEPTH) / 2).rotate(0.11, 0, 0);
          m.box(0, -0.02, 0, BAY - 0.1, 0.03, DEPTH + WALK + 0.2, shade(CANVAS, 0.8), 0);
          m.box(0.6, 0.0, 0.8, 0.9, 0.035, 1.2, shade(CANVAS, 0.62), 0);
          m.pop();
          continue;
        }
        for (let k = 0; k < 4; k++) {
          const r = R(b * 7.7 + k * 3.1);
          m.push().translate(xc - BAY / 2 + (k + 0.5) * (BAY / 4), 3 * H + 0.14 + r * 0.05, (WALK + 0.4 - DEPTH) / 2).rotate(0.108, 0, 0);
          m.box(0, 0, 0, BAY / 4 + 0.04, 0.03, DEPTH + WALK + 0.5 - r * 0.5, r < 0.35 ? shade(RUST, 0.9 + r) : shade(TIN, 0.6 + 0.5 * r), 0.3);
          m.pop();
        }
        // a stove pipe through every other roof
        if (b % 2 === 0) {
          m.cyl(xc + 0.7, 3 * H - 0.2, 3 * H + 1.3, -2.6, 0.09, 0.09, 6, IRON, 0.4);
          m.cyl(xc + 0.7, 3 * H + 1.3, 3 * H + 1.42, -2.6, 0.17, 0.08, 6, IRON, 0.4);
        }
      }
      {
        const xc = X0 + (NB - 0.5) * BAY;
        for (const [px, pz] of [[-1.3, -0.1], [1.35, -0.1], [-1.3, -2.6], [1.35, -2.6]] as [number, number][]) m.box(xc + px, H + 1.35, pz, 0.1, 2.7, 0.1, TIM_D, 0);
        m.push().translate(xc, H + 2.75, -1.2).rotate(0.16, 0, 0);
        for (let k = 0; k < 4; k++) m.box(-1.2 + k * 0.8, 0, 0, 0.82, 0.03, 3.4, k % 2 ? shade(RUST, 1.1) : shade(TIN, 0.8), 0.3);
        m.pop();
      }

      // ---- the long ladder up the face, and washing strung between the tall posts
      const lx = X0 + 3 * BAY + 0.55;
      ladder(m, [lx, 0, WALK + 0.45], [lx, 2 * H + 1.15, WALK + 0.16], 1, 0);
      washing(m, [X0, 3 * H + 1.7, WALK], [X0 + 3 * BAY, 3 * H + 1.75, WALK], 61, 0.5);
      washing(m, [X0 + 3 * BAY, 3 * H + 1.6, WALK], [X0 + 6 * BAY, 2 * H + 1.7, WALK], 67, 0.6);

      // ---- the store's board, on the rail over the counter
      m.push().translate(X0 + 5 * BAY, H + 0.58, WALK + 0.13);
      m.box(0, 0, -0.03, 4.5, 0.86, 0.05, TIM_D, 0);
      d.sign(m, 'Company Store', 0, 0, 0.01, 4.3, 0.74, { bg: '#2c2420', ink: '#e8c060', border: '#b8893a', sub: 'A. Thorne, Shift Boss · Company prices' });
      m.pop();
    },
    FY,
  );

  // ---- what you can stand on and bump into
  const solid = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number) => d.solid(OX, OZ, YAW, FY, cx, cy, cz, hx, hy, hz);
  solid(0, H - 0.12, WALK / 2, (NB * BAY) / 2, 0.12, WALK / 2 + 0.1); // the first-floor walk
  for (let b = 0; b < NB; b++) {
    const xc = X0 + (b + 0.5) * BAY;
    if (b !== 1) solid(xc, H + 0.55, WALK, BAY / 2, 0.55, 0.07);
    for (let lv = 0; lv < 2; lv++) {
      const kind = PLAN[lv]![b]!;
      const y = lv * H;
      if (kind === 'shack') solid(xc, y + 1.4, -0.2, BAY / 2, 1.4, 0.2);
      else if (kind === 'lamps') solid(xc, y + 0.6, -0.1, BAY / 2, 0.6, 0.16);
      else if (kind === 'bunks' || kind === 'tank') {
        solid(xc, y + 1.4, -1.6, BAY / 2, 1.4, 0.8);
        if (lv === 1) solid(xc, y - 0.12, -0.5, BAY / 2, 0.12, 0.5);
      }
    }
  }
  solid(X0 + 4.5 * BAY + 0.5, 0.55, -0.3, 2.45, 0.55, 0.4); // the counter
  solid(X0 + 5 * BAY, 1.4, -2.6, BAY, 1.4, 0.2);
  for (const xe of [X0, X0 + NB * BAY]) {
    solid(xe, H + 0.55, WALK / 2, 0.07, 0.55, WALK / 2);
    solid(xe, 3, -DEPTH / 2, 0.12, 3, DEPTH / 2);
  }
  for (let i = 0; i <= NB; i++) {
    const [wx, wz] = world(X0 + i * BAY, WALK);
    d.post(wx, FY, wz, 0.14, 2 * H + 1);
  }

  // ---- the stair up to the first floor, along the face from the south end
  const SW = 1.3;
  const [sx, sz] = world(X0 + 0.3, WALK + 0.15 + SW / 2);
  const run = flight(d, sx, FY, sz, Math.PI, H, SW, 1, 3);
  const xl0 = X0 + 0.3 + run;
  const xl1 = X0 + 2 * BAY - 0.1;
  d.place(
    OX,
    OZ,
    YAW,
    (m) => {
      planks(m, xl0, xl1, WALK + 0.1, WALK + 0.2 + SW, H, true, 71);
      for (const x of [xl0 + 0.1, xl1 - 0.1]) m.box(x, H / 2 - 0.1, WALK + 0.15 + SW, 0.14, H + 0.2, 0.14, TIM, 0);
      m.box((xl0 + xl1) / 2, H - 0.18, WALK + 0.15 + SW, xl1 - xl0, 0.2, 0.12, TIM_D, 0);
      m.box((xl0 + xl1) / 2, H + 1.0, WALK + 0.15 + SW, xl1 - xl0, 0.08, 0.08, shade(TIM, 1.2), 0);
      m.box(xl1, H + 0.5, WALK + 0.15 + SW / 2, 0.08, 1.0, 0.08, TIM, 0);
      m.box(xl1, H + 1.0, WALK + 0.15 + SW / 2, 0.08, 0.08, SW, shade(TIM, 1.2), 0);
    },
    FY,
  );
  solid((xl0 + xl1) / 2, H - 0.12, WALK + 0.15 + SW / 2, (xl1 - xl0) / 2, 0.12, SW / 2 + 0.05);
  solid((xl0 + xl1) / 2, H + 0.55, WALK + 0.2 + SW, (xl1 - xl0) / 2, 0.55, 0.06);
  solid(xl1, H + 0.55, WALK + 0.15 + SW / 2, 0.06, 0.55, SW / 2);
}

/** The cook-house in the north-west corner: a range, a serving hatch, and a stove pipe that runs up into the dark. */
function cookhouse(d: Dresser, FY: number): void {
  const X = 131.6;
  const Z = 47.2;
  const W = 7;
  const D = 3.7;
  d.place(
    X,
    Z,
    0,
    (m) => {
      m.box(0, 0.03, -D / 2, W, 0.06, D, shade(PLANK, 0.55), 0);
      // back and end walls
      m.push().translate(0, 0, -D);
      boards(m, -W / 2, W / 2, 0, 3.55, WOOD.grey, 71, 0.3, 0.15, true);
      m.pop();
      for (const sx of [-1, 1]) {
        m.push().translate(sx * (W / 2), 0, -D / 2).rotate(0, (sx * Math.PI) / 2, 0);
        boards(m, -D / 2, D / 2, 0, (x) => 3.15 + ((sx * x) / D) * 0.8, WOOD.raw, 73 + sx, 0.3, 0, true);
        m.pop();
      }
      // front: the kitchen door on the left, the serving hatch on the right
      boards(m, -W / 2, -0.5, 0, 2.78, WOOD.tan, 75, 0.28, 0, true);
      m.box(-2.35, 1.0, 0.02, 1.0, 2.06, 0.05, TIM_D, 0);
      m.box(-2.35, 0.98, 0.05, 0.84, 1.96, 0.04, 0x4f6b54, 0);
      for (const y of [0.4, 1.0, 1.6]) m.box(-2.35, y, 0.075, 0.84, 0.1, 0.02, shade(0x4f6b54, 0.65), 0);
      // the bill of fare, chalked
      m.box(-1.15, 1.55, 0.03, 0.8, 1.0, 0.04, 0x1c1c1e, 0);
      for (let i = 0; i < 5; i++) m.box(-1.15 - 0.08 * R(i), 1.9 - i * 0.17, 0.055, 0.5 - 0.2 * R(i + 4), 0.035, 0.01, 0xd8d4c8, 0);
      boards(m, -0.5, W / 2, 0, 1.02, WOOD.red, 77, 0.26, 0, true);
      m.box(1.5, 1.05, 0.14, 4.15, 0.07, 0.66, shade(PLANK, 1.08), 0);
      boards(m, -0.5, W / 2, 2.3, 2.78, WOOD.tan, 79, 0.28);
      for (const x of [-W / 2, -0.5, W / 2]) m.box(x, 1.4, 0, 0.16, 2.8, 0.16, TIM, 0);
      // the shutter, propped open
      m.push().translate(1.5, 2.32, 0.08).rotate(-1.15, 0, 0);
      boards(m, -1.95, 1.95, -1.25, 0, WOOD.grey, 81, 0.3, 0, true);
      m.box(0, -1.2, 0, 3.9, 0.08, 0.04, TIM_D, 0);
      m.pop();
      for (const sx of [-0.4, 3.4]) m.rod([sx, 1.08, 0.4], [sx, 1.85, 1.16], 0.025, 0.025, 4, TIM_D, 0);
      // tin plates and mugs on the counter, the coffee pot
      for (let i = 0; i < 4; i++) m.cyl(0.1 + i * 0.03, 1.09 + i * 0.025, 1.1 + i * 0.025, 0.2, 0.13, 0.13, 8, 0x9a9ea2, 0.6);
      for (let i = 0; i < 4; i++) m.box(0.75 + i * 0.16, 1.14, 0.25 + (i % 2) * 0.1, 0.09, 0.11, 0.09, i % 2 ? 0x9a9ea2 : 0x3d5a80, 0.5);
      m.cyl(2.6, 1.09, 1.42, 0.16, 0.14, 0.1, 7, 0x3d5a80, 0.5);
      m.box(2.78, 1.3, 0.16, 0.14, 0.04, 0.04, 0x3d5a80, 0.5);
      m.blob(1.9, 1.17, 0.2, 0.2, 0.09, 0.13, 6, 3, 0xb8894a, 0);
      // roof of tin sheets, sloping to the front
      for (let k = 0; k < 9; k++) {
        const r = R(k * 3.3 + 5);
        m.push().translate(-W / 2 + (k + 0.5) * (W / 9), 3.22 + r * 0.04, -D / 2 + 0.25).rotate(0.2, 0, 0);
        m.box(0, 0, 0, W / 9 + 0.05, 0.03, D + 1.0 - r * 0.3, r < 0.3 ? shade(RUST, 1.0 + r) : shade(TIN, 0.6 + 0.45 * r), 0.3);
        m.pop();
      }
      // ---- inside: the range, its pots, pans on a rail
      m.box(1.7, 0.47, -3.0, 2.3, 0.86, 0.95, 0x1e1c1c, 0.4);
      m.box(1.7, 0.92, -3.0, 2.45, 0.06, 1.05, 0x2a2828, 0.5);
      for (const sx of [-1, 1]) m.box(1.7 + sx * 1.0, 0.03, -3.0, 0.12, 0.08, 0.8, IRON, 0.4);
      m.box(1.15, 0.42, -2.51, 0.5, 0.3, 0.03, EMBER, 0);
      m.box(1.15, 0.42, -2.5, 0.62, 0.42, 0.02, IRON, 0.4);
      m.box(2.2, 0.5, -2.51, 0.7, 0.5, 0.03, 0x262424, 0.5);
      m.cyl(1.1, 0.95, 1.4, -3.0, 0.34, 0.3, 8, 0x333336, 0.5);
      m.cyl(1.1, 1.36, 1.39, -3.0, 0.3, 0.3, 8, 0x6a4a2a, 0.3);
      m.cyl(1.95, 0.95, 1.15, -2.85, 0.2, 0.2, 7, 0x4a4a4e, 0.5);
      m.cyl(2.45, 0.95, 1.25, -3.1, 0.16, 0.13, 7, 0x3d5a80, 0.5);
      m.box(1.6, 2.05, -3.6, 3.4, 0.05, 0.3, shade(PLANK, 0.8), 0);
      for (let i = 0; i < 9; i++) m.box(0.15 + i * 0.36, 2.19, -3.6, 0.16 + 0.1 * R(i), 0.2 + 0.14 * R(i + 3), 0.18, pick([0x8c2a22, 0x8a8f94, 0xb8a070, 0x3d5a5e] as Col[], R(i * 3.1)), 0.4);
      m.box(-1.6, 1.7, -3.62, 2.6, 0.05, 0.05, IRON, 0.4);
      for (let i = 0; i < 5; i++) {
        m.push().translate(-2.7 + i * 0.55, 1.4 - 0.05 * (i % 2), -3.56).rotate(Math.PI / 2, 0, 0);
        m.cyl(0, -0.02, 0.02, 0, 0.15 + 0.04 * (i % 3), 0.15 + 0.04 * (i % 3), 8, i % 2 ? 0x2a2828 : 0x7a5a3a, 0.5);
        m.pop();
      }
      // a table for the cook, sacks of flour and beans
      m.box(-1.9, 0.86, -2.3, 1.6, 0.07, 0.8, shade(PLANK, 0.95), 0);
      for (const [px, pz] of [[-2.6, -2.6], [-1.2, -2.6], [-2.6, -2.0], [-1.2, -2.0]] as [number, number][]) m.box(px, 0.43, pz, 0.08, 0.86, 0.08, TIM_D, 0);
      m.blob(-1.8, 0.98, -2.3, 0.22, 0.1, 0.16, 6, 3, 0xd8ccb4, 0);
      sack(m, -2.9, 0.06, -3.2, 0.3);
      sack(m, -2.85, 0.4, -3.15, 1.4, 0xcfc3a4);
      sack(m, -0.2, 0.06, -3.3, 2.0);
      hang(d, m, 1.0, 2.5, -1.2, 15);
      put(d, m, 'mn_bulb', -2.35, 2.72, 0.3, 1.1);
      put(d, m, 'mn_candles', 3.2, 1.09, 0.2, 0.8);

      // ---- the stove pipe: up through the roof, a dog-leg, and on up to the rock
      const pipe: V3[] = [
        [2.5, 0.9, -3.25],
        [2.5, 7.4, -3.25],
        [2.2, 9.2, -4.3],
        [2.2, 18.5, -4.3],
        [1.9, 19.8, -4.9],
        [1.9, 28.2, -4.9],
      ];
      for (let i = 0; i < pipe.length - 1; i++) {
        const a = pipe[i]!;
        const b = pipe[i + 1]!;
        m.rod(a, b, 0.19, 0.19, 7, i % 2 ? 0x2a2725 : IRON, 0.35);
        const n = Math.floor((b[1] - a[1]) / 2.3);
        for (let k = 0; k <= n; k++) {
          const t = n ? k / n : 0;
          m.cyl(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.06, a[1] + (b[1] - a[1]) * t + 0.06, a[2] + (b[2] - a[2]) * t, 0.23, 0.23, 7, shade(RUST, 0.8), 0.3);
        }
      }
      // stays
      m.rod([2.5, 7.2, -3.25], [-3.4, 3.5, -3.6], 0.012, 0.012, 3, IRON, 0.3);
      m.rod([2.5, 7.2, -3.25], [3.4, 2.9, 0.1], 0.012, 0.012, 3, IRON, 0.3);
      m.rod([2.2, 14, -4.3], [6.5, 9, -9], 0.012, 0.012, 3, IRON, 0.3);
      m.rod([2.2, 14, -4.3], [-5, 10, -9.5], 0.012, 0.012, 3, IRON, 0.3);

      // ---- outside: firewood under the eave, a water butt, the slop tub
      for (let i = 0; i < 12; i++) m.rod([-W / 2 - 0.35 - (i % 3) * 0.24, 0.12 + Math.floor(i / 3) * 0.22, -0.6], [-W / 2 - 0.35 - (i % 3) * 0.24, 0.12 + Math.floor(i / 3) * 0.22, -1.6 - 0.2 * R(i)], 0.1, 0.1, 5, shade(WOOD.raw, 0.7 + 0.4 * R(i * 3)), 0);
      barrel(m, W / 2 + 0.55, -0.5);
      m.cyl(W / 2 + 0.6, 0, 0.42, 0.55, 0.4, 0.45, 9, shade(WOOD.grey, 0.8), 0);
      m.cyl(W / 2 + 0.6, 0.36, 0.39, 0.55, 0.4, 0.4, 9, 0x4a5a60, 0.8);
    },
    FY,
  );
  d.solid(X, Z, 0, FY, 0, 1.5, -D / 2, W / 2 + 0.05, 1.5, D / 2 + 0.05);
  d.solid(X, Z, 0, FY, 1.5, 0.55, 0.2, 2.1, 0.55, 0.3);
  d.solid(X, Z, 0, FY, -W / 2 - 0.55, 0.4, -1.1, 0.4, 0.4, 0.7);
  d.post(X + W / 2 + 0.55, FY, Z - 0.5, 0.38, 0.9);
  d.post(X + W / 2 + 0.6, FY, Z + 0.55, 0.42, 0.45);
}

/** A long mess table with benches down both sides, laid for supper. Frame origin: the middle of the table. */
function messTable(d: Dresser, m: MeshBuilder, len: number, seed: number): void {
  for (let k = 0; k < 3; k++) m.box((R(seed + k) - 0.5) * 0.1, 0.78, -0.3 + k * 0.3, len, 0.06, 0.29, shade(PLANK, 0.8 + 0.3 * R(seed * 3 + k)), 0);
  for (const sx of [-1, 1]) {
    const x = sx * (len / 2 - 0.5);
    m.rod([x, 0, -0.4], [x, 0.76, 0.3], 0.05, 0.05, 4, TIM_D, 0);
    m.rod([x, 0, 0.4], [x, 0.76, -0.3], 0.05, 0.05, 4, TIM_D, 0);
    for (const sz of [-1, 1]) {
      m.box(0, 0.44, sz * 0.82, len - 0.2, 0.06, 0.28, shade(PLANK, 0.75 + 0.2 * R(seed + sz)), 0);
      m.box(x * 0.9, 0.21, sz * 0.82, 0.1, 0.42, 0.24, TIM_D, 0);
    }
  }
  m.box(0, 0.4, 0, len - 1.2, 0.07, 0.07, TIM_D, 0);
  const n = Math.floor(len / 0.75);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + 0.45 + i * 0.75;
    for (const sz of [-1, 1]) {
      if (R(seed * 5.5 + i * 2 + sz) < 0.3) continue;
      m.cyl(x + 0.05 * sz, 0.81, 0.83, sz * 0.24, 0.13, 0.13, 7, 0x9a9ea2, 0.6);
      if (R(seed + i * 7 + sz) < 0.6) m.box(x + 0.22, 0.87, sz * 0.2, 0.08, 0.11, 0.08, R(i + sz) < 0.5 ? 0x9a9ea2 : 0x3d5a80, 0.5);
    }
  }
  m.cyl(0.4, 0.81, 1.05, 0, 0.2, 0.17, 8, 0x333336, 0.5);
  m.blob(-0.9, 0.88, 0.02, 0.2, 0.08, 0.12, 6, 3, 0xb8894a, 0);
  m.box(-0.3, 0.94, 0, 0.11, 0.24, 0.11, FLAME, 0);
  m.box(-0.3, 0.83, 0, 0.15, 0.04, 0.15, IRON, 0.4);
  m.box(-0.3, 1.08, 0, 0.14, 0.04, 0.14, IRON, 0.4);
  put(d, m, 'mn_candle', len / 2 - 0.9, 0.81, 0.05, 1);
}

/** The head of the ore line: a queue of carts under the tipple, a platform, the brake-man's hut, the board. */
function oreDock(d: Dresser, FY: number): void {
  const path = galleryPath('ore_line');
  const o = path.at(0, [0, 0, 0]);
  const t = path.tangent(1, [0, 0, 0]);
  const yaw = Math.atan2(t[0], t[2]); // local +z runs down the line, local +x is its north side
  const X = o[0];
  const Z = o[2];
  const world = (lx: number, lz: number): [number, number] => [X + lx * Math.cos(yaw) + lz * Math.sin(yaw), Z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  const L = 8.8; // the queue track, back from the head of the line
  const TZ = -4.0; // the tipple stands over the second cart
  const PX0 = 1.0;
  const PX1 = 3.5;
  const PZ0 = -9.2;
  const PZ1 = 0.4;
  const PH = 0.95;
  const TY = 5.9; // the high trestle
  d.place(
    X,
    Z,
    yaw,
    (m) => {
      // ---- track
      for (const sx of [-1, 1]) m.box(sx * 0.305, 0.14, -L / 2 + 0.3, 0.07, 0.08, L + 0.6, 0x5a544e, 0.5);
      for (let z = -L + 0.2; z < 0.5; z += 0.7) m.box(0, 0.05, z, 1.05, 0.09, 0.17, shade(TIM_D, 0.8 + 0.4 * R(z)), 0);
      // buffer stop
      m.box(0, 0.62, -L - 0.05, 1.3, 0.28, 0.24, 0x8c2a22, 0);
      for (const sx of [-1, 1]) {
        m.box(sx * 0.5, 0.35, -L - 0.05, 0.16, 0.8, 0.2, TIM, 0);
        m.rod([sx * 0.5, 0.6, -L - 0.1], [sx * 0.5, 0, -L - 0.9], 0.07, 0.07, 4, TIM_D, 0);
      }
      // ---- the queue: loaded, under the chute, loaded
      oreCart(m, 0, 0.17, -1.75, 0, true);
      oreCart(m, 0, 0.17, TZ, 0, false);
      m.blob(0, 1.12, TZ, 0.36, 0.14, 0.5, 6, 2, ORE, 0);
      oreCart(m, 0, 0.17, -6.3, 0, true);
      for (const z of [-2.9, -5.15]) m.rod([0, 0.52, z - 0.35], [0, 0.52, z + 0.35], 0.03, 0.03, 4, IRON, 0.5);

      // ---- the platform along the north side
      planks(m, PX0, PX1, PZ0, PZ1, PH, false, 91);
      m.box(PX0 + 0.08, PH - 0.2, (PZ0 + PZ1) / 2, 0.18, 0.26, PZ1 - PZ0, TIM, 0);
      m.box(PX1 - 0.08, PH - 0.2, (PZ0 + PZ1) / 2, 0.18, 0.26, PZ1 - PZ0, TIM_D, 0);
      for (let z = PZ0 + 0.2; z <= PZ1 + 0.01; z += (PZ1 - PZ0 - 0.4) / 4) {
        for (const x of [PX0 + 0.1, PX1 - 0.1]) m.box(x, PH / 2 - 0.25, z, 0.18, PH + 0.3, 0.18, shade(TIM, 0.85 + 0.25 * R(z + x)), 0);
        m.rod([PX0 + 0.1, PH - 0.3, z], [PX1 - 0.1, 0.1, z], 0.04, 0.04, 4, TIM_D, 0);
      }
      // steps off its east end
      for (let i = 0; i < 3; i++) m.box((PX0 + PX1) / 2, PH - 0.28 - i * 0.24, PZ1 + 0.2 + i * 0.32, 1.5, 0.08, 0.36, shade(PLANK, 0.8 + 0.1 * i), 0);
      // freight
      crate(m, PX1 - 0.6, PZ0 + 0.7, PH, 0.9, 0.2);
      crate(m, PX1 - 0.5, PZ0 + 1.7, PH, 0.7, -0.3, WOOD.raw);
      crate(m, PX1 - 0.6, PZ0 + 0.8, PH + 0.9, 0.6, 0.5);
      barrel(m, PX1 - 0.5, -1.4, PH);
      barrel(m, PX1 - 0.55, -0.6, PH, WOOD.dark);
      sack(m, PX0 + 0.7, PH, -7.4, 0.2);
      sack(m, PX0 + 0.9, PH, -8.2, 1.5);
      // drill steels in a rack, a coil of rope
      m.box(PX1 - 0.25, PH + 0.9, -2.9, 0.1, 0.1, 1.4, TIM_D, 0);
      for (let i = 0; i < 6; i++) m.rod([PX1 - 0.5, PH, -3.5 + i * 0.24], [PX1 - 0.25, PH + 1.5 + 0.3 * R(i), -3.5 + i * 0.24], 0.022, 0.022, 4, 0x4a4a4e, 0.6);
      m.cyl(PX0 + 0.8, PH, PH + 0.16, -0.2, 0.3, 0.3, 8, 0x8a7a5a, 0);

      // ---- the tipple: four legs, a hopper, a chute over the cart
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) m.box(sx * 1.35, 3.55, TZ + sz * 1.45, 0.26, 7.3, 0.26, shade(TIM, 0.9 + 0.15 * sx * sz), 0);
        m.box(sx * 1.35, 2.75, TZ, 0.18, 0.22, 3.1, TIM_D, 0);
        m.box(sx * 1.35, 5.95, TZ, 0.18, 0.22, 3.1, TIM_D, 0);
        m.rod([sx * 1.35, 0.3, TZ - 1.45], [sx * 1.35, 2.7, TZ + 1.45], 0.05, 0.05, 4, shade(TIM, 0.8), 0);
        m.rod([sx * 1.35, 0.3, TZ + 1.45], [sx * 1.35, 2.7, TZ - 1.45], 0.05, 0.05, 4, shade(TIM, 0.8), 0);
        m.box(0, 2.75, TZ + sx * 1.45, 2.9, 0.22, 0.18, TIM_D, 0);
        m.box(0, 5.95, TZ + sx * 1.45, 2.9, 0.22, 0.18, TIM_D, 0);
      }
      m.taper(0, 3.55, TZ, 0.7, 1.5, 0.8, 3.5, 3.3, shade(PLANK, 0.7), 0);
      m.box(0, 5.0, TZ, 2.46, 1.4, 2.66, shade(PLANK, 0.82), 0);
      for (let k = 0; k < 4; k++) {
        m.box(0, 4.45 + k * 0.36, TZ, 2.52, 0.05, 2.72, shade(TIM_D, 0.8), 0);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 1.22, 5.0, TZ + sz * 1.32, 0.12, 1.5, 0.12, TIM, 0);
      m.blob(0.2, 5.75, TZ, 1.0, 0.36, 1.1, 6, 3, ORE, 0);
      m.blob(-0.3, 5.95, TZ + 0.3, 0.3, 0.2, 0.3, 5, 2, 0x9a9aa8, 0.4);
      m.box(0, 2.45, TZ, 0.62, 0.8, 0.7, 0x3a3634, 0.4);
      m.box(0, 2.08, TZ, 0.7, 0.07, 0.78, RUST, 0.3);
      m.rod([0.3, 2.5, TZ], [1.9, 2.0, TZ + 0.2], 0.035, 0.035, 4, IRON, 0.5);
      m.box(1.9, 2.0, TZ + 0.2, 0.08, 0.3, 0.08, 0x8c2a22, 0);
      // a tin hat over it
      m.taper(0, 7.35, TZ, 3.7, 0.7, 3.7, 0.2, 1.0, shade(TIN, 0.75), 0.35);
      hang(d, m, -1.9, 3.3, TZ - 1.45, 19);
      m.box(-1.62, 3.55, TZ - 1.45, 0.6, 0.07, 0.07, TIM_D, 0);

      // ---- the high trestle from the upper drift, where the muck comes in
      for (const sz of [-1, 1]) {
        m.box(6.6, TY - 0.14, TZ + sz * 0.45, 10.4, 0.24, 0.16, TIM, 0);
        m.box(6.6, TY + 0.06, TZ + sz * 0.305, 10.4, 0.07, 0.06, 0x5a544e, 0.5);
      }
      for (let x = 1.7; x < 11.8; x += 0.62) m.box(x, TY - 0.0, TZ, 0.15, 0.07, 1.25, shade(TIM_D, 0.8 + 0.4 * R(x)), 0);
      for (const x of [4.4, 7.2, 10.0]) {
        for (const sz of [-1, 1]) m.rod([x, -0.5, TZ + sz * 1.5], [x, TY - 0.2, TZ + sz * 0.5], 0.13, 0.11, 5, shade(TIM, 0.85 + 0.2 * R(x + sz)), 0);
        m.box(x, TY - 0.3, TZ, 0.16, 0.18, 1.3, TIM_D, 0);
        m.box(x, TY * 0.45, TZ, 0.12, 0.14, 2.2, TIM_D, 0);
        m.rod([x, TY * 0.45, TZ - 1.05], [x, TY - 0.4, TZ + 0.5], 0.04, 0.04, 4, shade(TIM, 0.8), 0);
      }
      for (const sz of [-1, 1]) {
        m.rod([4.4, TY * 0.45, TZ + sz * 1.05], [7.2, TY - 0.4, TZ + sz * 0.55], 0.04, 0.04, 4, shade(TIM, 0.8), 0);
        m.rod([7.2, TY * 0.45, TZ + sz * 1.05], [10.0, TY - 0.4, TZ + sz * 0.55], 0.04, 0.04, 4, shade(TIM, 0.8), 0);
      }
      oreCart(m, 2.9, TY + 0.1, TZ, Math.PI / 2, true);
      // the upper drift's mouth: a timber set against the rock, a lamp left burning
      for (const sz of [-1, 1]) m.rod([11.6, TY - 0.3, TZ + sz * 1.3], [11.6, TY + 2.5, TZ + sz * 1.05], 0.14, 0.12, 5, TIM, 0);
      m.box(11.6, TY + 2.6, TZ, 0.3, 0.26, 2.7, shade(TIM, 1.1), 0);
      m.box(12.0, TY + 1.2, TZ, 0.1, 2.6, 2.3, 0x0c0a09, 0);
      put(d, m, 'mn_bulb', 11.5, TY + 2.45, TZ + 0.6, 1.2);

      // ---- the board over the line
      const GZ = 7.0;
      const gy = path.at(GZ, [0, 0, 0])[1] - FY;
      for (const sx of [-1, 1]) m.box(sx * 2.15, (gy + 3.5) / 2 - 0.2, GZ, 0.2, 3.5 - gy + 0.4, 0.2, TIM, 0);
      m.box(0, 3.4, GZ, 4.7, 0.2, 0.2, TIM_D, 0);
      for (const sx of [-1, 1]) m.rod([sx * 2.15, 2.6, GZ], [sx * 1.4, 3.35, GZ], 0.05, 0.05, 4, TIM_D, 0);
      m.push().translate(0, 2.9, GZ - 0.1).rotate(0, Math.PI, 0);
      m.box(0, 0, -0.03, 4.0, 0.84, 0.05, TIM_D, 0);
      d.sign(m, 'Ore Line — Pump House', 0, 0, 0.01, 3.9, 0.76, { bg: '#e8dcc0', ink: '#2c2420', border: '#2c2420', sub: 'Brake on · Lean into the curves' });
      m.pop();
      put(d, m, 'mn_bulb_r', -1.6, 3.3, GZ - 0.15, 1.2);
      put(d, m, 'mn_bulb_r', 1.6, 3.3, GZ - 0.15, 1.2);

      // ---- the brake-man's hut, the lever frame, the bell
      m.push().translate(-3.5, 0, 2.6).rotate(0, Math.PI / 2, 0);
      shackFront(d, m, 2.0, 2.3, 57);
      for (const sx of [-1, 1]) {
        m.push().translate(sx * 1.0, 0, -1.0).rotate(0, (sx * Math.PI) / 2, 0);
        boards(m, -1.0, 1.0, 0, (x) => 2.3 + (sx * x) * 0.15, WOOD.grey, 59 + sx, 0.3, 0, true);
        m.pop();
      }
      m.push().translate(0, 0, -2.0).rotate(0, Math.PI, 0);
      boards(m, -1.0, 1.0, 0, 2.6, WOOD.grey, 63, 0.3);
      m.box(0.2, 1.5, 0.03, 0.64, 0.6, 0.04, GLOW_DIM, 0);
      m.pop();
      m.push().translate(0, 2.5, -0.9).rotate(0.15, 0, 0);
      for (let k = 0; k < 3; k++) m.box(-0.75 + k * 0.75, 0, 0, 0.78, 0.03, 2.6, k === 1 ? shade(RUST, 1.1) : shade(TIN, 0.75), 0.3);
      m.pop();
      m.cyl(0.6, 2.2, 3.3, -1.5, 0.07, 0.07, 6, IRON, 0.4);
      m.pop();
      m.box(-1.9, 0.12, 3.9, 0.5, 0.24, 1.3, TIM_D, 0);
      for (let i = 0; i < 3; i++) {
        m.rod([-1.9, 0.2, 3.45 + i * 0.42], [-1.9 + (i === 1 ? 0.25 : -0.2), 1.25, 3.45 + i * 0.42 + 0.05], 0.03, 0.03, 4, IRON, 0.5);
        m.box(-1.9 + (i === 1 ? 0.25 : -0.2), 1.3, 3.5 + i * 0.42, 0.06, 0.16, 0.06, i === 1 ? 0x8c2a22 : 0xd8ccb4, 0);
      }
      m.box(-2.45, 1.3, 5.0, 0.12, 2.6, 0.12, TIM_D, 0);
      m.box(-2.2, 2.5, 5.0, 0.6, 0.07, 0.07, TIM_D, 0);
      m.cyl(-2.0, 2.15, 2.42, 5.0, 0.16, 0.07, 7, BRASS, 0.8);
    },
    FY,
  );
  d.solid(X, Z, yaw, FY, (PX0 + PX1) / 2, PH / 2, (PZ0 + PZ1) / 2, (PX1 - PX0) / 2, PH / 2, (PZ1 - PZ0) / 2);
  for (let i = 0; i < 3; i++) d.solid(X, Z, yaw, FY, (PX0 + PX1) / 2, PH - 0.5 - i * 0.24, PZ1 + 0.2 + i * 0.32, 0.75, 0.26, 0.18);
  for (const z of [-1.75, TZ, -6.3]) d.solid(X, Z, yaw, FY, 0, 0.7, z, 0.5, 0.7, 0.75);
  d.solid(X, Z, yaw, FY, 0, 0.4, -L - 0.1, 0.65, 0.4, 0.2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [wx, wz] = world(sx * 1.35, TZ + sz * 1.45);
      d.post(wx, FY, wz, 0.2, 4);
    }
    const [gx, gz] = world(sx * 2.15, 7.0);
    d.post(gx, FY - 1, gz, 0.15, 4.4);
  }
  for (const x of [4.4]) {
    for (const sz of [-1, 1]) {
      const [wx, wz] = world(x, TZ + sz * 1.4);
      d.post(wx, FY, wz, 0.2, 3);
    }
  }
  d.solid(X, Z, yaw, FY, -3.5 - 1.0, 1.2, 2.6, 1.0, 1.2, 1.0);
  d.solid(X, Z, yaw, FY, -1.9, 0.5, 3.9, 0.3, 0.5, 0.7);
  const [bx, bz] = world(-2.45, 5.0);
  d.post(bx, FY, bz, 0.1, 2.6);
}

/** Santa Barbara's niche in the south wall, and the board of the men who did not come up. */
function chapel(d: Dresser, FY: number): void {
  const X = 134.6;
  const Z = 70.6;
  const YAW = Math.PI; // faces north, into the camp
  d.place(
    X,
    Z,
    YAW,
    (m) => {
      // the shrine: a boarded niche under a peaked roof
      m.push().translate(0, 0, -0.9);
      boards(m, -1.3, 1.3, 0, (x) => 3.1 - Math.abs(x) * 0.6, 0x6a2e26, 101, 0.26);
      m.pop();
      for (const sx of [-1, 1]) {
        m.push().translate(sx * 1.3, 0, -0.35).rotate(0, (-sx * Math.PI) / 2, 0);
        boards(m, -0.55, 0.55, 0, 2.32, 0x5a2a22, 103 + sx, 0.26, 0, true);
        m.pop();
        m.box(sx * 1.3, 1.2, 0.2, 0.14, 2.4, 0.14, TIM, 0);
        m.push().translate(sx * 0.72, 2.78, -0.3).rotate(0, 0, -sx * 0.54);
        m.box(0, 0, 0, 1.75, 0.06, 1.5, shade(TIM_D, 1.1), 0);
        m.pop();
      }
      // the cross on the peak
      m.box(0, 3.75, -0.3, 0.1, 1.1, 0.1, 0xd8ccb4, 0);
      m.box(0, 3.95, -0.3, 0.6, 0.1, 0.1, 0xd8ccb4, 0);
      // the saint, painted on a board: blue robe, red cloak, her tower, a gilt halo
      m.box(0, 2.0, -0.86, 0.9, 1.25, 0.05, 0xb8893a, 0.5);
      m.box(0, 2.0, -0.83, 0.78, 1.13, 0.02, 0x2a3a52, 0);
      m.taper(0, 1.85, -0.81, 0.44, 0.72, 0.02, 0.4, 1, 0x4f6fa0, 0);
      m.taper(-0.06, 1.8, -0.8, 0.5, 0.5, 0.02, 0.3, 1, 0x9a3a2c, 0);
      m.box(0, 2.3, -0.8, 0.14, 0.16, 0.02, 0xd8b090, 0);
      m.cyl(0, 2.28, 2.3, -0.82, 0.01, 0.01, 3, BRASS, 0.9);
      m.box(0, 2.33, -0.815, 0.28, 0.28, 0.01, [1.6, 1.15, 0.4], 0.8);
      m.box(0.26, 1.75, -0.8, 0.13, 0.4, 0.02, 0xcfc3a4, 0);
      // the altar: three steps of candles
      for (let s = 0; s < 3; s++) m.box(0, 0.5 + s * 0.2, -0.3 - s * 0.2, 2.3, 0.4 + s * 0.4, 0.22, shade(0x6a2e26, 0.8 + 0.15 * s), 0);
      m.box(0, 0.3, 0.0, 2.3, 0.6, 0.4, shade(0x6a2e26, 0.7), 0);
      m.box(0, 0.615, 0.0, 2.36, 0.04, 0.46, 0xd8ccb4, 0);
      for (let s = 0; s < 3; s++) {
        for (let k = 0; k < 5; k++) {
          if (s === 2 && Math.abs(k - 2) < 1) continue;
          put(d, m, R(s * 5 + k) < 0.5 ? 'mn_candles' : 'mn_candle', -0.92 + k * 0.46 + (R(k + s) - 0.5) * 0.1, 0.71 + s * 0.4 - (s === 0 ? 0.07 : 0), -0.3 - s * 0.2 + (s === 0 ? 0.25 : 0), 0.8 + 0.4 * R(k * 3 + s));
        }
      }
      // paper flowers in tins
      for (const sx of [-1, 1]) {
        m.cyl(sx * 1.0, 0.63, 0.8, 0.08, 0.06, 0.07, 6, 0x9a9ea2, 0.6);
        for (let i = 0; i < 4; i++) m.blob(sx * 1.0 + (R(i + sx) - 0.5) * 0.16, 0.9 + 0.08 * R(i * 3), 0.08 + (R(i * 7) - 0.5) * 0.12, 0.05, 0.05, 0.05, 5, 2, pick([0xb53a2a, 0xe8c060, 0xd8ccb4, 0xc86a8a] as Col[], R(i * 5 + sx)), 0);
      }
      // a kneeler
      m.box(0, 0.2, 1.25, 1.5, 0.08, 0.36, shade(PLANK, 0.9), 0);
      for (const sx of [-1, 1]) m.box(sx * 0.65, 0.09, 1.25, 0.1, 0.18, 0.34, TIM_D, 0);
      m.box(0, 0.26, 1.25, 1.3, 0.05, 0.28, 0x7a3a34, 0);

      // ---- the board: twelve pegs, twelve brass tags last spring
      m.push().translate(-2.75, 0, -0.35).rotate(0, 0.35, 0);
      for (const sx of [-1, 1]) m.box(sx * 0.95, 1.2, 0, 0.12, 2.5, 0.12, TIM_D, 0);
      m.box(0, 1.55, 0.02, 1.9, 1.2, 0.05, 0x2c2420, 0);
      for (let i = 0; i < 12; i++) {
        const x = -0.72 + (i % 6) * 0.29;
        const y = 1.8 - Math.floor(i / 6) * 0.48;
        m.box(x, y, 0.07, 0.03, 0.03, 0.08, IRON, 0.4);
        if ([1, 4, 6, 9, 10].includes(i)) m.box(x, y - 0.09, 0.07, 0.07, 0.1, 0.015, BRASS, 0.8);
        else {
          // a cap left on the peg
          m.blob(x, y - 0.04, 0.12, 0.1, 0.07, 0.09, 5, 2, i % 2 ? 0x3a3028 : 0x4a4038, 0);
          m.box(x, y - 0.07, 0.2, 0.14, 0.02, 0.08, 0x2a2420, 0);
        }
      }
      m.box(0, 0.86, 0.14, 1.9, 0.05, 0.26, shade(PLANK, 0.85), 0);
      for (let i = 0; i < 7; i++) put(d, m, i % 3 ? 'mn_candle' : 'mn_candles', -0.8 + i * 0.27, 0.89, 0.15, 0.7 + 0.3 * R(i));
      d.sign(m, 'Gone Below', 0, 2.4, 0.06, 1.7, 0.42, { bg: '#2c2420', ink: '#d8ccb4', border: '#6a5a4a' });
      m.pop();
      d.lamps.push({ pos: m.xf(0, 1.7, 0.9), color: 0xffb060, radius: 10, flicker: 0.2 });
    },
    FY,
  );
  d.solid(X, Z, YAW, FY, 0, 1.3, -0.35, 1.35, 1.3, 0.6);
  d.solid(X, Z, YAW, FY, -2.75, 1.2, -0.3, 1.0, 1.2, 0.2);
}

/** The spring in the south alcove: a rock basin, a launder from the wall, the camp's wash place. */
function spring(d: Dresser, FY: number): void {
  const X = 146.4;
  const Z = 71.6;
  d.place(
    X,
    Z,
    Math.PI,
    (m) => {
      // the basin: a ring of set stones round dark water
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        m.blob(Math.cos(a) * 1.35, 0.12, Math.sin(a) * 1.05, 0.42 + 0.14 * R(i), 0.26 + 0.1 * R(i + 3), 0.36, 5, 3, shade(ROCK, 0.85 + 0.3 * R(i * 3)), 0);
      }
      m.cyl(0, 0.1, 0.2, 0, 1.25, 1.25, 9, 0x1e3038, 0.95);
      // the launder: a split-log trough from a crack in the rock
      m.push().translate(0, 0, -1.9).rotate(0.16, 0, 0);
      m.box(0, 1.3, 0.9, 0.3, 0.06, 2.4, shade(WOOD.grey, 0.8), 0);
      for (const sx of [-1, 1]) m.box(sx * 0.15, 1.38, 0.9, 0.05, 0.16, 2.4, shade(WOOD.grey, 0.7), 0);
      m.box(0, 1.35, 0.9, 0.2, 0.03, 2.4, 0x6a8a94, 0.9);
      m.pop();
      m.box(0, 0.6, 0.12, 0.12, 0.9, 0.05, 0x8aa8b0, 0.8);
      for (const sx of [-1, 1]) m.rod([sx * 0.3, 0, -1.0], [0, 1.25, -0.8], 0.05, 0.05, 4, TIM_D, 0);
      // water barrels, a yoke and buckets, a dipper
      barrel(m, 2.2, -0.4);
      barrel(m, 2.9, 0.1);
      barrel(m, 2.3, 0.5, 0, WOOD.dark);
      m.cyl(2.9, 0.92, 0.95, 0.1, 0.3, 0.3, 8, 0x1e3038, 0.9);
      for (const sx of [-1, 1]) {
        m.cyl(-2.1 + sx * 0.5, 0, 0.34, 1.4, 0.15, 0.18, 7, shade(WOOD.raw, 0.9), 0);
        m.cyl(-2.1 + sx * 0.5, 0.2, 0.22, 1.4, 0.19, 0.19, 7, IRON, 0.5);
      }
      m.rod([-2.9, 0.42, 1.45], [-1.3, 0.42, 1.35], 0.04, 0.04, 4, WOOD.tan, 0);
      // the wash place: a tub on a bench, a washboard, a mangle
      m.box(-2.4, 0.5, -0.3, 1.6, 0.07, 0.7, shade(PLANK, 0.9), 0);
      for (const sx of [-1, 1]) m.box(-2.4 + sx * 0.7, 0.25, -0.3, 0.1, 0.5, 0.6, TIM_D, 0);
      m.cyl(-2.7, 0.54, 0.9, -0.3, 0.36, 0.4, 9, shade(WOOD.raw, 0.85), 0);
      m.cyl(-2.7, 0.84, 0.87, -0.3, 0.34, 0.34, 9, 0x8aa0a8, 0.8);
      m.push().translate(-2.6, 0.95, -0.2).rotate(-0.5, 0.4, 0);
      m.box(0, 0.1, 0, 0.32, 0.5, 0.04, shade(TIN, 0.9), 0.5);
      m.pop();
      m.box(-1.85, 0.75, -0.3, 0.1, 0.5, 0.5, IRON, 0.4);
      m.rod([-1.85, 0.85, -0.5], [-1.85, 0.85, -0.1], 0.07, 0.07, 6, 0xcfc3a4, 0);
      m.rod([-1.85, 0.7, -0.5], [-1.85, 0.7, -0.1], 0.07, 0.07, 6, 0xcfc3a4, 0);
      // two posts, lines of washing back toward the camp
      for (const [px, pz] of [[-3.3, 1.0], [3.4, 1.3]] as [number, number][]) {
        m.box(px, 1.3, pz, 0.12, 2.8, 0.12, TIM_D, 0);
        m.box(px, 2.5, pz, 0.7, 0.07, 0.07, TIM_D, 0);
      }
      washing(m, [-3.3, 2.5, 1.0], [3.4, 2.5, 1.3], 201, 0.3);
      put(d, m, 'mn_candles', 1.3, 0.3, 0.9, 0.9);
      put(d, m, 'mn_bulb', -3.05, 2.5, 1.0, 1.1);
      put(d, m, 'mn_bulb', 3.15, 2.5, 1.3, 1.1);
    },
    FY,
  );
  d.solid(X, Z, Math.PI, FY, 0, 0.25, 0, 1.6, 0.25, 1.3);
  d.solid(X, Z, Math.PI, FY, 2.5, 0.45, 0.1, 0.75, 0.45, 0.75);
  d.solid(X, Z, Math.PI, FY, -2.4, 0.4, -0.3, 0.85, 0.4, 0.4);
  d.post(X + 3.3, FY, Z - 1.0, 0.1, 2.6);
  d.post(X - 3.4, FY, Z - 1.3, 0.1, 2.6);
}

/** Rock ledges of candle stubs round the walls: [x, height above the floor, z, bearing from the middle]. */
const HOLLOW_LEDGES: [number, number, number, number][] = [
  [164.5, 1.3, 56.0, 0], [165.4, 1.3, 60.0, 9], [162.6, 1.3, 63.3, 18], [157.2, 1.3, 68.5, 36], [155.7, 1.3, 71.7, 45], [153.1, 1.3, 74.0, 54], [149.5, 1.3, 74.7, 63],
  [142.8, 1.3, 73.5, 81], [140.0, 1.3, 73.5, 90], [137.2, 1.3, 73.5, 99], [131.9, 1.3, 71.8, 117], [130.0, 1.3, 69.8, 126], [127.4, 1.3, 68.6, 135], [126.4, 1.3, 42.4, 225],
  [129.0, 1.3, 40.8, 234], [137.6, 1.3, 40.7, 261], [140.0, 1.3, 40.5, 270], [158.5, 1.3, 46.6, 333], [160.7, 1.3, 49.3, 342], [164.9, 1.3, 52.1, 351],
  [167.3, 2.8, 56.0, 0], [169.1, 2.8, 60.6, 9], [165.7, 2.8, 64.3, 18], [158.2, 2.8, 69.2, 36], [156.8, 2.8, 72.8, 45], [154.1, 2.8, 75.4, 54], [150.1, 2.8, 75.8, 63], [145.9, 2.8, 74.1, 72],
  [143.0, 2.8, 75.0, 81], [140.0, 2.8, 75.0, 90], [137.0, 2.8, 75.0, 99], [134.0, 2.8, 74.5, 108], [131.4, 2.8, 72.9, 117], [129.6, 2.8, 70.4, 126], [126.9, 2.8, 69.1, 135], [120.6, 2.8, 70.1, 144],
  [122.4, 2.8, 43.2, 216], [125.3, 2.8, 41.3, 225], [128.1, 2.8, 39.6, 234], [131.1, 2.8, 38.6, 243], [134.4, 2.8, 38.6, 252], [137.3, 2.8, 39.2, 261], [140.0, 2.8, 39.0, 270], [160.0, 2.8, 45.8, 333],
  [162.1, 2.8, 48.8, 342], [166.7, 2.8, 51.8, 351],
  [171.5, 4.6, 56.0, 0], [170.9, 4.6, 60.9, 9], [169.0, 4.6, 65.4, 18], [159.2, 4.6, 70.0, 36], [157.3, 4.6, 73.3, 45], [154.5, 4.6, 76.0, 54], [150.6, 4.6, 76.7, 63], [146.6, 4.6, 76.4, 72],
  [143.2, 4.6, 76.2, 81], [140.0, 4.6, 76.0, 90], [136.8, 4.6, 76.0, 99], [133.6, 4.6, 75.7, 108], [130.9, 4.6, 73.8, 117], [129.0, 4.6, 71.2, 126], [126.0, 4.6, 70.0, 135], [118.0, 4.6, 72.0, 144],
  [120.0, 4.6, 41.5, 216], [124.6, 4.6, 40.6, 225], [127.7, 4.6, 39.0, 234], [130.6, 4.6, 37.5, 243], [133.7, 4.6, 36.7, 252], [137.0, 4.6, 37.0, 261], [140.0, 4.6, 37.3, 270], [163.1, 4.6, 48.5, 342],
  [170.6, 4.6, 51.2, 351],
];

/** Stand rock shelves out of a chamber's wall at the given points and crowd them with candle stubs. */
function candleLedges(d: Dresser, FY: number, cx: number, cz: number, sites: [number, number, number, number][], seed: number, skip = 0): void {
  sites.forEach(([x, h, z], i) => {
    if (R(seed + i * 3.7) < skip) return;
    // pull the shelf a little out of the wall, toward the middle of the cave
    const dx = cx - x;
    const dz = cz - z;
    const l = Math.hypot(dx, dz) || 1;
    const out = -0.25 + 0.2 * R(seed + i);
    const px = x + (dx / l) * out;
    const pz = z + (dz / l) * out;
    const y = FY + h + (R(seed * 3 + i) - 0.5) * 0.7;
    const yaw = Math.atan2(dx, dz);
    const s = 0.8 + 0.5 * R(seed + i * 5.1);
    d.put('mn_ledge', px, y, pz, yaw, s, 0.85 + 0.25 * R(i * 1.7), s);
    const n = 1 + Math.floor(R(seed + i * 9.3) * 3);
    for (let k = 0; k < n; k++) {
      const a = yaw + (R(i * 3 + k) - 0.5) * 2;
      const r = 0.08 + 0.26 * R(i * 7 + k * 3);
      d.put(R(i + k * 5) < 0.7 ? 'mn_candles' : 'mn_candle', px + Math.sin(a) * r, y, pz + Math.cos(a) * r, R(i + k) * 6, 0.9 + 0.5 * R(i * 2 + k));
    }
  });
}

function buildHollow(d: Dresser): void {
  const c = chamber('hollow');
  const FY = c.floorY;
  tenement(d, FY);
  cookhouse(d, FY);
  oreDock(d, FY);
  chapel(d, FY);
  spring(d, FY);

  // ---- the floor of the camp: the mess, stalagmites kept as street furniture, the way in
  stage(d, 142, 56, FY, (m) => {
    m.push().translate(139.6, 0, 50.7).rotate(0, 0.06, 0);
    messTable(d, m, 4.8, 3);
    m.pop();
    m.push().translate(140.6, 0, 62.4).rotate(0, 1.1, 0);
    messTable(d, m, 3.0, 9);
    m.pop();

    // the big one in the middle wears a mast for the lantern strings, and a bench round its foot
    stalagmite(m, 144.6, 55.2, 1.25, 5.2, 1);
    m.box(144.6, 6.2, 55.2, 0.14, 4.4, 0.14, TIM_D, 0);
    m.box(144.6, 8.3, 55.2, 0.9, 0.08, 0.08, TIM_D, 0);
    m.box(144.6, 8.3, 55.2, 0.08, 0.08, 0.9, TIM_D, 0);
    for (let i = 0; i < 3; i++) m.cyl(144.6, 1.9 + i * 1.1, 2.0 + i * 1.1, 55.2, 1.0 - i * 0.28, 1.0 - i * 0.28, 7, IRON, 0.4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      m.push().translate(144.6 + Math.sin(a) * 1.75, 0, 55.2 + Math.cos(a) * 1.75).rotate(0, a, 0);
      m.box(0, 0.45, 0, 1.6, 0.07, 0.4, shade(PLANK, 0.8 + 0.25 * R(i)), 0);
      m.box(0, 0.22, -0.1, 0.1, 0.44, 0.1, TIM_D, 0);
      m.pop();
    }
    put(d, m, 'mn_bulb', 145.5, 2.6, 55.7, 1.3);
    put(d, m, 'mn_bulb', 143.9, 3.3, 54.5, 1.3);

    stalagmite(m, 137.4, 63.6, 0.9, 3.5, 2);
    stalagmite(m, 138.5, 64.5, 0.45, 1.5, 3);
    stalagmite(m, 131.6, 64.6, 0.7, 2.6, 4);
    stalagmite(m, 158.6, 56.6, 0.85, 3.2, 5);
    stalagmite(m, 159.6, 55.2, 0.4, 1.3, 6);
    stalagmite(m, 153.4, 68.4, 0.8, 2.9, 7);
    stalagmite(m, 152.2, 69.2, 0.5, 1.7, 8);
    stalagmite(m, 159.4, 51.6, 0.6, 2.2, 9);
    for (const [x, y, z] of [[137.4, 3.55, 63.6], [131.6, 2.65, 64.6], [158.6, 3.25, 56.6], [153.4, 2.95, 68.4], [152.2, 1.75, 69.2], [159.4, 2.25, 51.6], [138.5, 1.55, 64.5]] as V3[]) put(d, m, 'mn_candles', x, y - 0.08, z, 1.1);
    // the notice post: shift lists, wanted bills
    m.box(137.0, 1.1, 62.0, 0.12, 2.2, 0.12, TIM_D, 0);
    m.push().translate(137.0, 1.5, 61.9).rotate(0, Math.PI - 0.5, 0);
    m.box(0, 0, 0.06, 1.1, 0.8, 0.05, shade(PLANK, 0.8), 0);
    for (let i = 0; i < 5; i++) m.box(-0.35 + (i % 3) * 0.33, 0.15 - Math.floor(i / 3) * 0.36, 0.09, 0.26, 0.3, 0.01, shade(0xe0d6bc, 0.8 + 0.2 * R(i)), 0);
    m.pop();

    // duckboards from the drift mouth into the camp
    const walk: V3[] = [[160.6, 0, 67.4], [156.6, 0, 63.6], [151.6, 0, 61.6], [146.2, 0, 59.4], [140.6, 0, 55.6], [136.4, 0, 53.4]];
    for (let i = 0; i < walk.length - 1; i++) {
      const a = walk[i]!;
      const b = walk[i + 1]!;
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      m.push().translate(a[0], 0, a[2]).rotate(0, yaw, 0);
      const n = Math.floor(L / 0.42);
      for (let k = 0; k < n; k++) {
        if (R(i * 31 + k) < 0.12) continue;
        m.box((R(i * 7 + k) - 0.5) * 0.12, 0.035, (k + 0.5) * (L / n), 1.5 + 0.2 * R(k + i), 0.05, 0.34, shade(PLANK, 0.55 + 0.35 * R(i * 13 + k * 3)), 0);
      }
      for (const sx of [-1, 1]) m.box(sx * 0.55, 0.01, L / 2, 0.12, 0.04, L, TIM_D, 0);
      m.pop();
    }

    // the board at the way in
    m.push().translate(159.6, 0, 62.4).rotate(0, 2.35, 0);
    for (const sx of [-1, 1]) m.box(sx * 1.2, 1.3, 0, 0.14, 2.8, 0.14, TIM_D, 0);
    m.box(0, 2.1, 0.02, 2.7, 0.9, 0.05, TIM_D, 0);
    d.sign(m, 'Candlewick', 0, 2.1, 0.06, 2.6, 0.8, { bg: '#2c2420', ink: '#e8c060', border: '#b8893a', sub: 'Pop. 40 · Mind your lamp' });
    put(d, m, 'mn_bulb', -1.05, 2.7, 0.2, 1.2);
    put(d, m, 'mn_bulb', 1.05, 2.7, 0.2, 1.2);
    m.pop();

    // timber stacked for the sets, by the east wall
    for (let i = 0; i < 9; i++) m.rod([160.2 + (i % 4) * 0.34, 0.16 + Math.floor(i / 4) * 0.3, 57.6], [160.6 + (i % 4) * 0.34, 0.16 + Math.floor(i / 4) * 0.3, 61.4 + 0.3 * R(i)], 0.15, 0.15, 5, shade(TIM, 0.8 + 0.4 * R(i * 3)), 0);
  });
  for (const [x, z, r, h] of [[144.6, 55.2, 1.0, 3], [137.4, 63.6, 0.7, 2.4], [131.6, 64.6, 0.5, 2], [158.6, 56.6, 0.65, 2.2], [153.4, 68.4, 0.6, 2], [159.4, 51.6, 0.45, 1.6]] as [number, number, number, number][]) d.post(x, FY, z, r, h);
  d.solid(139.6, 50.7, 0.06, FY, 0, 0.4, 0, 2.4, 0.4, 0.45);
  d.solid(140.6, 62.4, 1.1, FY, 0, 0.4, 0, 1.5, 0.4, 0.45);
  d.solid(161.0, 59.6, 0.1, FY, 0, 0.4, 0, 0.8, 0.4, 2.0);

  // ---- strings of lanterns swagged across the cavern from the mast
  const MAST: V3 = [144.6, FY + 8.3, 55.2];
  const anchors: [V3, number][] = [
    [[126.5, FY + 10.7, 66.5], 2.6],
    [[126.5, FY + 10.7, 57.5], 2.2],
    [[126.5, FY + 7.8, 48.5], 1.8],
    [[134.1, FY + 8.6, 43.9], 1.6],
    [[146.4, FY + 7.7, 45.5], 1.2],
    [[160.6, FY + 6.5, 50.5], 1.9],
    [[162.5, FY + 6.0, 62.0], 2.0],
    [[146.4, FY + 5.5, 72.6], 2.2],
    [[134.6, FY + 4.3, 70.2], 2.0],
  ];
  anchors.forEach(([p, sag], i) => swag(d, MAST, p, sag, 1.45, i + 1));
  swag(d, [126.5, FY + 10.7, 66.5], [134.6, FY + 4.3, 70.2], 1.2, 1.5, 21);
  swag(d, [160.6, FY + 6.5, 50.5], [162.5, FY + 6.0, 62.0], 1.5, 1.5, 23);

  // ---- candle stubs on every ledge
  candleLedges(d, FY, c.c[0], c.c[2], HOLLOW_LEDGES, 5, 0.12);

  // ---- light: two soft fills hung high (the glow of the whole camp), the rest is local
  d.lamps.push({ pos: new THREE.Vector3(133, FY + 12.5, 56), color: FILL, radius: 46, flicker: 0.03 });
  d.lamps.push({ pos: new THREE.Vector3(151, FY + 11, 54), color: 0xffb878, radius: 40, flicker: 0.03 });
  stage(d, 126, 57, FY, (m) => {
    hang(d, m, 127.3, 2.65, 51.5, 15); // over the store counter
    m.box(127.0, 2.92, 51.5, 0.9, 0.06, 0.06, TIM_D, 0);
    hang(d, m, 126.9, 5.7, 61.0, 14); // on the first-floor walk
    m.box(126.7, 5.97, 61.0, 0.6, 0.06, 0.06, TIM_D, 0);
  });
}

/** Until a chamber has its own dressing: lamp posts round the floor and ore heaps along the walls. */
function plain(d: Dresser, id: string): void {
  const c = chamber(id);
  chamberLamps(d, c, Math.max(3, Math.round((c.r[0] + c.r[2]) / 9)));
  const n = Math.round((c.r[0] + c.r[2]) / 5);
  for (let i = 0; i < n; i++) {
    const a = hash1(c.c[0] * 3 + i * 7.7) * Math.PI * 2;
    const f = 0.62 + 0.2 * hash1(i * 3.3 + c.c[2]);
    d.put('ore_heap', c.c[0] + Math.cos(a) * c.r[0] * f, c.floorY - 0.05, c.c[2] + Math.sin(a) * c.r[2] * f, a, 0.8 + 0.7 * hash1(i * 9.1), 0.8 + 0.3 * hash1(i));
  }
}

export function buildMinesNorth(d: Dresser, _keep: KeepOut[]): void {
  kinds(d);
  buildHollow(d);
  for (const id of ['pump_house', 'sump', 'singing_cave']) plain(d, id);
}
