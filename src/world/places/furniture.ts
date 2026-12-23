// What stands in a room: tables and chairs, a bar and what is behind it, a
// stove, a desk, shelves and what is on them. Each piece is modelled at the
// origin, its foot at y = 0 and its face to +z; `put` stands it somewhere. All
// of it goes into the room's own mesh (rooms.ts), corner colour and no texture.
import { type MeshBuilder, mixCol, shade, type Col } from '../../chars/build';
import { hash1, Rng } from '../../core/noise';
import { IRON_DARK, baulk, pane, quad, slab, wire, type V3 } from '../props/joinery';
import { WOOD } from '../props/town';
import { face } from './porch';

export const BRASS = 0xb0822e;
export const MAHOGANY = 0x5e2a1c;
const FLAME: Col = [7.2, 4.0, 1.25];
const FLAME_LO: Col = [3.0, 1.3, 0.32];
const PAPER = 0xd8c8a0;

/** Stand something at a spot, turned `yaw`. */
export function put(m: MeshBuilder, x: number, y: number, z: number, yaw: number, fn: () => void): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  fn();
  m.pop();
}

/** One ring of a turned piece: radius, height, and its colour where it is not the piece's. */
export type Turn = readonly [r: number, y: number, col?: Col];

/** A piece off the lathe: rings from the foot up, `n` sides, closed at the top and (for its shadow) the bottom. `inward`: seen from inside, a shade. */
export function turned(m: MeshBuilder, rings: readonly Turn[], n: number, col: Col, gloss = 0, inward = false, lids = 3): void {
  const P = (k: number, i: number): V3 => {
    const a = (k / n) * Math.PI * 2;
    return [Math.sin(a) * rings[i]![0], rings[i]![1], Math.cos(a) * rings[i]![0]];
  };
  const c = (i: number, k: number): Col => shade(rings[i]![2] ?? col, k);
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < n; k++) {
      if (inward) quad(m, P(k + 1, i), P(k, i), P(k, i + 1), P(k + 1, i + 1), c(i, 1), c(i, 1), c(i + 1, 1), c(i + 1, 1), gloss);
      else quad(m, P(k, i), P(k + 1, i), P(k + 1, i + 1), P(k, i + 1), c(i, 1), c(i, 1), c(i + 1, 1), c(i + 1, 1), gloss);
    }
  if (inward) return;
  const last = rings.length - 1;
  const idx = Array.from({ length: n }, (_, k) => k);
  if (lids & 1 && rings[last]![0] > 0.004) face(m, idx.map((k) => P(k, last)), c(last, 1.04));
  if (lids & 2 && rings[0]![0] > 0.004) face(m, idx.map((k) => P(-k, 0)), c(0, 0.6));
}

// ------------------------------------------------------------------ light

/** An oil lamp for a table: a brass font and a glass chimney with the flame in it. */
export function oilLamp(m: MeshBuilder, x: number, y: number, z: number, s = 1): void {
  m.push().translate(x, y, z).scale(s);
  turned(m, [[0.075, 0], [0.07, 0.015], [0.026, 0.04], [0.03, 0.07], [0.062, 0.1], [0.05, 0.15], [0.034, 0.165]], 8, BRASS, 0.75);
  turned(m, [[0.03, 0.165, FLAME_LO], [0.052, 0.215, FLAME], [0.044, 0.27, [4.6, 2.3, 0.62]], [0.024, 0.37, [1.8, 0.95, 0.4]]], 7, FLAME, 0);
  m.pop();
}

/** A green tin shade on a chain from the ceiling, `y` the rim of the shade and `top` where the chain is hooked. */
export function shadeLamp(m: MeshBuilder, x: number, y: number, z: number, top: number, col: Col = 0x1c4a3a): void {
  m.push().translate(x, y, z);
  turned(m, [[0.3, 0], [0.295, 0.02], [0.2, 0.12], [0.07, 0.19], [0.05, 0.25], [0.02, 0.29]], 12, col, 0.55, false, 0);
  turned(m, [[0.292, 0.006, [1.35, 0.78, 0.36]], [0.19, 0.105, [1.9, 1.1, 0.48]], [0.05, 0.18, [2.4, 1.4, 0.6]]], 12, col, 0, true);
  turned(m, [[0.012, -0.02, FLAME_LO], [0.045, 0.03, FLAME], [0.04, 0.09, FLAME], [0.02, 0.14, FLAME_LO]], 6, FLAME, 0);
  wire(m, [0, 0.28, 0], [0, top - y, 0], 0.009, IRON_DARK, 0.4);
  m.pop();
}

/** A lamp on a bracket from the wall behind it (z = 0). */
export function sconce(m: MeshBuilder, x: number, y: number, z = 0): void {
  m.push().translate(x, y, z);
  slab(m, 0, 0.02, 0.012, 0.1, 0.24, 0.024, BRASS, 'xXyYZ', 0.6);
  wire(m, [0, -0.03, 0.02], [0, -0.05, 0.15], 0.012, BRASS, 0.6);
  oilLamp(m, 0, -0.05, 0.16, 0.8);
  m.pop();
}

/** A wagon wheel hung flat on chains with a lamp at every other spoke. */
export function wheelLamp(m: MeshBuilder, x: number, y: number, z: number, top: number, r = 1.0): void {
  m.push().translate(x, y, z);
  const n = 12;
  const c = shade(WOOD.dark, 1.15);
  const at = (k: number, q: number, h: number): V3 => {
    const a = (k / n) * Math.PI * 2;
    return [Math.sin(a) * q, h, Math.cos(a) * q];
  };
  for (let k = 0; k < n; k++) {
    // the felloes, each with its iron tyre, and a spoke
    const lo = shade(c, k % 2 ? 0.8 : 0.94);
    quad(m, at(k, r, -0.05), at(k + 1, r, -0.05), at(k + 1, r, 0.05), at(k, r, 0.05), IRON_DARK, IRON_DARK, IRON_DARK, IRON_DARK, 0.4);
    quad(m, at(k + 1, r - 0.1, -0.05), at(k, r - 0.1, -0.05), at(k, r - 0.1, 0.05), at(k + 1, r - 0.1, 0.05), lo);
    quad(m, at(k + 1, r, -0.05), at(k, r, -0.05), at(k, r - 0.1, -0.05), at(k + 1, r - 0.1, -0.05), shade(lo, 0.8));
    quad(m, at(k, r, 0.05), at(k + 1, r, 0.05), at(k + 1, r - 0.1, 0.05), at(k, r - 0.1, 0.05), lo);
    wire(m, at(k, 0.12, 0), at(k, r - 0.08, 0), 0.022, c);
    if (k % 2 === 0) {
      const p = at(k, r - 0.05, 0.05);
      oilLamp(m, p[0], p[1], p[2], 0.95);
    }
    if (k % 3 === 0) wire(m, at(k, r - 0.05, 0.05), [0, 1.1, 0], 0.009, IRON_DARK, 0.4);
  }
  turned(m, [[0.08, -0.14], [0.15, -0.08], [0.15, 0.08], [0.09, 0.14]], 8, c);
  wire(m, [0, 1.1, 0], [0, top - y, 0], 0.012, IRON_DARK, 0.4);
  m.pop();
}

// ------------------------------------------------------------------ tables and chairs

export function roundTable(m: MeshBuilder, r = 0.52, col: Col = MAHOGANY): void {
  turned(m, [[r - 0.02, 0.715], [r, 0.73], [r, 0.755], [r - 0.02, 0.768]], 14, col, 0.45);
  turned(m, [[0.1, 0.07], [0.12, 0.14], [0.05, 0.24], [0.065, 0.42], [0.045, 0.6], [0.16, 0.715]], 7, shade(col, 0.8), 0.2, false, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    baulk(m, [Math.sin(a) * 0.06, 0.13, Math.cos(a) * 0.06], [Math.sin(a) * 0.34, 0.035, Math.cos(a) * 0.34], 0.06, 0.07, shade(col, 0.74), { caps: 2, seed: i });
  }
}

