// The buildings of the frontier: false-front stores, houses and stations, each modelled whole into
// the Dresser's cell meshes. (The loose things that stand about them are in props/town.ts.)
//
// Local frame of a building: origin on the ground at the middle of the front
// wall, front facing +z, the body running back along -z.
import { MeshBuilder, mixCol, shade, type Col } from '../../chars/build';
import { Rng } from '../../core/noise';
import type { Dresser } from '../dress';
import { SHINGLE, TIN_ROOF, pane, pickAt, quad, roofPlane, slab } from '../props/joinery';
import { WOOD, lanternBody } from '../props/town';

const GLASS_LIT: Col = [2.05, 1.02, 0.3]; // deeper: at 2.5,1.45,0.52 a pane came out 249,181,90, flat yellow, where the painting's is 224,130,44
const GLASS_DIM: Col = [1.2, 0.58, 0.19];
const GLASS_DARK = 0x2a3340;
const IRON = 0x33302e;

export interface BuildingSpec {
  w: number;
  d: number;
  /** Wall height to the eave. One storey ~3.5, two ~6.4. */
  h: number;
  wall: number;
  trim: number;
  roof?: number;
  /** False front: how far it rises above the eave (0 = none). */
  front?: number;
  frontStyle?: 'square' | 'stepped' | 'peak';
  porch?: 'roof' | 'balcony' | 'none';
  door?: 'single' | 'batwing' | 'double' | 'barn' | 'none';
  /** Windows on the front, ground floor (split either side of the door). */
  windows?: number;
  /** Windows on the front, upper floor. */
  upper?: number;
  /** 0 dark, 1 some lit, 2 all lit. */
  lit?: 0 | 1 | 2;
  sign?: string;
  signSub?: string;
  signBg?: string;
  chimney?: boolean;
  /** Boardwalk depth in front (0 = none). */
  deck?: number;
  /** How the walls are boarded; left out, the seed picks (barns are always board and batten). */
  siding?: 'clap' | 'batten';
  seed?: number;
}

/** Vertical boards on the local XY plane at z, facing +z. */
function boards(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z: number, col: Col, rng: Rng, bw = 0.42, topY?: (x: number) => number): void {
  const n = Math.max(1, Math.round((x1 - x0) / bw));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const b = a + w;
    const k = 0.84 + rng.next() * 0.3;
    const c = shade(col, k);
    const ya = topY ? topY(a) : y1;
    const yb = topY ? topY(b) : y1;
    const i0 = m.vert(a, y0, z, shade(c, 0.86), 0);
    const i1 = m.vert(b, y0, z, shade(c, 0.86), 0);
    const i2 = m.vert(b, yb, z, c, 0);
    const i3 = m.vert(a, ya, z, c, 0);
    m.tri(i0, i1, i2);
    m.tri(i0, i2, i3);
  }
}

/** Sun, dust and rain on a wall: dark and stained by the ground, bleached toward the eave. */
function weather(col: Col, y: number, y0: number, y1: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, (y - y0) / Math.max(0.01, y1 - y0)));
  const splash = Math.max(0, 1 - (y - y0) / 0.7);
  return mixCol(shade(col, 0.9 + 0.16 * t - 0.2 * splash * splash), 0x9a7a5e, 0.1 * splash + 0.06 * t);
}

/**
 * Clapboard on the local XY plane at z, facing +z: horizontal boards, each
 * leaning out to its lower edge and lapping the one below, so every course
 * throws a line of shade. Boards are cut to length; joints fall where they fall.
 */
function clapboard(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z: number, col: Col, rng: Rng, bh = 0.21): void {
  const n = Math.max(1, Math.round((y1 - y0) / bh));
  const h = (y1 - y0) / n;
  const lap = 0.03;
  {
    // the sheathing behind the boards: closes the laps, so no light leaks through a wall into its shadow
    const dk = shade(col, 0.4);
    const k0 = m.vert(x0, y0, z, dk, 0);
    const k1 = m.vert(x1, y0, z, dk, 0);
    const k2 = m.vert(x1, y1, z, dk, 0);
    const k3 = m.vert(x0, y1, z, dk, 0);
    m.tri(k0, k1, k2);
    m.tri(k0, k2, k3);
  }
  for (let i = 0; i < n; i++) {
    const ya = y0 + i * h;
    const yb = ya + h;
    let a = x0;
    while (a < x1 - 0.01) {
      let b = a + 2.2 + rng.next() * 2.6;
      if (b > x1 - 0.5) b = x1;
      // most boards are near the wall's colour; now and then one is a newer, paler or older, darker plank
      const odd = rng.next();
      const c = weather(odd > 0.93 ? mixCol(col, 0xb8a68c, 0.4) : odd < 0.06 ? shade(col, 0.74) : shade(col, 0.9 + rng.next() * 0.2), ya, y0, y1);
      const lo = shade(c, 1.04);
      const hi = shade(c, 0.66); // under the lap of the board above
      const i0 = m.vert(a, ya, z + lap, lo, 0);
      const i1 = m.vert(b, ya, z + lap, lo, 0);
      const i2 = m.vert(b, yb, z + 0.004, hi, 0);
      const i3 = m.vert(a, yb, z + 0.004, hi, 0);
      m.tri(i0, i1, i2);
      m.tri(i0, i2, i3);
      a = b;
    }
  }
}

