// The carpentry of the frontier: false-front buildings and everything that
// stands around them. All of it is modelled into the Dresser's cell meshes.
//
// Local frame of a building: origin on the ground at the middle of the front
// wall, front facing +z, the body running back along -z.
import * as THREE from 'three';
import { MeshBuilder, mixCol, shade, type Col } from '../../chars/build';
import { Rng } from '../../core/noise';
import type { Dresser } from '../dress';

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
const GLASS_LIT: Col = [3.4, 2.0, 0.75];
const GLASS_DIM: Col = [1.5, 0.85, 0.34];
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

function windowAt(m: MeshBuilder, x: number, y: number, z: number, w: number, h: number, trim: Col, glass: Col, glassGloss: number): void {
  m.box(x, y, z + 0.03, w + 0.22, h + 0.22, 0.07, trim, 0);
  m.box(x, y, z + 0.06, w, h, 0.04, glass, glassGloss);
  m.box(x, y, z + 0.085, 0.05, h, 0.02, trim, 0);
  m.box(x, y, z + 0.085, w, 0.05, 0.02, trim, 0);
  m.box(x, y - h / 2 - 0.14, z + 0.1, w + 0.34, 0.07, 0.16, trim, 0); // sill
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
  m.box(x, y + 0.2, z, 0.02, 0.3, 0.02, IRON, 0.3);
  m.box(x, y + 0.05, z, 0.2, 0.03, 0.2, IRON, 0.4);
  m.box(x, y - 0.24, z, 0.18, 0.03, 0.18, IRON, 0.4);
  m.box(x, y - 0.1, z, 0.13, 0.25, 0.13, lit ? [6.5, 3.4, 1.0] : 0x3a3a32, 0);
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
  const trim = s.trim;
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
      boards(m, -w / 2, w / 2, fl, top, 0, s.wall, rng, 0.42, frontTop);
      if (s.front) {
        // the false front has a back, and a cornice to finish it
        m.push().translate(0, 0, -0.16).rotate(0, Math.PI, 0);
        boards(m, -w / 2, w / 2, h - 0.2, top, 0, shade(s.wall, 0.7), rng, 0.6, frontTop);
        m.pop();
        if (!frontTop || s.frontStyle === 'stepped') {
          m.box(0, top + 0.09, 0.06, w + 0.36, 0.18, 0.42, trim, 0);
          m.box(0, top - 0.14, 0.1, w + 0.2, 0.1, 0.3, shade(trim, 0.8), 0);
          if (s.frontStyle === 'stepped') m.box(0, top + 0.79, 0.06, w * 0.48 + 0.3, 0.18, 0.42, trim, 0);
        }
      }
      // corner boards
      m.box(-w / 2, (fl + h) / 2, 0.02, 0.2, h - fl, 0.12, trim, 0);
      m.box(w / 2, (fl + h) / 2, 0.02, 0.2, h - fl, 0.12, trim, 0);
      // sides and back
      const ridge = h + w * 0.2;
      m.push().translate(-w / 2, 0, -dep / 2).rotate(0, -Math.PI / 2, 0);
      boards(m, -dep / 2, dep / 2, fl, h, 0, shade(s.wall, 0.9), rng, 0.5);
      m.pop();
      m.push().translate(w / 2, 0, -dep / 2).rotate(0, Math.PI / 2, 0);
      boards(m, -dep / 2, dep / 2, fl, h, 0, shade(s.wall, 0.9), rng, 0.5);
      m.pop();
      m.push().translate(0, 0, -dep).rotate(0, Math.PI, 0);
      boards(m, -w / 2, w / 2, fl, h, 0, shade(s.wall, 0.82), rng, 0.5, (px) => h + (1 - Math.abs(px) / (w / 2)) * (ridge - h));
      m.pop();
      if (!s.front) {
        // an honest gable on the street
        boards(m, -w / 2, w / 2, h - 0.01, h, 0.001, s.wall, rng, 0.42, (px) => h + (1 - Math.abs(px) / (w / 2)) * (ridge - h));
      }

      // ---- roof: two slopes with a little overhang, in courses
      const ov = 0.35;
      const courses = 4;
      for (const sx of [-1, 1]) {
        for (let c = 0; c < courses; c++) {
          const u0 = c / courses;
          const u1 = (c + 1) / courses;
          const xa = sx * (w / 2 + ov) * (1 - u0);
          const xb = sx * (w / 2 + ov) * (1 - u1);
          const ya = h - 0.1 + (ridge - h + 0.1) * u0 - (c === 0 ? 0.12 : 0);
          const yb = h - 0.1 + (ridge - h + 0.1) * u1;
          const col = shade(roofCol, 0.82 + rng.next() * 0.3);
          const z0 = s.front ? -0.16 : ov;
          const z1 = -dep - ov;
          const i0 = m.vert(xa, ya, z0, col, roofCol === TIN_ROOF ? 0.5 : 0);
          const i1 = m.vert(xb, yb + 0.04, z0, col, roofCol === TIN_ROOF ? 0.5 : 0);
          const i2 = m.vert(xb, yb + 0.04, z1, shade(col, 0.9), roofCol === TIN_ROOF ? 0.5 : 0);
          const i3 = m.vert(xa, ya, z1, shade(col, 0.9), roofCol === TIN_ROOF ? 0.5 : 0);
          if (sx > 0) {
            m.tri(i0, i2, i1);
            m.tri(i0, i3, i2);
          } else {
            m.tri(i0, i1, i2);
            m.tri(i0, i2, i3);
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
      doorAt(m, doorKind, 0, 0, trim, s.wall, fl);
      const doorHalf = doorKind === 'none' ? 0 : doorKind === 'barn' ? 1.7 : doorKind === 'double' ? 1.15 : doorKind === 'batwing' ? 0.95 : 0.75;
      const nw = s.windows ?? 2;
      const span = w / 2 - doorHalf - 0.35;
      const perSide = Math.ceil(nw / 2);
      const glassFor = () => (lit === 2 || (lit === 1 && rng.chance(0.6)) ? (rng.chance(0.5) ? GLASS_LIT : GLASS_DIM) : GLASS_DARK);
      for (let i = 0; i < nw; i++) {
        const side = i % 2 ? 1 : -1;
        const k = Math.floor(i / 2);
        const cx = side * (doorHalf + 0.35 + (span * (k + 0.5)) / perSide);
        const ww = Math.min(1.5, (span / perSide) * 0.62);
        const g = glassFor();
        windowAt(m, cx, fl + 1.5, 0, ww, 1.35, trim, g, g === GLASS_DARK ? 0.8 : 0);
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
          doorAt(m, 'single', 0, 0, trim, s.wall, py + fl + 0.2);
        } else {
          // shed roof in three courses
          const y1 = py + fl + 0.75;
          const y0 = py + fl + 0.12;
          for (let c = 0; c < 3; c++) {
            const u0 = c / 3;
            const u1 = (c + 1) / 3;
            const col = shade(roofCol, 0.85 + rng.next() * 0.28);
            const za = (deck + 0.3) * (1 - u0);
            const zb = (deck + 0.3) * (1 - u1);
            const ya = y0 + (y1 - y0) * u0;
            const yb = y0 + (y1 - y0) * u1 + 0.03;
            const i0 = m.vert(-w / 2 - 0.3, ya, za, col, 0);
            const i1 = m.vert(w / 2 + 0.3, ya, za, col, 0);
            const i2 = m.vert(w / 2 + 0.3, yb, zb, shade(col, 0.92), 0);
            const i3 = m.vert(-w / 2 - 0.3, yb, zb, shade(col, 0.92), 0);
            m.tri(i0, i1, i2);
            m.tri(i0, i2, i3);
            m.tri(i0, i2, i1);
            m.tri(i0, i3, i2);
          }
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
  m.box(x, 1.6, z, 0.14, 3.2, 0.14, WOOD.dark, 0);
  m.box(x + 0.3, 3.1, z, 0.7, 0.08, 0.08, WOOD.dark, 0);
  lantern(d, m, x + 0.55, 2.78, z, lit, radius);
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