/** A bentwood chair. */
export function chair(m: MeshBuilder, col: Col = 0x4a2818): void {
  const hi = shade(col, 1.12);
  turned(m, [[0.2, 0.435], [0.215, 0.45], [0.2, 0.468]], 9, hi, 0.3);
  const leg = (x: number, z: number, x1: number, z1: number) => m.rod([x1, 0, z1], [x, 0.44, z], 0.014, 0.019, 5, col, 0.25);
  leg(-0.14, 0.14, -0.19, 0.2);
  leg(0.14, 0.14, 0.19, 0.2);
  leg(-0.14, -0.14, -0.18, -0.2);
  leg(0.14, -0.14, 0.18, -0.2);
  for (const [a, b] of [[[-0.17, 0.2, 0.17], [0.17, 0.2, 0.17]], [[-0.17, 0.2, -0.17], [-0.17, 0.2, 0.17]], [[0.17, 0.2, 0.17], [0.17, 0.2, -0.17]]] as const) wire(m, [...a] as V3, [...b] as V3, 0.01, col, 0.25);
  // the back, bent in one piece, and a second hoop inside it
  for (const [k, r] of [[1, 0.015], [0.62, 0.011]] as const) {
    const top = 0.46 + 0.5 * (k === 1 ? 1 : 0.8);
    const w = 0.19 * k;
    const pts: V3[] = [[-0.17 * k, 0.46, -0.15]];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI;
      const y = top - w + Math.sin(a) * w;
      pts.push([-Math.cos(a) * w, y, -0.15 - (y - 0.46) * 0.21]);
    }
    pts.push([0.17 * k, 0.46, -0.15]);
    for (let i = 0; i < pts.length - 1; i++) m.rod(pts[i]!, pts[i + 1]!, r, r, 5, i > 1 && i < 6 ? hi : col, 0.3);
  }
}

export function stool(m: MeshBuilder, h = 0.62, col: Col = 0x4a2818): void {
  turned(m, [[0.17, h - 0.05], [0.18, h - 0.02], [0.165, h]], 9, col, 0.3);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    m.rod([Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19], [Math.sin(a) * 0.12, h - 0.04, Math.cos(a) * 0.12], 0.016, 0.018, 5, shade(col, 0.86), 0.2);
    const b = a + Math.PI / 2;
    wire(m, [Math.sin(a) * 0.165, h * 0.34, Math.cos(a) * 0.165], [Math.sin(b) * 0.165, h * 0.34, Math.cos(b) * 0.165], 0.01, col, 0.2);
  }
}

// ------------------------------------------------------------------ glass and small things

const LIQUOR = [0x6a2a12, 0x2f5a34, 0x7a1f1a, 0x8a5a1c, 0x3a4a52, 0x9a6a2a];

export function bottle(m: MeshBuilder, x: number, y: number, z: number, seed: number, s = 1): void {
  const c = LIQUOR[Math.floor(hash1(seed * 13 + 5) * 5.99)]!;
  const h = (0.24 + 0.09 * hash1(seed * 7 + 1)) * s;
  const r = (0.032 + 0.012 * hash1(seed * 3 + 2)) * s;
  m.push().translate(x, y, z);
  turned(m, [[r, 0, shade(c, 0.7)], [r, h * 0.56, shade(c, 1.35)], [r * 0.36, h * 0.72, c], [r * 0.36, h, shade(c, 0.9)]], 6, c, 0.85, false, 1);
  if (hash1(seed * 19) > 0.45) quad(m, [-r * 0.62, h * 0.14, r * 0.92], [r * 0.62, h * 0.14, r * 0.92], [r * 0.62, h * 0.42, r * 0.92], [-r * 0.62, h * 0.42, r * 0.92], shade(PAPER, 0.9));
  m.pop();
}

export function tumbler(m: MeshBuilder, x: number, y: number, z: number, full = true): void {
  m.push().translate(x, y, z);
  turned(m, [[0.028, 0, full ? 0x8a4a16 : 0x6a6a66], [0.031, 0.045, full ? 0xb06a22 : 0x8a8a84], [0.035, 0.085, 0xa8a89c]], 7, 0x9a9a92, 0.85, false, 1);
  m.pop();
}

export function mug(m: MeshBuilder, x: number, y: number, z: number, col: Col = 0x5f6f78): void {
  m.push().translate(x, y, z);
  turned(m, [[0.04, 0], [0.042, 0.09]], 8, col, 0.4, false, 2);
  turned(m, [[0.037, 0.06, 0x20140e], [0.04, 0.09, shade(col, 0.8)]], 8, col, 0.2, true);
  face(m, Array.from({ length: 8 }, (_, k): V3 => [Math.sin((k / 8) * 6.283) * 0.038, 0.066, Math.cos((k / 8) * 6.283) * 0.038]), 0x24150c);
  wire(m, [0.042, 0.075, 0], [0.075, 0.06, 0], 0.007, col, 0.4);
  wire(m, [0.075, 0.06, 0], [0.042, 0.02, 0], 0.007, col, 0.4);
  m.pop();
}

export function coffeePot(m: MeshBuilder, x: number, y: number, z: number): void {
  m.push().translate(x, y, z);
  turned(m, [[0.095, 0], [0.09, 0.02], [0.06, 0.19], [0.064, 0.2], [0.02, 0.235], [0.018, 0.26]], 9, 0x3c4650, 0.5);
  wire(m, [0.075, 0.1, 0], [0.13, 0.19, 0], 0.014, 0x3c4650, 0.5);
  wire(m, [-0.065, 0.18, 0], [-0.13, 0.15, 0], 0.01, 0x3c4650, 0.5);
  wire(m, [-0.13, 0.15, 0], [-0.085, 0.05, 0], 0.01, 0x3c4650, 0.5);
  m.pop();
}

/** Flat things left about on a top: papers, cards, books. */
export function papers(m: MeshBuilder, x: number, y: number, z: number, n: number, seed: number, w = 0.21, h = 0.29): void {
  const r = new Rng(seed * 91 + 3);
  for (let i = 0; i < n; i++) {
    m.push().translate(x + (r.next() - 0.5) * 0.3, y + 0.002 + i * 0.0016, z + (r.next() - 0.5) * 0.2).rotate(0, (r.next() - 0.5) * 1.3, 0);
    slab(m, 0, 0, 0, w, 0.0016, h, shade(PAPER, 0.8 + 0.3 * r.next()), 'Y');
    m.pop();
  }
}

export function books(m: MeshBuilder, x: number, y: number, z: number, n: number, seed: number): void {
  const r = new Rng(seed * 57 + 9);
  let h = y;
  for (let i = 0; i < n; i++) {
    const t = 0.03 + 0.025 * r.next();
    m.push().translate(x, h + t / 2, z).rotate(0, (r.next() - 0.5) * 0.7, 0);
    const c = [0x5a2018, 0x24382e, 0x2c3040, 0x6a4a20][Math.floor(r.next() * 3.99)]!;
    slab(m, 0, 0, 0, 0.17, t, 0.23, c, 'xXyYzZ', 0.15);
    slab(m, 0.006, 0, 0.004, 0.164, t * 0.7, 0.232, PAPER, 'XZz');
    m.pop();
    h += t;
  }
}

/** Five cards face up and a fan face down, with a few coins: a hand somebody left. */
export function cards(m: MeshBuilder, x: number, y: number, z: number, seed: number): void {
  const r = new Rng(seed * 41 + 7);
  for (let i = 0; i < 9; i++) {
    m.push().translate(x + (i < 5 ? (i - 2) * 0.075 : 0.16 + (i - 5) * 0.012), y + 0.002 + i * 0.0008, z + (i < 5 ? 0 : 0.2)).rotate(0, i < 5 ? (r.next() - 0.5) * 0.25 : (i - 6.5) * 0.24, 0);
    slab(m, 0, 0, 0, 0.062, 0.001, 0.09, i < 5 ? 0xe2d8bc : 0x7a2a22, 'Y');
    if (i < 5) slab(m, 0, 0.001, 0, 0.02, 0.001, 0.026, r.next() < 0.5 ? 0x8a1c14 : 0x1c1614, 'Y');
    m.pop();
  }
  for (let i = 0; i < 4; i++) {
    m.push().translate(x - 0.24 + i * 0.045, y, z - 0.14 + (r.next() - 0.5) * 0.06);
    turned(m, [[0.017, 0], [0.017, 0.006 + 0.03 * r.next()]], 7, i % 2 ? 0x9a9a90 : BRASS, 0.8, false, 1);
    m.pop();
  }
}