/** Board and batten on the local XY plane at z, facing +z: wide upright boards, a narrow strip over every joint. */
function batten(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z: number, col: Col, rng: Rng, bw = 0.36): void {
  const n = Math.max(1, Math.round((x1 - x0) / bw));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const b = a + w;
    const odd = rng.next();
    const c = odd > 0.92 ? mixCol(col, 0xb8a68c, 0.4) : odd < 0.07 ? shade(col, 0.72) : shade(col, 0.88 + rng.next() * 0.24);
    // boards are sawn a little uneven at the foot
    const foot = y0 - rng.next() * 0.05;
    const i0 = m.vert(a, foot, z, weather(c, y0, y0, y1), 0);
    const i1 = m.vert(b, foot, z, weather(c, y0, y0, y1), 0);
    const i2 = m.vert(b, y1, z, weather(c, y1, y0, y1), 0);
    const i3 = m.vert(a, y1, z, weather(c, y1, y0, y1), 0);
    m.tri(i0, i1, i2);
    m.tri(i0, i2, i3);
    if (i > 0) {
      // the batten over the joint: a low ridge, lit on one side and shaded on the other
      const bc = shade(col, 0.8 + rng.next() * 0.14);
      const l0 = m.vert(a - 0.035, y0, z, shade(bc, 1.1), 0);
      const t0 = m.vert(a, y0, z + 0.03, shade(bc, 1.1), 0);
      const r0 = m.vert(a + 0.035, y0, z, shade(bc, 0.7), 0);
      const l1 = m.vert(a - 0.035, y1, z, shade(bc, 1.1), 0);
      const t1 = m.vert(a, y1, z + 0.03, shade(bc, 1.1), 0);
      const r1 = m.vert(a + 0.035, y1, z, shade(bc, 0.7), 0);
      m.tri(l0, t0, t1);
      m.tri(l0, t1, l1);
      m.tri(t0, r0, r1);
      m.tri(t0, r1, t1);
    }
  }
}

/** How lamplight comes through cloth: the glass's glow, taken toward the cloth's colour. */
function through(glass: Col, cloth: number, k: number): [number, number, number] {
  const g = shade(glass, 1);
  const c = shade(cloth, 1);
  const top = Math.max(c[0], c[1], c[2], 0.001);
  const t = (i: 0 | 1 | 2) => g[i] * k * (0.45 + (0.55 * c[i]) / top);
  return [t(0), t(1), t(2)];
}
const CLOTHS = [0xa8483a, 0xd8c8a0, 0x5a7a5c, 0xc8b890, 0x6a6a8c, 0xb89a5a];

/**
 * A sash window on the local XY plane at z, facing +z: a casing with the glass
 * set back in it, sill, apron and drip cap. A lit one (`glassGloss` 0) shows
 * its room: the lamplit wall above, the dark of the furniture below, the lamp
 * itself, now and then somebody's shadow on that wall, and whatever hangs in it
 * (drapes tied back, a blind half drawn, a half curtain on a rod). A dark one
 * holds the sky.
 */
