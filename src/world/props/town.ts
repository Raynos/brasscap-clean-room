// The carpentry of the frontier: false-front buildings and everything that
// stands around them. All of it is modelled into the Dresser's cell meshes.
//
// Local frame of a building: origin on the ground at the middle of the front
// wall, front facing +z, the body running back along -z.
import * as THREE from 'three';
import { MeshBuilder, mixCol, shade, type Col } from '../../chars/build';
import { Rng } from '../../core/noise';
import type { Dresser } from '../dress';
import { pane, pickAt, quad, slab, wire } from './joinery';

export const WOOD = {
  raw: 0x8a6642,
  grey: 0x8c8172,
  dark: 0x4f3826,
  red: 0x8c3a2a,
  ochre: 0xb8893a,
  green: 0x4f6b54,
  blue: 0x4f6478,
  white: 0xd8ccb4,
  tan: 0xa98860,
  black: 0x2c2420,
};
/** House paint, for the fronts that were painted: a town reads by its colours, the bare timber between them. */
export const PAINT = {
  mustard: 0xc4922c,
  red: 0x93302a,
  green: 0x3d7052,
  cream: 0xdccfae,
  blue: 0x4d6a86,
  /** Trim: pale against a dark wall, mustard on the red saloon. */
  pale: 0xe2d8bc,
  gold: 0xc9a03a,
};
const GLASS_LIT: Col = [2.5, 1.45, 0.52];
const GLASS_DIM: Col = [1.35, 0.76, 0.3];
const GLASS_DARK = 0x2a3340;
const IRON = 0x33302e;
const TIN_ROOF = 0x7f8388;
const SHINGLE = 0x5a4334;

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

const _e = new THREE.Vector3();
const _s = new THREE.Vector3();
const _n = new THREE.Vector3();
const _a0 = new THREE.Vector3();
const _a1 = new THREE.Vector3();
const _p = new THREE.Vector3();

/**
 * One plane of a roof, in the builder's local frame. `o` is a lower corner,
 * `e` runs the length of the eave and `s` up the slope to the ridge (both
 * full-length); the outside is the side e x s points to. Wooden roofs are laid
 * in courses of split shingles, each a little proud of the one above it; tin
 * is in long sheets with a standing seam between them.
 */