export function sack(m: MeshBuilder, x: number, y: number, z: number, seed: number, s = 1): void {
  const k = 0.86 + 0.28 * hash1(seed * 11);
  m.push().translate(x, y, z).rotate(0, hash1(seed) * 6, (hash1(seed * 5) - 0.5) * 0.16).scale(s);
  const c = shade(0xa08a62, k);
  turned(m, [[0.19, 0, shade(c, 0.6)], [0.25, 0.09, c], [0.245, 0.27, shade(c, 1.04)], [0.18, 0.43, c], [0.06, 0.5, shade(c, 0.8)], [0.11, 0.56, shade(c, 1.1)]], 8, c);
  m.pop();
}

// ------------------------------------------------------------------ the bar

/**
 * A bar `len` long, its face to +z: panels between pilasters, a top with a
 * polished nose, a brass rail along the edge with a ball at every joint, and
 * another for a boot. What stands on it is the caller's.
 */
export function bar(m: MeshBuilder, len: number, col: Col = MAHOGANY): void {
  const d = 0.6;
  const n = Math.max(2, Math.round(len / 1.15));
  const w = len / n;
  slab(m, 0, 0.5, -d / 2, len, 1.0, d, shade(col, 0.62), 'xXz');
  for (let i = 0; i < n; i++) {
    const a = -len / 2 + i * w + 0.07;
    const b = a + w - 0.14;
    // a panel sunk in the face, its bevels round it
    const z = -0.0;
    const e = 0.07;
    const zi = -0.045;
    const y0 = 0.2;
    const y1 = 0.9;
    m.grainPush(1, 1, 0, 0);
    pane(m, a - 0.07, b + 0.07, 0.12, y0, z, shade(col, 0.7), shade(col, 0.86));
    pane(m, a - 0.07, b + 0.07, y1, 1.0, z, shade(col, 0.86), shade(col, 0.6));
    quad(m, [a, y0, z], [b, y0, z], [b - e, y0 + e, zi], [a + e, y0 + e, zi], shade(col, 1.2), shade(col, 1.2), shade(col, 1), shade(col, 1), 0.3);
    quad(m, [a + e, y1 - e, zi], [b - e, y1 - e, zi], [b, y1, z], [a, y1, z], shade(col, 0.5), shade(col, 0.5), shade(col, 0.4), shade(col, 0.4), 0.3);
    m.grainPop();
    m.grainPush(1, 0, 1, 0);
    quad(m, [a, y0, z], [a + e, y0 + e, zi], [a + e, y1 - e, zi], [a, y1, z], shade(col, 0.7), shade(col, 0.7), shade(col, 0.66), shade(col, 0.6), 0.3);
    quad(m, [b - e, y0 + e, zi], [b, y0, z], [b, y1, z], [b - e, y1 - e, zi], shade(col, 1.0), shade(col, 1.0), shade(col, 0.9), shade(col, 0.9), 0.3);
    pane(m, a + e, b - e, y0 + e, y1 - e, zi, shade(col, 0.8), shade(col, 0.94), 0.2);
    m.grainPop();
  }
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + i * w;
    slab(m, x, 0.56, 0.02, 0.13, 0.88, 0.05, shade(col, 0.98), 'xXyYZ', 0.25);
    slab(m, x, 0.93, 0.05, 0.15, 0.1, 0.07, shade(col, 1.06), 'xXyZ', 0.25);
  }
  slab(m, 0, 0.07, 0.025, len + 0.06, 0.14, 0.06, shade(col, 0.56), 'xXYZ', 0.2);
  // the top, polished by sleeves
  m.grainPush(1, 1, 0, 0);
  slab(m, 0, 1.03, -d / 2 + 0.05, len + 0.14, 0.05, d + 0.16, shade(col, 0.76), 'xXyzZ', 0.5);
  slab(m, 0, 1.072, -d / 2 + 0.07, len + 0.2, 0.036, d + 0.24, shade(col, 1.24), 'xXyYzZ', 0.62);
  m.grainPop();
  // brass: at the elbow, and at the boot
  const rail = (y: number, z: number, r: number, reach: number): void => {
    m.rod([-len / 2, y, z], [len / 2, y, z], r, r, 8, BRASS, 0.85);
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + i * w;
      m.push().translate(x, y, z);
      turned(m, [[0.004, -r * 1.9], [r * 1.6, -r * 1.0], [r * 1.6, r * 1.0], [0.004, r * 1.9]], 7, shade(BRASS, 1.1), 0.85, false, 0);
      m.pop();
      wire(m, [x, y, z], [x, y - 0.02, z - reach], r * 0.7, BRASS, 0.8);
    }
  };
  rail(1.03, 0.185, 0.021, 0.12);
  rail(0.17, 0.19, 0.026, 0.14);
}

/**
 * The wall behind the bar, `len` long: cupboards below, and over them mirrors
 * between turned columns with three shelves of bottles before the glass.
 */
export function backBar(m: MeshBuilder, len: number, col: Col = MAHOGANY, seed = 1): void {
  const rng = new Rng(seed * 311 + 5);
  const n = 3;
  const w = len / n;
  const top = 2.7;
  slab(m, 0, 0.46, 0.21, len, 0.92, 0.42, shade(col, 0.8), 'xXZ', 0.15);
  for (let i = 0; i < n * 2; i++) {
    const a = -len / 2 + (i * w) / 2 + 0.05;
    const b = a + w / 2 - 0.1;
    m.grainPush(1, 0, 1, 0);
    slab(m, (a + b) / 2, 0.47, 0.43, b - a, 0.72, 0.024, shade(col, 0.96), 'xXyYZ', 0.25);
    slab(m, (a + b) / 2, 0.47, 0.446, b - a - 0.16, 0.54, 0.014, shade(col, 0.8), 'xXyYZ', 0.25);
    m.grainPop();
    m.push().translate(i % 2 ? a + 0.05 : b - 0.05, 0.56, 0.45);
    slab(m, 0, 0, 0.012, 0.026, 0.026, 0.03, BRASS, 'xXyYZ', 0.8);
    m.pop();
  }
  m.grainPush(1, 1, 0, 0);
  slab(m, 0, 0.95, 0.23, len + 0.06, 0.06, 0.5, shade(col, 1.2), 'xXyYZ', 0.55);
  m.grainPop();
  for (let i = 0; i < n; i++) {
    const a = -len / 2 + i * w + 0.09;
    const b = a + w - 0.18;
    // the glass: it holds the room, dark at the foot and lamplit over that
    const y0 = 1.0;
    const yM = 1.75;
    quad(m, [a, y0, 0.06], [b, y0, 0.06], [b, yM, 0.06], [a, yM, 0.06], 0x3a2820, 0x3a2820, 0x7a5840, 0x6a4a36, 0.95);
    quad(m, [a, yM, 0.06], [b, yM, 0.06], [b, 2.42, 0.06], [a, 2.42, 0.06], 0x6a4a36, 0x7a5840, 0x4a362e, 0x563e32, 0.95);
    // and a streak or two across it, or it is a painted board
    const s0 = a + (b - a) * (0.2 + 0.3 * rng.next());
    for (const [o, w] of [[0, 0.2], [0.27, 0.05]] as const) quad(m, [s0 + o, y0, 0.064], [s0 + o + w, y0, 0.064], [s0 + o + w + 0.46, 2.42, 0.064], [s0 + o + 0.46, 2.42, 0.064], 0x3e2c24, 0x3e2c24, 0x6a5040, 0x6a5040, 0.95);
    for (let k = 0; k < 3; k++) {
      const y = 1.02 + k * 0.45;
      if (k) slab(m, (a + b) / 2, y - 0.014, 0.12, b - a, 0.028, 0.2, shade(col, 1.1), 'yYZ', 0.4);
      let x = a + 0.07;
      while (x < b - 0.06) {
        if (rng.next() < 0.9) bottle(m, x, y, 0.13 + (rng.next() - 0.5) * 0.07, Math.floor(rng.next() * 900) + i * 31 + k);
        x += 0.092 + 0.06 * rng.next();
      }
    }
    // an arched board over the glass
    const arc: V3[] = [[b, 2.44, 0.1], [b, 2.56, 0.1], [a, 2.56, 0.1], [a, 2.44, 0.1]];
    const m0 = (a + b) / 2;
    face(m, [arc[3]!, [m0 - (b - a) * 0.25, 2.49, 0.1], [m0, 2.51, 0.1], [m0 + (b - a) * 0.25, 2.49, 0.1], arc[0]!, arc[1]!, arc[2]!], shade(col, 0.92));
  }
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + i * w;
    slab(m, x, 1.75, 0.09, 0.17, 1.54, 0.14, shade(col, 0.84), 'xXZ', 0.2);
    m.push().translate(x, 0.98, 0.22);
    turned(m, [[0.065, 0], [0.065, 0.06], [0.036, 0.12], [0.05, 0.3], [0.034, 0.8], [0.046, 1.3], [0.032, 1.42], [0.065, 1.48], [0.065, 1.54]], 7, shade(col, 1.12), 0.35, false, 0);
    m.pop();
  }
  // the head: a frieze, a deep crown, and a shaped piece in the middle of it
  slab(m, 0, 2.62, 0.16, len + 0.1, 0.18, 0.3, shade(col, 0.9), 'xXyZ', 0.2);
  slab(m, 0, top + 0.05, 0.2, len + 0.24, 0.09, 0.42, shade(col, 1.12), 'xXyYZ', 0.3);
  const y = top + 0.09;
  face(m, [[-0.9, y, 0.3], [0.9, y, 0.3], [0.62, y + 0.12, 0.3], [0.3, y + 0.16, 0.3], [0, y + 0.3, 0.3], [-0.3, y + 0.16, 0.3], [-0.62, y + 0.12, 0.3]], shade(col, 1.04));
  turnedAt(m, 0, y + 0.13, 0.31, [[0.07, 0], [0.05, 0.02], [0.012, 0.035]], 9, BRASS, 0.85);
}