export function windowAt(m: MeshBuilder, x: number, y: number, z: number, w: number, h: number, trim: Col, glass: Col, glassGloss: number, shutter?: Col): void {
  const lit = glassGloss === 0;
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const y0 = y - h / 2;
  const y1 = y + h / 2;
  const fw = 0.12;
  const zf = z + 0.09;
  const zg = z + 0.03;
  const r = pickAt(x, y, w, m.count * 0.01);
  const r2 = pickAt(x, y, w, 7 + m.count * 0.01);
  const r3 = pickAt(x, y, w, 13 + m.count * 0.01);
  // ---- casing: four boards proud of the wall, the glass set back between them
  const tS = shade(trim, 0.8);
  pane(m, x0 - fw, x0, y0, y1, zf, shade(trim, 0.94), trim);
  pane(m, x1, x1 + fw, y0, y1, zf, shade(trim, 0.94), trim);
  pane(m, x0 - fw, x1 + fw, y1, y1 + fw, zf, trim);
  pane(m, x0 - fw, x1 + fw, y0 - fw, y0, zf, shade(trim, 0.92));
  quad(m, [x0 - fw, y0 - fw, z], [x0 - fw, y0 - fw, zf], [x0 - fw, y1 + fw, zf], [x0 - fw, y1 + fw, z], tS);
  quad(m, [x1 + fw, y0 - fw, z], [x1 + fw, y1 + fw, z], [x1 + fw, y1 + fw, zf], [x1 + fw, y0 - fw, zf], tS);
  // the reveal: in its own shade under the head, catching the room's light on a lit window
  const rv = lit ? mixCol(shade(trim, 0.5), shade(glass, 0.16), 0.5) : shade(trim, 0.5);
  quad(m, [x0, y0, zg], [x0, y1, zg], [x0, y1, zf], [x0, y0, zf], rv, rv, shade(trim, 0.7), shade(trim, 0.7));
  quad(m, [x1, y0, zg], [x1, y0, zf], [x1, y1, zf], [x1, y1, zg], rv, shade(trim, 0.7), shade(trim, 0.7), rv);
  quad(m, [x0, y1, zg], [x1, y1, zg], [x1, y1, zf], [x0, y1, zf], shade(rv, 0.8), shade(rv, 0.8), shade(trim, 0.5), shade(trim, 0.5));
  quad(m, [x0, y0, zg], [x0, y0, zf], [x1, y0, zf], [x1, y0, zg], rv, shade(trim, 0.9), shade(trim, 0.9), rv);

  if (lit) {
    const g = (k: number) => shade(glass, k);
    const zc = zg + 0.006;
    const side = r2 < 0.5 ? -1 : 1; // which side of the room the lamp stands
    const kL = side < 0 ? 1.1 : 0.8;
    const kR = side < 0 ? 0.8 : 1.1;
    const yW = y0 + h * (0.3 + 0.1 * r3);
    // below the lamplight: a counter, chair backs, the floor
    quad(m, [x0, y0, zg], [x, y0, zg], [x, yW, zg], [x0, yW, zg], g(0.2 * kL), g(0.2), g(0.44), g(0.44 * kL));
    quad(m, [x, y0, zg], [x1, y0, zg], [x1, yW, zg], [x, yW, zg], g(0.2), g(0.2 * kR), g(0.44 * kR), g(0.44));
    // the lamplit wall, brightest toward the lamp and the ceiling
    quad(m, [x0, yW, zg], [x, yW, zg], [x, y1, zg], [x0, y1, zg], g(0.78 * kL), g(0.78), g(1.08), g(1.08 * kL));
    quad(m, [x, yW, zg], [x1, yW, zg], [x1, y1, zg], [x, y1, zg], g(0.78), g(0.78 * kR), g(1.08 * kR), g(1.08));
    const kind = r < 0.36 ? 0 : r < 0.66 ? 1 : 2;
    if (kind !== 1) {
      // the lamp itself, on its bracket
      const lx = x + side * w * 0.26;
      const ly = yW + (y1 - yW) * 0.52;
      pane(m, lx - w * 0.045, lx + w * 0.045, ly - h * 0.05, ly + h * 0.06, zg + 0.003, g(1.5), g(1.9));
    }
    if (r3 > 0.62) {
      // somebody inside: no more than their shadow on the lamplit wall, head and shoulders, dark
      // down the middle and gone into the wall's own light at every edge
      const px = x - side * w * 0.2;
      const zp = zg + 0.003;
      const k = Math.min(1, w / 1.2);
      const wallAt = (xx: number, yy: number) => {
        const t = Math.max(0, Math.min(1, (yy - yW) / (y1 - yW)));
        const kx = xx < x ? 1 + (kL - 1) * ((x - xx) / (x - x0)) : 1 + (kR - 1) * ((xx - x) / (x1 - x));
        return g((0.78 + 0.3 * t) * kx);
      };
      const half = [[0.29, 0], [0.27, 0.1], [0.16, 0.17], [0.1, 0.21], [0.13, 0.3], [0.1, 0.39], [0, 0.43]] as const;
      const line = [...half, ...half.slice(0, -1).reverse().map(([a, b]) => [-a, b] as const)];
      const core = m.vert(px, yW + 0.12, zp, g(0.3), 0);
      const inner = line.map(([a, b]) => m.vert(px + k * a * 0.45, yW + b * 0.93, zp, g(0.34), 0));
      const outer = line.map(([a, b]) => {
        const vx = Math.max(x0, Math.min(x1, px + k * a));
        return m.vert(vx, yW + b, zp, wallAt(vx, yW + b), 0);
      });
      for (let i = 0; i < line.length - 1; i++) {
        m.tri(core, inner[i]!, inner[i + 1]!);
        m.tri(inner[i]!, outer[i]!, outer[i + 1]!);
        m.tri(inner[i]!, outer[i + 1]!, inner[i + 1]!);
      }
      m.tri(core, inner[line.length - 1]!, inner[0]!);
    }
    const cloth = CLOTHS[Math.floor(r2 * 5.99)]!;
    if (kind === 0) {
      // drapes, tied back
      const c = (k: number) => through(glass, cloth, 0.62 * k);
      const yT = y0 + h * 0.4;
      for (const sx of [-1, 1]) {
        const xo = sx < 0 ? x0 : x1;
        const p = (f: number, yy: number, k: number) => m.vert(xo - sx * w * f, yy, zc, c(k), 0);
        const A = p(0, y1, 0.95);
        const E = p(0, y0, 0.6);
        const D = p(0.16, y0, 0.5);
        const C = p(0.1, yT, 0.8);
        const B = p(0.3, y1, 1.1);
        if (sx < 0) m.tri(A, E, D).tri(A, D, C).tri(A, C, B);
        else m.tri(A, D, E).tri(A, C, D).tri(A, B, C);
      }
    } else if (kind === 1) {
      // a blind, part drawn: the lamp behind it is a glow on the cloth
      const yB = y0 + h * (0.42 + 0.3 * r3);
      pane(m, x0, x1, yB, y1, zc, through(glass, 0xd8c8a0, 0.84), through(glass, 0xd8c8a0, 1.0));
      pane(m, x0, x1, yB - 0.03, yB, zc, g(0.3));
    } else {
      // a half curtain on a rod across the lower sash
      const yC = y0 + h * 0.5;
      const c = (k: number) => through(glass, cloth, 0.6 * k);
      quad(m, [x0, y0, zc], [x, y0, zc], [x, yC, zc], [x0, yC, zc], c(0.62), c(0.9), c(1.1), c(0.8));
      quad(m, [x, y0, zc], [x1, y0, zc], [x1, yC, zc], [x, yC, zc], c(0.9), c(0.62), c(0.8), c(1.1));
    }
  } else {
    // a dark pane holds the sky: pale toward its head
    const sky = mixCol(glass, 0x9a7a96, 0.42);
    pane(m, x0, x1, y0, y1, zg, shade(glass, 0.7), sky, glassGloss);
    if (r < 0.45) {
      const yB = y0 + h * (0.35 + 0.4 * r3);
      pane(m, x0, x1, yB, y1, zg + 0.006, 0x6e6252, 0x5a5044);
    }
  }
  // ---- the sashes: bars dark against the room
  const bar = lit ? mixCol(shade(trim, 0.12), shade(glass, 0.03), 0.4) : shade(trim, 0.45);
  const zb = zg + 0.03;
  const yM = y + h * 0.04;
  pane(m, x - 0.024, x + 0.024, y0, y1, zb, bar);
  pane(m, x0, x1, yM - 0.032, yM + 0.032, zb + 0.004, bar);
  if (h > 1.1) {
    pane(m, x0, x1, (y0 + yM) / 2 - 0.016, (y0 + yM) / 2 + 0.016, zb, bar);
    pane(m, x0, x1, (y1 + yM) / 2 - 0.016, (y1 + yM) / 2 + 0.016, zb, bar);
  }
  // ---- sill and apron, drip cap and its bed mould
  slab(m, x, y0 - 0.15, z + 0.11, w + 0.4, 0.07, 0.2, shade(trim, 1.06), 'xXyYZ');
  slab(m, x, y0 - 0.22, z + 0.07, w + 0.2, 0.08, 0.1, shade(trim, 0.84), 'xXyZ');
  slab(m, x, y1 + 0.17, z + 0.1, w + 0.44, 0.07, 0.2, shade(trim, 1.02), 'xXyYZ');
  slab(m, x, y1 + 0.11, z + 0.08, w + 0.3, 0.06, 0.13, shade(trim, 0.86), 'xXyZ');
  if (shutter) {
    for (const sx of [-1, 1]) {
      const sw = w * 0.4;
      const cx = x + sx * (w / 2 + 0.12 + w * 0.2);
      const zs = z + 0.07;
      slab(m, cx, y, z + 0.035, sw, h + 0.06, 0.07, shutter, 'xXyY');
      // stiles and rails round a field of louvres, each a slat tipped to shed rain
      const st = sw * 0.14;
      pane(m, cx - sw / 2, cx - sw / 2 + st, y0 - 0.03, y1 + 0.03, zs, shutter);
      pane(m, cx + sw / 2 - st, cx + sw / 2, y0 - 0.03, y1 + 0.03, zs, shutter);
      const n = 7;
      const lh = (h + 0.06) / n;
      for (let i = 0; i < n; i++) {
        const ya = y0 - 0.03 + i * lh;
        pane(m, cx - sw / 2 + st, cx + sw / 2 - st, ya, ya + lh, zs - 0.004, shade(shutter, i === 0 || i === n - 1 ? 0.96 : 1.02), shade(shutter, i === 0 || i === n - 1 ? 0.96 : 0.5));
      }
    }
  }
}