export function roofPlane(
  m: MeshBuilder,
  o: [number, number, number],
  e: [number, number, number],
  s: [number, number, number],
  col: Col,
  rng: Rng,
  tin = false,
  underside = false,
): void {
  _e.set(e[0], e[1], e[2]);
  _s.set(s[0], s[1], s[2]);
  _n.crossVectors(_e, _s).normalize();
  const len = _e.length();
  const run = _s.length();
  const gloss = tin ? 0.5 : 0;
  const v = (base: THREE.Vector3, t: number, lift: number, c: Col) => {
    _p.copy(base).addScaledVector(_e, t).addScaledVector(_n, lift);
    return m.vert(_p.x, _p.y, _p.z, c, gloss);
  };
  const nc = tin ? Math.max(1, Math.round(run / 2.4)) : Math.max(2, Math.round(run / 0.44));
  for (let c = 0; c < nc; c++) {
    _a0.set(o[0], o[1], o[2]).addScaledVector(_s, c / nc);
    _a1.set(o[0], o[1], o[2]).addScaledVector(_s, (c + 1) / nc);
    const sw = tin ? 0.66 : 0.62;
    {
      // the butts of the course: one dark line along its lower edge
      const dk = shade(col, 0.42);
      const r0 = v(_a0, 0, 0, dk);
      const r1 = v(_a0, 1, 0, dk);
      const r2 = v(_a0, 1, tin ? 0.012 : 0.045, dk);
      const r3 = v(_a0, 0, tin ? 0.012 : 0.045, dk);
      m.tri(r0, r1, r2);
      m.tri(r0, r2, r3);
    }
    let t = tin ? 0 : -rng.next() * sw;
    while (t < len - 0.01) {
      const ta = Math.max(0, t);
      let tb = t + (tin ? sw : sw * (0.7 + rng.next() * 0.6));
      if (tb > len - 0.12) tb = len;
      t = tb;
      const a = ta / len;
      const b = tb / len;
      const odd = rng.next();
      const cc = tin
        ? odd < 0.12
          ? mixCol(col, 0x8a4a2a, 0.45) // a sheet gone to rust
          : shade(col, 0.86 + rng.next() * 0.26)
        : odd > 0.93
          ? mixCol(col, 0xa89880, 0.2) // split fresh, not yet weathered (pale enough to see close, not a white square from the rim)
          : odd < 0.07
            ? shade(col, 0.62)
            : shade(col, 0.8 + rng.next() * 0.34);
      const th = tin ? 0.012 : 0.045;
      const lo = v(_a0, a, th, cc);
      const lo1 = v(_a0, b, th, cc);
      const hi1 = v(_a1, b, 0, shade(cc, tin ? 0.94 : 0.78));
      const hi = v(_a1, a, 0, shade(cc, tin ? 0.94 : 0.78));
      m.tri(lo, lo1, hi1);
      m.tri(lo, hi1, hi);
      if (tin && tb < len) {
        // a standing seam: a small ridge where two sheets meet
        const sc = shade(col, 0.9);
        const k = 0.035 / len;
        const b0 = v(_a0, b - k, 0.012, sc);
        const t0 = v(_a0, b, 0.05, shade(sc, 1.12));
        const c0 = v(_a0, b + k, 0.012, shade(sc, 0.7));
        const b1 = v(_a1, b - k, 0, sc);
        const t1 = v(_a1, b, 0.038, shade(sc, 1.12));
        const c1 = v(_a1, b + k, 0, shade(sc, 0.7));
        m.tri(b0, t0, t1);
        m.tri(b0, t1, b1);
        m.tri(t0, c0, c1);
        m.tri(t0, c1, t1);
      }
    }
  }
  if (underside) {
    _a0.set(o[0], o[1], o[2]);
    _a1.copy(_a0).add(_s);
    const dk = shade(col, 0.5);
    const u0 = v(_a0, 0, -0.01, dk);
    const u1 = v(_a0, 1, -0.01, dk);
    const u2 = v(_a1, 1, -0.01, shade(dk, 0.8));
    const u3 = v(_a1, 0, -0.01, shade(dk, 0.8));
    m.tri(u0, u2, u1);
    m.tri(u0, u3, u2);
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
 * itself, now and then somebody's head and hat, and whatever hangs in it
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
      // somebody inside, hat on
      const px = x - side * w * 0.2;
      const dk = g(0.12);
      const zp = zg + 0.003;
      quad(m, [px - w * 0.2, yW - h * 0.04, zp], [px + w * 0.2, yW - h * 0.04, zp], [px + w * 0.13, yW + h * 0.13, zp], [px - w * 0.13, yW + h * 0.13, zp], dk);
      pane(m, px - w * 0.065, px + w * 0.065, yW + h * 0.13, yW + h * 0.27, zp, dk);
      pane(m, px - w * 0.15, px + w * 0.15, yW + h * 0.25, yW + h * 0.275, zp + 0.001, dk);
      pane(m, px - w * 0.07, px + w * 0.07, yW + h * 0.275, yW + h * 0.34, zp, dk);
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
  const bar = lit ? mixCol(shade(trim, 0.3), shade(glass, 0.04), 0.4) : shade(trim, 0.45);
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

const FLAME_HOT: Col = [7.6, 4.3, 1.4];
const FLAME_LOW: Col = [3.2, 1.4, 0.35];
const BRASS = 0x8a6a2c;

/**
 * A barn lantern, its glass centred on (x, y, z): an oil font and burner pan,
 * a tapered glass chimney brightest at the flame, four cage bars and a guard
 * wire round it, a vented cap, and a wire bail over the top. `hang` is the
 * length of hook above the bail (0: it stands, or is carried). The glow is the
 * glass alone. No light: the caller registers that.
 */
export function lanternBody(m: MeshBuilder, x: number, y: number, z: number, lit = true, hang = 0.12, s = 1, flame?: Col): void {
  m.push().translate(x, y, z).scale(s);
  // font and pan
  m.taper(0, -0.185, 0, 0.11, 0.07, 0.11, 1.5, 1.5, BRASS, 0.6);
  slab(m, 0, -0.14, 0, 0.2, 0.025, 0.2, IRON, 'xXyYzZ', 0.4);
  // the glass: four panes, wider to the top, the flame low in it
  const lo: Col = !lit ? 0x2c2e2a : flame ? shade(flame, 0.5) : FLAME_LOW;
  const mid: Col = !lit ? 0x4a4c44 : flame ? shade(flame, 1.15) : FLAME_HOT;
  const hi: Col = !lit ? 0x3a3c36 : flame ? shade(flame, 0.64) : [4.2, 2.0, 0.55];
  const gg = lit ? 0 : 0.7;
  const ring = (yy: number, hw: number, c: Col) => [m.vert(-hw, yy, -hw, c, gg), m.vert(hw, yy, -hw, c, gg), m.vert(hw, yy, hw, c, gg), m.vert(-hw, yy, hw, c, gg)];
  const r0 = ring(-0.127, 0.05, lo);
  const r1 = ring(-0.035, 0.064, mid);
  const r2 = ring(0.115, 0.074, hi);
  for (const [a, b] of [
    [r0, r1],
    [r1, r2],
  ] as const) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      m.tri(a[i]!, b[i]!, a[j]!).tri(a[j]!, b[i]!, b[j]!);
    }
  }
  // the cage: a bar up each corner, a guard wire round the middle
  for (let i = 0; i < 4; i++) {
    const sx = i === 0 || i === 3 ? -1 : 1;
    const sz = i < 2 ? -1 : 1;
    wire(m, [sx * 0.082, -0.13, sz * 0.082], [sx * 0.09, 0.118, sz * 0.09], 0.011, IRON, 0.4);
  }
  const gw = 0.074;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = ((i + 1) / 4) * Math.PI * 2 + Math.PI / 4;
    const ax = Math.cos(a) * gw * 1.414;
    const az = Math.sin(a) * gw * 1.414;
    const bx = Math.cos(b) * gw * 1.414;
    const bz = Math.sin(b) * gw * 1.414;
    quad(m, [ax, -0.008, az], [ax, 0.008, az], [bx, 0.008, bz], [bx, -0.008, bz], IRON, IRON, IRON, IRON, 0.4);
  }
  // cap, vent and its little lid
  m.taper(0, 0.152, 0, 0.22, 0.07, 0.22, 0.42, 0.42, IRON, 0.45);
  slab(m, 0, 0.212, 0, 0.07, 0.05, 0.07, shade(IRON, 0.8), 'xXzZ', 0.4);
  m.taper(0, 0.25, 0, 0.12, 0.028, 0.12, 0.3, 0.3, IRON, 0.45);
  // the bail, and the hook it hangs by
  for (const sx of [-1, 1]) {
    wire(m, [sx * 0.11, -0.13, 0], [sx * 0.125, 0.2, 0], 0.007, IRON, 0.4);
    wire(m, [sx * 0.125, 0.2, 0], [0, 0.34, 0], 0.007, IRON, 0.4);
  }
  if (hang > 0) wire(m, [0, 0.33, 0], [0, 0.34 + hang / s, 0], 0.009, IRON, 0.4);
  m.pop();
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