/** A turned piece laid on its side against a face, its foot to the wall. */
function turnedAt(m: MeshBuilder, x: number, y: number, z: number, rings: readonly Turn[], n: number, col: Col, gloss = 0): void {
  m.push().translate(x, y, z).rotate(Math.PI / 2, 0, 0);
  turned(m, rings, n, col, gloss, false, 1);
  m.pop();
}

export function spittoon(m: MeshBuilder): void {
  turned(m, [[0.09, 0], [0.13, 0.05], [0.13, 0.11], [0.06, 0.16], [0.14, 0.23]], 9, BRASS, 0.75, false, 2);
  turned(m, [[0.05, 0.16, 0x1a120c], [0.135, 0.228, shade(BRASS, 0.7)]], 9, BRASS, 0.4, true);
}

/** The bell the house is named for, hung by its yoke from y = 0. */
export function brassBell(m: MeshBuilder, r = 0.3): void {
  m.push().scale(r / 0.3);
  slab(m, 0, -0.03, 0, 0.5, 0.09, 0.09, shade(WOOD.dark, 1.2), 'xXyYzZ');
  wire(m, [0, -0.06, 0], [0, -0.16, 0], 0.03, IRON_DARK, 0.4);
  turned(m, [[0.31, -0.64], [0.335, -0.62], [0.33, -0.595], [0.27, -0.53], [0.215, -0.44], [0.19, -0.34], [0.2, -0.325], [0.2, -0.305], [0.182, -0.29], [0.175, -0.23], [0.14, -0.18], [0.06, -0.155]], 16, shade(BRASS, 0.62), 0.95, false, 0);
  turned(m, [[0.31, -0.64, shade(BRASS, 0.4)], [0.19, -0.36, 0x2a1c0c], [0.05, -0.2, 0x1a120a]], 14, BRASS, 0.3, true);
  wire(m, [0, -0.3, 0], [0.04, -0.66, 0.02], 0.014, IRON_DARK, 0.4);
  turnedAtY(m, 0.04, -0.7, 0.02, [[0.01, 0], [0.04, 0.03], [0.03, 0.07]], IRON_DARK);
  wire(m, [0.04, -0.7, 0.02], [0.05, -1.35, 0.03], 0.012, 0x9a8258);
  turnedAtY(m, 0.05, -1.45, 0.03, [[0.015, 0], [0.03, 0.03], [0.014, 0.1]], 0x9a8258);
  m.pop();
}
function turnedAtY(m: MeshBuilder, x: number, y: number, z: number, rings: readonly Turn[], col: Col): void {
  m.push().translate(x, y, z);
  turned(m, rings, 6, col, 0.3);
  m.pop();
}

/** An upright piano, shot. Its back is to the wall at z = 0. */
export function piano(m: MeshBuilder): void {
  const c = 0x4a2016;
  const w = 1.5;
  m.grainPush(1, 1, 0, 0);
  slab(m, 0, 0.68, 0.17, w, 1.24, 0.34, shade(c, 0.9), 'xXZ', 0.25);
  slab(m, 0, 1.32, 0.2, w + 0.1, 0.05, 0.46, shade(c, 1.2), 'xXyYZ', 0.5);
  slab(m, 0, 0.66, 0.45, w, 0.09, 0.3, shade(c, 1.0), 'xXyZ', 0.35);
  slab(m, 0, 0.05, 0.19, w + 0.04, 0.1, 0.4, shade(c, 0.7), 'xXYZ', 0.2);
  m.grainPop();
  for (const s of [-1, 1]) {
    // cheeks, and the legs under them
    slab(m, s * (w / 2 - 0.05), 0.76, 0.46, 0.1, 0.12, 0.3, shade(c, 1.1), 'xXYZ', 0.4);
    m.push().translate(s * (w / 2 - 0.08), 0.06, 0.54);
    turned(m, [[0.055, 0], [0.06, 0.06], [0.03, 0.12], [0.05, 0.3], [0.035, 0.45], [0.06, 0.56]], 7, shade(c, 1.05), 0.3, false, 0);
    m.pop();
    // a panel with a raised field in the front over the keys, and a candle arm on it
    slab(m, s * 0.36, 1.03, 0.345, 0.6, 0.4, 0.02, shade(c, 1.06), 'xXyYZ', 0.4);
    slab(m, s * 0.36, 1.03, 0.36, 0.46, 0.28, 0.014, shade(c, 0.86), 'xXyYZ', 0.4);
  }
  slab(m, 0, 0.36, 0.345, w - 0.2, 0.44, 0.02, shade(c, 0.98), 'xXyYZ', 0.35);
  // the keys: ivory gone yellow, one missing, the blacks in twos and threes
  const kw = (w - 0.24) / 28;
  for (let i = 0; i < 28; i++) {
    const x = -w / 2 + 0.12 + (i + 0.5) * kw;
    if (i === 17) continue;
    slab(m, x, 0.722, 0.51, kw * 0.9, 0.018, 0.15, shade(0xcabd96, 0.9 + 0.2 * hash1(i * 7)), 'YZ', 0.3);
    if ([0, 1, 3, 4, 5].includes(i % 7)) slab(m, x + kw / 2, 0.738, 0.48, kw * 0.5, 0.03, 0.09, 0x17110f, 'xXYZ', 0.5);
  }
  // where the Tin Hand shot it
  for (const [x, y, r] of [[-0.42, 1.1, 0.03], [-0.2, 0.98, 0.024], [0.16, 1.12, 0.03], [0.44, 0.96, 0.026], [0.3, 0.4, 0.03]] as const) {
    face(m, Array.from({ length: 7 }, (_, k): V3 => [x + Math.cos((k / 7) * 6.283) * r * (0.8 + 0.5 * hash1(k * 5 + x * 90)), y + Math.sin((k / 7) * 6.283) * r * (0.8 + 0.5 * hash1(k * 11 + y * 70)), 0.372]), 0x120a08);
    for (let k = 0; k < 3; k++) {
      const a = hash1(k * 17 + x * 50) * 6.283;
      quad(m, [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.373], [x + Math.cos(a + 0.3) * r, y + Math.sin(a + 0.3) * r, 0.373], [x + Math.cos(a + 0.12) * r * 2.4, y + Math.sin(a + 0.12) * r * 2.4, 0.373], [x + Math.cos(a + 0.1) * r * 2.4, y + Math.sin(a + 0.1) * r * 2.4, 0.373], 0xa87a4a);
    }
  }
  oilLamp(m, 0.55, 1.345, 0.2, 0.9);
  books(m, -0.5, 1.345, 0.2, 2, 6);
}

