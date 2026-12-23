// The courtyard elevation of the ruined church. The breach in the south
// wall and the window beyond it are two openings, nine metres apart.
import { mixCol, shade, type Col, type MeshBuilder } from '../../chars/build';
import { hash1, Rng } from '../../core/noise';
import { SUN_DIR } from '../../render/atmosphere';
import type { Dresser } from '../dress';
import { IRON_DARK, pane, quad, slab, type V3 } from '../props/joinery';
import { turned } from './furniture';

export const LIME = 0xefbe8b;
export const CLAY = 0x9b432e;
const INDIGO = 0x584962;
const JOINT = 0x53272a;

// A continuous torn edge over the running bond. Evaluate it at the shared
// ends of neighbouring wall sections so that a whole bay peels as one.
export function naveFace(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z: number, seed: number): void {
  const phase = seed * 5.7;
  const line = (x: number) => {
    const u = x + phase;
    const noise = hash1(Math.round(u * 36)) - 0.5;
    const low = !y0 && y1 < 1.65 ? y1 : y0 + Math.max(0, 1.27 + 0.59 * Math.sin(u * 1.43) + 0.31 * Math.sin(u * 3.4) + noise * 0.29);
    const high = y1 - Math.max(0.07, 0.69 + 0.53 * Math.sin(u * 1.81) + 0.25 * Math.sin(u * 3.75) - noise * 0.4);
    return { x, low: Math.min(y1, low), high: Math.min(y1, Math.max(low, high)), foot: 0.55 + 0.052 * Math.sin(3.9 * u) + 0.085 * noise };
  };
  const count = Math.ceil((x1 - x0) / 0.19);
  const cut = Array.from({ length: count + 1 }, (_, i) => line(x0 + (x1 - x0) * i / count));
  const low = Math.max(...cut.map(p => p.low)), high = Math.min(...cut.map(p => p.high));
  m.grainPush(2);
  pane(m, x0, x1, y0, y1, z, JOINT);
  // Bricks under intact plaster need no faces. Keep the courses in register
  // across the existing, wider columns of the wall.
  for (let row = Math.floor(y0 / 0.15); row * 0.15 < y1; row++) {
    const bottom = Math.max(y0, row * 0.15 + 0.009), top = Math.min(y1, row * 0.15 + 0.146);
    if (top <= bottom || (bottom > low && top < high) || top < 0.46) continue;
    const shift = row % 2 ? 0.175 : 0;
    for (let j = Math.floor((x0 - shift) / 0.35); j * 0.35 + shift < x1; j++) {
      const x = j * 0.35 + shift;
      const a = Math.max(x0, x + 0.007), b = Math.min(x1, x + 0.344);
      if (b - a < 0.01) continue;
      const k = hash1(row * 71 + j * 137 + phase);
      const c = mixCol(CLAY, 0xce8151, k * k * 0.49);
      pane(m, a, b, bottom, top, z + 0.009, shade(c, 0.51 + 0.25 * k), shade(c, 1.06 + k * 0.12));
    }
  }
  const face = z + 0.041;
  for (let i = 0; i < count; i++) {
    const a = cut[i]!, b = cut[i + 1]!;
    const tone = shade(mixCol(LIME, 0xe1dacc, 0.28), 0.92 + 0.07 * Math.sin(a.x * 1.8 + phase));
    if (a.high > a.low || b.high > b.low) {
      const la: V3 = [a.x, a.low, face], lb: V3 = [b.x, b.low, face];
      const ha: V3 = [a.x, a.high, face], hb: V3 = [b.x, b.high, face];
      const worn = mixCol(tone, 0x934b40, 0.26 + 0.17 * hash1(91 * a.x));
      const p = m.vert(...la, worn, 0), q = m.vert(...hb, tone, 0);
      if (b.high > b.low) m.tri(p, m.vert(...lb, worn, 0), q);
      if (a.high > a.low) m.tri(p, q, m.vert(...ha, tone, 0));
      quad(m, la, [a.x, a.low, z], [b.x, b.low, z], lb, 0x6b392f);
      quad(m, ha, hb, [b.x, b.high, z], [a.x, a.high, z], 0xffdda2);
      if (a.high - a.low > 0.28 && b.high - b.low > 0.28) {
        const edge = face + 0.006;
        const chip = (x: number) => 0.027 + 0.12 * hash1(x * 67 + phase) ** 2;
        quad(m, [a.x, a.low, edge], [b.x, b.low, edge], [b.x, b.low + chip(b.x), edge], [a.x, a.low + chip(a.x), edge], 0x784235, 0x8a4733, worn, worn);
      }
      if (a.high - a.low > 1.1 && hash1(a.x * 26) > 0.86) {
        const k = face + 0.005;
        const h = a.high - 0.53;
        quad(m, [a.x, h, k], [a.x + 0.014, h, k], [b.x, a.high, k], [b.x - 0.02, a.high, k], 0x844730);
        quad(m, [b.x - 0.04, h - 0.38, k], [b.x - 0.033, h - 0.38, k], [a.x + 0.014, h, k], [a.x, h, k], 0x844730);
      }
    }
    if (y0 > 0 || y1 < 0.49) continue;
    // The stone footing projects twelve centimetres. Return the paint
    // over its shoulder, with earth rubbed into the bottom of the wash.
    const front = z + 0.126;
    const base = mixCol(INDIGO, 0x974b30, 0.23 + 0.52 * hash1(a.x * 3));
    pane(m, a.x, b.x, 0.016, 0.48, front, base, INDIGO);
    quad(m, [a.x, 0.48, front], [b.x, 0.48, front], [b.x, 0.48, face], [a.x, 0.48, face], 0x786076);
    quad(m, [a.x, 0.48, face + 0.004], [b.x, 0.48, face + 0.004], [b.x, Math.min(y1, b.foot), face + 0.004], [a.x, Math.min(y1, a.foot), face + 0.004], INDIGO);
  }
  m.grainPop();
}