function doorAt(m: MeshBuilder, kind: BuildingSpec['door'], x: number, z: number, trim: Col, wall: Col, y0: number): void {
  if (kind === 'none' || !kind) return;
  const dw = kind === 'double' ? 1.9 : kind === 'barn' ? 3.0 : kind === 'batwing' ? 1.5 : 1.05;
  const dh = kind === 'barn' ? 3.1 : 2.25;
  m.box(x, y0 + dh / 2, z + 0.03, dw + 0.24, dh + 0.14, 0.08, trim, 0);
  if (kind === 'batwing') {
    m.box(x, y0 + dh / 2, z + 0.05, dw, dh, 0.06, 0x100b09, 0); // the dark inside
    m.box(x, y0 + dh * 0.93, z + 0.07, dw, dh * 0.1, 0.03, GLASS_DIM, 0); // lamplight over the doors
    for (const sx of [-1, 1]) {
      m.push().translate(x + sx * dw * 0.26, y0 + 1.05, z + 0.12).rotate(0, sx * 0.25, 0);
      m.box(0, 0, 0, dw * 0.46, 0.85, 0.04, shade(wall, 0.7), 0);
      for (let i = -1; i <= 1; i++) m.box(0, i * 0.24, 0.025, dw * 0.38, 0.05, 0.02, shade(wall, 0.5), 0);
      m.pop();
    }
  } else if (kind === 'barn') {
    m.box(x, y0 + dh / 2, z + 0.05, dw, dh, 0.06, shade(wall, 0.62), 0);
    for (const sx of [-1, 1]) {
      m.push().translate(x + sx * dw * 0.25, y0 + dh / 2, z + 0.09);
      m.box(0, 0, 0, dw * 0.46, dh * 0.94, 0.03, shade(wall, 0.8), 0);
      m.push().rotate(0, 0, sx * 0.86);
      m.box(0, 0, 0.02, 0.12, dh * 1.1, 0.03, trim, 0);
      m.pop();
      m.pop();
    }
  } else {
    const n = kind === 'double' ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const cx = x + (n === 2 ? (i - 0.5) * dw * 0.5 : 0);
      const pw = dw / n - 0.08;
      m.box(cx, y0 + dh / 2, z + 0.06, pw, dh - 0.08, 0.05, shade(wall, 0.58), 0.1);
      m.box(cx, y0 + dh * 0.72, z + 0.09, pw * 0.7, dh * 0.3, 0.02, shade(wall, 0.44), 0);
      m.box(cx, y0 + dh * 0.28, z + 0.09, pw * 0.7, dh * 0.36, 0.02, shade(wall, 0.44), 0);
      m.box(cx + (n === 2 ? (i ? -1 : 1) : 1) * pw * 0.36, y0 + dh * 0.48, z + 0.11, 0.06, 0.06, 0.05, 0xc9973a, 0.9);
    }
  }
}