/** A picture in a gilt frame on the wall behind it: mesas under an evening sky, by somebody who had looked. */
export function picture(m: MeshBuilder, x: number, y: number, w: number, h: number, seed: number): void {
  m.push().translate(x, y, 0);
  const z = 0.02;
  quad(m, [-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z], 0xa8683c, 0xb0744a, 0x4c4468, 0x5a4a70, 0.3);
  const n = 7;
  for (let l = 0; l < 2; l++) {
    const pts: V3[] = [[-w / 2, -h / 2, z + 0.002 + l * 0.002], [w / 2, -h / 2, z + 0.002 + l * 0.002]];
    for (let i = n; i >= 0; i--) {
      const q = hash1(seed * 31 + l * 17 + (i >> 1) * 5);
      pts.push([-w / 2 + (w * i) / n, -h / 2 + h * ((l ? 0.12 : 0.3) + q * (l ? 0.22 : 0.4)), z + 0.002 + l * 0.002]);
    }
    for (let i = 2; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const c = shade(l ? 0x5a2c1c : 0x8a4630, 0.8 + 0.5 * hash1(i * 3 + seed));
      quad(m, [b[0], -h / 2, b[2]], [a[0], -h / 2, a[2]], a, b, shade(c, 0.7), shade(c, 0.7), c, c, 0.3);
    }
  }
  const f = 0.055;
  for (const [cx, cy, sw, sh] of [[0, h / 2 + f / 2, w + f * 2, f], [0, -h / 2 - f / 2, w + f * 2, f], [-w / 2 - f / 2, 0, f, h], [w / 2 + f / 2, 0, f, h]] as const) slab(m, cx, cy, 0.022, sw, sh, 0.044, shade(BRASS, 0.86), 'xXyYZ', 0.6);
  m.pop();
}

// ------------------------------------------------------------------ heat, work

/** A pot-bellied stove on its tin plate, the pipe going straight up to `pipe`. */
export function stove(m: MeshBuilder, pipe: number, hot = true): void {
  const c = 0x2b2725;
  slab(m, 0, 0.012, 0.05, 0.95, 0.024, 1.05, 0x5a5450, 'xXYzZ', 0.4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    wire(m, [Math.sin(a) * 0.24, 0.02, Math.cos(a) * 0.24], [Math.sin(a) * 0.18, 0.26, Math.cos(a) * 0.18], 0.028, c, 0.4);
  }
  turned(m, [[0.2, 0.22], [0.25, 0.27], [0.25, 0.33], [0.22, 0.36], [0.3, 0.52], [0.31, 0.64], [0.24, 0.84], [0.19, 0.93], [0.25, 0.95], [0.25, 0.99]], 11, c, 0.45);
  // the door, its slots alight
  slab(m, 0, 0.58, 0.305, 0.24, 0.24, 0.05, shade(c, 1.2), 'xXyYZ', 0.45);
  for (let i = -1; i <= 1; i++) pane(m, i * 0.06 - 0.017, i * 0.06 + 0.017, 0.51, 0.65, 0.332, hot ? [3.4, 1.0, 0.16] : 0x120c0a, hot ? [2.2, 0.55, 0.1] : 0x120c0a);
  slab(m, 0.1, 0.58, 0.345, 0.02, 0.09, 0.03, BRASS, 'xXyYZ', 0.8);
  if (pipe > 1) {
    turned(m, [[0.085, 0.99], [0.075, 1.05], [0.075, pipe]], 9, 0x34302e, 0.4, false, 0);
    m.push().translate(0, 1.75, 0);
    turned(m, [[0.085, 0], [0.085, 0.04]], 9, 0x4a4440, 0.45, false, 0);
    m.pop();
    m.push().translate(0, pipe - 0.05, 0);
    turned(m, [[0.17, 0], [0.17, 0.05]], 9, 0x4a4440, 0.45);
    m.pop();
  }
}

/** A desk with a bank of drawers either side, its face to +z. */
export function desk(m: MeshBuilder, w = 1.55, col: Col = 0x5a3420): void {
  const d = 0.76;
  m.grainPush(1, 1, 0, 0);
  slab(m, 0, 0.765, 0, w, 0.045, d, shade(col, 1.2), 'xXyYzZ', 0.35);
  slab(m, 0, 0.5, d / 2 - 0.08, w - 0.12, 0.48, 0.03, shade(col, 0.86), 'xXyZz', 0.2);
  m.grainPop();
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.25);
    slab(m, x, 0.41, -0.02, 0.42, 0.66, d - 0.12, shade(col, 0.88), 'xXzZ', 0.2);
    slab(m, x, 0.05, -0.02, 0.44, 0.1, d - 0.1, shade(col, 0.66), 'xXzZ');
    for (let i = 0; i < 3; i++) {
      const y = 0.2 + i * 0.2;
      slab(m, x, y + 0.02, -d / 2 + 0.03, 0.37, 0.17, 0.02, shade(col, 1.02), 'xXyYz', 0.3);
      slab(m, x, y + 0.03, -d / 2 + 0.01, 0.08, 0.02, 0.02, BRASS, 'xXyYz', 0.8);
    }
  }
}

/** A plain shop counter `len` long, its face to +z. */
export function counter(m: MeshBuilder, len: number, col: Col = WOOD.tan, seed = 1, h = 0.98): void {
  const n = Math.round(len / 0.24);
  slab(m, 0, h / 2, -0.29, len, h, 0.58, shade(col, 0.66), 'xXz');
  m.grainPush(1, 0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = -len / 2 + (len * i) / n;
    const k = 0.76 + 0.28 * hash1(seed * 41 + i * 3);
    pane(m, a + 0.004, a + len / n - 0.004, 0.08, h - 0.04, 0.004, shade(col, k * 0.72), shade(col, k));
  }
  m.grainPop();
  m.grainPush(1, 1, 0, 0);
  pane(m, -len / 2, len / 2, 0, h, 0, shade(col, 0.25));
  slab(m, 0, 0.05, 0.02, len + 0.04, 0.1, 0.05, shade(col, 0.6), 'xXYZ');
  slab(m, 0, h - 0.06, 0.015, len + 0.02, 0.09, 0.04, shade(col, 0.94), 'xXyZ');
  slab(m, 0, h + 0.02, -0.27, len + 0.14, 0.045, 0.72, shade(col, 1.24), 'xXyYzZ', 0.3);
  m.grainPop();
}

export type Goods = 'tins' | 'boxes' | 'jars' | 'bottles' | 'cloth' | 'ammo' | 'books' | 'sacks';