// ------------------------------------------------------------------ street furniture

export function barrel(m: MeshBuilder, x: number, z: number, y = 0, col: Col = WOOD.raw): void {
  m.loft(
    [
      { p: [x, y, z], rx: 0.3, rz: 0.3, col: shade(col, 0.7) },
      { p: [x, y + 0.3, z], rx: 0.37, rz: 0.37, col },
      { p: [x, y + 0.62, z], rx: 0.37, rz: 0.37, col: shade(col, 1.1) },
      { p: [x, y + 0.92, z], rx: 0.3, rz: 0.3, col: shade(col, 0.9) },
    ],
    8,
    true,
    true,
  );
  m.cyl(x, y + 0.2, y + 0.26, z, 0.355, 0.365, 8, IRON, 0.5);
  m.cyl(x, y + 0.66, y + 0.72, z, 0.365, 0.355, 8, IRON, 0.5);
}

export function crate(m: MeshBuilder, x: number, z: number, y = 0, s = 0.7, yaw = 0, col: Col = WOOD.tan): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.box(0, s / 2, 0, s, s, s, col, 0);
  const t = 0.07;
  for (const sx of [-1, 1]) {
    m.box(sx * (s / 2), s / 2, 0, t * 0.6, s + 0.02, s + 0.02, shade(col, 0.72), 0);
    m.box(0, s / 2, sx * (s / 2), s + 0.02, s + 0.02, t * 0.6, shade(col, 0.72), 0);
  }
  m.pop();
}

