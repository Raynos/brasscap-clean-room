// Ways across and things on the skyline: the bridges, the telegraph line, the
// trail heads, the vistas. Everything here stands on the mesa tops (y ~250 and
// up) and is surveyed against the baked ground at build time.
import * as THREE from 'three';
import type { MeshBuilder } from '../../chars/build';
import { shade, type Col } from '../../chars/build';
import { hash1 } from '../../core/noise';
import type { Dresser } from '../dress';
import type { KeepOut } from '../scatter';
import { WOOD, barrel, crate, hitchingPost, trough } from '../props/town';

type V3 = [number, number, number];
interface Frame {
  x: number;
  z: number;
  yaw: number;
}

const IRON: Col = 0x2f2c2a;
const PLANK: Col = 0x8a6a48;
const TIMBER: Col = 0x5a4130;
const TIMBER_LT: Col = 0x74563c;
const STONE: Col = 0x8e6f5c;
const STONE_DK: Col = 0x6e5446;
const ROPE: Col = 0x9a8460;
const CABLE: Col = 0x3a3431;
const BRASS: Col = 0xc9973a;
const FLAME: Col = [6.5, 3.4, 1.0];

/** World (x, z) of a point in a frame's local space (x right, z forward). */
function loc(f: Frame, lx: number, lz: number): [number, number] {
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
}

/** Frame at (ax, az) looking toward (bx, bz). */
function facing(ax: number, az: number, bx: number, bz: number): Frame {
  return { x: ax, z: az, yaw: Math.atan2(bx - ax, bz - az) };
}

/** A squared timber from a to b (w across, h up), in the builder's current frame. */
function beam(m: MeshBuilder, a: V3, b: V3, w: number, h: number, col: Col, gloss = 0): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  m.push()
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    .rotate(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
  m.box(0, 0, 0, w, h, len, col, gloss);
  m.pop();
}

/** A rope or wire through points (one rod per piece). */
function line(m: MeshBuilder, pts: V3[], r: number, col: Col, sides = 3, gloss = 0): void {
  for (let i = 0; i < pts.length - 1; i++) m.rod(pts[i]!, pts[i + 1]!, r, r, sides, col, gloss);
}

/** Points along a hanging span from a to b that sags `sag` below the chord at mid-span. */
function sagPts(a: V3, b: V3, sag: number, n: number): V3[] {
  const out: V3[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  return out;
}

const _sc = new THREE.Vector3();
const _sh = new THREE.Vector3();
const _sq = new THREE.Quaternion();
const _se = new THREE.Euler();
/**
 * A solid slab whose top runs from world point a to world point b (a ramp, a
 * cambered or sagging deck piece): `hw` half the width, `th` thick, `over`
 * extra length at each end so neighbours overlap.
 */
function slab(d: Dresser, a: V3, b: V3, hw: number, th: number, over = 0.06): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const run = Math.hypot(dx, dz);
  const len = Math.hypot(run, dy);
  if (len < 1e-4) return;
  _sq.setFromEuler(_se.set(-Math.atan2(dy, run), Math.atan2(dx, dz), 0, 'YXZ'));
  // the centre sits half a thickness down the slab's own normal
  _sc.set(0, -th / 2, 0).applyQuaternion(_sq);
  _sc.x += (a[0] + b[0]) / 2;
  _sc.y += (a[1] + b[1]) / 2;
  _sc.z += (a[2] + b[2]) / 2;
  _sh.set(hw, th / 2, len / 2 + over);
  d.physics.addBox(_sc, _sh, _sq);
}

/** A hanging lantern (glass, cap, bail) with its light; `lit` false for a cold one. */
function lantern(d: Dresser, m: MeshBuilder, x: number, y: number, z: number, lit = true, radius = 11): void {
  m.box(x, y + 0.22, z, 0.02, 0.3, 0.02, IRON, 0.3);
  m.box(x, y + 0.06, z, 0.22, 0.04, 0.22, IRON, 0.4);
  m.taper(x, y + 0.12, z, 0.2, 0.08, 0.2, 0.4, 0.4, IRON, 0.4);
  m.box(x, y - 0.24, z, 0.2, 0.04, 0.2, IRON, 0.4);
  m.box(x, y - 0.09, z, 0.14, 0.26, 0.14, lit ? FLAME : 0x3a3a32, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * 0.085, y - 0.09, z + sz * 0.085, 0.025, 0.3, 0.025, IRON, 0.3);
  if (lit) d.lamps.push({ pos: m.xf(x, y - 0.1, z), color: 0xffa040, radius, flicker: 0.12 });
}

/** A rough-dressed stone block (slightly tapered so courses read). */
function block(m: MeshBuilder, x: number, y: number, z: number, w: number, h: number, dd: number, seed: number): void {
  const v = 0.8 + 0.34 * hash1(seed);
  m.taper(x, y, z, w, h, dd, 0.94, 0.94, shade(seed % 2 ? STONE : STONE_DK, v), 0);
}

/** A board on two legs facing local +z, lettered both sides. */
function signBoard(d: Dresser, m: MeshBuilder, text: string, sub: string | undefined, w: number, h: number, y: number, style: { bg?: string; ink?: string; border?: string } = {}, back = true): void {
  for (const sx of [-1, 1]) m.box((sx * (w + 0.1)) / 2, (y + h / 2 + 0.15) / 2, 0, 0.13, y + h / 2 + 0.15, 0.13, shade(WOOD.dark, 0.9 + 0.1 * sx), 0);
  m.box(0, y, -0.02, w + 0.1, h + 0.1, 0.05, shade(WOOD.dark, 0.8), 0);
  m.taper(0, y + h / 2 + 0.1, -0.02, w + 0.3, 0.08, 0.22, 0.85, 1, WOOD.dark, 0);
  d.sign(m, text, 0, y, 0.012, w, h, { ...style, sub });
  if (back) {
    m.push().translate(0, 0, -0.04).rotate(0, Math.PI, 0);
    d.sign(m, text, 0, y, 0.012, w, h, { ...style, sub });
    m.pop();
  }
}

// ====================================================================== Coach Bridge