/** A row of goods along x from a to b on a shelf at y, the front of the shelf at z. */
export function goods(m: MeshBuilder, a: number, b: number, y: number, z: number, kind: Goods, seed: number, head = 0.36): void {
  const r = new Rng(seed * 613 + 11);
  let x = a + 0.03;
  while (x < b - 0.08) {
    const gap = r.next();
    if (kind === 'tins') {
      const s = 0.05 + 0.02 * r.next();
      const c = [0x8a2c1c, 0x2f5a4a, 0xb08a3a, 0x3a4a6a, 0xa89a78][Math.floor(r.next() * 4.99)]!;
      const h = 0.1 + 0.05 * r.next();
      const up = r.next() < 0.45 && h * 2 < head ? 2 : 1;
      for (let i = 0; i < up; i++) {
        m.push().translate(x + s, y + i * h, z - 0.09 + (r.next() - 0.5) * 0.03);
        turned(m, [[s, 0, 0x8a8680], [s, 0.012, c], [s, h - 0.012, c], [s, h, 0x9a968e]], 8, c, 0.4, false, 1);
        m.pop();
      }
      x += s * 2 + 0.012 + (gap < 0.12 ? 0.16 : 0);
    } else if (kind === 'jars') {
      const s = 0.055 + 0.02 * r.next();
      const c = [0x8a4a1c, 0x6a2030, 0x9a8a4a, 0x40603a, 0xb09a70][Math.floor(r.next() * 4.99)]!;
      const h = 0.16 + 0.07 * r.next();
      m.push().translate(x + s, y, z - 0.1);
      turned(m, [[s * 0.94, 0, c], [s, h * 0.6, shade(c, 1.2)], [s, h * 0.78, 0x6a7672], [s * 0.72, h * 0.88, 0x76827c], [s * 0.76, h * 0.9, BRASS], [s * 0.76, h, BRASS]], 8, c, 0.7, false, 1);
      m.pop();
      x += s * 2 + 0.02;
    } else if (kind === 'bottles') {
      bottle(m, x + 0.05, y, z - 0.1, Math.floor(r.next() * 999), 1);
      x += 0.1 + 0.05 * gap;
    } else if (kind === 'cloth') {
      // bolts, laid flat, their ends to the room
      const c = [0x7a2a24, 0x2f4a5a, 0x5a6a3a, 0xb09a6a, 0x5a3a5a, 0x9a5a2a][Math.floor(r.next() * 5.99)]!;
      const w = 0.17 + 0.05 * r.next();
      const n = Math.max(1, Math.floor((head - 0.03) / 0.085));
      for (let i = 0; i < n; i++) {
        const ci = i === 0 ? c : [0x7a2a24, 0x2f4a5a, 0x5a6a3a, 0xb09a6a, 0x5a3a5a, 0x9a5a2a][Math.floor(r.next() * 5.99)]!;
        slab(m, x + w / 2, y + 0.042 + i * 0.084, z - 0.17, w * (0.9 + 0.1 * r.next()), 0.076, 0.3, ci, 'xXYZ');
        pane(m, x + w / 2 - 0.05, x + w / 2 + 0.05, y + 0.032 + i * 0.084, y + 0.052 + i * 0.084, z - 0.019, shade(PAPER, 0.7));
      }
      x += w + 0.015;
    } else if (kind === 'books') {
      const w = 0.03 + 0.025 * r.next();
      const h = 0.2 + 0.07 * r.next();
      const c = [0x5a2018, 0x24382e, 0x2c3040, 0x6a4a20, 0x3a2418][Math.floor(r.next() * 4.99)]!;
      slab(m, x + w / 2, y + h / 2, z - 0.1, w, h, 0.17, c, 'xXYZ', 0.2);
      pane(m, x + 0.004, x + w - 0.004, y + h * 0.72, y + h * 0.8, z - 0.014, shade(BRASS, 0.8), shade(BRASS, 0.8), 0.5);
      x += w + 0.002 + (gap < 0.08 ? 0.12 : 0);
    } else if (kind === 'sacks') {
      sack(m, x + 0.17, y, z - 0.18, Math.floor(r.next() * 999), 0.62);
      x += 0.36;
    } else {
      // boxes: soap, matches, boots; or cartridges, small and square with a printed end
      const small = kind === 'ammo';
      const w = small ? 0.085 + 0.02 * r.next() : 0.16 + 0.12 * r.next();
      const h = small ? 0.05 : 0.09 + 0.07 * r.next();
      const n = Math.max(1, Math.floor(1 + r.next() * Math.min(small ? 4 : 2, (head - 0.04) / h - 0.4)));
      const c = small ? [0x8a3a20, 0x3a5a4a, 0xa88a4a][Math.floor(r.next() * 2.99)]! : [0xa08a60, 0x7a3a28, 0x5a6a70, 0x8a7040][Math.floor(r.next() * 3.99)]!;
      for (let i = 0; i < n; i++) {
        const j = (r.next() - 0.5) * 0.014;
        slab(m, x + w / 2 + j, y + h * (i + 0.5), z - 0.11, w, h - 0.004, 0.2, shade(c, 0.86 + 0.26 * r.next()), 'xXYZ');
        pane(m, x + w * 0.2 + j, x + w * 0.8 + j, y + h * (i + 0.25), y + h * (i + 0.7), z - 0.0085, shade(PAPER, 0.86));
      }
      x += w + 0.014 + (gap < 0.12 ? 0.1 : 0);
    }
  }
}

/** Shelves against a wall, `w` wide and `h` high, a kind of goods to a row from the bottom up. */
export function shelves(m: MeshBuilder, w: number, h: number, rows: readonly (Goods | null)[], col: Col = WOOD.tan, seed = 1, from = 0.1): void {
  const d = 0.36;
  const n = rows.length;
  const step = (h - from) / n;
  pane(m, -w / 2, w / 2, 0, h, 0.012, shade(col, 0.4), shade(col, 0.5));
  const bays = Math.max(1, Math.round(w / 1.3));
  m.grainPush(1, 0, 1, 0);
  for (let i = 0; i <= bays; i++) slab(m, -w / 2 + (w * i) / bays, h / 2, d / 2, 0.045, h, d, shade(col, 0.88), 'xXZ');
  m.grainPop();
  m.grainPush(1, 1, 0, 0);
  for (let i = 0; i <= n; i++) slab(m, 0, from + i * step - 0.017, d / 2, w, 0.034, d + (i === n ? 0.08 : 0.01), shade(col, i === n ? 1.12 : 1), 'xXyYZ');
  slab(m, 0, from / 2, d - 0.02, w, from, 0.03, shade(col, 0.7), 'Z');
  m.grainPop();
  rows.forEach((k, i) => {
    if (k) for (let b = 0; b < bays; b++) goods(m, -w / 2 + (w * b) / bays + 0.03, -w / 2 + (w * (b + 1)) / bays - 0.03, from + i * step, d - 0.02, k, seed * 29 + i * 7 + b * 3, step - 0.05);
  });
}

/** A lever rifle lying along x, its muzzle to +x, `l` long, its face to +z. */
export function rifle(m: MeshBuilder, x: number, y: number, z: number, l = 1.1, seed = 0): void {
  m.push().translate(x, y, z);
  const s = l / 1.1;
  m.scale(s);
  const w = shade(0x5a2e18, 0.86 + 0.4 * hash1(seed * 3 + 1));
  // the stock, falling to its butt
  const pts: V3[] = [[-0.55, -0.12, 0.02], [-0.53, 0.0, 0.02], [-0.24, 0.02, 0.02], [-0.2, -0.045, 0.02], [-0.3, -0.05, 0.02]];
  face(m, pts.slice().reverse(), w);
  quad(m, [-0.53, 0, -0.01], [-0.53, 0, 0.02], [-0.24, 0.02, 0.02], [-0.24, 0.02, -0.01], shade(w, 1.2));
  quad(m, [-0.55, -0.12, 0.02], [-0.55, -0.12, -0.01], [-0.3, -0.05, -0.01], [-0.3, -0.05, 0.02], shade(w, 0.6));
  slab(m, -0.12, -0.01, 0.005, 0.22, 0.075, 0.04, hash1(seed * 7) > 0.55 ? BRASS : 0x3a3a40, 'xXyYZ', 0.7);
  slab(m, 0.13, -0.022, 0.005, 0.28, 0.045, 0.04, w, 'XyYZ');
  m.rod([-0.02, 0.014, 0.005], [0.55, 0.014, 0.005], 0.012, 0.011, 6, 0x2c2c32, 0.7);
  m.rod([0.26, -0.016, 0.005], [0.5, -0.016, 0.005], 0.009, 0.009, 5, 0x2c2c32, 0.7);
  // the lever
  wire(m, [-0.06, -0.05, 0.005], [-0.1, -0.1, 0.005], 0.007, 0x3a3a40, 0.7);
  wire(m, [-0.1, -0.1, 0.005], [-0.22, -0.09, 0.005], 0.007, 0x3a3a40, 0.7);
  wire(m, [-0.22, -0.09, 0.005], [-0.23, -0.045, 0.005], 0.007, 0x3a3a40, 0.7);
  m.pop();
}

/** Rifles in a rack against the wall: `n` stood on their butts, a notched rail across them. */
export function gunRack(m: MeshBuilder, n: number, col: Col = WOOD.dark, seed = 1): void {
  const w = n * 0.15 + 0.16;
  slab(m, 0, 0.72, 0.012, w, 1.44, 0.024, shade(col, 0.9), 'xXyYZ');
  slab(m, 0, 0.08, 0.1, w, 0.08, 0.2, shade(col, 1.2), 'xXyYZ');
  slab(m, 0, 1.02, 0.06, w, 0.07, 0.09, shade(col, 1.2), 'xXyYZ');
  for (let i = 0; i < n; i++) {
    if (hash1(seed * 23 + i) < 0.14) continue;
    m.push().translate(-w / 2 + 0.155 + i * 0.15, 0.68, 0.12).rotate(-0.05, 0, Math.PI / 2);
    rifle(m, 0, 0, 0, 1.1, seed * 5 + i);
    m.pop();
  }
}