export function hitchingPost(m: MeshBuilder, x: number, z: number, yaw: number, len = 3): void {
  m.push().translate(x, 0, z).rotate(0, yaw, 0);
  m.box(-len / 2, 0.5, 0, 0.13, 1.2, 0.13, WOOD.grey, 0);
  m.box(len / 2, 0.5, 0, 0.13, 1.2, 0.13, WOOD.grey, 0);
  m.rod([-len / 2 - 0.15, 0.98, 0], [len / 2 + 0.15, 0.98, 0], 0.055, 0.055, 5, shade(WOOD.grey, 0.85), 0);
  m.pop();
}

export function trough(m: MeshBuilder, x: number, z: number, yaw: number): void {
  m.push().translate(x, 0, z).rotate(0, yaw, 0);
  m.box(0, 0.3, 0, 2.2, 0.5, 0.7, shade(WOOD.grey, 0.8), 0);
  m.box(0, 0.5, 0, 2.0, 0.12, 0.5, 0x3c5a66, 0.9); // water
  m.box(-0.9, 0.1, 0, 0.14, 0.4, 0.8, WOOD.dark, 0);
  m.box(0.9, 0.1, 0, 0.14, 0.4, 0.8, WOOD.dark, 0);
  m.pop();
}

export function bench(m: MeshBuilder, x: number, z: number, yaw: number, y = 0): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.box(0, 0.45, 0, 1.7, 0.07, 0.42, WOOD.raw, 0);
  m.box(0, 0.82, -0.2, 1.7, 0.36, 0.06, WOOD.raw, 0);
  for (const sx of [-0.75, 0.75]) {
    m.box(sx, 0.22, 0.14, 0.08, 0.45, 0.08, WOOD.dark, 0);
    m.box(sx, 0.5, -0.2, 0.08, 1.0, 0.08, WOOD.dark, 0);
  }
  m.pop();
}