function post(m: MeshBuilder, x: number, y0: number, y1: number, z: number, t: number, col: Col): void {
  m.box(x, (y0 + y1) / 2, z, t, y1 - y0, t, col, 0);
}

function railing(m: MeshBuilder, x0: number, x1: number, y: number, z: number, col: Col): void {
  m.box((x0 + x1) / 2, y + 0.95, z, x1 - x0, 0.07, 0.09, col, 0);
  m.box((x0 + x1) / 2, y + 0.2, z, x1 - x0, 0.06, 0.06, col, 0);
  const n = Math.max(2, Math.round((x1 - x0) / 0.38));
  for (let i = 0; i <= n; i++) m.box(x0 + ((x1 - x0) * i) / n, y + 0.56, z, 0.045, 0.74, 0.045, shade(col, 0.9), 0);
}

function lantern(d: Dresser, m: MeshBuilder, x: number, y: number, z: number, lit = true, radius = 9): void {
  lanternBody(m, x, y - 0.1, z, lit, 0.11);
  if (lit) d.lamps.push({ pos: m.xf(x, y - 0.1, z), color: 0xffa040, radius, flicker: 0.12 });
}

/** A whole building. Adds its collision and returns nothing: it is part of the town now. */
export function building(d: Dresser, x: number, z: number, yaw: number, s: BuildingSpec, y?: number): void {
  const rng = new Rng((s.seed ?? 1) * 977 + Math.round(x * 13 + z * 7));
  const gy = y ?? d.ground.heightAt(x, z);
  const w = s.w;
  const dep = s.d;
  const h = s.h;
  const deck = s.deck ?? 2.6;
  const fl = 0.34; // floor / boardwalk height
  const two = h > 5;
  const lit = s.lit ?? 1;
  const roofCol = s.roof ?? SHINGLE;
  // paint that has stood years of this sun: every colour a little toward dust
  const aged = (c: Col, k: number): [number, number, number] => {
    const [r, g, b] = shade(c, 1);
    const l = r * 0.3 + g * 0.5 + b * 0.2;
    return mixCol(mixCol(c, [l, l, l], k), 0x9c8468, k * 0.4);
  };
  const trim = aged(s.trim, 0.1);
  const wall = aged(s.wall, 0.08);
  d.place(
    x,
    z,
    yaw,
    (m) => {
      // ---- boardwalk
      if (deck > 0) {
        const n = Math.round((w + 1) / 0.55);
        const bw = (w + 1) / n;
        for (let i = 0; i < n; i++) {
          m.box(-w / 2 - 0.5 + bw * (i + 0.5), fl - 0.06, deck / 2, bw - 0.03, 0.12, deck, shade(WOOD.grey, 0.8 + rng.next() * 0.3), 0);
        }
        m.box(0, fl / 2 - 0.2, deck / 2, w + 0.9, fl + 0.3, deck - 0.1, shade(WOOD.dark, 0.7), 0);
        m.box(0, 0.08, deck + 0.22, Math.min(w, 3.2), 0.2, 0.44, shade(WOOD.grey, 0.75), 0); // step
      }
      // ---- foundation
      m.box(0, fl / 2 - 0.3, -dep / 2, w + 0.1, fl + 0.6, dep + 0.1, shade(WOOD.dark, 0.8), 0);

      // ---- walls
      const top = h + (s.front ?? 0);
      const frontTop =
        s.frontStyle === 'stepped'
          ? (px: number) => (Math.abs(px) < w * 0.24 ? top + 0.7 : top)
          : s.frontStyle === 'peak'
            ? (px: number) => top + Math.max(0, 1 - Math.abs(px) / (w * 0.5)) * 1.3
            : undefined;
      const clap = (s.siding ?? (s.door === 'barn' || rng.chance(0.35) ? 'batten' : 'clap')) === 'clap';
      const side = clap ? clapboard : batten;
      side(m, -w / 2, w / 2, fl, top, 0, wall, rng);
      // a shaped false front rises above the boarding in upright planks
      if (frontTop) boards(m, -w / 2, w / 2, top, top, 0, shade(wall, 0.96), rng, 0.3, frontTop);
      // a skirt board along the foot of the wall
      m.box(0, fl + 0.11, 0.03, w + 0.06, 0.22, 0.06, shade(trim, 0.86), 0);
      if (s.front) {
        // the false front has a back, and a cornice to finish it
        m.push().translate(0, 0, -0.16).rotate(0, Math.PI, 0);
        boards(m, -w / 2, w / 2, h - 0.2, top, 0, shade(wall, 0.7), rng, 0.6, frontTop);
        m.pop();
        if (!frontTop || s.frontStyle === 'stepped') {
          m.box(0, top + 0.09, 0.06, w + 0.36, 0.18, 0.42, trim, 0);
          m.box(0, top - 0.14, 0.1, w + 0.2, 0.1, 0.3, shade(trim, 0.8), 0);
          // brackets under the cornice
          const nb = Math.max(3, Math.round(w / 0.9));
          for (let i = 0; i <= nb; i++) m.box(-w / 2 + 0.12 + ((w - 0.24) * i) / nb, top - 0.3, 0.14, 0.1, 0.24, 0.2, shade(trim, 0.92), 0);
          if (s.frontStyle === 'stepped') m.box(0, top + 0.79, 0.06, w * 0.48 + 0.3, 0.18, 0.42, trim, 0);
        }
      }
      // corner boards
      const ct = s.front ? top : h;
      m.box(-w / 2, (fl + ct) / 2, 0.02, 0.2, ct - fl, 0.14, trim, 0);
      m.box(w / 2, (fl + ct) / 2, 0.02, 0.2, ct - fl, 0.14, trim, 0);
      // sides and back
      const ridge = h + w * 0.2;
      m.push().translate(-w / 2, 0, -dep / 2).rotate(0, -Math.PI / 2, 0);
      side(m, -dep / 2, dep / 2, fl, h, 0, shade(wall, 0.9), rng);
      m.box(dep / 2, (fl + h) / 2, 0.02, 0.16, h - fl, 0.1, trim, 0);
      m.pop();
      m.push().translate(w / 2, 0, -dep / 2).rotate(0, Math.PI / 2, 0);
      side(m, -dep / 2, dep / 2, fl, h, 0, shade(wall, 0.9), rng);
      m.box(-dep / 2, (fl + h) / 2, 0.02, 0.16, h - fl, 0.1, trim, 0);
      m.pop();
      m.push().translate(0, 0, -dep).rotate(0, Math.PI, 0);
      side(m, -w / 2, w / 2, fl, h, 0, shade(wall, 0.82), rng);
      boards(m, -w / 2, w / 2, h, h, 0, shade(wall, 0.8), rng, 0.3, (px) => h + (1 - Math.abs(px) / (w / 2)) * (ridge - h));
      m.pop();
      if (!s.front) {
        // an honest gable on the street
        boards(m, -w / 2, w / 2, h - 0.01, h, 0.001, wall, rng, 0.3, (px) => h + (1 - Math.abs(px) / (w / 2)) * (ridge - h));
      }

      // ---- roof: two slopes with a little overhang, shingled or in tin
      const ov = 0.35;
      const tin = roofCol === TIN_ROOF;
      {
        const z0 = s.front ? -0.16 : ov;
        const z1 = -dep - ov;
        const ex = w / 2 + ov;
        const ey = h - 0.22;
        // (east slope: eave runs back along -z; west slope: forward, so each plane faces out)
        roofPlane(m, [ex, ey, z0], [0, 0, z1 - z0], [-ex, ridge + 0.04 - ey, 0], roofCol, rng, tin);
        roofPlane(m, [-ex, ey, z1], [0, 0, z0 - z1], [ex, ridge + 0.04 - ey, 0], roofCol, rng, tin);
        // fascia along both eaves, and bargeboards on an honest gable
        for (const sx of [-1, 1]) m.box(sx * (ex - 0.04), ey - 0.08, (z0 + z1) / 2, 0.06, 0.2, z0 - z1, shade(trim, 0.85), 0);
        if (!s.front) {
          const rise = ridge - ey;
          const ang = Math.atan2(rise, ex);
          const bl = Math.hypot(rise, ex);
          for (const sx of [-1, 1]) {
            m.push().translate((sx * ex) / 2, ey + rise / 2 - 0.04, z0 - 0.03).rotate(0, 0, -sx * ang);
            m.box(0, 0, 0, bl, 0.2, 0.06, shade(trim, 0.92), 0);
            m.pop();
          }
        }
      }
      m.box(0, ridge + 0.03, (s.front ? -0.16 - dep - ov : ov - dep - ov) / 2 + (s.front ? 0 : 0), 0.22, 0.12, dep + ov * (s.front ? 1 : 2), shade(roofCol, 0.7), 0);
      if (s.chimney) {
        const cx = w * 0.22;
        const cz = -dep * 0.6;
        m.cyl(cx, h, ridge + 1.3, cz, 0.13, 0.13, 6, IRON, 0.4);
        m.cyl(cx, ridge + 1.3, ridge + 1.42, cz, 0.22, 0.1, 6, IRON, 0.4);
      }

      // ---- door and windows
      const doorKind = s.door ?? 'single';
      doorAt(m, doorKind, 0, 0, trim, wall, fl);
      const doorHalf = doorKind === 'none' ? 0 : doorKind === 'barn' ? 1.7 : doorKind === 'double' ? 1.15 : doorKind === 'batwing' ? 0.95 : 0.75;
      const nw = s.windows ?? 2;
      const span = w / 2 - doorHalf - 0.35;
      const perSide = Math.ceil(nw / 2);
      const shutters = rng.chance(0.4);
      const shutterCol = shade(trim, 0.9);
      const glassFor = () => (lit === 2 || (lit === 1 && rng.chance(0.6)) ? (rng.chance(0.5) ? GLASS_LIT : GLASS_DIM) : GLASS_DARK);
      for (let i = 0; i < nw; i++) {
        const side = i % 2 ? 1 : -1;
        const k = Math.floor(i / 2);
        const cx = side * (doorHalf + 0.35 + (span * (k + 0.5)) / perSide);
        const ww = Math.min(1.5, (span / perSide) * 0.62);
        const g = glassFor();
        windowAt(m, cx, fl + 1.5, 0, ww, 1.35, trim, g, g === GLASS_DARK ? 0.8 : 0, shutters && span / perSide > ww * 1.9 ? shutterCol : undefined);
      }
      if (two) {
        const nu = s.upper ?? 3;
        for (let i = 0; i < nu; i++) {
          const cx = -w / 2 + (w * (i + 0.5)) / nu;
          const g = glassFor();
          windowAt(m, cx, fl + 4.45, 0, Math.min(1.1, (w / nu) * 0.5), 1.3, trim, g, g === GLASS_DARK ? 0.8 : 0);
        }
      }
      // a window each side wall
      for (const sx of [-1, 1]) {
        m.push().translate(sx * w * 0.5, 0, -dep * 0.45).rotate(0, sx * (Math.PI / 2), 0);
        const g = glassFor();
        windowAt(m, 0, fl + 1.5, 0, 1.0, 1.25, trim, g, g === GLASS_DARK ? 0.8 : 0);
        if (two) {
          const g2 = glassFor();
          windowAt(m, 0, fl + 4.45, 0, 1.0, 1.25, trim, g2, g2 === GLASS_DARK ? 0.8 : 0);
        }
        m.pop();
      }

      // ---- porch
      const porch = s.porch ?? (deck > 0 ? 'roof' : 'none');
      if (porch !== 'none' && deck > 0) {
        const py = two ? 3.25 : Math.min(3.0, h - 0.5);
        const n = Math.max(2, Math.round(w / 2.6));
        for (let i = 0; i <= n; i++) {
          const px = -w / 2 + 0.12 + ((w - 0.24) * i) / n;
          post(m, px, fl, py + fl, deck - 0.16, 0.14, trim);
          // brackets
          if (i < n) m.box(px + 0.18, py + fl - 0.16, deck - 0.16, 0.36, 0.06, 0.06, shade(trim, 0.85), 0);
          if (i > 0) m.box(px - 0.18, py + fl - 0.16, deck - 0.16, 0.36, 0.06, 0.06, shade(trim, 0.85), 0);
        }
        m.box(0, py + fl, deck - 0.16, w, 0.16, 0.16, shade(trim, 0.9), 0);
        if (porch === 'balcony' && two) {
          const n2 = Math.round(w / 0.55);
          for (let i = 0; i < n2; i++) m.box(-w / 2 + (w * (i + 0.5)) / n2, py + fl + 0.12, deck / 2, w / n2 - 0.03, 0.1, deck + 0.1, shade(WOOD.grey, 0.75 + rng.next() * 0.3), 0);
          railing(m, -w / 2, w / 2, py + fl + 0.17, deck - 0.1, trim);
          m.push().translate(-w / 2, 0, deck / 2).rotate(0, Math.PI / 2, 0);
          railing(m, -deck / 2, deck / 2, py + fl + 0.17, 0, trim);
          m.pop();
          m.push().translate(w / 2, 0, deck / 2).rotate(0, Math.PI / 2, 0);
          railing(m, -deck / 2, deck / 2, py + fl + 0.17, 0, trim);
          m.pop();
          doorAt(m, 'single', 0, 0, trim, wall, py + fl + 0.2);
        } else {
          // a shed roof over the walk, shingled like the house, seen from below as well
          const y1 = py + fl + 0.75;
          const y0 = py + fl + 0.12;
          roofPlane(m, [-w / 2 - 0.3, y0, deck + 0.3], [w + 0.6, 0, 0], [0, y1 - y0, -(deck + 0.3)], roofCol, rng, tin, true);
          m.box(0, y0 - 0.05, deck + 0.28, w + 0.6, 0.14, 0.05, shade(trim, 0.85), 0);
        }
        lantern(d, m, (rng.chance(0.5) ? -1 : 1) * (doorHalf + 0.5), py + fl - 0.45, deck - 0.3, lit > 0);
      }

      // ---- sign
      if (s.sign) {
        const sw = Math.min(w * 0.82, Math.max(3.2, s.sign.length * 0.42));
        const sh = sw / 4;
        const sy = s.front ? h + (s.front - sh) / 2 + 0.06 : two ? fl + 3.0 : h - sh / 2 - 0.2;
        const sz = s.front ? 0.1 : deck > 0 && !two ? deck + 0.36 : 0.12;
        m.box(0, sy, sz - 0.04, sw + 0.16, sh + 0.16, 0.07, shade(trim, 0.6), 0);
        d.sign(m, s.sign, 0, sy, sz + 0.005, sw, sh, { bg: s.signBg, sub: s.signSub });
      }
    },
    gy,
  );
  // ---- collision: the body, the boardwalk
  d.solid(x, z, yaw, gy, 0, h / 2, -dep / 2, w / 2, h / 2 + 1, dep / 2);
  if (deck > 0) d.solid(x, z, yaw, gy, 0, fl / 2 - 0.3, deck / 2, w / 2 + 0.45, fl / 2 + 0.3, deck / 2);
}