/** Iron bars along x between two ends, floor to `h`, flat straps across them. */
export function bars(m: MeshBuilder, a: number, b: number, h: number, pitch = 0.125): void {
  const n = Math.max(1, Math.round((b - a) / pitch));
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    m.rod([x, 0, 0], [x, h, 0], i === 0 || i === n ? 0.022 : 0.013, i === 0 || i === n ? 0.022 : 0.013, 5, 0x34302e, 0.45);
  }
  for (const y of [0.09, h * 0.42, h * 0.8]) slab(m, (a + b) / 2, y, 0, b - a, 0.06, 0.016, 0x3c3633, 'yYzZ', 0.45);
}

/** A cot: an iron frame, a straw tick in ticking, a grey blanket thrown back. */
export function cot(m: MeshBuilder): void {
  for (const x of [-0.92, 0.92]) for (const z of [-0.34, 0.34]) wire(m, [x, 0, z], [x, x < 0 ? 0.82 : 0.6, z], 0.016, 0x34302e, 0.4);
  for (const [x, y] of [[-0.92, 0.8], [-0.92, 0.6], [0.92, 0.58]] as const) wire(m, [x, y, -0.34], [x, y, 0.34], 0.014, 0x34302e, 0.4);
  slab(m, 0, 0.36, 0, 1.84, 0.05, 0.7, 0x3a3432, 'xXyzZ', 0.3);
  for (let i = 0; i < 9; i++) {
    const z0 = -0.34 + (i * 0.68) / 9;
    quad(m, [-0.9, 0.5, z0 + 0.0756], [0.9, 0.49, z0 + 0.0756], [0.9, 0.49, z0], [-0.9, 0.5, z0], i % 2 ? 0x5a6478 : 0xb0a68c);
  }
  slab(m, 0, 0.44, 0, 1.8, 0.11, 0.68, 0x9a9078, 'xXzZ');
  slab(m, 0.42, 0.51, 0, 0.92, 0.05, 0.74, 0x5a5854, 'xXyYzZ');
  slab(m, -0.02, 0.53, 0.02, 0.12, 0.07, 0.75, 0x6a2a24, 'xXYzZ');
  slab(m, -0.7, 0.545, 0, 0.32, 0.09, 0.5, 0xa89e84, 'xXyYzZ');
}

/** A safe with its dial and a brass handle. */
export function safe(m: MeshBuilder, w = 0.7, h = 0.95): void {
  slab(m, 0, h / 2 + 0.06, 0, w, h, 0.62, 0x26302e, 'xXyYzZ', 0.4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) slab(m, x * (w / 2 - 0.09), 0.03, z * 0.24, 0.1, 0.06, 0.1, 0x1c1a19, 'xXzZ', 0.4);
  slab(m, 0, h / 2 + 0.06, 0.32, w - 0.12, h - 0.14, 0.03, 0x2f3c38, 'xXyYZ', 0.5);
  slab(m, 0, h / 2 + 0.06, 0.337, w - 0.22, h - 0.24, 0.008, 0x26302e, 'xXyYZ', 0.5);
  turnedAt(m, -0.02, h * 0.62 + 0.06, 0.34, [[0.07, 0], [0.065, 0.02], [0.03, 0.025], [0.028, 0.05]], 12, BRASS, 0.85);
  slab(m, 0.12, h * 0.44, 0.37, 0.16, 0.025, 0.025, BRASS, 'xXyYZ', 0.85);
  for (const y of [0.2, h - 0.08]) slab(m, -w / 2 + 0.05, y, 0.33, 0.05, 0.12, 0.05, 0x3a4642, 'xXyYZ', 0.5);
}

/** A clock on the wall, eight-sided, its pendulum in the box under it. */
export function clock(m: MeshBuilder, x: number, y: number, hour = 6.6): void {
  m.push().translate(x, y, 0);
  slab(m, 0, -0.24, 0.05, 0.24, 0.3, 0.1, 0x4a2616, 'xXyZ', 0.35);
  pane(m, -0.08, 0.08, -0.35, -0.16, 0.103, 0x1a1210, 0x2a1c16, 0.7);
  wire(m, [0, -0.13, 0.106], [0.025, -0.28, 0.106], 0.004, BRASS, 0.8);
  turnedAt(m, 0.027, -0.29, 0.104, [[0.026, 0], [0.02, 0.01]], 8, BRASS, 0.85);
  turnedAt(m, 0, 0, 0, [[0.2, 0], [0.2, 0.07], [0.16, 0.1]], 8, 0x5a3020, 0.35);
  turnedAt(m, 0, 0, 0.098, [[0.145, 0], [0.145, 0.004]], 14, 0xd8ccac, 0.4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.push().translate(Math.sin(a) * 0.122, Math.cos(a) * 0.122, 0.104).rotate(0, 0, -a);
    pane(m, -0.004, 0.004, -0.012, 0.012, 0, 0x1a1412);
    m.pop();
  }
  for (const [a, l, w] of [[(hour / 12) * Math.PI * 2, 0.07, 0.007], [(hour % 1) * Math.PI * 2, 0.108, 0.005]] as const) {
    m.push().rotate(0, 0, -a);
    pane(m, -w, w, -0.015, l, 0.106, 0x16110f);
    m.pop();
  }
  m.pop();
}

/** A surveyor's map of the mesa pinned to the wall: the canyon, the line, a few names nobody can read from here. */
export function wallMap(m: MeshBuilder, x: number, y: number, w = 1.2, h = 0.85): void {
  m.push().translate(x, y, 0.012);
  quad(m, [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0.012], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], 0xb89e6c, 0xc8b07c, 0xc0a876, 0xccb684);
  // the canyon across the middle, two tones of it, and the river in it
  const line = (pts: readonly (readonly [number, number])[], r: number, col: Col, z: number): void => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / l) * r;
      const ny = ((bx - ax) / l) * r;
      quad(m, [(ax - nx) * w, (ay - ny) * h, z], [(bx - nx) * w, (by - ny) * h, z], [(bx + nx) * w, (by + ny) * h, z], [(ax + nx) * w, (ay + ny) * h, z], col);
    }
  };
  const run: [number, number][] = [[-0.46, -0.12], [-0.3, -0.02], [-0.12, -0.1], [0.06, 0.04], [0.24, -0.04], [0.46, 0.08]];
  line(run, 0.09, 0x8a5a3a, 0.013);
  line(run, 0.05, 0x6a3e2a, 0.0145);
  line(run, 0.012, 0x3a5a6a, 0.016);
  line([[-0.44, 0.3], [-0.2, 0.22], [0.02, 0.26], [0.2, 0.18], [0.42, 0.3]], 0.006, 0x2a1c14, 0.0135);
  line([[-0.4, -0.36], [-0.1, -0.3], [0.2, -0.36], [0.4, -0.28]], 0.006, 0x7a1c14, 0.0135);
  for (const [px, py] of [[-0.2, 0.3], [0.1, 0.33], [0.32, -0.2], [-0.34, -0.26], [0.02, -0.22]] as const) pane(m, px * w, px * w + 0.09, py * h, py * h + 0.014, 0.0135, 0x2a1c14);
  for (const sx of [-1, 1]) slab(m, sx * (w / 2 - 0.02), h / 2 - 0.02, 0.008, 0.018, 0.018, 0.012, 0x8a2a1c, 'xXyYZ', 0.4);
  m.pop();
}