export function lampPost(d: Dresser, m: MeshBuilder, x: number, z: number, lit = true, radius = 11): void {
  m.push().translate(x, 0, z);
  // a squared post chamfered above the foot, weathered pale up top, dark where boots and dust reach
  const P = WOOD.dark;
  slab(m, 0, 0.3, 0, 0.2, 0.9, 0.2, shade(P, 0.78), 'xXzZ');
  m.taper(0, 0.8, 0, 0.2, 0.1, 0.2, 0.62, 0.62, shade(P, 0.9), 0);
  m.loft(
    [
      { p: [0, 0.85, 0], rx: 0.088, rz: 0.088, col: shade(P, 0.92) },
      { p: [0, 3.14, 0], rx: 0.07, rz: 0.07, col: mixCol(P, WOOD.grey, 0.45) },
    ],
    6,
    false,
    false,
    0.5,
  );
  m.taper(0, 3.2, 0, 0.19, 0.1, 0.19, 0.3, 0.3, IRON, 0.4);
  slab(m, 0, 2.62, 0, 0.17, 0.05, 0.17, IRON, 'xXzZ', 0.4);
  // an iron bracket: the arm, a stay under it, a curl at the end for the hook
  wire(m, [0.06, 3.02, 0], [0.62, 3.06, 0], 0.016, IRON, 0.4);
  wire(m, [0.07, 2.64, 0], [0.42, 3.03, 0], 0.012, IRON, 0.4);
  wire(m, [0.62, 3.06, 0], [0.66, 3.0, 0], 0.014, IRON, 0.4);
  wire(m, [0.66, 3.0, 0], [0.6, 2.95, 0], 0.012, IRON, 0.4);
  m.pop();
  lanternBody(m, x + 0.55, 2.6, z, lit, 0.08, 1.2);
  if (lit) d.lamps.push({ pos: m.xf(x + 0.55, 2.68, z), color: 0xffa040, radius, flicker: 0.12 });
}

export function wagon(m: MeshBuilder, x: number, z: number, yaw: number, covered = false, y = 0): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  const wheel = (wx: number, wz: number, r: number) => {
    m.push().translate(wx, r, wz).rotate(0, 0, Math.PI / 2);
    m.cyl(0, -0.05, 0.05, 0, r, r, 10, shade(WOOD.dark, 0.9), 0);
    m.cyl(0, -0.09, 0.09, 0, 0.12, 0.12, 6, IRON, 0.4);
    m.pop();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      m.rod([wx + 0.06 * Math.sign(wx), r + Math.cos(a) * r * 0.9, wz + Math.sin(a) * r * 0.9], [wx + 0.06 * Math.sign(wx), r - Math.cos(a) * r * 0.9, wz - Math.sin(a) * r * 0.9], 0.03, 0.03, 3, WOOD.tan, 0);
    }
  };
  wheel(-0.85, 1.1, 0.5);
  wheel(0.85, 1.1, 0.5);
  wheel(-0.85, -1.1, 0.62);
  wheel(0.85, -1.1, 0.62);
  m.box(0, 0.95, 0, 1.5, 0.14, 3.3, WOOD.raw, 0);
  for (const sx of [-1, 1]) m.box(sx * 0.75, 1.3, 0, 0.07, 0.6, 3.3, shade(WOOD.raw, 0.88), 0);
  m.box(0, 1.3, -1.65, 1.5, 0.6, 0.07, shade(WOOD.raw, 0.8), 0);
  m.box(0, 1.3, 1.65, 1.5, 0.6, 0.07, shade(WOOD.raw, 0.8), 0);
  m.box(0, 1.75, 1.45, 1.4, 0.08, 0.45, WOOD.dark, 0); // seat
  m.rod([0, 0.8, 1.6], [0, 0.45, 3.9], 0.05, 0.04, 4, WOOD.grey, 0); // tongue
  if (covered) {
    const rows: { p: [number, number, number]; col?: Col }[][] = [];
    for (let k = 0; k <= 4; k++) {
      const zz = -1.6 + k * 0.75;
      const row: { p: [number, number, number]; col?: Col }[] = [];
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI;
        row.push({ p: [Math.cos(a) * 0.85, 1.55 + Math.sin(a) * 1.15, zz], col: shade(0xd8ccb0, 0.86 + ((k + i) % 2) * 0.12) });
      }
      rows.push(row);
    }
    m.grid(rows, false, true);
  } else {
    crate(m, 0.2, -0.6, 1.02, 0.6, 0.3);
    barrel(m, -0.3, 0.4, 1.02);
  }
  m.pop();
}