// Tapered voussoirs. Their cut ends show at the break and the dark intrados
// reads through the opening from the opposite side as well.
function arch(m: MeshBuilder, spring: number, radius: number, depth: number, broken: boolean): void {
  const n = broken ? 15 : 11;
  const z = depth / 2;
  const at = (a: number, r: number, d: number): V3 => [r * Math.cos(a), spring + r * Math.sin(a), d];
  for (let i = 0; i < n; i++) {
    if (broken && i >= 4 && i < 7) continue;
    const a = i * Math.PI / n, b = (i + 1) * Math.PI / n;
    const R = radius + (broken ? 0.31 : 0.22) + 0.039 * hash1(i * 59);
    const c = shade(i === 5 && !broken ? LIME : CLAY, 0.89 + 0.35 * hash1(i * 5.4));
    const p = at(a, radius, z), q = at(a, R, z), r = at(b, R, z), s = at(b, radius, z);
    const P = at(a, radius, -z), Q = at(a, R, -z), Rb = at(b, R, -z), S = at(b, radius, -z);
    quad(m, p, q, r, s, shade(c, 0.53), c, shade(c, 1.22), shade(c, 0.78));
    quad(m, S, Rb, Q, P, c);
    quad(m, p, s, S, P, shade(c, 0.43));
    quad(m, q, Q, Rb, r, shade(c, 1.16));
    quad(m, p, P, Q, q, shade(c, 0.62));
    quad(m, s, r, Rb, S, shade(c, 0.72));
    quad(m, p, q, at(a + 0.013, R, z + 0.004), at(a + 0.013, radius, z + 0.004), JOINT);
  }
}

export function brokenWindow(m: MeshBuilder, x: number, sill: number, width: number, th: number): void {
  m.push().translate(x, sill, 0);
  const r = width * 0.5;
  const spring = 1.8;
  for (const side of [-1, 1]) for (let i = 0; i < 12; i++) {
    const w = i % 2 ? 0.31 : 0.22;
    slab(m, side * (r + w / 2 - 0.012), 0.075 + i * 0.15, 0, w, 0.144, th + 0.119, shade(CLAY, 0.83 + hash1(i + side * 35) * 0.5));
  }
  arch(m, spring, r, th + 0.13, true);
  m.pop();
}