/** The stage road over Stagecoach Draw: a stiffened timber suspension bridge, rim to rim. */
function coachBridge(d: Dresser, keep: KeepOut[]): void {
  const g = d.ground;
  // surveyed across the narrowest sound rock: NE lip at z ~1.5, SW lip at z ~55.5
  const f: Frame = { x: 139, z: 133, yaw: -Math.PI / 4 };
  const gAt = (lx: number, lz: number) => {
    const [wx, wz] = loc(f, lx, lz);
    return g.heightAt(wx, wz);
  };
  const wAt = (lx: number, y: number, lz: number): V3 => {
    const [wx, wz] = loc(f, lx, lz);
    return [wx, y, wz];
  };
  const ZN = -3.5;
  const ZS = 59.5;
  const HW = 2.25; // half the road
  // the highest ground under the road between two stations
  const maxG = (z0: number, z1: number) => {
    let mx = -1e9;
    for (let z = z0; z <= z1 + 1e-6; z += 0.25) for (let x = -HW - 0.5; x <= HW + 0.51; x += 0.25) mx = Math.max(mx, gAt(x, z));
    return mx;
  };
  // each end clears every bit of rock it lies on (the NE rim falls 0.6 m across the road)
  const yN = maxG(ZN - 0.4, 1.2) + 0.04;
  const yS = maxG(55, ZS + 0.4) + 0.04;
  const Y0 = yN; // the place's base height: everything below is relative to it
  const CAMBER = 0.3;
  const deck = (z: number) => {
    const t = Math.max(0, Math.min(1, (z - ZN) / (ZS - ZN)));
    return yN + (yS - yN) * t + 4 * CAMBER * t * (1 - t) - Y0;
  };
  // the town-side approach: a planked ramp on stone, from the high side of the rim down to the road
  const RAMP_N = 8;
  const yToe = maxG(ZN - RAMP_N - 0.6, ZN - RAMP_N + 0.6) + 0.04 - Y0;
  const ramp: [number, number][] = []; // [z, y] from the deck end outward
  for (let k = 0; k <= RAMP_N; k++) {
    const z = ZN - k;
    const lin = (yToe * k) / RAMP_N;
    ramp.push([z, k === 0 ? 0 : Math.max(lin, maxG(z - 0.6, z + 0.6) + 0.04 - Y0)]);
  }
  ramp.push([ZN - RAMP_N - 3.4, yToe - 0.7]); // the toe dives into the sand
  // the far side is level rock: a short apron let into it
  const apron: [number, number][] = [
    [ZS, deck(ZS)],
    [ZS + 2.4, deck(ZS) - 0.34],
  ];
  /** Planks across the road from station a to station b, pitched to the grade. */
  const plankRun = (m: MeshBuilder, a: [number, number], b: [number, number], seed: number) => {
    const dz = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dz, dy);
    const n = Math.max(1, Math.round(len / 0.31));
    m.push().translate(0, a[1], a[0]).rotate(-Math.atan2(dy, Math.abs(dz)), dz < 0 ? Math.PI : 0, 0);
    for (let k = 0; k < n; k++) {
      const h = hash1(k * 7.31 + seed * 13.7);
      const c = h > 0.92 ? shade(0xb08a5a, 0.9 + 0.2 * hash1(k + seed)) : shade(PLANK, 0.7 + 0.34 * h);
      m.box((hash1(k * 3.3 + seed) - 0.5) * 0.12, -0.05, (k + 0.5) * (len / n), 5.05 + (hash1(k * 1.7 + seed) - 0.5) * 0.2, 0.1, len / n - 0.025, c, 0);
    }
    for (const sx of [-1, 1]) m.box(sx * 0.95, 0.025, len / 2, 0.62, 0.05, len - 0.04, shade(0x6e5038, 0.78 + 0.3 * hash1(seed * 5.1 + sx)), 0);
    for (const sx of [-1, 1]) m.box(sx * (HW + 0.13), 0.13, len / 2, 0.24, 0.24, len - 0.03, shade(TIMBER, 0.85 + 0.25 * hash1(seed * 2.1 + sx)), 0);
    m.pop();
  };
  const TX = 2.75; // truss planes
  const CX = 3.08; // cables and hangers
  const T0 = -0.8;
  const T1 = 56.4;
  const NP = 18;
  const PL = (T1 - T0) / NP;
  const BOT = -0.42; // bottom chord centre below the deck top
  const TOP = 1.78; // top chord centre above it
  const TWN = -2.0; // tower stations
  const TWS = 57.6;
  const TH = 13.5; // tower height above the deck
  // back-stay deadmen [z, x]: the far pair is splayed wide of the graveyard lanes that meet at the bridge end
  const DEAD_N: [number, number] = [-14, 4.4];
  const DEAD_S: [number, number] = [67.5, 5.4];
  const TOLL_X = 5.0; // the toll house front wall, right of the ramp
  const TOLL_Z = -9.5;
  const FR_X = 6.6; // freight pile
  const FR_Z = -13.4;

  // where the rock gives out under a line of constant lx, walking from z0 by dir
  const lipZ = (lx: number, z0: number, dir: number, below: number) => {
    for (let z = z0; Math.abs(z - z0) < 12; z += dir * 0.1) if (gAt(lx, z) < deck(z) + Y0 - below) return z;
    return z0 + dir * 12;
  };

  d.place(
    f.x,
    f.z,
    f.yaw,
    (m) => {
      // ---------------------------------------------------- the deck: planks across, runners for the wheels
      const nPl = Math.round((ZS - ZN) / 0.31);
      for (let k = 0; k < nPl; k++) {
        const z = ZN + (k + 0.5) * ((ZS - ZN) / nPl);
        const h = hash1(k * 7.31 + 3);
        const fresh = h > 0.93; // a few new boards
        const c = fresh ? shade(0xb08a5a, 0.9 + 0.2 * hash1(k)) : shade(PLANK, 0.7 + 0.34 * h);
        m.box((hash1(k * 3.3) - 0.5) * 0.12, deck(z) - 0.05, z, 5.05 + (hash1(k * 1.7) - 0.5) * 0.2, 0.1, (ZS - ZN) / nPl - 0.025, c, 0);
      }
      const nR = Math.round((ZS - ZN) / 2.6);
      for (let k = 0; k < nR; k++) {
        const za = ZN + 0.1 + (k * (ZS - ZN - 0.2)) / nR;
        const zb = ZN + 0.1 + ((k + 1) * (ZS - ZN - 0.2)) / nR - 0.04;
        for (const sx of [-1, 1]) {
          const c = shade(0x6e5038, 0.78 + 0.3 * hash1(k * 5.1 + sx));
          beam(m, [sx * 0.95, deck(za) + 0.025, za], [sx * 0.95, deck(zb) + 0.025, zb], 0.62, 0.05, c);
        }
      }
      // kerbs (wheel guards) on blocks
      for (let p = 0; p < Math.ceil((ZS - ZN) / 4); p++) {
        const za = ZN + p * 4;
        const zb = Math.min(ZS, za + 4) - 0.03;
        for (const sx of [-1, 1]) {
          beam(m, [sx * (HW + 0.13), deck(za) + 0.13, za], [sx * (HW + 0.13), deck(zb) + 0.13, zb], 0.24, 0.24, shade(TIMBER, 0.85 + 0.25 * hash1(p * 2.1 + sx)));
          m.box(sx * (HW + 0.13), deck(za + 2) + 0.27, za + 2, 0.05, 0.03, 0.05, IRON, 0.4);
        }
      }
      // ---------------------------------------------------- the approaches
      for (let k = 0; k < ramp.length - 1; k++) plankRun(m, ramp[k]!, ramp[k + 1]!, k + 1);
      plankRun(m, apron[0]!, apron[1]!, 31);
      // sills where the deck lands, strapped down
      for (const [z, y] of [
        [ZN, 0],
        [ZS, deck(ZS)],
      ] as [number, number][]) {
        m.box(0, y - 0.2, z, 2 * CX + 0.9, 0.34, 0.4, shade(TIMBER, 0.8), 0);
        for (const sx of [-1, 1]) m.box(sx * (CX + 0.3), y - 0.02, z, 0.12, 0.04, 0.46, IRON, 0.4);
      }
      // the ramp rides on dressed stone where the rim falls away from under it
      for (let k = 0; k < ramp.length - 1; k++) {
        const [za, ya] = ramp[k]!;
        const [zb, yb] = ramp[k + 1]!;
        const n = Math.max(1, Math.round(Math.abs(zb - za) / 1.0));
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          const z = za + (zb - za) * t;
          const top = ya + (yb - ya) * t - 0.1;
          for (const sx of [-1, 1]) {
            const gy = gAt(sx * (HW + 0.35), z) - Y0;
            if (top - gy < 0.03) continue;
            block(m, sx * (HW + 0.28), (top + gy - 0.4) / 2, z, 0.5, top - gy + 0.4, Math.abs(zb - za) / n - 0.03, k * 17 + i * 3 + sx);
          }
          // bearers under the planks, seen from the low side
          m.box(0, top - 0.09, z, 5.0, 0.16, 0.2, shade(TIMBER, 0.7), 0);
        }
      }
      // stringers under the planks, floor beams at every panel point
      for (let p = 0; p < NP; p++) {
        const za = T0 + p * PL;
        const zb = za + PL;
        for (const sx of [-1.8, -0.9, 0, 0.9, 1.8]) beam(m, [sx, deck(za) - 0.22, za], [sx, deck(zb) - 0.22, zb], 0.2, 0.24, shade(TIMBER, 0.75 + 0.2 * hash1(p + sx * 3)));
      }
      for (let p = 0; p <= NP; p++) {
        const z = T0 + p * PL;
        m.box(0, deck(z) + BOT, z, 2 * CX + 0.5, 0.36, 0.32, shade(TIMBER, 0.85 + 0.2 * hash1(p * 1.9)), 0);
      }
      // lateral X bracing under the floor, seen from the draw
      for (let p = 0; p < NP; p++) {
        const za = T0 + p * PL;
        const zb = za + PL;
        m.rod([-TX, deck(za) + BOT - 0.2, za], [TX, deck(zb) + BOT - 0.2, zb], 0.035, 0.035, 3, IRON, 0.3);
        m.rod([TX, deck(za) + BOT - 0.2, za], [-TX, deck(zb) + BOT - 0.2, zb], 0.035, 0.035, 3, IRON, 0.3);
      }

      // ---------------------------------------------------- Howe trusses, one each side
      for (const sx of [-1, 1]) {
        const x = sx * TX;
        for (let p = 0; p < NP; p++) {
          const za = T0 + p * PL;
          const zb = za + PL;
          const tone = 0.82 + 0.26 * hash1(p * 4.7 + sx);
          beam(m, [x, deck(za) + TOP, za], [x, deck(zb) + TOP, zb], 0.32, 0.3, shade(TIMBER_LT, tone));
          beam(m, [x, deck(za) + BOT, za], [x, deck(zb) + BOT, zb], 0.34, 0.36, shade(TIMBER, tone));
          // a main brace and its counter, both timber
          const up = p < NP / 2;
          const a: V3 = [x, deck(za) + (up ? BOT + 0.18 : TOP - 0.15), za + 0.2];
          const b: V3 = [x, deck(zb) + (up ? TOP - 0.15 : BOT + 0.18), zb - 0.2];
          beam(m, a, b, 0.2, 0.24, shade(TIMBER_LT, tone * 0.95));
          const c: V3 = [x, deck(za) + (up ? TOP - 0.15 : BOT + 0.18), za + 0.2];
          const e: V3 = [x, deck(zb) + (up ? BOT + 0.18 : TOP - 0.15), zb - 0.2];
          beam(m, c, e, 0.14, 0.16, shade(TIMBER, tone * 0.9));
        }
        for (let p = 0; p <= NP; p++) {
          const z = T0 + p * PL;
          const end = p === 0 || p === NP;
          if (end) {
            // heavy end posts
            m.box(x, deck(z) + (TOP + BOT) / 2, z, 0.36, TOP - BOT + 0.3, 0.36, shade(TIMBER, 0.9), 0);
          } else {
            // Howe verticals: paired iron rods with nuts on the chords
            for (const dz of [-0.09, 0.09]) m.rod([x, deck(z) + BOT - 0.24, z + dz], [x, deck(z) + TOP + 0.2, z + dz], 0.028, 0.028, 3, IRON, 0.35);
          }
          // angle blocks and bolt plates at the joints
          m.box(x, deck(z) + TOP, z, 0.38, 0.36, 0.42, shade(TIMBER, 0.7), 0);
          m.box(x, deck(z) + BOT, z, 0.4, 0.42, 0.42, shade(TIMBER, 0.7), 0);
          for (const yy of [TOP + 0.21, BOT - 0.24]) m.box(x, deck(z) + yy, z, 0.42, 0.05, 0.36, IRON, 0.35);
          // knee braces from the floor beam ends, every other panel
          if (!end && p % 2 === 0) beam(m, [sx * (CX + 0.12), deck(z) + BOT + 0.1, z], [x + sx * 0.16, deck(z) + TOP - 0.5, z], 0.13, 0.13, shade(TIMBER, 0.85));
        }
      }

      // ---------------------------------------------------- towers at the rims, cables, hangers, back stays
      const towerTop = (zt: number) => deck(zt) + TH;
      for (const zt of [TWN, TWS]) {
        const ty = towerTop(zt);
        for (const sx of [-1, 1]) {
          const fx = sx * 3.75;
          const gyF = Math.min(gAt(fx, zt - 0.45), gAt(fx, zt + 0.45)) - Y0;
          // a leg of two posts tied with blocks and iron straps
          for (const dz of [-0.32, 0.32]) {
            m.rod([fx, gyF - 0.4, zt + dz], [sx * CX, ty - 0.15, zt + dz * 0.6], 0.2, 0.17, 6, shade(TIMBER, 0.85 + 0.15 * (dz > 0 ? 1 : 0)), 0);
          }
          for (let y = gyF + 1.2; y < ty - 0.8; y += 2.4) {
            const u = (y - gyF) / (ty - gyF);
            const xx = fx + (sx * CX - fx) * u;
            m.box(xx, y, zt, 0.46, 0.3, 0.6, shade(TIMBER, 0.7), 0);
            m.box(xx, y + 0.5, zt, 0.5, 0.08, 0.92, IRON, 0.35);
          }
          // stone footing: three courses stepping in
          for (let c = 0; c < 3; c++) {
            const w = 1.9 - c * 0.3;
            for (const bx of [-1, 1]) for (const bz of [-1, 1]) block(m, fx + (bx * w) / 4, gyF - 0.15 + c * 0.42, zt + (bz * (w + 0.3)) / 4, w / 2 - 0.02, 0.42, (w + 0.3) / 2 - 0.02, 31 + sx * 3 + c * 7 + bx + bz * 2 + zt);
          }
          m.box(fx, gyF + 1.12, zt, 0.9, 0.1, 1.25, IRON, 0.35);
          // the saddle on top, under a shingled cap with a finial
          m.box(sx * CX, ty + 0.05, zt, 0.55, 0.3, 1.0, IRON, 0.4);
          m.cyl(sx * CX, ty + 0.2, ty + 0.36, zt, 0.22, 0.12, 6, IRON, 0.4);
          for (const dx of [-0.3, 0.3]) for (const dz of [-0.5, 0.5]) m.box(sx * CX + dx, ty + 0.5, zt + dz, 0.08, 0.7, 0.08, TIMBER, 0);
          m.box(sx * CX, ty + 0.88, zt, 1.1, 0.08, 1.6, shade(TIMBER, 0.8), 0);
          m.taper(sx * CX, ty + 1.3, zt, 1.3, 0.76, 1.8, 0.08, 0.08, 0x5a4334, 0);
          m.rod([sx * CX, ty + 1.6, zt], [sx * CX, ty + 2.9, zt], 0.035, 0.02, 4, IRON, 0.4);
          m.blob(sx * CX, ty + 1.9, zt, 0.1, 0.1, 0.1, 5, 2, BRASS, 0.7);
          if (sx > 0) {
            // a pennant, snapped out down the draw
            const py = ty + 2.8;
            m.poly(
              [
                [sx * CX, py, zt],
                [sx * CX + 0.5, py - 0.22, zt + 0.75],
                [sx * CX + 0.9, py - 0.2, zt + 1.5],
                [sx * CX + 0.45, py - 0.52, zt + 0.7],
                [sx * CX, py - 0.55, zt],
              ],
              zt < 20 ? 0xa83a2a : 0xc9973a,
              0,
              0,
              true,
            );
          }
        }
        // the portal over the road: two cross beams, knee braces, an X between
        const yLo = deck(zt) + 6.2;
        const yHi = ty - 0.5;
        const xAt = (y: number) => {
          const gyF = Math.min(gAt(3.75, zt - 0.45), gAt(3.75, zt + 0.45)) - Y0;
          const u = (y - gyF) / (ty - gyF);
          return 3.75 + (CX - 3.75) * u;
        };
        for (const y of [yLo, yHi]) beam(m, [-xAt(y) - 0.35, y, zt], [xAt(y) + 0.35, y, zt], 0.34, 0.4, shade(TIMBER_LT, 0.95));
        for (const sx of [-1, 1]) {
          beam(m, [sx * xAt(yLo - 1.4), yLo - 1.4, zt], [sx * (xAt(yLo) - 1.3), yLo - 0.15, zt], 0.16, 0.16, TIMBER);
          beam(m, [sx * xAt(yLo + 0.3), yLo + 0.3, zt], [-sx * xAt(yHi - 0.3), yHi - 0.3, zt], 0.16, 0.18, shade(TIMBER, 0.9));
        }
        // name board on the lower beam, facing whoever comes on
        const outward = zt < 20 ? -1 : 1;
        m.push().translate(0, yLo + 0.85, zt + outward * 0.22).rotate(0, outward < 0 ? Math.PI : 0, 0);
        m.box(0, 0, -0.03, 4.3, 1.05, 0.06, shade(WOOD.dark, 0.8), 0);
        d.sign(m, 'Coach Bridge', 0, 0, 0.01, 4.1, 0.9, { bg: '#2c2420', ink: '#e8c060', border: '#b8893a', sub: zt < 20 ? 'Stagecoach Draw · 1879' : 'Walk your horses' });
        m.pop();
        m.box(0, yLo + 0.85, zt - outward * 0.2, 4.3, 1.05, 0.05, shade(WOOD.dark, 0.7), 0);
        // a lantern under the portal, over the road
        m.box(0, yLo - 0.35, zt, 0.04, 0.5, 0.04, IRON, 0.3);
        lantern(d, m, 0, yLo - 0.85, zt, true, 13);
        // back stays to deadmen in the rock
        const [zd, xd] = zt < 20 ? DEAD_N : DEAD_S;
        for (const sx of [-1, 1]) {
          const gy = gAt(sx * xd, zd) - Y0;
          m.rod([sx * CX, ty + 0.2, zt], [sx * xd, gy + 0.9, zd], 0.07, 0.07, 4, CABLE, 0.45);
          for (const bx of [-1, 1]) for (const bz of [-1, 1]) block(m, sx * xd + bx * 0.36, gy + 0.1, zd + bz * 0.36, 0.7, 0.9, 0.7, 7 + sx + zd + bx * 2 + bz * 5);
          block(m, sx * xd, gy + 0.72, zd, 1.0, 0.36, 1.0, 9 + sx);
          // the anchor eye and a turnbuckle on the stay
          m.box(sx * xd, gy + 0.98, zd, 0.14, 0.26, 0.3, IRON, 0.4);
          const k = 0.12;
          m.rod([sx * xd + (sx * CX - sx * xd) * (k - 0.035), gy + 0.9 + (ty - gy - 0.7) * (k - 0.035), zd + (zt - zd) * (k - 0.035)], [sx * xd + (sx * CX - sx * xd) * (k + 0.035), gy + 0.9 + (ty - gy - 0.7) * (k + 0.035), zd + (zt - zd) * (k + 0.035)], 0.13, 0.13, 5, IRON, 0.4);
        }
      }
      // the main cables: a parabola from saddle to saddle, low point just over the top chord
      const yA = towerTop(TWN) + 0.2;
      const yB = towerTop(TWS) + 0.2;
      const zMid = (TWN + TWS) / 2;
      const yLow = deck(zMid) + TOP + 0.55;
      const sag = (yA + yB) / 2 - yLow;
      const cableY = (z: number) => {
        const t = (z - TWN) / (TWS - TWN);
        return yA + (yB - yA) * t - 4 * sag * t * (1 - t);
      };
      for (const sx of [-1, 1]) {
        const pts: V3[] = [];
        for (let k = 0; k <= 30; k++) {
          const z = TWN + ((TWS - TWN) * k) / 30;
          pts.push([sx * CX, cableY(z), z]);
        }
        line(m, pts, 0.075, CABLE, 5, 0.45);
        // hangers to the floor beam ends, with clamps on the cable
        for (let p = 1; p < NP; p++) {
          const z = T0 + p * PL;
          const yc = cableY(z);
          m.rod([sx * CX, yc, z], [sx * CX, deck(z) + BOT - 0.1, z], 0.025, 0.025, 3, CABLE, 0.4);
          m.box(sx * CX, yc, z, 0.16, 0.16, 0.22, IRON, 0.4);
        }
      }

      // two lanterns out over the drop, on iron standards off the top chords
      for (const [p, sx] of [
        [6, 1],
        [12, -1],
      ] as [number, number][]) {
        const z = T0 + p * PL;
        const y = deck(z) + TOP;
        m.rod([sx * TX, y, z], [sx * TX, y + 1.45, z], 0.035, 0.03, 4, IRON, 0.35);
        m.rod([sx * TX, y + 1.45, z], [sx * (TX - 0.5), y + 1.6, z], 0.025, 0.025, 4, IRON, 0.35);
        m.rod([sx * TX, y + 0.9, z], [sx * (TX - 0.3), y + 1.5, z], 0.018, 0.018, 3, IRON, 0.35);
        lantern(d, m, sx * (TX - 0.5), y + 1.25, z, true, 12);
      }

      // ---------------------------------------------------- abutments: coursed stone to the lip of each rim
      for (const [zIn, dir] of [
        [ZN, 1],
        [ZS, -1],
      ] as [number, number][]) {
        let n = 0;
        for (let ix = -4; ix < 4; ix++) {
          const x = (ix + 0.5) * 0.86;
          const lip = lipZ(x, dir > 0 ? 0 : 54, dir, 1.4) - dir * 0.15;
          const z0 = zIn;
          const len = Math.abs(lip - z0);
          const top = deck(lip) - 0.62;
          const bottom = gAt(x, lip - dir * 0.3) - Y0 - 0.6;
          // the face, course by course down to the rock
          let y = top;
          let c = 0;
          while (y > bottom && c < 9) {
            const h = 0.55 + 0.15 * hash1(n * 3.1 + c);
            block(m, x + (c % 2) * 0.12, y - h / 2, lip - dir * 0.45, 0.84, h - 0.03, 0.9, n * 13 + c);
            y -= h;
            c++;
          }
          // the bed behind, under the deck
          block(m, x, top - 0.3, (z0 + lip) / 2 - dir * 0.4, 0.84, 0.6, Math.max(0.5, len - 0.9), n * 7 + 5);
          n++;
        }
        // wing walls flaring out beside the road
        for (const sx of [-1, 1]) {
          const lip = lipZ(sx * 3.4, dir > 0 ? 0 : 54, dir, 1.4) - dir * 0.2;
          for (let k = 0; k < 4; k++) {
            const z = lip - dir * (0.6 + k * 1.1);
            const gy = gAt(sx * (3.5 + k * 0.25), z) - Y0;
            const top = deck(z) + 0.45 - k * 0.18;
            block(m, sx * (3.5 + k * 0.25), (top + gy - 0.3) / 2, z, 0.7, top - gy + 0.3, 1.05, k * 5 + sx + dir * 3);
          }
        }
      }

      // ---------------------------------------------------- raking struts into the walls under each end
      for (const [pA, pB, dir, z0] of [
        [2, 4, 1, 0],
        [NP - 2, NP - 4, -1, 54],
      ] as [number, number, number, number][]) {
        for (const sx of [-1, 1]) {
          const x = sx * TX;
          for (const [p, below] of [
            [pA, 11],
            [pB, 17],
          ] as [number, number][]) {
            const zt = T0 + p * PL;
            const zw = lipZ(x, z0, dir, below);
            const yw = deck(zw) - below;
            m.rod([x, yw, zw - dir * 0.5], [x, deck(zt) + BOT - 0.15, zt], 0.19, 0.22, 6, shade(TIMBER, 0.8 + 0.1 * sx), 0);
            m.box(x, yw + 0.1, zw - dir * 0.55, 0.6, 0.5, 0.6, STONE_DK, 0);
          }
          // a tie halfway along the long strut, braced to its partner
          const zt = T0 + pB * PL;
          const zw = lipZ(x, z0, dir, 17);
          const yw = deck(zw) - 17;
          const zm = (zt + zw) / 2;
          const ym = (deck(zt) + BOT + yw) / 2;
          if (sx > 0) beam(m, [-TX - 0.3, ym, zm], [TX + 0.3, ym, zm], 0.22, 0.22, TIMBER);
        }
      }

      // ---------------------------------------------------- the toll house on the town side
      m.push().translate(TOLL_X, gAt(TOLL_X + 1.2, TOLL_Z) - Y0, TOLL_Z).rotate(0, -Math.PI / 2, 0);
      // local frame: +z faces the road (west of the booth)
      const bw = 2.6;
      const bd = 2.4;
      const bh = 2.45;
      // stone footing, stepping out of the slope
      for (let i = 0; i < 4; i++) for (const zz of [-0.45, -bd + 0.45]) block(m, -bw / 2 + (i + 0.5) * (bw / 4), 0.0, zz, bw / 4 + 0.06, 0.7, 1.0, i * 5 + zz * 3);
      m.box(0, 0.38, -bd / 2, bw + 0.24, 0.1, bd + 0.24, shade(TIMBER, 0.8), 0);
      // board-and-batten walls, each board its own shade
      const wall = (x0: number, x1: number, z: number, along: 'x' | 'z', seed: number, y0 = 0.43, y1 = bh + 0.43) => {
        const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 0.26));
        for (let i = 0; i < n; i++) {
          const u = x0 + ((x1 - x0) * (i + 0.5)) / n;
          const c = shade(WOOD.grey, 0.74 + 0.3 * hash1(i * 9.1 + seed));
          const w = Math.abs(x1 - x0) / n - 0.015;
          if (along === 'x') m.box(u, (y0 + y1) / 2, z, w, y1 - y0, 0.05, c, 0);
          else m.box(z, (y0 + y1) / 2, u, 0.05, y1 - y0, w, c, 0);
          if (i % 2 === 0) {
            if (along === 'x') m.box(u + w / 2, (y0 + y1) / 2, z + 0.03 * Math.sign(z + 0.01), 0.05, y1 - y0, 0.03, shade(WOOD.dark, 0.9), 0);
            else m.box(z + 0.03 * Math.sign(z), (y0 + y1) / 2, u + w / 2, 0.03, y1 - y0, 0.05, shade(WOOD.dark, 0.9), 0);
          }
        }
      };
      // front: the toll window between two piers of boards
      wall(-bw / 2, -0.62, 0, 'x', 1);
      wall(0.62, bw / 2, 0, 'x', 2);
      wall(-0.62, 0.62, 0, 'x', 3, 0.43, 1.42);
      wall(-0.62, 0.62, 0, 'x', 4, 2.3, bh + 0.43);
      wall(-bw / 2, bw / 2, -bd, 'x', 5);
      wall(-bd, 0, -bw / 2, 'z', 6);
      wall(-bd, -1.5, bw / 2, 'z', 7);
      wall(-0.55, 0, bw / 2, 'z', 8);
      wall(-1.5, -0.55, bw / 2, 'z', 9, 2.5, bh + 0.43);
      for (const sx of [-1, 1]) for (const zz of [0, -bd]) m.box((sx * bw) / 2, bh / 2 + 0.43, zz, 0.14, bh, 0.14, shade(WOOD.dark, 0.95), 0);
      // the keeper's door, ajar, on the bridge side
      m.push().translate(bw / 2 + 0.02, 0.43, -0.58).rotate(0, 0.5, 0);
      m.box(0, 1.03, -0.46, 0.05, 2.04, 0.92, shade(WOOD.red, 0.8), 0);
      for (const yy of [0.35, 1.7]) m.box(0.03, yy, -0.46, 0.02, 0.1, 0.86, IRON, 0.3);
      m.box(0.05, 1.0, -0.82, 0.04, 0.06, 0.06, BRASS, 0.6);
      m.pop();
      m.box(bw / 2 + 0.3, 0.3, -1.0, 0.6, 0.12, 1.1, shade(PLANK, 0.8), 0);
      m.box(bw / 2 + 0.7, 0.12, -1.0, 0.4, 0.12, 1.0, shade(PLANK, 0.7), 0);
      // lit window, frame, mullion, shelf on brackets
      m.box(0, 1.86, -0.06, 1.2, 0.86, 0.02, [2.4, 1.35, 0.5], 0);
      for (const sx of [-1, 1]) m.box(sx * 0.62, 1.86, 0.03, 0.08, 1.0, 0.06, WOOD.dark, 0);
      for (const yy of [1.4, 2.32]) m.box(0, yy, 0.03, 1.34, 0.08, 0.06, WOOD.dark, 0);
      m.box(0, 1.86, 0.02, 0.04, 0.86, 0.04, WOOD.dark, 0);
      m.box(0, 1.4, 0.24, 1.4, 0.06, 0.42, WOOD.raw, 0);
      for (const sx of [-1, 1]) m.rod([sx * 0.55, 1.37, 0.4], [sx * 0.55, 1.0, 0.03], 0.025, 0.025, 4, IRON, 0.3);
      // strong-box, ledger, brass bell on the shelf
      m.box(-0.42, 1.52, 0.24, 0.32, 0.18, 0.24, 0x4a3a2a, 0);
      m.box(-0.42, 1.62, 0.24, 0.33, 0.02, 0.25, BRASS, 0.6);
      m.box(0.2, 1.45, 0.26, 0.3, 0.04, 0.22, 0xd8ccb4, 0);
      m.cyl(0.52, 1.43, 1.53, 0.3, 0.07, 0.03, 6, BRASS, 0.7);
      // hip roof with deep eaves, shingled in courses, and a stovepipe
      const ry = bh + 0.43;
      m.box(0, ry + 0.04, -bd / 2, bw + 0.2, 0.1, bd + 0.2, shade(TIMBER, 0.85), 0);
      for (let c = 0; c < 4; c++) {
        const k0 = 1 - c * 0.24;
        const k1 = 1 - (c + 1) * 0.24;
        m.taper(0, ry + 0.2 + c * 0.25, -bd / 2 + 0.15, (bw + 1.3) * k0, 0.27, (bd + 1.5) * k0, (k1 - 0.03) / k0, (k1 - 0.03) / k0, shade(0x5a4334, 0.82 + 0.12 * (c % 2) + 0.08 * hash1(c)), 0);
      }
      m.cyl(-0.7, ry + 0.3, ry + 1.75, -bd + 0.6, 0.09, 0.09, 6, IRON, 0.3);
      m.taper(-0.7, ry + 1.85, -bd + 0.6, 0.34, 0.14, 0.34, 0.2, 0.2, IRON, 0.3);
      // a lantern on a bracket by the window
      m.box(0.95, ry - 0.22, 0.3, 0.05, 0.05, 0.62, IRON, 0.3);
      m.rod([0.95, ry - 0.6, 0.04], [0.95, ry - 0.24, 0.5], 0.015, 0.015, 3, IRON, 0.3);
      lantern(d, m, 0.95, ry - 0.52, 0.56, true, 10);
      // the keeper's bench and a scatter-gun leaned in the corner
      m.push().translate(-0.75, 0, 0.42);
      m.box(0, 0.45, 0, 1.0, 0.06, 0.36, WOOD.raw, 0);
      for (const sx of [-1, 1]) m.box(sx * 0.42, 0.22, 0, 0.07, 0.44, 0.3, WOOD.dark, 0);
      m.pop();
      m.rod([-1.22, 0.05, 0.3], [-1.26, 1.15, 0.08], 0.022, 0.018, 4, 0x2a2622, 0.5);
      m.box(-1.22, 0.22, 0.27, 0.05, 0.36, 0.1, 0x5a3a24, 0);
      m.pop();
      // the toll board, square to the road for anyone coming from town
      m.push().translate(-4.6, gAt(-4.6, -13) - Y0, -13).rotate(0, Math.PI, 0);
      signBoard(d, m, 'Coach Bridge', 'Toll · Coach 50¢ · Rider 10¢ · Foot 2¢', 2.6, 0.75, 1.9, { bg: '#e8dcc0', ink: '#2c2420', border: '#5a1c16' }, false);
      m.pop();
      // the barrier pole, swung up, on a post with a counterweight
      m.push().translate(-3.5, gAt(-3.5, -6.5) - Y0, -6.5);
      m.box(0, 0.6, 0, 0.26, 1.6, 0.26, WOOD.dark, 0);
      m.box(0, 1.42, 0, 0.32, 0.08, 0.32, IRON, 0.3);
      m.box(0, 1.2, 0.16, 0.34, 0.2, 0.04, IRON, 0.35);
      m.push().translate(0, 1.2, 0.2).rotate(0, 0, 1.22);
      m.box(1.9, 0, 0, 4.6, 0.12, 0.12, 0xd8ccb4, 0);
      for (let k = 0; k < 4; k++) m.box(0.9 + k * 1.1, 0, 0, 0.5, 0.125, 0.125, 0xa83a2a, 0);
      m.box(-0.6, 0, 0, 0.5, 0.4, 0.3, 0x5a5048, 0);
      m.rod([4.1, 0, 0], [3.4, -0.9, 0], 0.012, 0.012, 3, ROPE, 0); // the pull rope, hanging
      m.pop();
      m.pop();
      // freight left for the toll: a crate stack, barrels, a coil of rope
      m.push().translate(FR_X, gAt(FR_X, FR_Z) - Y0, FR_Z);
      crate(m, 0, 0, 0, 0.75, 0.2);
      crate(m, 0.15, 0.1, 0.75, 0.55, -0.3, WOOD.raw);
      crate(m, -0.85, 0.5, 0, 0.6, 0.6, WOOD.raw);
      barrel(m, 1.0, -0.2);
      barrel(m, 1.2, 0.6, 0, WOOD.dark);
      m.cyl(-0.3, 0, 0.16, 1.1, 0.38, 0.32, 8, ROPE, 0);
      m.cyl(-0.3, 0.16, 0.3, 1.1, 0.32, 0.28, 8, shade(ROPE, 0.9), 0);
      m.pop();
      // the far side: a trough and a rail to rest the team before the grade
      m.push().translate(-7.2, gAt(-7.2, 62) - Y0, 62);
      trough(m, 0, 0, Math.PI / 2);
      hitchingPost(m, -1.6, 0.2, Math.PI / 2, 2.6);
      barrel(m, 0.2, -2.0);
      m.pop();
      // a spare wheel leaned on the far footing
      m.push().translate(4.9, gAt(4.9, 58.4) - Y0, 58.4).rotate(-0.25, -0.3, 0);
      m.push().translate(0, 0.55, 0).rotate(Math.PI / 2, 0, 0);
      m.cyl(0, -0.04, 0.04, 0, 0.55, 0.55, 10, shade(WOOD.dark, 0.9), 0);
      m.cyl(0, -0.045, 0.045, 0, 0.42, 0.42, 10, shade(TIMBER_LT, 0.9), 0);
      m.cyl(0, -0.08, 0.08, 0, 0.1, 0.1, 6, IRON, 0.4);
      m.pop();
      m.pop();
    },
    Y0,
  );

  // ------------------------------------------------------------ collision
  // the road: slabs pitched to the camber, the ramp and the apron
  for (let z = ZN; z < ZS - 0.01; z += 2) {
    const zb = Math.min(ZS, z + 2);
    slab(d, wAt(0, deck(z) + Y0, z), wAt(0, deck(zb) + Y0, zb), HW + 0.3, 0.3);
    for (const sx of [-1, 1]) slab(d, wAt(sx * (HW + 0.13), deck(z) + Y0 + 0.26, z), wAt(sx * (HW + 0.13), deck(zb) + Y0 + 0.26, zb), 0.12, 0.3);
  }
  for (const run of [ramp, apron]) {
    for (let k = 0; k < run.length - 1; k++) {
      const [za, ya] = run[k]!;
      const [zb, yb] = run[k + 1]!;
      slab(d, wAt(0, ya + Y0, za), wAt(0, yb + Y0, zb), HW + 0.3, 0.5);
    }
  }
  for (let p = 0; p < NP; p++) {
    const zc = T0 + (p + 0.5) * PL;
    for (const sx of [-1, 1]) d.solid(f.x, f.z, f.yaw, Y0, sx * TX, deck(zc) + 0.95, zc, 0.18, 1.1, PL / 2 + 0.06);
  }
  for (const zt of [TWN, TWS]) {
    for (const sx of [-1, 1]) {
      const [wx, wz] = loc(f, sx * 3.6, zt);
      const gy = g.heightAt(wx, wz);
      d.post(wx, gy - 0.5, wz, 0.5, deck(zt) + Y0 + TH - gy + 0.5);
      d.solid(wx, wz, f.yaw, gy, 0, 0.5, 0, 0.85, 0.6, 1.0);
    }
    const [zd, xd] = zt < 20 ? DEAD_N : DEAD_S;
    for (const sx of [-1, 1]) {
      const [wx, wz] = loc(f, sx * xd, zd);
      d.solid(wx, wz, f.yaw, g.heightAt(wx, wz), 0, 0.5, 0, 0.65, 0.65, 0.65);
    }
  }
  {
    const [bx, bz] = loc(f, TOLL_X + 1.2, TOLL_Z);
    d.solid(bx, bz, f.yaw, g.heightAt(bx, bz), 0, 1.6, 0, 1.25, 1.9, 1.35);
    const [tx, tz] = loc(f, -4.6, -13);
    d.solid(tx, tz, f.yaw, g.heightAt(tx, tz), 0, 1.2, 0, 1.4, 1.2, 0.1);
    const [px, pz] = loc(f, -3.5, -6.5);
    d.post(px, g.heightAt(px, pz), pz, 0.18, 1.5);
    const [cx, cz] = loc(f, FR_X + 0.2, FR_Z + 0.2);
    d.solid(cx, cz, f.yaw, g.heightAt(cx, cz), 0, 0.5, 0, 1.3, 0.5, 0.8);
    const [hx, hz] = loc(f, -7.2, 62);
    d.solid(hx, hz, f.yaw, g.heightAt(hx, hz), 0, 0.3, 0, 0.4, 0.3, 1.15);
    d.solid(hx, hz, f.yaw, g.heightAt(hx, hz), -1.6, 0.5, 0.2, 0.1, 0.5, 1.4);
  }

  // ------------------------------------------------------------ keep the scrub off the ends
  for (const [z, r] of [
    [-8, 10],
    [-14, 5],
    [2, 6],
    [56, 6],
    [64, 8],
  ] as [number, number][]) {
    const [wx, wz] = loc(f, 0, z);
    keep.push({ x: wx, z: wz, r });
  }
}