export function fence(m: MeshBuilder, x0: number, z0: number, x1: number, z1: number, ground: (x: number, z: number) => number, baseY: number, col: Col = WOOD.grey): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(len / 2.4));
  let prev: [number, number, number] | null = null;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const z = z0 + ((z1 - z0) * i) / n;
    const y = ground(x, z) - baseY;
    m.box(x, y + 0.55, z, 0.12, 1.3, 0.12, shade(col, 0.8 + (i % 3) * 0.1), 0);
    if (prev) {
      m.rod([prev[0], prev[1] + 1.0, prev[2]], [x, y + 1.0, z], 0.045, 0.045, 4, col, 0);
      m.rod([prev[0], prev[1] + 0.52, prev[2]], [x, y + 0.55, z], 0.045, 0.045, 4, shade(col, 0.88), 0);
    }
    prev = [x, y, z];
  }
}

/** `yaw` turns the lettered side (local +z); the name is on the back as well. */
export function waterTower(d: Dresser, x: number, z: number, yaw = 0.3): void {
  d.place(x, z, yaw, (m) => {
    const H = 7.5;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      m.rod([sx * 1.9, -0.3, sz * 1.9], [sx * 1.35, H, sz * 1.35], 0.14, 0.12, 4, WOOD.dark, 0);
    }
    for (let k = 0; k < 2; k++) {
      const y0 = 0.6 + k * 3.3;
      const y1 = y0 + 3.0;
      const r0 = 1.9 - (0.55 * y0) / H;
      const r1 = 1.9 - (0.55 * y1) / H;
      m.rod([-r0, y0, -r0], [r1, y1, -r1], 0.05, 0.05, 4, WOOD.grey, 0);
      m.rod([r0, y0, -r0], [r1, y1, r1], 0.05, 0.05, 4, WOOD.grey, 0);
      m.rod([r0, y0, r0], [-r1, y1, r1], 0.05, 0.05, 4, WOOD.grey, 0);
      m.rod([-r0, y0, r0], [-r1, y1, -r1], 0.05, 0.05, 4, WOOD.grey, 0);
    }
    m.box(0, H + 0.1, 0, 3.4, 0.2, 3.4, WOOD.dark, 0);
    // the tank: staves and hoops
    const rng = new Rng(7);
    const N = 12;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1) / N) * Math.PI * 2;
      const c = shade(WOOD.raw, 0.78 + rng.next() * 0.32);
      const R = 1.75;
      const i0 = m.vert(Math.cos(a0) * R, H + 0.2, Math.sin(a0) * R, shade(c, 0.8), 0);
      const i1 = m.vert(Math.cos(a1) * R, H + 0.2, Math.sin(a1) * R, shade(c, 0.8), 0);
      const i2 = m.vert(Math.cos(a1) * R, H + 3.3, Math.sin(a1) * R, c, 0);
      const i3 = m.vert(Math.cos(a0) * R, H + 3.3, Math.sin(a0) * R, c, 0);
      m.tri(i0, i2, i1);
      m.tri(i0, i3, i2);
    }
    m.cyl(0, H + 0.9, H + 1.0, 0, 1.79, 1.79, 12, IRON, 0.5);
    m.cyl(0, H + 2.4, H + 2.5, 0, 1.79, 1.79, 12, IRON, 0.5);
    m.cyl(0, H + 3.3, H + 4.5, 0, 1.95, 0.1, 12, SHINGLE, 0);
    m.rod([1.2, H + 1.2, 0.9], [2.6, H - 0.6, 1.9], 0.07, 0.06, 4, IRON, 0.4); // spout
    // the name, lettered big on a board bolted across the staves, both ways the road runs
    for (const s of [1, -1]) {
      m.push().rotate(0, s > 0 ? 0 : Math.PI, 0);
      m.box(0, H + 1.72, 1.74, 3.5, 1.16, 0.08, 0x3a2418, 0);
      d.sign(m, 'Brasscap', 0, H + 1.72, 1.79, 3.4, 1.06, { bg: '#7a2a1c', ink: '#f3e2b5', border: '#e9d3a0' });
      m.pop();
    }
  });
  const y = d.ground.heightAt(x, z);
  // solid where the timber is: four legs (in two lengths, as they lean in) and the tank. One box
  // round the lot stopped a walker in the open space between the legs.
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    for (const [r, y0, len] of [[1.76, -0.3, 4.1], [1.48, 3.8, 3.8]] as const) {
      d.post(x + sx * r * c + sz * r * s, y + y0, z - sx * r * s + sz * r * c, 0.2, len);
    }
  }
  d.post(x, y + 7.5, z, 1.85, 4.6);
}

