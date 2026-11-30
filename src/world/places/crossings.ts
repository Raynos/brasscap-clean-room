// Ways across and things on the skyline: the bridges, the telegraph line, the
// trail heads, the vistas. Everything here stands on the mesa tops (y ~250 and
// up) and is surveyed against the baked ground at build time.
import type { MeshBuilder } from '../../chars/build';
import { shade, type Col } from '../../chars/build';
import { hash1 } from '../../core/noise';
import type { Dresser } from '../dress';
import type { KeepOut } from '../scatter';
import { WOOD } from '../props/town';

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
  const ZN = -3.5;
  const ZS = 59.5;
  // the NE rim falls away across the road, so that end rides 0.1 m proud of its centre
  const yN = (gAt(-1.5, ZN) + gAt(0, ZN) + gAt(1.5, ZN)) / 3 + 0.1;
  const yS = (gAt(-1.5, ZS) + gAt(0, ZS) + gAt(1.5, ZS)) / 3;
  const Y0 = yN; // the place's base height: everything below is relative to it
  const deck = (z: number) => yN + ((yS - yN) * (z - ZN)) / (ZS - ZN) - Y0;
  const HW = 2.25; // half the road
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
          // stone footing
          block(m, fx, gyF + 0.1, zt, 1.4, 1.0, 1.6, 31 + sx);
          // the saddle on top
          m.box(sx * CX, ty + 0.05, zt, 0.55, 0.3, 1.0, IRON, 0.4);
          m.cyl(sx * CX, ty + 0.2, ty + 0.36, zt, 0.22, 0.12, 6, IRON, 0.4);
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
        d.sign(m, 'Coach Bridge', 0, 0, 0.01, 4.1, 0.9, { bg: '#2c2420', ink: '#e8c060', border: '#b8893a', sub: 'Stagecoach Draw · 1879' });
        m.pop();
        m.push().translate(0, yLo + 0.85, zt - outward * 0.22).rotate(0, outward < 0 ? 0 : Math.PI, 0);
        d.sign(m, 'Coach Bridge', 0, 0, 0.01, 4.1, 0.9, { bg: '#2c2420', ink: '#e8c060', border: '#b8893a', sub: 'Walk your horses' });
        m.pop();
        // a lantern under the portal, over the road
        m.box(0, yLo - 0.35, zt, 0.04, 0.5, 0.04, IRON, 0.3);
        lantern(d, m, 0, yLo - 0.85, zt, true, 13);
        // back stays to deadmen in the rock
        const zd = zt < 20 ? -14 : 71;
        for (const sx of [-1, 1]) {
          const gy = gAt(sx * 4.4, zd) - Y0;
          m.rod([sx * CX, ty + 0.2, zt], [sx * 4.4, gy + 0.5, zd], 0.07, 0.07, 4, CABLE, 0.45);
          block(m, sx * 4.4, gy + 0.2, zd, 1.3, 1.1, 1.3, 7 + sx + zd);
          block(m, sx * 4.4, gy + 0.85, zd, 0.9, 0.35, 0.9, 9 + sx);
          m.box(sx * 4.4, gy + 1.1, zd, 0.14, 0.3, 0.3, IRON, 0.4);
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
      m.push().translate(5.6, gAt(5.6, -9.5) - Y0, -9.5).rotate(0, -Math.PI / 2, 0);
      // local frame: +z faces the road (west of the booth)
      const bw = 2.2;
      const bd = 2.0;
      const bh = 2.5;
      m.box(0, 0.1, -bd / 2, bw + 0.3, 0.3, bd + 0.3, shade(STONE_DK, 0.9), 0);
      for (let i = 0; i < 6; i++) m.box(-bw / 2 + (i + 0.5) * (bw / 6), bh / 2 + 0.2, -0.02, bw / 6 - 0.02, bh, 0.06, shade(WOOD.grey, 0.8 + 0.3 * hash1(i * 9.1)), 0);
      for (const sx of [-1, 1]) m.box(sx * bw * 0.5, bh / 2 + 0.2, -bd / 2, 0.06, bh, bd, shade(WOOD.grey, 0.85), 0);
      m.box(0, bh / 2 + 0.2, -bd, bw, bh, 0.06, shade(WOOD.grey, 0.75), 0);
      m.taper(0, bh + 0.55, -bd / 2, bw + 0.6, 0.7, bd + 0.7, 0.1, 1, 0x5a4334, 0);
      // the toll window with a shelf
      m.box(0, 1.55, 0.03, 1.0, 0.75, 0.04, [1.5, 0.85, 0.34], 0);
      m.box(0, 1.55, 0.05, 1.16, 0.9, 0.03, WOOD.dark, 0);
      m.box(0, 1.15, 0.2, 1.2, 0.06, 0.36, WOOD.raw, 0);
      m.box(0.75, bh + 0.05, 0.25, 0.05, 0.05, 0.5, IRON, 0.3);
      lantern(d, m, 0.75, bh - 0.25, 0.48, true, 9);
      // a strong-box and a stool
      m.box(-0.6, 1.24, 0.22, 0.3, 0.16, 0.22, 0x4a3a2a, 0);
      m.box(-0.6, 1.33, 0.22, 0.31, 0.02, 0.23, BRASS, 0.6);
      m.box(-0.9, 0.35, 0.7, 0.4, 0.06, 0.4, WOOD.raw, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(-0.9 + sx * 0.15, 0.17, 0.7 + sz * 0.15, 0.05, 0.34, 0.05, WOOD.dark, 0);
      m.pop();
      // the toll board, square to the road for anyone coming from town
      m.push().translate(-4.4, gAt(-4.4, -12) - Y0, -12).rotate(0, Math.PI, 0);
      signBoard(d, m, 'Coach Bridge', 'Toll · Coach 50¢ · Rider 10¢ · Foot 2¢', 2.6, 0.75, 1.9, { bg: '#e8dcc0', ink: '#2c2420', border: '#5a1c16' }, false);
      m.push().rotate(0, Math.PI, 0);
      d.sign(m, 'Pay the keeper', 0, 1.9, 0.07, 2.4, 0.62, { bg: '#2c2420', ink: '#e8dcc0', sub: 'Brasscap ↑ 2 mi' });
      m.pop();
      m.pop();
      // the barrier pole, swung up, on a post with a counterweight
      m.push().translate(-3.9, gAt(-3.9, -6.5) - Y0, -6.5);
      m.box(0, 0.6, 0, 0.26, 1.4, 0.26, WOOD.dark, 0);
      m.box(0, 1.32, 0, 0.32, 0.08, 0.32, IRON, 0.3);
      m.push().translate(0, 1.2, 0).rotate(0, 0, -1.25);
      m.box(1.9, 0, 0, 4.6, 0.12, 0.12, 0xd8ccb4, 0);
      for (let k = 0; k < 4; k++) m.box(0.9 + k * 1.1, 0, 0, 0.5, 0.125, 0.125, 0xa83a2a, 0);
      m.box(-0.6, 0, 0, 0.5, 0.4, 0.3, 0x5a5048, 0);
      m.pop();
      m.pop();
      // freight left for the toll: a crate stack, a barrel, a coil of rope
      m.push().translate(5.2, gAt(5.2, -13) - Y0, -13);
      m.box(0, 0.35, 0, 0.7, 0.7, 0.7, WOOD.tan, 0);
      m.box(0.2, 1.0, 0.1, 0.55, 0.6, 0.55, WOOD.raw, 0);
      m.cyl(1.0, 0, 0.9, -0.2, 0.33, 0.33, 8, shade(WOOD.raw, 0.9), 0);
      m.cyl(1.0, 0.25, 0.3, -0.2, 0.345, 0.345, 8, IRON, 0.4);
      m.cyl(-0.9, 0, 0.18, 0.3, 0.38, 0.32, 8, ROPE, 0);
      m.pop();
    },
    Y0,
  );

  // ------------------------------------------------------------ collision
  for (let z = ZN + 1; z < ZS; z += 2) {
    const zc = Math.min(z, ZS - 1);
    d.solid(f.x, f.z, f.yaw, Y0, 0, deck(zc) - 0.15, zc, HW + 0.3, 0.15, 1.06);
  }
  for (let z = ZN + 2; z < ZS + 1; z += 4) {
    const zc = Math.min(z, ZS - 2);
    for (const sx of [-1, 1]) d.solid(f.x, f.z, f.yaw, Y0, sx * (HW + 0.13), deck(zc) + 0.13, zc, 0.12, 0.13, 2.05);
  }
  for (let p = 0; p < NP; p++) {
    const zc = T0 + (p + 0.5) * PL;
    for (const sx of [-1, 1]) d.solid(f.x, f.z, f.yaw, Y0, sx * TX, deck(zc) + 0.95, zc, 0.18, 1.1, PL / 2 + 0.06);
  }
  for (const zt of [TWN, TWS]) {
    for (const sx of [-1, 1]) {
      const [wx, wz] = loc(f, sx * 3.6, zt);
      const gy = g.heightAt(wx, wz);
      d.post(wx, gy - 0.5, wz, 0.45, deck(zt) + Y0 + TH - gy + 0.5);
    }
    const zd = zt < 20 ? -14 : 71;
    for (const sx of [-1, 1]) {
      const [wx, wz] = loc(f, sx * 4.4, zd);
      d.solid(wx, wz, f.yaw, g.heightAt(wx, wz), 0, 0.5, 0, 0.65, 0.65, 0.65);
    }
  }
  {
    const [bx, bz] = loc(f, 5.6 - 1.0, -9.5);
    d.solid(bx, bz, f.yaw, g.heightAt(bx, bz), 0, 1.3, 0, 1.0, 1.4, 1.15);
    const [tx, tz] = loc(f, -4.4, -12);
    d.solid(tx, tz, f.yaw, g.heightAt(tx, tz), 0, 1.2, 0, 1.4, 1.2, 0.1);
    const [px, pz] = loc(f, -3.9, -6.5);
    d.post(px, g.heightAt(px, pz), pz, 0.18, 1.4);
    const [cx, cz] = loc(f, 5.5, -13);
    d.solid(cx, cz, f.yaw, g.heightAt(cx, cz), 0, 0.5, 0, 0.9, 0.5, 0.5);
  }

  // ------------------------------------------------------------ keep the scrub off the ends
  for (const [z, r] of [
    [-8, 10],
    [-14, 4],
    [2, 6],
    [56, 6],
    [64, 8],
    [71, 4],
  ] as [number, number][]) {
    const [wx, wz] = loc(f, 0, z);
    keep.push({ x: wx, z: wz, r });
  }
}

// ====================================================================== entry

/** The pieces, by name, for offline checks. */
export const PIECES: Record<string, (d: Dresser, keep: KeepOut[]) => void> = {
  coach: coachBridge,
};

export function buildCrossings(d: Dresser, keep: KeepOut[]): void {
  for (const k of Object.keys(PIECES)) PIECES[k]!(d, keep);
}