// ====================================================================== Gulch Bridge

const RAGS: Col[] = [0xa83a2a, 0xc9973a, 0x4f6478, 0xd8ccb4, 0x4f6b54, 0x7a3a5a, 0xb8683a];

/** A prayer rag knotted at (x, y, z), blown toward local +x. */
function rag(m: MeshBuilder, x: number, y: number, z: number, seed: number): void {
  const len = 0.26 + 0.3 * hash1(seed * 3.7);
  const w = 0.1 + 0.08 * hash1(seed * 1.3);
  const bx = 0.1 + 0.16 * hash1(seed * 5.1);
  const bz = (hash1(seed * 2.9) - 0.5) * 0.12;
  const c = shade(RAGS[Math.floor(hash1(seed * 7.7) * RAGS.length) % RAGS.length]!, 0.75 + 0.4 * hash1(seed));
  m.poly(
    [
      [x, y, z - w / 2],
      [x, y, z + w / 2],
      [x + bx * 0.5, y - len * 0.55, z + w / 2 + bz],
      [x + bx, y - len, z + bz + w * 0.3],
      [x + bx * 0.85, y - len * 0.9, z - w / 2 + bz],
    ],
    c,
    0,
    0,
    true,
  );
}

/** The footbridge over Rattlesnake Gulch: planks on rope, fifty metres of sag over a ninety metre drop. */
function gulchBridge(d: Dresser, keep: KeepOut[]): void {
  const g = d.ground;
  // surveyed lip to lip: SW (384.7, 408.9) to NE (429.6, 383.0)
  const f = facing(384.7, 408.9, 429.6, 383.0);
  const gAt = (lx: number, lz: number) => {
    const [wx, wz] = loc(f, lx, lz);
    return g.heightAt(wx, wz);
  };
  const wAt = (lx: number, y: number, lz: number): V3 => {
    const [wx, wz] = loc(f, lx, lz);
    return [wx, y, wz];
  };
  const HW = 0.7; // half the deck
  const RX = 0.8; // hand ropes
  // a boarded landing on each lip, then the hanging span between them
  const LA0 = -3.7;
  const LA1 = -0.5;
  const LB1 = 52.2;
  const LB0 = 55.4;
  const ZP0 = -3.3; // the anchor posts
  const ZP1 = 55.0;
  const maxG = (z0: number, z1: number) => {
    let mx = -1e9;
    for (let z = z0; z <= z1 + 1e-6; z += 0.25) for (let x = -HW - 0.2; x <= HW + 0.21; x += 0.15) mx = Math.max(mx, gAt(x, z));
    return mx;
  };
  const yA = maxG(LA0, LA1) + 0.06;
  const yB = maxG(LB1, LB0) + 0.06;
  const Y0 = yA;
  const SAG = 3.3;
  const deck = (z: number) => {
    const t = Math.max(0, Math.min(1, (z - LA1) / (LB1 - LA1)));
    return yA + (yB - yA) * t - 4 * SAG * t * (1 - t) - Y0;
  };
  // hand ropes hang post to post, 1.7 m up the posts, a little over a metre above the planks at mid span
  const HP = 1.7;
  const hand = (z: number) => {
    const u = Math.max(0, Math.min(1, (z - ZP0) / (ZP1 - ZP0)));
    return yA + (yB - yA) * u + HP - 4 * (SAG + HP - 1.08) * u * (1 - u) - Y0;
  };
  const STEP = 0.3;
  const nPl = Math.round((LB1 - LA1) / STEP);
  const missing = (k: number) => k > 6 && k < nPl - 6 && hash1(k * 12.7 + 4.1) < 0.07 && !(hash1((k - 1) * 12.7 + 4.1) < 0.07);

  d.place(
    f.x,
    f.z,
    f.yaw,
    (m) => {
      // ---------------------------------------------------- landings: planks on sleepers on stacked stone
      for (const [z0, z1, seed] of [
        [LA0, LA1, 1],
        [LB1, LB0, 2],
      ] as [number, number, number][]) {
        const y = deck(z0);
        const n = Math.round((z1 - z0) / 0.3);
        for (let k = 0; k < n; k++) {
          const z = z0 + (k + 0.5) * ((z1 - z0) / n);
          m.box((hash1(k * 3.1 + seed) - 0.5) * 0.08, y - 0.035, z, 1.7 + (hash1(k * 1.9 + seed) - 0.5) * 0.14, 0.07, (z1 - z0) / n - 0.03, shade(PLANK, 0.66 + 0.36 * hash1(k * 7.3 + seed * 11)), 0);
        }
        for (const sx of [-1, 1]) m.rod([sx * 0.7, y - 0.17, z0 - 0.15], [sx * 0.7, y - 0.17, z1 + 0.15], 0.1, 0.1, 5, shade(TIMBER, 0.85 + 0.1 * sx), 0);
        for (let k = 0; k < 4; k++) {
          const z = z0 + 0.3 + k * ((z1 - z0 - 0.6) / 3);
          for (const sx of [-1, 1]) {
            const gy = gAt(sx * 0.7, z) - Y0;
            if (gy < y - 3) continue;
            block(m, sx * 0.7, (y - 0.26 + gy - 0.3) / 2, z, 0.6, Math.max(0.2, y - 0.26 - gy + 0.3), 0.66, k * 7 + sx + seed * 31);
          }
        }
        // a flat stone to step up by
        const zs = seed === 1 ? z0 - 0.45 : z1 + 0.45;
        m.blob(0.05, gAt(0, zs) - Y0 + 0.02, zs, 0.6, 0.12, 0.42, 6, 2, shade(STONE, 0.9), 0);
        // the sill log the ropes bear on, at the brink
        const zb = seed === 1 ? z1 : z0;
        m.rod([-1.15, y - 0.12, zb], [1.15, y - 0.12, zb], 0.13, 0.13, 6, shade(TIMBER, 0.75), 0);
      }

      // ---------------------------------------------------- the span: three foot ropes, planks lashed across
      const fpts: V3[] = [];
      for (let k = 0; k <= 48; k++) {
        const z = LA1 + ((LB1 - LA1) * k) / 48;
        fpts.push([0, deck(z) - 0.08, z]);
      }
      for (const x of [-0.6, 0, 0.6]) {
        line(m, fpts.map((p) => [x, p[1], p[2]] as V3), x === 0 ? 0.03 : 0.045, shade(ROPE, x === 0 ? 0.8 : 0.9), 4);
        // the tails run back over the sill to the foot of the posts
        m.rod([x, deck(LA1) - 0.08, LA1], [x * 1.5, deck(LA0) - 0.1, ZP0], 0.04, 0.04, 4, shade(ROPE, 0.85), 0);
        m.rod([x, deck(LB1) - 0.08, LB1], [x * 1.5, deck(LB0) - 0.1, ZP1], 0.04, 0.04, 4, shade(ROPE, 0.85), 0);
      }
      for (let k = 0; k < nPl; k++) {
        if (missing(k)) continue;
        const z = LA1 + (k + 0.5) * STEP;
        const slope = (deck(z + 0.15) - deck(z - 0.15)) / 0.3;
        const h = hash1(k * 5.77 + 1.3);
        const fresh = h > 0.9;
        const broken = !fresh && hash1(k * 9.1 + 7) < 0.045 && k > 8 && k < nPl - 8;
        const c = fresh ? shade(0xb89466, 0.9 + 0.15 * hash1(k)) : shade(PLANK, 0.58 + 0.42 * h);
        m.push()
          .translate((hash1(k * 2.3) - 0.5) * 0.07, deck(z), z)
          .rotate(-Math.atan(slope) + (hash1(k * 3.9) - 0.5) * 0.05, (hash1(k * 4.3) - 0.5) * 0.07, (hash1(k * 6.1) - 0.5) * 0.06);
        if (broken) {
          // snapped short: half a board and a splintered stub
          const sx = hash1(k * 1.7) > 0.5 ? 1 : -1;
          m.box(sx * 0.3, -0.025, 0, 0.82, 0.05, STEP - 0.07, c, 0);
          m.box(-sx * 0.6, -0.04, 0, 0.2, 0.05, STEP - 0.1, shade(c, 0.8), 0);
        } else {
          m.box(0, -0.025, 0, 2 * HW + (hash1(k * 8.3) - 0.5) * 0.12, 0.05, STEP - 0.06 - 0.02 * hash1(k * 2.9), c, 0);
        }
        // lashings round the outer ropes, every other board
        if (k % 2 === 0) for (const sx of [-1, 1]) m.box(sx * 0.6, -0.04, 0, 0.09, 0.1, 0.07, shade(ROPE, 0.7), 0);
        m.pop();
      }

      // ---------------------------------------------------- hand ropes, hangers, rags
      for (const sx of [-1, 1]) {
        const pts: V3[] = [];
        for (let k = 0; k <= 56; k++) {
          const z = ZP0 + ((ZP1 - ZP0) * k) / 56;
          pts.push([sx * (RX + 0.2 * Math.pow(Math.abs(2 * (k / 56) - 1), 6)), hand(z), z]);
        }
        line(m, pts, 0.032, ROPE, 4);
        // hangers: a vertical and a diagonal at every pace, down to the outer foot rope
        const HS = 0.9;
        const nh = Math.floor((LB1 - LA1) / HS);
        for (let k = 0; k <= nh; k++) {
          const z = LA1 + k * HS;
          m.rod([sx * RX, hand(z), z], [sx * 0.62, deck(z) - 0.06, z], 0.011, 0.011, 3, shade(ROPE, 0.85), 0);
          if (k < nh) m.rod([sx * RX, hand(z), z], [sx * 0.62, deck(z + HS) - 0.06, z + HS], 0.009, 0.009, 3, shade(ROPE, 0.75), 0);
          // a knot where it hitches on
          if (k % 3 === 0) m.box(sx * RX, hand(z), z, 0.07, 0.07, 0.07, shade(ROPE, 0.7), 0);
        }
        // prayer rags knotted along the rope, thick near the middle where the nerve goes
        for (let k = 0; k < 64; k++) {
          const u = hash1(k * 3.3 + sx * 17);
          const z = LA1 + 1 + (LB1 - LA1 - 2) * (0.5 + (u - 0.5) * (0.55 + 0.45 * hash1(k * 1.1 + sx)));
          rag(m, sx * RX, hand(z) - 0.02, z, k * 2.7 + sx * 5);
        }
      }

      // ---------------------------------------------------- twin anchor posts each end, lintel, guys to deadmen
      for (const [zp, out, seed] of [
        [ZP0, -1, 1],
        [ZP1, 1, 2],
      ] as [number, number, number][]) {
        const yl = deck(zp);
        for (const sx of [-1, 1]) {
          const px = sx * 1.02;
          const gy = gAt(px, zp) - Y0;
          const top: V3 = [px + sx * 0.1, yl + 4.5, zp + out * 0.25];
          m.rod([px, gy - 0.7, zp], top, 0.18, 0.11, 6, shade(TIMBER, 0.82 + 0.16 * hash1(seed * 3 + sx)), 0);
          // stones wedged round the foot
          for (let k = 0; k < 5; k++) {
            const a = k * 1.3 + seed;
            m.blob(px + Math.cos(a) * 0.34, gy + 0.08, zp + Math.sin(a) * 0.34, 0.2, 0.16, 0.18, 5, 2, shade(k % 2 ? STONE : STONE_DK, 0.85 + 0.2 * hash1(k + seed)), 0);
          }
          // rope turns where the hand rope and the guys make off
          for (const yy of [yl + HP, yl + 4.15]) {
            const u = (yy - (gy - 0.7)) / (yl + 4.5 - (gy - 0.7));
            m.cyl(px + sx * 0.1 * u, yy - 0.09, yy + 0.09, zp + out * 0.25 * u, 0.2 - 0.07 * u, 0.2 - 0.07 * u, 6, shade(ROPE, 0.8), 0);
          }
          // the back guy to a deadman: a log buried under a pile of stone
          const dz = zp + out * 4.8;
          const dx = sx * 2.1;
          const dgy = gAt(dx, dz) - Y0;
          m.rod([top[0], yl + 4.15, top[2]], [dx, dgy + 0.35, dz], 0.03, 0.03, 4, ROPE, 0);
          m.rod([px, yl + HP, zp], [dx, dgy + 0.3, dz], 0.03, 0.03, 4, shade(ROPE, 0.85), 0);
          m.rod([dx - 0.6, dgy + 0.22, dz - out * 0.1], [dx + 0.6, dgy + 0.3, dz + out * 0.1], 0.13, 0.13, 5, shade(TIMBER, 0.7), 0);
          for (let k = 0; k < 6; k++) {
            const a = k * 1.05 + seed * 2 + sx;
            m.blob(dx + Math.cos(a) * 0.42, dgy + 0.12 + (k % 2) * 0.16, dz + Math.sin(a) * 0.36 + out * 0.2, 0.3, 0.2, 0.26, 5, 2, shade(k % 2 ? STONE : STONE_DK, 0.8 + 0.25 * hash1(k * 3 + seed + sx)), 0);
          }
          // a string of rags from the post head down to the hand rope
          const zr = zp - out * 9;
          const a: V3 = [top[0], yl + 4.4, top[2]];
          const b: V3 = [sx * RX, hand(zr), zr];
          const sp = sagPts(a, b, 0.5, 10);
          line(m, sp, 0.012, shade(ROPE, 0.9), 3);
          for (let k = 1; k < 20; k++) {
            const t = k / 20;
            const i = Math.min(9, Math.floor(t * 10));
            const w = t * 10 - i;
            const p0 = sp[i]!;
            const p1 = sp[i + 1]!;
            rag(m, p0[0] + (p1[0] - p0[0]) * w, p0[1] + (p1[1] - p0[1]) * w, p0[2] + (p1[2] - p0[2]) * w, k * 4.1 + seed * 9 + sx * 3);
          }
        }
        // the lintel, lashed on, with the warning hung under it
        m.rod([-1.5, yl + 3.25, zp + out * 0.16], [1.5, yl + 3.32, zp + out * 0.16], 0.1, 0.09, 6, shade(TIMBER, 0.9), 0);
        for (const sx of [-1, 1]) m.cyl(sx * 1.1, yl + 3.1, yl + 3.46, zp + out * 0.12, 0.17, 0.17, 5, shade(ROPE, 0.75), 0);
        m.push().translate(0, yl + 2.78, zp + out * 0.2).rotate(0.06, out < 0 ? Math.PI : 0, 0.02);
        m.box(0, 0, -0.025, 1.56, 0.44, 0.04, shade(WOOD.grey, 0.8), 0);
        for (const sx of [-1, 1]) m.rod([sx * 0.66, 0.2, -0.02], [sx * 0.7, 0.5, -0.02], 0.012, 0.012, 3, ROPE, 0);
        d.sign(m, 'One at a time', 0, 0, 0.002, 1.5, 0.4, { bg: '#d8ccb4', ink: '#5a1c16', border: '#5a1c16' });
        m.pop();
        // a lantern on the gulch side of the lintel
        m.box(0.62, yl + 3.1, zp - out * 0.02, 0.02, 0.3, 0.02, IRON, 0.3);
        lantern(d, m, 0.62, yl + 2.72, zp - out * 0.02, true, 11);
      }
      // a steer skull on the near lintel: it is called Rattlesnake Gulch for the other thing
      m.push().translate(-0.45, deck(ZP0) + 3.5, ZP0 - 0.2).rotate(0.3, Math.PI, 0);
      m.blob(0, 0, 0, 0.13, 0.1, 0.12, 6, 2, 0xd8d0bc, 0);
      m.taper(0, -0.16, 0.05, 0.16, 0.26, 0.12, 0.5, 0.7, 0xcfc6b0, 0);
      for (const sx of [-1, 1]) m.rod([sx * 0.1, 0.03, 0], [sx * 0.42, 0.2, -0.02], 0.035, 0.012, 4, 0xbfb6a0, 0);
      m.pop();

      // ---------------------------------------------------- wind guys from the quarter points back to the lips
      for (const [zq, zl] of [
        [LA1 + (LB1 - LA1) * 0.24, -2.6],
        [LB1 - (LB1 - LA1) * 0.24, 54.4],
      ] as [number, number][]) {
        for (const sx of [-1, 1]) {
          const lx = sx * 6.2;
          const gy = gAt(lx, zl) - Y0;
          if (gy < -2.5) continue;
          m.rod([sx * 0.62, deck(zq) - 0.08, zq], [lx, gy + 0.25, zl], 0.022, 0.022, 3, shade(ROPE, 0.8), 0);
          m.rod([lx - sx * 0.12, gy - 0.3, zl], [lx + sx * 0.14, gy + 0.5, zl], 0.06, 0.045, 5, shade(TIMBER, 0.8), 0);
          m.blob(lx - sx * 0.25, gy + 0.08, zl + 0.2, 0.26, 0.18, 0.22, 5, 2, STONE_DK, 0);
        }
      }

      // ---------------------------------------------------- what the menders left: boards, a rope coil, a cairn
      m.push().translate(2.6, gAt(2.6, -6.2) - Y0, -6.2).rotate(0, 0.5, 0);
      for (let k = 0; k < 7; k++) m.box((hash1(k * 3.3) - 0.5) * 0.1, 0.04 + Math.floor(k / 3) * 0.06, (k % 3) * 0.27 - 0.27, 1.5 + (hash1(k) - 0.5) * 0.2, 0.05, 0.24, shade(0xb89466, 0.82 + 0.25 * hash1(k * 2.1)), 0);
      m.cyl(1.2, 0, 0.14, 0.3, 0.34, 0.3, 8, ROPE, 0);
      m.cyl(1.2, 0.14, 0.26, 0.3, 0.3, 0.26, 8, shade(ROPE, 0.88), 0);
      m.box(-0.2, 0.2, 0.1, 0.08, 0.06, 0.3, IRON, 0.4); // a maul head
      m.rod([-0.2, 0.2, 0.1], [0.5, 0.26, 0.5], 0.02, 0.02, 4, WOOD.raw, 0);
      m.pop();
      for (const [cx, cz, s] of [
        [-2.6, -5.4, 1],
        [-2.4, 57.4, 0.8],
      ] as [number, number, number][]) {
        m.push().translate(cx, gAt(cx, cz) - Y0, cz);
        let y = 0;
        for (let k = 0; k < 6; k++) {
          const r = (0.46 - k * 0.06) * s;
          m.blob((hash1(k * 3.1 + cx) - 0.5) * 0.08, y + r * 0.35, (hash1(k * 5.3 + cz) - 0.5) * 0.08, r, r * 0.42, r * 0.9, 5, 2, shade(k % 2 ? STONE : STONE_DK, 0.82 + 0.26 * hash1(k * 7 + cx)), 0);
          y += r * 0.62;
        }
        m.rod([0, y - 0.1, 0], [0.06, y + 1.1, 0], 0.02, 0.014, 4, WOOD.grey, 0);
        for (let k = 0; k < 4; k++) rag(m, 0.04, y + 1.05 - k * 0.2, 0, k * 3.3 + cx);
        m.pop();
      }
    },
    Y0,
  );

  // ------------------------------------------------------------ collision
  slab(d, wAt(0, deck(LA0) + Y0, LA0), wAt(0, deck(LA1) + Y0, LA1), 0.85, 0.5);
  slab(d, wAt(0, deck(LB1) + Y0, LB1), wAt(0, deck(LB0) + Y0, LB0), 0.85, 0.5);
  const NS = 30;
  for (let k = 0; k < NS; k++) {
    const za = LA1 + ((LB1 - LA1) * k) / NS;
    const zb = LA1 + ((LB1 - LA1) * (k + 1)) / NS;
    slab(d, wAt(0, deck(za) + Y0, za), wAt(0, deck(zb) + Y0, zb), HW + 0.06, 0.16, 0.1);
  }
  // thin solid rails under the hand ropes, post to post
  const NR = 32;
  for (let k = 0; k < NR; k++) {
    const za = ZP0 + ((ZP1 - ZP0) * k) / NR;
    const zb = ZP0 + ((ZP1 - ZP0) * (k + 1)) / NR;
    for (const sx of [-1, 1]) slab(d, wAt(sx * (RX + 0.03), hand(za) + Y0, za), wAt(sx * (RX + 0.03), hand(zb) + Y0, zb), 0.04, 1.5, 0.08);
  }
  for (const zp of [ZP0, ZP1]) {
    for (const sx of [-1, 1]) {
      const [wx, wz] = loc(f, sx * 1.04, zp);
      d.post(wx, g.heightAt(wx, wz) - 0.3, wz, 0.2, 5);
      const [dx, dz] = loc(f, sx * 2.1, zp + (zp < 20 ? -4.8 : 4.8));
      d.solid(dx, dz, f.yaw, g.heightAt(dx, dz), 0, 0.2, 0, 0.6, 0.3, 0.45);
    }
  }
  {
    const [bx, bz] = loc(f, 2.9, -6.1);
    d.solid(bx, bz, f.yaw + 0.5, g.heightAt(bx, bz), 0, 0.1, 0, 1.0, 0.14, 0.5);
    for (const [cx, cz] of [
      [-2.6, -5.4],
      [-2.4, 57.4],
    ] as [number, number][]) {
      const [wx, wz] = loc(f, cx, cz);
      d.post(wx, g.heightAt(wx, wz), wz, 0.4, 0.9);
    }
  }
  for (const z of [-4, 56]) {
    const [wx, wz] = loc(f, 0, z);
    keep.push({ x: wx, z: wz, r: 6 });
  }
}

// ====================================================================== entry

/** The pieces, by name, for offline checks. */
export const PIECES: Record<string, (d: Dresser, keep: KeepOut[]) => void> = {
  coach: coachBridge,
  gulch: gulchBridge,
};

export function buildCrossings(d: Dresser, keep: KeepOut[]): void {
  for (const k of Object.keys(PIECES)) PIECES[k]!(d, keep);
}