export function windmill(d: Dresser, x: number, z: number): void {
  d.place(x, z, 1.1, (m) => {
    const H = 9;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      m.rod([sx * 1.4, -0.3, sz * 1.4], [sx * 0.25, H, sz * 0.25], 0.09, 0.07, 4, WOOD.grey, 0);
    for (let k = 0; k < 3; k++) {
      const y0 = 0.4 + k * 2.8;
      const y1 = y0 + 2.6;
      const r0 = 1.4 - (1.15 * y0) / H;
      const r1 = 1.4 - (1.15 * y1) / H;
      m.rod([-r0, y0, -r0], [r1, y1, -r1], 0.035, 0.035, 3, WOOD.grey, 0);
      m.rod([r0, y0, r0], [-r1, y1, r1], 0.035, 0.035, 3, WOOD.grey, 0);
      m.rod([r0, y0, -r0], [r1, y1, r1], 0.035, 0.035, 3, WOOD.grey, 0);
      m.rod([-r0, y0, r0], [-r1, y1, -r1], 0.035, 0.035, 3, WOOD.grey, 0);
    }
    // the wheel (static; the spinning one is an actor later if wanted)
    m.push().translate(0, H + 0.2, 0.5);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      m.push().rotate(0, 0, a);
      m.push().translate(0, 1.0, 0).rotate(0, 0.45, 0);
      m.box(0, 0, 0, 0.34, 1.3, 0.02, i % 2 ? TIN_ROOF : shade(TIN_ROOF, 0.8), 0.5);
      m.pop();
      m.pop();
    }
    m.cyl(0, -0.2, 0.2, 0, 0.12, 0.12, 6, IRON, 0.4);
    m.pop();
    // tail vane
    m.rod([0, H + 0.2, 0.3], [0, H + 0.2, -1.8], 0.03, 0.03, 3, IRON, 0.4);
    m.poly(
      [
        [0, H - 0.3, -1.4],
        [0, H + 0.7, -1.4],
        [0, H + 0.5, -2.5],
        [0, H - 0.1, -2.5],
      ],
      0x8c3a2a,
      0.3,
      0,
      true,
    );
  });
  d.post(x, d.ground.heightAt(x, z), z, 0.9, 6);
}

export function well(m: MeshBuilder, x: number, z: number): void {
  m.push().translate(x, 0, z);
  const N = 8;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.2;
    m.push().rotate(0, a, 0);
    m.box(0, 0.4, 0.95, 0.78, 0.9, 0.28, i % 2 ? 0x8a7a6a : 0x75675a, 0);
    m.pop();
  }
  m.box(-1.0, 1.4, 0, 0.14, 2.6, 0.14, WOOD.dark, 0);
  m.box(1.0, 1.4, 0, 0.14, 2.6, 0.14, WOOD.dark, 0);
  m.rod([-1.05, 2.2, 0], [1.05, 2.2, 0], 0.08, 0.08, 5, WOOD.raw, 0);
  m.taper(0, 2.95, 0, 2.6, 0.7, 1.7, 0.92, 0.05, SHINGLE, 0);
  m.rod([0.2, 2.2, 0], [0.2, 1.1, 0], 0.015, 0.015, 3, 0xb89b68, 0);
  m.box(0.2, 0.98, 0, 0.26, 0.28, 0.26, WOOD.raw, 0);
  m.pop();
}