// The little Angelus bell over the west front, viewed end-on from the
// cloister. The much larger Brass Bell remains in the east tower.
export function gableBell(m: MeshBuilder): void {
  const bronze = 0xa56029;
  pane(m, -0.53, 0.53, 0, 1.28, -0.34, 0x3c1f26, 0x1e1220);
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    slab(m, side * 0.614, 0.076 + i * 0.151, 0, 0.23, 0.147, 0.76, i % 3 ? shade(CLAY, 0.84 + i * 0.055) : LIME);
  }
  slab(m, 0, 0.04, 0, 1.57, 0.14, 0.82, 0xc48654);
  arch(m, 0.906, 0.5, 0.76, false);
  slab(m, 0, 1.03, 0.08, 1.12, 0.098, 0.14, IRON_DARK);
  m.cyl(0, 0.84, 1.02, 0.08, 0.046, 0.044, 7, IRON_DARK);
  m.push().translate(0, 0, 0.08);
  turned(m, [[0.32, 0.31], [0.325, 0.35, 0xf0ab54], [0.266, 0.4], [0.19, 0.62], [0.18, 0.76], [0.14, 0.83], [0.05, 0.87]], 12, bronze, 0.74, false, 2);
  turned(m, [[0.32, 0.31], [0.18, 0.61], [0.06, 0.78]], 12, 0x30171b, 0.2, true, 0);
  m.cyl(0, 0.205, 0.55, 0, 0.017, 0.017, 6, IRON_DARK);
  m.blob(0, 0.225, 0, 0.063, 0.072, 0.063, 7, 3, 0x653417);
  m.pop();
}

export function courtyard(d: Dresser, y: number): void {
  const r = new Rng(724);
  for (const [x, z] of [[88.29, 224.94], [97.28, 224.99]] as const) {
    d.put('agave', x, y - 0.025, z, r.next() * 4, 0.8, [0.21, 0.46, 0.67]);
    d.put('agave', x + 0.32, y - 0.035, z + 0.14, 2.6, 0.59, [0.19, 0.41, 0.52]);
    d.place(x, z, 0, m => {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, w = r.range(0.26, 0.45);
        const dx = Math.cos(a) * r.range(0.38, 0.95), dz = Math.sin(a) * r.range(0.31, 0.66);
        m.push().translate(dx, 0.081, dz).rotate(r.range(-0.2, 0.2), a, r.range(-0.46, 0.46));
        slab(m, 0, 0, 0, w, 0.19, 0.24, i % 3 ? shade(CLAY, r.range(0.81, 1.12)) : LIME, 'xXYZz');
        m.pop();
      }
    }, y);
  }

  // A narrow run of pale, sunlit sand. It follows the actual western light
  // across the last graves and takes the same shadows as the stones.
  d.place(92.68, 231.05, Math.atan2(-SUN_DIR.x, -SUN_DIR.z), m => {
    const strip = (i: number) => {
      const k = Math.min(1, (i + 1) / 4, (22 - i) / 5);
      const z = i * 0.31, w = 0.175 * k;
      const c = mixCol(0x985435, 0xf7ae5b, k * r.range(0.8, 1));
      return [-1, -0.68, 0.68, 1].map(s => m.vert(s * w * r.range(0.94, 1.05), 0.016, z, Math.abs(s) === 1 ? 0xa45e3d : c, 0));
    };
    let a = strip(0);
    for (let i = 1; i <= 21; i++) {
      const b = strip(i);
      for (let j = 0; j < 3; j++) {
        m.tri(a[j]!, b[j]!, b[j + 1]!);
        m.tri(a[j]!, b[j + 1]!, a[j + 1]!);
      }
      a = b;
    }
  }, y);
}