/** Pegs along a board, with what was hung on them. */
export function pegs(m: MeshBuilder, x: number, y: number, n: number, seed: number): void {
  m.push().translate(x, y, 0);
  const w = n * 0.24;
  slab(m, 0, 0, 0.012, w, 0.1, 0.024, WOOD.dark, 'xXyYZ');
  for (let i = 0; i < n; i++) {
    const px = -w / 2 + 0.12 + i * 0.24;
    wire(m, [px, 0, 0.02], [px, 0.03, 0.11], 0.012, WOOD.raw);
    const k = hash1(seed * 13 + i * 5);
    if (k < 0.4) {
      // a hat
      m.push().translate(px, -0.02, 0.1).rotate(1.2, 0, (k - 0.2) * 0.8);
      turned(m, [[0.17, 0], [0.16, 0.015], [0.088, 0.02], [0.082, 0.1], [0.05, 0.12]], 10, [0x6a4a30, 0x2a2422, 0x8a7450][i % 3]!);
      m.pop();
    } else if (k < 0.8) {
      // a coat, hanging from its collar
      const c = [0x5a4632, 0x34343c, 0x6a3020][i % 3]!;
      const p = (sx: number, yy: number, z: number): V3 => [px + sx, yy, z];
      quad(m, p(-0.16, -0.86, 0.05), p(0, -0.88, 0.12), p(0, 0.0, 0.1), p(-0.07, -0.03, 0.05), shade(c, 0.7), shade(c, 0.8), c, shade(c, 0.86));
      quad(m, p(0, -0.88, 0.12), p(0.16, -0.85, 0.05), p(0.07, -0.03, 0.05), p(0, 0.0, 0.1), shade(c, 1.0), shade(c, 0.86), c, shade(c, 1.1));
      quad(m, p(-0.21, -0.6, 0.06), p(-0.12, -0.62, 0.1), p(-0.05, -0.05, 0.085), p(-0.1, -0.08, 0.05), shade(c, 0.6), shade(c, 0.9), c, c);
      quad(m, p(0.12, -0.61, 0.1), p(0.21, -0.6, 0.06), p(0.1, -0.08, 0.05), p(0.05, -0.05, 0.085), shade(c, 0.9), shade(c, 0.6), c, c);
    }
  }
  m.pop();
}

/** A ring of keys on a hook. */
export function keyRing(m: MeshBuilder, x: number, y: number): void {
  m.push().translate(x, y, 0.03);
  wire(m, [0, 0.03, -0.03], [0, 0.03, 0.03], 0.008, IRON_DARK, 0.4);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    const b = ((i + 1) / n) * 6.283;
    wire(m, [Math.sin(a) * 0.07, -0.04 + Math.cos(a) * 0.07, 0.02], [Math.sin(b) * 0.07, -0.04 + Math.cos(b) * 0.07, 0.02], 0.006, IRON_DARK, 0.6);
  }
  for (const [a, l] of [[-0.3, 0.13], [0.05, 0.15], [0.36, 0.12]] as const) {
    m.push().translate(Math.sin(a) * 0.07, -0.04 - Math.cos(a) * 0.07, 0.024).rotate(0, 0, a * 0.5);
    wire(m, [0, 0, 0], [0, -l, 0], 0.007, BRASS, 0.7);
    slab(m, 0.016, -l + 0.018, 0, 0.028, 0.03, 0.007, BRASS, 'xXyYzZ', 0.7);
    m.pop();
  }
  m.pop();
}

// ------------------------------------------------------------------ the wire

/** The key and the sounder on their board, a pad beside them. */
export function telegraphSet(m: MeshBuilder, x: number, y: number, z: number): void {
  m.push().translate(x, y, z);
  slab(m, 0, 0.012, 0, 0.5, 0.024, 0.2, 0x4a2616, 'xXyYzZ', 0.35);
  // the key: a lever on a post, a knob at its near end
  slab(m, -0.12, 0.034, 0, 0.07, 0.02, 0.15, BRASS, 'xXyYzZ', 0.85);
  wire(m, [-0.12, 0.07, -0.08], [-0.12, 0.062, 0.1], 0.008, BRASS, 0.85);
  slab(m, -0.12, 0.055, -0.01, 0.05, 0.04, 0.02, BRASS, 'xXyYzZ', 0.85);
  turnedAtY(m, -0.12, 0.062, 0.1, [[0.012, 0], [0.024, 0.012], [0.02, 0.022]], 0x16110f);
  // the sounder: two coils and an armature over them
  for (const dz of [-0.035, 0.035]) turnedAtY(m, 0.1, 0.024, dz, [[0.024, 0], [0.024, 0.07]], 0x2a5a44);
  slab(m, 0.1, 0.104, 0, 0.03, 0.012, 0.12, BRASS, 'xXyYzZ', 0.85);
  for (const dx of [-0.05, 0.05]) wire(m, [0.1 + dx, 0.02, 0], [0.1 + dx, 0.13, 0], 0.007, BRASS, 0.85);
  wire(m, [0.05, 0.13, 0], [0.15, 0.13, 0], 0.008, BRASS, 0.85);
  m.pop();
  papers(m, x + 0.42, y, z + 0.02, 3, 17, 0.15, 0.22);
}

/** Wet cells in glass jars along a shelf, wired one to the next. */
export function batteries(m: MeshBuilder, a: number, b: number, y: number, z: number): void {
  const n = Math.max(2, Math.round((b - a) / 0.22));
  for (let i = 0; i < n; i++) {
    const x = a + ((b - a) * (i + 0.5)) / n;
    m.push().translate(x, y, z);
    turned(m, [[0.074, 0, 0x2c6a7a], [0.076, 0.1, 0x3a8a96], [0.076, 0.15, 0x7a948e], [0.072, 0.2, 0x8aa098]], 9, 0x4a7a80, 0.85, false, 1);
    turned(m, [[0.02, 0.2, 0x8a4a24], [0.02, 0.26, 0xa85a2c]], 6, 0x8a4a24, 0.6);
    m.pop();
    if (i < n - 1) {
      const x1 = x + (b - a) / n;
      wire(m, [x, y + 0.25, z], [(x + x1) / 2, y + 0.3, z], 0.005, 0x2a5a44, 0.3);
      wire(m, [(x + x1) / 2, y + 0.3, z], [x1, y + 0.25, z], 0.005, 0x2a5a44, 0.3);
    }
  }
}

/** Pigeonholes full of flimsies, `cols` by `rows`, against the wall. */
export function pigeonholes(m: MeshBuilder, x: number, y: number, cols: number, rows: number, seed: number): void {
  m.push().translate(x, y, 0);
  const s = 0.17;
  const h = 0.13;
  const w = cols * s;
  const H = rows * h;
  const c = 0x6a4226;
  pane(m, -w / 2, w / 2, 0, H, 0.01, shade(c, 0.3));
  for (let i = 0; i <= cols; i++) slab(m, -w / 2 + i * s, H / 2, 0.11, 0.014, H, 0.2, shade(c, 0.9), 'xXZ');
  for (let j = 0; j <= rows; j++) slab(m, 0, j * h, 0.11, w + 0.03, 0.014, 0.21, shade(c, 1.08), 'xXyYZ');
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const k = hash1(seed * 71 + i * 13 + j * 29);
      if (k < 0.25) continue;
      slab(m, -w / 2 + (i + 0.5) * s, j * h + 0.012 + 0.02 * k, 0.1, s * 0.72, 0.012 + 0.035 * k, 0.16, shade(PAPER, 0.74 + 0.3 * k), 'xXYZ');
    }
  m.pop();
}

/** A shop's scales: a brass beam, two pans, their chains. */
export function scales(m: MeshBuilder, x: number, y: number, z: number): void {
  m.push().translate(x, y, z);
  slab(m, 0, 0.025, 0, 0.36, 0.05, 0.16, MAHOGANY, 'xXyYzZ', 0.4);
  m.push().translate(0, 0.05, 0);
  turned(m, [[0.04, 0], [0.018, 0.03], [0.014, 0.3], [0.024, 0.34], [0.006, 0.38]], 7, BRASS, 0.85);
  m.pop();
  wire(m, [-0.21, 0.35, 0], [0.21, 0.37, 0], 0.008, BRASS, 0.85);
  for (const s of [-1, 1]) {
    const py = 0.13 + (s > 0 ? 0.02 : 0);
    m.push().translate(s * 0.21, py, 0);
    turned(m, [[0.03, 0], [0.085, 0.02], [0.09, 0.03]], 10, BRASS, 0.85, false, 3);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * 6.283;
      wire(m, [Math.sin(a) * 0.085, 0.03, Math.cos(a) * 0.085], [0, 0.23, 0], 0.003, BRASS, 0.8);
    }
    m.pop();
  }
  m.pop();
}