export function tent(m: MeshBuilder, x: number, z: number, yaw: number, col: Col = 0xcfc3a4, y = 0): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  const L = 3.2;
  const W = 1.5;
  const H = 1.9;
  m.grid(
    [
      [
        { p: [-W, 0, -L / 2], col: shade(col, 0.78) },
        { p: [-W, 0, L / 2], col: shade(col, 0.78) },
      ],
      [
        { p: [0, H, -L / 2], col },
        { p: [0, H, L / 2], col },
      ],
      [
        { p: [W, 0, -L / 2], col: shade(col, 0.86) },
        { p: [W, 0, L / 2], col: shade(col, 0.86) },
      ],
    ],
    false,
    true,
  );
  m.poly(
    [
      [-W, 0, -L / 2],
      [0, H, -L / 2],
      [W, 0, -L / 2],
    ],
    shade(col, 0.7),
    0,
    0,
    true,
  );
  m.rod([0, 0, L / 2], [0, H + 0.15, L / 2], 0.04, 0.04, 4, WOOD.dark, 0);
  m.rod([0, 0, -L / 2], [0, H + 0.15, -L / 2], 0.04, 0.04, 4, WOOD.dark, 0);
  m.pop();
}

export function campfire(d: Dresser, m: MeshBuilder, x: number, z: number, y = 0): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    m.blob(x + Math.cos(a) * 0.5, y + 0.08, z + Math.sin(a) * 0.5, 0.17, 0.12, 0.15, 5, 2, i % 2 ? 0x6a5a50 : 0x574a42, 0);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    m.rod([x - Math.cos(a) * 0.4, y + 0.1, z - Math.sin(a) * 0.4], [x + Math.cos(a) * 0.4, y + 0.2, z + Math.sin(a) * 0.4], 0.07, 0.06, 4, 0x2c211b, 0);
  }
  m.blob(x, y + 0.18, z, 0.2, 0.1, 0.2, 5, 2, [7, 2.6, 0.5], 0);
  d.lamps.push({ pos: m.xf(x, y + 0.7, z), color: 0xff7a2a, radius: 12, flicker: 0.3 });
  d.fires.push(m.xf(x, y + 0.2, z));
}

export function telegraphPole(m: MeshBuilder, x: number, z: number, yaw: number, y = 0): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.rod([0, -0.4, 0], [0, 7.2, 0], 0.13, 0.09, 5, WOOD.dark, 0);
  m.box(0, 6.6, 0, 1.9, 0.12, 0.12, WOOD.dark, 0);
  m.box(0, 6.0, 0, 1.4, 0.1, 0.1, WOOD.dark, 0);
  for (const sx of [-0.8, -0.3, 0.3, 0.8]) m.cyl(sx, 6.66, 6.82, 0, 0.04, 0.03, 4, 0x8fb0a4, 0.8);
  m.pop();
}

export function graveMarker(m: MeshBuilder, x: number, z: number, yaw: number, kind: number, y = 0): void {
  m.push().translate(x, y, z).rotate(0.06 * ((kind % 3) - 1), yaw, 0.08 * ((kind % 5) - 2));
  if (kind % 3 === 0) {
    m.box(0, 0.55, 0, 0.1, 1.2, 0.07, WOOD.grey, 0);
    m.box(0, 0.8, 0, 0.6, 0.1, 0.07, WOOD.grey, 0);
  } else if (kind % 3 === 1) {
    m.taper(0, 0.4, 0, 0.55, 0.9, 0.14, 0.8, 1, 0x8f8a84, 0);
    m.blob(0, 0.86, 0, 0.22, 0.14, 0.07, 6, 2, 0x8f8a84, 0);
  } else {
    m.box(0, 0.35, 0, 0.5, 0.7, 0.09, shade(WOOD.grey, 0.8), 0);
  }
  m.pop();
  // the mound
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.blob(0, 0.02, 1.0, 0.45, 0.16, 0.95, 6, 2, 0x8a5a3c, 0);
  m.pop();
}

export { mixCol, THREE };
