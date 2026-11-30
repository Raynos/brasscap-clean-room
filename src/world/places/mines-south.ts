// The south workings under the High Rim: Underhalt, the Deep Workings, the Mother Lode.
import * as THREE from 'three';
import type { MeshBuilder } from '../../chars/build';
import { shade, type Col } from '../../chars/build';
import { hash1 } from '../../core/noise';
import type { Dresser } from '../dress';
import { UNDERHALT_Y, chamber, galleryPath } from '../mines';
import { WOOD, barrel, bench, crate, telegraphPole } from '../props/town';
import { nearestTrackS, trackFrame } from '../rail';
import type { KeepOut } from '../scatter';
import { chamberLamps, hang, oreCart, sheave } from './workings';

const TIM: Col = 0x5a4130;
const TIM_D: Col = 0x46321f;
const PLANK: Col = 0x8a6a48;
const IRON: Col = 0x2f2c2a;
const STEEL: Col = 0x5a544e;
const RUST: Col = 0x6a3d2a;
const TIN: Col = 0xb9bec2;
const CONCRETE: Col = 0x8a867c;
const FLAME: Col = [6.5, 3.4, 1.0];
const RED_LENS: Col = [7.0, 0.5, 0.3];
const GREEN_LENS: Col = [0.4, 5.0, 1.6];
const LAMP = 0xffa550;

type V3 = [number, number, number];

/** World position of a point given in a frame's local space (x right of heading, z along it). */
function loc(f: { x: number; z: number; yaw: number }, lx: number, lz: number): [number, number] {
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
}

/** A lantern that glows but lights nothing (the renderer only has eight real lights to spend). */
function spark(m: MeshBuilder, x: number, y: number, z: number, col: Col = FLAME): void {
  m.box(x, y + 0.24, z, 0.02, 0.3, 0.02, IRON, 0.3);
  m.box(x, y + 0.1, z, 0.22, 0.04, 0.22, IRON, 0.4);
  m.box(x, y - 0.22, z, 0.2, 0.04, 0.2, IRON, 0.4);
  m.box(x, y - 0.06, z, 0.14, 0.27, 0.14, col, 0);
}

function kinds(d: Dresser): void {
  d.kind(
    'ms_sandbag',
    (m) => {
      // a slumped burlap bag: fat in the middle, pinched at the tied end
      m.taper(0, 0.06, 0, 0.6, 0.12, 0.34, 1.15, 1.2, 0x74674e, 0);
      m.taper(0, 0.18, 0, 0.69, 0.12, 0.41, 0.8, 0.72, 0x82745a, 0);
      m.box(0.36, 0.13, 0, 0.1, 0.09, 0.14, 0x5e533e, 0);
    },
    'none',
    false,
    90,
  );
  // a packing case with the Tin Hand's mark stencilled on two faces
  d.kind(
    'ms_tincrate',
    (m) => {
      crate(m, 0, 0, 0, 0.86, 0, 0x7d6648);
      for (const turn of [0, Math.PI / 2]) {
        m.push().rotate(0, turn, 0).translate(0, 0.4, 0.445);
        m.box(0, -0.03, 0, 0.21, 0.2, 0.012, TIN, 0.5);
        for (let k = 0; k < 4; k++) m.box(-0.078 + k * 0.052, 0.16 + (k === 1 || k === 2 ? 0.03 : 0), 0, 0.04, 0.2, 0.012, TIN, 0.5);
        m.push().translate(-0.15, -0.02, 0).rotate(0, 0, 0.7);
        m.box(0, 0.03, 0, 0.045, 0.16, 0.012, TIN, 0.5);
        m.pop();
        m.pop();
      }
    },
    'none',
    false,
    90,
  );
}

/** A wall of sandbags from (x0, z0) to (x1, z1) standing on y. */
function sandbags(d: Dresser, x0: number, z0: number, x1: number, z1: number, y: number, courses: number, solid = true): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const yw = Math.atan2(-(z1 - z0), x1 - x0);
  const n = Math.max(1, Math.round(len / 0.66));
  for (let c = 0; c < courses; c++) {
    const odd = c % 2;
    for (let i = 0; i < n - odd; i++) {
      const t = (i + 0.5 + odd * 0.5) / n;
      const j = hash1(i * 7.3 + c * 3.1 + x0);
      d.put('ms_sandbag', x0 + (x1 - x0) * t, y + c * 0.235, z0 + (z1 - z0) * t, yw + (j - 0.5) * 0.3, 1, 0.72 + 0.36 * hash1(i * 1.7 + c * 9.1 + z0));
    }
  }
  if (solid) d.solid((x0 + x1) / 2, (z0 + z1) / 2, yw, y, 0, (courses * 0.235) / 2, 0, len / 2, (courses * 0.235) / 2 + 0.05, 0.3);
}

/** Planks side by side filling a rectangle in the builder's frame; `along` is the way the boards run. */
function planks(m: MeshBuilder, x0: number, x1: number, z0: number, z1: number, y: number, along: 'x' | 'z', seed: number, col: Col = PLANK): void {
  const span = along === 'x' ? z1 - z0 : x1 - x0;
  const n = Math.max(1, Math.round(span / 0.36));
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const c = shade(col, 0.74 + 0.34 * hash1(k * 5.3 + seed));
    if (along === 'x') m.box((x0 + x1) / 2, y - 0.05, z0 + span * u, x1 - x0, 0.1, span / n - 0.02, c, 0);
    else m.box(x0 + span * u, y - 0.05, (z0 + z1) / 2, span / n - 0.02, 0.1, z1 - z0, c, 0);
  }
}

/** A flight of plank steps from (x, z) at yTop down along `yaw` to yBot. Solid. */
function steps(d: Dresser, x: number, z: number, yaw: number, yTop: number, yBot: number, width: number, rail: -1 | 0 | 1 | 2 = 0): number {
  const n = Math.max(2, Math.round((yTop - yBot) / 0.235));
  const rise = (yTop - yBot) / n;
  const RUN = 0.34;
  d.place(
    x,
    z,
    yaw,
    (m) => {
      for (let i = 1; i < n; i++) {
        m.box(0, -i * rise - 0.04, (i - 0.5) * RUN, width, 0.08, RUN + 0.04, shade(PLANK, 0.78 + 0.3 * hash1(i * 3.1 + x)), 0);
        m.box(0, -i * rise - 0.04 - rise / 2, (i - 1) * RUN + 0.02, width - 0.1, rise, 0.03, shade(TIM_D, 0.9), 0);
      }
      const zEnd = (n - 1) * RUN;
      const yEnd = -(n - 1) * rise;
      for (const sx of [-1, 1]) {
        m.rod([(sx * width) / 2, -0.18, -0.05], [(sx * width) / 2, yEnd - 0.2, zEnd + 0.1], 0.09, 0.09, 4, TIM, 0);
        if (rail === 2 || rail === sx) {
          const rx = (sx * width) / 2;
          m.rod([rx, 0.95, 0], [rx, yEnd - rise + 0.95, zEnd + 0.3], 0.045, 0.045, 4, shade(TIM, 1.2), 0);
          m.box(rx, 0.45, 0, 0.09, 1.0, 0.09, TIM, 0);
          m.box(rx, yEnd - rise + 0.45, zEnd + 0.3, 0.09, 1.0, 0.09, TIM, 0);
        }
      }
    },
    yTop,
  );
  for (let i = 1; i < n; i++) {
    const h = yTop - i * rise - yBot;
    d.solid(x, z, yaw, yBot, 0, h / 2, (i - 0.5) * RUN, width / 2, h / 2, RUN / 2 + 0.02);
  }
  return (n - 1) * RUN;
}

/** A run of post-and-rail along local z at x, from z0 to z1, standing on y. */
function railing(m: MeshBuilder, x: number, y: number, z0: number, z1: number, col: Col = TIM, h = 1.05): void {
  const n = Math.max(1, Math.round(Math.abs(z1 - z0) / 2.1));
  for (let i = 0; i <= n; i++) m.box(x, y + h / 2, z0 + ((z1 - z0) * i) / n, 0.1, h, 0.1, col, 0);
  m.box(x, y + h, (z0 + z1) / 2, 0.08, 0.08, Math.abs(z1 - z0) + 0.1, shade(col, 1.15), 0);
  m.box(x, y + h * 0.5, (z0 + z1) / 2, 0.05, 0.07, Math.abs(z1 - z0), shade(col, 0.9), 0);
}

/** Narrow ore-cart track through points given in the builder's frame. */
function cartTrack(m: MeshBuilder, pts: V3[], seed = 1): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const l = Math.hypot(dx, dz) || 1;
    const nx = dz / l;
    const nz = -dx / l;
    for (const s of [-1, 1]) m.rod([a[0] + nx * 0.305 * s, a[1] + 0.14, a[2] + nz * 0.305 * s], [b[0] + nx * 0.305 * s, b[1] + 0.14, b[2] + nz * 0.305 * s], 0.045, 0.045, 4, STEEL, 0.5);
    const len = Math.hypot(dx, b[1] - a[1], dz);
    const nt = Math.max(1, Math.round(len / 0.7));
    for (let k = 0; k < nt; k++) {
      const u = (k + 0.5) / nt;
      m.push().translate(a[0] + dx * u, a[1] + (b[1] - a[1]) * u + 0.05, a[2] + dz * u).rotate(0, Math.atan2(dx, dz), 0);
      m.box(0, 0, 0, 1.05, 0.09, 0.17, shade(TIM_D, 0.8 + 0.4 * hash1(k * 3.1 + i * 7 + seed)), 0);
      m.pop();
    }
  }
}

/** A wagon-wheel of lanterns on a chain from the roof: the motivated source of a big fill light. */
function chandelier(d: Dresser, x: number, y: number, z: number, chain: number, radius: number, color = 0xffb468): void {
  d.place(
    x,
    z,
    hash1(x + z) * 3,
    (m) => {
      m.rod([0, 0.9, 0], [0, chain, 0], 0.025, 0.025, 4, IRON, 0.3);
      const R = 1.15;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = ((i + 1) / 6) * Math.PI * 2;
        m.rod([Math.cos(a) * R, 0, Math.sin(a) * R], [Math.cos(b) * R, 0, Math.sin(b) * R], 0.05, 0.05, 4, TIM_D, 0);
        if (i % 2 === 0) m.rod([Math.cos(a) * R, 0, Math.sin(a) * R], [-Math.cos(a) * R, 0, -Math.sin(a) * R], 0.035, 0.035, 4, TIM_D, 0);
        if (i % 2 === 0) m.rod([Math.cos(a) * R, 0, Math.sin(a) * R], [0, 0.9, 0], 0.012, 0.012, 3, IRON, 0.3);
        spark(m, Math.cos(a) * R, -0.32, Math.sin(a) * R);
      }
      m.box(0, 0, 0, 0.2, 0.14, 0.2, IRON, 0.4);
    },
    y,
  );
  d.lamps.push({ pos: new THREE.Vector3(x, y - 0.4, z), color, radius, flicker: 0.05 });
}

// ====================================================================== Underhalt

function underhalt(d: Dresser): void {
  const FY = UNDERHALT_Y;
  const sm = nearestTrackS(317, 478);
  const f = trackFrame(sm);
  // In the track's frame local +x is north (into the cavern) and +z is east along the line.
  const fl = FY - f.y; // the cavern floor
  const DECK = 1.15; // above the rail: level with the cars' end platforms
  const top = f.y + DECK;
  const SEG = 3.75;

  // ---- the trackside strip follows the line, a hand's width off the cars
  for (let i = 0; i < 4; i++) {
    const fs = trackFrame(sm + (i - 1.5) * SEG);
    d.place(
      fs.x,
      fs.z,
      fs.yaw,
      (m) => {
        planks(m, 1.95, 6.25, -SEG / 2, SEG / 2, DECK, 'x', i * 17.3);
        m.box(2.0, DECK - 0.2, 0, 0.24, 0.3, SEG + 0.05, shade(TIM, 0.9), 0);
        m.box(2.02, DECK + 0.005, 0, 0.16, 0.012, SEG + 0.05, 0xcfc3a4, 0);
        for (const lx of [2.25, 4.2, 6.1]) m.box(lx, (DECK - 0.15 + fl) / 2 - 0.1, 0, 0.2, DECK - 0.15 - fl + 0.2, 0.2, shade(TIM, 0.85 + 0.2 * hash1(lx + i)), 0);
        m.box(4.2, DECK - 0.24, 0, 4.1, 0.22, 0.2, TIM, 0);
        // the face toward the track is boarded in
        for (let k = 0; k < 3; k++) m.box(2.1, fl + 0.2 + k * 0.33, 0, 0.05, 0.28, SEG, shade(TIM_D, 0.8 + 0.25 * hash1(k + i * 3)), 0);
      },
      fs.y,
    );
    d.solid(fs.x, fs.z, fs.yaw, fs.y, 4.1, (DECK + fl) / 2, 0, 2.15, (DECK - fl) / 2, SEG / 2 + 0.02);
  }

  // ---- the freight deck behind it
  const X0 = 6.2;
  const X1 = 11.8;
  const Z0 = -3.4;
  const Z1 = 7.5;
  const STAIR_Z = 2.2; // main stairs, off the north edge toward the shaft
  const STAIR_W = 3.2;
  const ESTAIR_X = 7.4; // side stairs, off the east end toward the yard
  d.place(
    f.x,
    f.z,
    f.yaw,
    (m) => {
      planks(m, X0, X1, Z0, Z1, DECK, 'x', 3.3);
      for (let iz = 0; iz < 6; iz++) {
        const z = Z0 + 0.25 + (iz * (Z1 - Z0 - 0.5)) / 5;
        for (const x of [X0 + 0.3, (X0 + X1) / 2, X1 - 0.2]) m.box(x, (DECK - 0.15 + fl) / 2 - 0.1, z, 0.22, DECK - 0.15 - fl + 0.2, 0.22, shade(TIM, 0.85 + 0.2 * hash1(x * 3 + iz)), 0);
        m.box((X0 + X1) / 2, DECK - 0.24, z, X1 - X0, 0.24, 0.2, TIM, 0);
        if (iz < 5) {
          const z2 = Z0 + 0.25 + ((iz + 1) * (Z1 - Z0 - 0.5)) / 5;
          m.rod([X1 - 0.2, DECK - 0.35, z], [X1 - 0.2, fl + 0.1, z2], 0.05, 0.05, 4, shade(TIM, 0.8), 0);
          m.rod([X1 - 0.2, fl + 0.1, z], [X1 - 0.2, DECK - 0.35, z2], 0.05, 0.05, 4, shade(TIM, 0.8), 0);
        }
      }
      m.box(X1 - 0.02, DECK - 0.16, (Z0 + Z1) / 2, 0.08, 0.3, Z1 - Z0, TIM_D, 0);
      m.box((X0 + X1) / 2, DECK - 0.16, Z1 - 0.02, X1 - X0, 0.3, 0.08, TIM_D, 0);
      // rails round the open sides, gaps at the stairs
      railing(m, X1 - 0.08, DECK, Z0, STAIR_Z - STAIR_W / 2);
      railing(m, X1 - 0.08, DECK, STAIR_Z + STAIR_W / 2, Z1);
      m.push().rotate(0, Math.PI / 2, 0);
      // (after the turn, local z runs along the old x and local x along the old -z)
      railing(m, -Z1 + 0.08, DECK, ESTAIR_X + 1.0, X1);
      railing(m, -Z0 - 0.08, DECK, 9.4, X1);
      m.pop();

      // ---- the name board on a gantry over the back of the strip, lettered for the train and for the cavern
      for (const z of [-0.6, 5.0]) {
        m.box(X0 + 0.1, DECK + 2.1, z, 0.18, 4.2, 0.18, TIM_D, 0);
        m.rod([X0 + 0.1, DECK + 3.0, z + (z < 0 ? 0.1 : -0.1)], [X0 + 0.1, DECK + 4.05, z + (z < 0 ? 1.0 : -1.0)], 0.05, 0.05, 4, TIM_D, 0);
      }
      m.box(X0 + 0.1, DECK + 4.2, 2.2, 0.2, 0.22, 6.4, shade(TIM, 1.1), 0);
      m.box(X0 + 0.1, DECK + 3.42, 2.2, 0.1, 1.0, 5.3, 0x2c2420, 0);
      for (const turn of [Math.PI / 2, -Math.PI / 2]) {
        m.push().translate(X0 + 0.1, DECK + 3.42, 2.2).rotate(0, turn, 0);
        d.sign(m, 'UNDERHALT', 0, 0, 0.065, 5.1, 0.84, { bg: '#e8dcc0', ink: '#2c2420', border: '#2c2420', sub: 'Brasscap & Sorrow R.R. · 750 ft below the rim' });
        m.pop();
      }
      hang(d, m, X0 + 0.1, DECK + 2.55, -0.05, 15);
      spark(m, X0 + 0.1, DECK + 2.55, 4.45);

      // ---- the telegraph hut at the west end of the deck
      {
        const hx = 9.9;
        const hz = -1.75;
        const HW = 3.2; // along x
        const HD = 2.9; // along z
        const HH = 2.5;
        m.push().translate(hx, DECK, hz);
        // walls: boards on all four sides with a door to the east and a lit window to the track and the cavern
        const nb = 8;
        for (let k = 0; k < nb; k++) {
          const u = (k + 0.5) / nb;
          const c = shade(WOOD.grey, 0.72 + 0.3 * hash1(k * 2.9));
          const c2 = shade(WOOD.grey, 0.72 + 0.3 * hash1(k * 4.1 + 2));
          // west wall (solid) and east wall (door in the middle)
          m.box(-HW / 2 + HW * u, HH / 2, -HD / 2, HW / nb - 0.02, HH, 0.07, c, 0);
          if (Math.abs(u - 0.5) > 0.17) m.box(-HW / 2 + HW * u, HH / 2, HD / 2, HW / nb - 0.02, HH, 0.07, c2, 0);
          else m.box(-HW / 2 + HW * u, HH - 0.22, HD / 2, HW / nb - 0.02, 0.44, 0.07, c2, 0);
          // south (track) and north (cavern) walls with a window each
          const win = Math.abs(u - 0.5) < 0.2;
          for (const sx of [-1, 1]) {
            const cc = sx < 0 ? c2 : c;
            if (!win) m.box((sx * HW) / 2, HH / 2, -HD / 2 + HD * u, 0.07, HH, HD / nb - 0.02, cc, 0);
            else {
              m.box((sx * HW) / 2, 0.55, -HD / 2 + HD * u, 0.07, 1.1, HD / nb - 0.02, cc, 0);
              m.box((sx * HW) / 2, HH - 0.25, -HD / 2 + HD * u, 0.07, 0.5, HD / nb - 0.02, cc, 0);
            }
          }
        }
        for (const sx of [-1, 1]) {
          m.box((sx * HW) / 2 - sx * 0.03, 1.55, 0, 0.03, 0.9, 1.1, [3.4, 2.0, 0.75], 0);
          m.box((sx * HW) / 2 + sx * 0.02, 1.55, 0, 0.05, 0.94, 0.05, WOOD.dark, 0);
          m.box((sx * HW) / 2 + sx * 0.02, 1.55, 0, 0.05, 0.05, 1.14, WOOD.dark, 0);
          m.box((sx * HW) / 2 + sx * 0.04, 1.07, 0, 0.12, 0.06, 1.3, WOOD.dark, 0);
        }
        // door, ajar
        m.push().translate(0.5, 0, HD / 2).rotate(0, -0.5, 0);
        m.box(-0.45, 1.0, 0, 0.9, 2.0, 0.05, shade(WOOD.green, 0.9), 0);
        m.box(-0.8, 1.0, 0.04, 0.05, 0.12, 0.05, 0xb8893a, 0.6);
        m.pop();
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box((sx * HW) / 2, HH / 2, (sz * HD) / 2, 0.12, HH + 0.1, 0.12, WOOD.dark, 0);
        // a tin shed roof, and the stove pipe
        m.push().translate(0, HH + 0.22, 0).rotate(0, 0, -0.1);
        for (let k = 0; k < 6; k++) m.box(0, (k % 2) * 0.02, -HD / 2 - 0.2 + (k + 0.5) * ((HD + 0.4) / 6), HW + 0.5, 0.05, (HD + 0.4) / 6 - 0.02, shade(0x7f8388, 0.75 + 0.3 * hash1(k * 3.3)), 0.35);
        m.pop();
        m.cyl(0.9, HH, HH + 1.5, -0.8, 0.09, 0.09, 6, IRON, 0.3);
        m.cyl(0.9, HH + 1.5, HH + 1.62, -0.8, 0.15, 0.12, 6, IRON, 0.3);
        m.push().translate(0, HH - 0.3, HD / 2 + 0.05);
        d.sign(m, 'TELEGRAPH', 0, 0, 0, 1.5, 0.34, { bg: '#2c2420', ink: '#e8c060', border: '#b8893a' });
        m.pop();
        m.pop();
        // the wire: a pole by the hut, and the line running off along the tunnel roof
        telegraphPole(m, hx - 2.0, hz - 0.4, 0, fl);
        m.rod([hx - 2.0, fl + 6.6, hz - 0.4], [hx - 0.9, DECK + HH + 0.2, hz - 0.2], 0.012, 0.012, 3, IRON, 0.2);
        m.rod([hx - 2.0, fl + 6.6, hz - 0.4], [1.2, 6.2, -22], 0.012, 0.012, 3, IRON, 0.2);
        m.rod([hx - 2.0, fl + 6.6, hz + 0.3], [1.0, 6.3, 30], 0.012, 0.012, 3, IRON, 0.2);
      }

      // ---- freight on the deck: cases for the train, a bench, the barrow
      bench(m, 8.2, 0.5, -Math.PI / 2, DECK);
      barrel(m, 11.2, 0.25, DECK);
      barrel(m, 10.5, 4.3, DECK, WOOD.dark);
      barrel(m, 11.2, 4.9, DECK);
      crate(m, 11.0, 6.7, DECK, 0.9, 0.1, WOOD.raw);
      crate(m, 10.0, 6.85, DECK, 0.75, -0.2);
      crate(m, 10.95, 6.7, DECK + 0.9, 0.65, 0.5);
      // mail sacks by the edge of the strip
      for (let k = 0; k < 4; k++) {
        const sx = 3.0 + (k % 2) * 0.5;
        const sz = 5.0 + k * 0.4;
        m.blob(sx, DECK + 0.2 + (k > 2 ? 0.28 : 0), sz, 0.3, 0.22, 0.24, 6, 3, shade(0x6e6048, 0.8 + 0.25 * hash1(k * 3)), 0);
        m.box(sx + 0.24, DECK + 0.3 + (k > 2 ? 0.28 : 0), sz, 0.12, 0.08, 0.1, 0x4a4030, 0);
      }
      // a baggage barrow
      m.push().translate(4.6, DECK, -1.6).rotate(0, 1.2, 0);
      m.box(0, 0.62, 0, 1.0, 0.08, 1.9, PLANK, 0);
      m.box(0, 0.95, -0.92, 1.0, 0.7, 0.06, shade(PLANK, 0.9), 0);
      for (const sx of [-1, 1]) {
        m.push().translate(sx * 0.56, 0.34, 0.1).rotate(0, 0, Math.PI / 2);
        m.cyl(0, -0.03, 0.03, 0, 0.34, 0.34, 8, WOOD.dark, 0);
        m.pop();
        m.rod([sx * 0.4, 0.62, 0.9], [sx * 0.42, 0.85, 1.7], 0.03, 0.03, 4, WOOD.dark, 0);
      }
      m.box(0, 0.86, 0, 0.7, 0.4, 0.5, 0x5a3a2a, 0.1);
      m.box(0.1, 1.15, 0.3, 0.5, 0.2, 0.36, 0x7a6a4a, 0);
      m.pop();
      // a green starting signal at the west end of the strip
      m.box(5.9, DECK + 1.5, -7.2, 0.14, 3.0, 0.14, TIM_D, 0);
      m.box(5.6, DECK + 2.9, -7.2, 0.7, 0.08, 0.08, TIM_D, 0);
      spark(m, 5.3, DECK + 2.6, -7.2, GREEN_LENS);
    },
    f.y,
  );
  d.solid(f.x, f.z, f.yaw, f.y, (X0 + X1) / 2, (DECK + fl) / 2, (Z0 + Z1) / 2, (X1 - X0) / 2, (DECK - fl) / 2, (Z1 - Z0) / 2);
  // rails, hut and stacks are solid too
  d.solid(f.x, f.z, f.yaw, f.y, X1 - 0.08, DECK + 0.55, (Z0 + STAIR_Z - STAIR_W / 2) / 2, 0.07, 0.55, (STAIR_Z - STAIR_W / 2 - Z0) / 2);
  d.solid(f.x, f.z, f.yaw, f.y, X1 - 0.08, DECK + 0.55, (Z1 + STAIR_Z + STAIR_W / 2) / 2, 0.07, 0.55, (Z1 - STAIR_Z - STAIR_W / 2) / 2);
  d.solid(f.x, f.z, f.yaw, f.y, (ESTAIR_X + 1.0 + X1) / 2, DECK + 0.55, Z1 - 0.08, (X1 - ESTAIR_X - 1.0) / 2, 0.55, 0.07);
  d.solid(f.x, f.z, f.yaw, f.y, (9.4 + X1) / 2, DECK + 0.55, Z0 + 0.08, (X1 - 9.4) / 2, 0.55, 0.07);
  d.solid(f.x, f.z, f.yaw, f.y, 9.9, DECK + 1.3, -1.75, 1.65, 1.3, 1.5);
  d.solid(f.x, f.z, f.yaw, f.y, 10.6, DECK + 0.6, 6.7, 1.0, 0.6, 0.6);
  {
    const [px, pz] = loc(f, 7.9, -2.15);
    d.post(px, FY, pz, 0.16, 6);
    let [sx, sz] = loc(f, X1, STAIR_Z);
    steps(d, sx, sz, f.yaw + Math.PI / 2, top, FY, STAIR_W, 2);
    [sx, sz] = loc(f, ESTAIR_X, Z1);
    steps(d, sx, sz, f.yaw, top, FY, 2.0, -1);
  }

  // ---- the ore bin at the west end and the incline that feeds it
  const BX = 8.9;
  const BZ = -5.7;
  const BH = 6.9; // tipping deck above the floor
  const RUNX = 19; // length of the incline
  const footX = BX + 1.5 + RUNX;
  d.place(
    f.x,
    f.z,
    f.yaw,
    (m) => {
      m.translate(0, fl, 0); // y = 0 is the cavern floor from here on
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          m.box(BX + sx * 1.5, BH / 2, BZ + sz * 1.5, 0.28, BH + 0.3, 0.28, shade(TIM, 0.9 + 0.1 * sx), 0);
          // knee braces under the hopper
          m.rod([BX + sx * 1.5, 2.6, BZ + sz * 1.5], [BX + sx * 0.5, 4.1, BZ + sz * 1.5], 0.07, 0.07, 4, TIM_D, 0);
        }
        // cross bracing on all four sides
        m.rod([BX + sx * 1.5, 0.3, BZ - 1.5], [BX + sx * 1.5, 3.7, BZ + 1.5], 0.06, 0.06, 4, shade(TIM, 0.8), 0);
        m.rod([BX + sx * 1.5, 3.7, BZ - 1.5], [BX + sx * 1.5, 0.3, BZ + 1.5], 0.06, 0.06, 4, shade(TIM, 0.8), 0);
        m.rod([BX - 1.5, 0.3, BZ + sx * 1.5], [BX + 1.5, 3.7, BZ + sx * 1.5], 0.06, 0.06, 4, shade(TIM, 0.8), 0);
        m.rod([BX + 1.5, 0.3, BZ + sx * 1.5], [BX - 1.5, 3.7, BZ + sx * 1.5], 0.06, 0.06, 4, shade(TIM, 0.8), 0);
        for (const y of [3.9, BH - 0.1]) {
          m.box(BX + sx * 1.5, y, BZ, 0.2, 0.24, 3.3, shade(TIM, 1.1), 0);
          m.box(BX, y, BZ + sx * 1.5, 3.3, 0.24, 0.2, shade(TIM, 1.1), 0);
        }
      }
      // the hopper: staves, iron bands, a heap of ore on top
      for (let k = 0; k < 6; k++) {
        const y0 = 4.15 + k * 0.42;
        const w0 = 1.7 + k * 0.2;
        m.taper(BX, y0 + 0.2, BZ, w0, 0.4, w0, (w0 + 0.2) / w0, (w0 + 0.2) / w0, shade(PLANK, 0.62 + 0.3 * hash1(k * 4.7)), 0);
      }
      m.box(BX, 4.9, BZ, 2.14, 0.07, 2.14, IRON, 0.4);
      m.box(BX, 5.95, BZ, 2.66, 0.07, 2.66, IRON, 0.4);
      m.blob(BX + 0.1, 6.7, BZ, 1.2, 0.35, 1.2, 6, 2, 0x6a5a52, 0);
      // the chute over the platform to the cars
      m.push().translate(BX - 0.9, 4.45, BZ + 0.3);
      const run = BX - 0.9 - 2.3;
      const ang = Math.atan2(1.0, run);
      m.rotate(0, 0, ang);
      const L = Math.hypot(run, 1.0);
      m.box(-L / 2, 0, 0, L, 0.06, 0.9, shade(RUST, 0.9), 0.25);
      for (const sz of [-1, 1]) m.box(-L / 2, 0.2, sz * 0.45, L, 0.4, 0.05, shade(RUST, 0.75), 0.25);
      for (let k = 0; k < 3; k++) m.box(-0.6 - k * 2.0, 0.1, 0, 0.08, 0.5, 1.02, IRON, 0.4);
      m.blob(-1.0, 0.14, 0, 0.5, 0.12, 0.3, 5, 2, 0x6a5a52, 0);
      m.blob(-3.4, 0.12, 0.1, 0.3, 0.1, 0.25, 5, 2, 0x8a8a96, 0.3);
      m.pop();
      // chute hangers off a post on the back of the strip
      m.box(6.05, 2.4, BZ + 0.3, 0.18, 4.9, 0.18, TIM_D, 0);
      m.box(4.8, 4.75, BZ + 0.3, 2.9, 0.14, 0.14, TIM_D, 0);
      for (const x of [3.6, 5.6]) m.rod([x, 4.7, BZ + 0.3], [x, 4.0 - (x - 2.3) * -0.14, BZ + 0.3], 0.015, 0.015, 3, IRON, 0.3);
      // gate lever
      m.rod([BX - 0.95, 4.5, BZ - 0.3], [BX - 1.4, 3.0, BZ - 0.5], 0.03, 0.03, 4, IRON, 0.4);

      // ---- tipping deck over the bin, and the incline down to the floor
      planks(m, BX - 1.8, BX + 1.6, BZ - 1.0, BZ + 1.0, BH + 0.12, 'z', 9.1, shade(PLANK, 0.85));
      m.box(BX - 1.75, BH + 0.5, BZ, 0.2, 0.7, 1.5, TIM_D, 0); // the stop block
      for (const sz of [-1, 1]) m.box(BX, BH + 1.1, BZ + sz * 1.0, 3.3, 0.07, 0.07, shade(TIM, 1.15), 0);
      for (const sz of [-1, 1]) for (const x of [BX - 1.6, BX, BX + 1.5]) m.box(x, BH + 0.6, BZ + sz * 1.0, 0.09, 1.0, 0.09, TIM, 0);
      const x0 = BX + 1.5;
      const hAt = (x: number) => (BH * (footX - x)) / RUNX;
      // stringers, rails and ties
      for (const sz of [-1, 1]) m.rod([x0, BH - 0.08, BZ + sz * 0.5], [footX, -0.05, BZ + sz * 0.5], 0.11, 0.11, 4, TIM, 0);
      cartTrack(m, [[BX - 1.5, BH + 0.1, BZ], [x0, BH + 0.1, BZ]], 3);
      cartTrack(m, [[x0, BH + 0.08, BZ], [footX, 0.0, BZ]], 5);
      // the haulage rope up the middle to a sheave over the bin
      m.rod([footX + 1.2, 0.5, BZ], [BX - 0.2, BH + 1.75, BZ], 0.018, 0.018, 3, 0x8a7a5a, 0);
      for (const sz of [-1, 1]) m.rod([BX - 0.6, BH + 0.1, BZ + sz * 0.95], [BX - 0.2, BH + 1.9, BZ + sz * 0.3], 0.07, 0.07, 4, TIM_D, 0);
      m.push().translate(BX - 0.2, BH + 1.8, BZ).rotate(0, Math.PI / 2, 0);
      sheave(m, 0, 0, 0, 0.42);
      m.pop();
      // bents
      for (let x = x0 + 3.1; x < footX - 3; x += 3.1) {
        const h = hAt(x);
        for (const sz of [-1, 1]) m.rod([x, -0.2, BZ + sz * (0.75 + h * 0.07)], [x, h - 0.1, BZ + sz * 0.6], 0.12, 0.1, 5, shade(TIM, 0.85 + 0.25 * hash1(x)), 0);
        m.box(x, h - 0.2, BZ, 0.2, 0.2, 1.7, shade(TIM, 1.1), 0);
        if (h > 2.2) {
          m.rod([x, 0.3, BZ - 0.75 - h * 0.06], [x, h - 0.5, BZ + 0.6], 0.045, 0.045, 4, shade(TIM, 0.8), 0);
          m.rod([x, 0.3, BZ + 0.75 + h * 0.06], [x, h - 0.5, BZ - 0.6], 0.045, 0.045, 4, shade(TIM, 0.8), 0);
        }
        if (h > 3.6) m.box(x, h * 0.5, BZ, 0.12, 0.14, 1.6 + h * 0.07, TIM_D, 0);
      }
      // carts: one tipping into the bin, one on its way up
      m.push().translate(BX - 0.75, BH + 0.22, BZ).rotate(0.5, -Math.PI / 2, 0);
      oreCart(m, 0, 0, 0, 0, false);
      m.pop();
      const cx = x0 + 8.4;
      m.push().translate(cx, hAt(cx) + 0.1, BZ).rotate(Math.atan2(BH, RUNX), Math.PI / 2, 0);
      oreCart(m, 0, 0, 0, 0, true);
      m.pop();
      // the foot of the incline: a turnplate, and the track on to the cage
      m.cyl(footX + 1.5, 0, 0.07, BZ, 0.95, 0.95, 12, STEEL, 0.4);
      cartTrack(m, [[footX, 0, BZ], [footX + 0.6, 0, BZ]], 7);
      cartTrack(m, [[footX + 2.3, 0, BZ + 0.5], [footX + 6.2, 0, BZ + 4.6]], 11);
      oreCart(m, footX + 3.6, 0, BZ + 1.85, Math.atan2(3.9, 4.1), true);
      oreCart(m, footX + 4.9, 0, BZ + 3.25, Math.atan2(3.9, 4.1), true);
      // a hand winch for the rope
      m.push().translate(footX + 1.4, 0, BZ - 1.9);
      for (const sz of [-1, 1]) m.taper(0, 0.45, sz * 0.5, 0.9, 0.9, 0.1, 0.3, 1, TIM_D, 0);
      m.push().translate(0, 0.7, 0).rotate(Math.PI / 2, 0, 0);
      m.cyl(0, -0.45, 0.45, 0, 0.22, 0.22, 8, 0x8a7a5a, 0);
      m.cyl(0, 0.5, 0.56, 0, 0.42, 0.42, 10, IRON, 0.4);
      m.pop();
      m.rod([0, 0.7, 0.56], [0.1, 1.1, 0.75], 0.03, 0.03, 4, IRON, 0.4);
      m.pop();
    },
    f.y,
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [px, pz] = loc(f, BX + sx * 1.5, BZ + sz * 1.5);
      d.post(px, FY, pz, 0.2, 6);
    }
  }
  {
    const hAt = (x: number) => (BH * (footX - x)) / RUNX;
    for (let x = BX + 1.5 + 3.1; x < footX - 3; x += 3.1) {
      const h = hAt(x);
      for (const sz of [-1, 1]) {
        const [px, pz] = loc(f, x, BZ + sz * (0.7 + h * 0.035));
        d.post(px, FY, pz, 0.14, Math.min(h, 3));
      }
    }
    // the low end of the incline is a ramp you can't walk through
    const [rx, rz] = loc(f, footX - 2.6, BZ);
    d.solid(rx, rz, f.yaw, FY, 0, 0.5, 0, 2.4, 0.5, 0.6);
    const [wx, wz] = loc(f, footX + 1.4, BZ - 1.9);
    d.post(wx, FY, wz, 0.55, 1.1);
    const [qx, qz] = loc(f, 6.05, BZ + 0.3);
    d.post(qx, FY, qz, 0.14, 5);
  }

  // ---- Crowe's Own hold the platforms: sandbags and overturned carts across both ends of the strip
  {
    const fe = trackFrame(sm + 2 * SEG - 0.5);
    let [ax, az] = loc(fe, 2.9, 0);
    let [bx, bz] = loc(fe, 6.1, 0);
    sandbags(d, ax, az, bx, bz, top, 4);
    const fw = trackFrame(sm - 2 * SEG + 0.6);
    [ax, az] = loc(fw, 2.2, 0);
    [bx, bz] = loc(fw, 4.4, 0.2);
    sandbags(d, ax, az, bx, bz, top, 3);
    d.place(
      fw.x,
      fw.z,
      fw.yaw,
      (m) => {
        m.push().translate(5.3, DECK + 0.5, 0.5).rotate(0, 0.3, Math.PI / 2 - 0.12);
        oreCart(m, 0, -0.5, 0, 0, false);
        m.pop();
        crate(m, 3.4, 1.0, DECK, 0.7, 0.4);
      },
      fw.y,
    );
    d.solid(fw.x, fw.z, fw.yaw, fw.y, 5.3, DECK + 0.5, 0.5, 0.6, 0.5, 0.8);
  }
  // ... and a redoubt on the cavern floor facing the cage: two walls with the way between them
  {
    sandbags(d, 308.6, 457.6, 313.4, 456.6, FY, 4);
    sandbags(d, 318.4, 456.4, 323.4, 457.4, FY, 4);
    sandbags(d, 323.4, 457.4, 324.6, 459.6, FY, 3);
    sandbags(d, 308.6, 457.6, 307.8, 459.4, FY, 3);
    d.place(
      316,
      457,
      0,
      (m) => {
        // boiler-plate mantlets with loopholes, propped behind the bags
        for (const [x, z, yaw] of [
          [-4.7, 1.0, 0.2],
          [5.0, 0.7, -0.15],
        ] as V3[]) {
          m.push().translate(x, 0, z).rotate(-0.16, yaw, 0);
          m.box(-0.5, 0.95, 0, 0.94, 1.9, 0.05, shade(TIN, 0.55), 0.5);
          m.box(0.5, 0.95, 0, 0.94, 1.9, 0.05, shade(TIN, 0.48), 0.5);
          m.box(0, 1.5, -0.03, 0.5, 0.12, 0.03, 0x0c0b0a, 0);
          for (let k = 0; k < 5; k++) for (const sx of [-0.92, -0.06, 0.06, 0.92]) m.box(sx, 0.2 + k * 0.4, -0.03, 0.05, 0.05, 0.02, IRON, 0.6);
          m.rod([-0.6, 1.5, 0.02], [-0.7, 0, 0.9], 0.04, 0.04, 4, TIM_D, 0);
          m.rod([0.6, 1.5, 0.02], [0.7, 0, 0.9], 0.04, 0.04, 4, TIM_D, 0);
          m.pop();
        }
        // an overturned cart blocks the west end, ammunition cases behind the east wall
        m.push().translate(-8.2, 0.5, 2.6).rotate(0, 1.1, Math.PI / 2 + 0.1);
        oreCart(m, 0, -0.5, 0, 0, false);
        m.pop();
        m.blob(-7.6, 0.14, 1.7, 0.5, 0.18, 0.4, 6, 2, 0x6a5a52, 0);
        crate(m, 6.6, 1.6, 0, 0.6, 0.3, WOOD.green);
        crate(m, 7.2, 2.3, 0, 0.6, -0.2, WOOD.green);
        crate(m, 6.7, 1.75, 0.6, 0.55, 0.7, WOOD.green);
        barrel(m, 3.4, 1.7, 0);
      },
      FY,
    );
    d.solid(316, 457, 0, FY, -8.2, 0.5, 2.6, 0.6, 0.5, 0.8);
    d.put('ms_tincrate', 320.2, FY, 459.2, 0.3, 1, 0.95);
    d.put('ms_tincrate', 312.0, FY, 458.9, -0.2, 1, 0.85);
  }

  // ---- the yard east of the platform: the points, a signal, the water crane
  {
    const fsw = trackFrame(sm + 18.4);
    d.place(
      fsw.x,
      fsw.z,
      fsw.yaw,
      (m) => {
        // head blocks out from under the rail, the stand bolted to them
        for (const z of [-0.32, 0.32]) m.box(1.6, -0.2, z, 3.4, 0.17, 0.26, shade(0x3b2a20, 0.9 + z), 0);
        m.taper(2.5, 0.12, 0, 0.62, 0.5, 0.62, 0.55, 0.55, IRON, 0.45);
        m.cyl(2.5, 0.35, 2.9, 0, 0.07, 0.05, 6, IRON, 0.45);
        // the target: a red disc and a white arrow, and the lamp over them
        m.push().translate(2.5, 2.45, 0).rotate(0, 0, Math.PI / 2);
        m.cyl(0, -0.03, 0.03, 0, 0.36, 0.36, 10, 0xa82a20, 0.3);
        m.pop();
        m.box(2.5, 1.85, 0, 0.05, 0.22, 0.8, 0xd8ccb4, 0.2);
        m.box(2.5, 3.02, 0, 0.26, 0.3, 0.26, IRON, 0.4);
        m.box(2.5, 3.02, 0.14, 0.14, 0.16, 0.03, RED_LENS, 0);
        m.box(2.5, 3.02, -0.14, 0.14, 0.16, 0.03, GREEN_LENS, 0);
        m.cyl(2.5, 3.17, 3.3, 0, 0.1, 0.03, 6, IRON, 0.4);
        // the lever, thrown over, with its ball weight
        m.rod([2.5, 0.4, 0], [3.25, 1.35, 0.35], 0.04, 0.035, 5, STEEL, 0.5);
        m.blob(3.02, 1.05, 0.25, 0.17, 0.17, 0.17, 6, 3, IRON, 0.5);
        m.box(3.3, 1.42, 0.37, 0.07, 0.24, 0.07, 0x8a2a20, 0.2);
        // rodding to the blades, and the blades themselves inside the gauge
        m.rod([2.3, -0.06, 0], [0.5, -0.06, 0], 0.03, 0.03, 4, STEEL, 0.5);
        for (const s of [-1, 1]) m.rod([s * 0.6, -0.04, 0], [s * 0.69, -0.04, 5.5], 0.035, 0.02, 4, STEEL, 0.6);
        m.box(0, -0.1, 0.4, 1.3, 0.04, 0.1, STEEL, 0.5);
      },
      fsw.y,
    );
    const [px, pz] = loc(fsw, 2.5, 0);
    d.post(px, FY, pz, 0.32, 1.6);

    const fsg = trackFrame(sm + 13.6);
    d.place(
      fsg.x,
      fsg.z,
      fsg.yaw,
      (m) => {
        m.translate(2.75, fl, 0);
        m.rod([0, -0.3, 0], [0, 6.4, 0], 0.15, 0.1, 6, TIM_D, 0);
        for (let y = 0.5; y < 5.4; y += 0.4) m.box(0.2, y, 0, 0.3, 0.035, 0.035, IRON, 0.3);
        m.rod([0.33, 0.2, 0], [0.33, 5.5, 0], 0.02, 0.02, 3, IRON, 0.3);
        // the arm, at danger, and its spectacle
        m.box(0.85, 5.85, 0.08, 1.5, 0.26, 0.04, 0xa82a20, 0.2);
        m.box(1.3, 5.85, 0.09, 0.16, 0.27, 0.045, 0xd8ccb4, 0.2);
        m.box(-0.22, 5.85, 0.08, 0.4, 0.34, 0.05, IRON, 0.4);
        m.box(-0.22, 5.85, 0.11, 0.2, 0.2, 0.02, RED_LENS, 0);
        m.box(-0.22, 5.85, 0.05, 0.2, 0.2, 0.02, RED_LENS, 0);
        m.cyl(0, 6.4, 6.6, 0, 0.13, 0.02, 6, IRON, 0.4);
        // balance weight and the wire down to the lever frame
        m.rod([0, 1.0, 0.12], [0.5, 0.9, 0.12], 0.03, 0.03, 4, IRON, 0.4);
        m.box(0.55, 0.9, 0.12, 0.2, 0.2, 0.12, IRON, 0.4);
        m.rod([0.1, 1.0, 0.12], [0.1, 5.7, 0.12], 0.01, 0.01, 3, IRON, 0.3);
        d.lamps.push({ pos: m.xf(-0.3, 5.7, 0.5), color: 0xff3020, radius: 10, flicker: 0.03 });
      },
      fsg.y,
    );
    const [gx, gz] = loc(fsg, 2.75, 0);
    d.post(gx, FY, gz, 0.2, 4);

    const fwc = trackFrame(sm + 22.6);
    d.place(
      fwc.x,
      fwc.z,
      fwc.yaw,
      (m) => {
        m.translate(3.0, fl, 0);
        // the column, its swivel head and the jib parked along the line
        m.cyl(0, 0, 0.3, 0, 0.42, 0.34, 8, IRON, 0.45);
        m.cyl(0, 0.3, 4.3, 0, 0.19, 0.16, 8, 0x5a2a22, 0.35);
        m.cyl(0, 4.3, 4.6, 0, 0.24, 0.24, 8, IRON, 0.45);
        m.cyl(0, 4.6, 4.95, 0, 0.16, 0.03, 6, IRON, 0.45);
        m.rod([0, 4.45, 0.2], [-0.15, 4.55, 3.1], 0.13, 0.11, 6, 0x5a2a22, 0.35);
        m.rod([0, 4.45, -0.2], [0, 4.4, -1.1], 0.06, 0.06, 5, IRON, 0.4);
        m.box(0, 4.3, -1.2, 0.34, 0.4, 0.3, IRON, 0.4);
        m.rod([0, 4.95, 0], [-0.15, 4.62, 2.9], 0.012, 0.012, 3, IRON, 0.3);
        // the leather bag on the spout, the pull chain, the valve wheel
        m.cyl(-0.15, 3.5, 4.5, 3.1, 0.13, 0.16, 6, 0x4a3828, 0);
        m.rod([-0.15, 4.5, 2.5], [-0.15, 2.2, 2.4], 0.01, 0.01, 3, IRON, 0.3);
        m.push().translate(0.26, 1.15, 0).rotate(0, 0, Math.PI / 2);
        m.cyl(0, -0.02, 0.02, 0, 0.24, 0.24, 8, 0xa82a20, 0.3);
        m.pop();
        // the main, up the wall to a tank in the rock
        m.rod([0.2, 0.2, 0], [3.2, 0.2, -0.4], 0.09, 0.09, 6, 0x5a2a22, 0.3);
        m.rod([3.2, 0.2, -0.4], [3.6, 6.5, -0.6], 0.09, 0.09, 6, 0x5a2a22, 0.3);
        // a puddle under the spout
        m.cyl(-0.3, 0.005, 0.02, 2.9, 1.1, 1.0, 9, 0x14181c, 0.9);
      },
      fwc.y,
    );
    const [cx, cz] = loc(fwc, 3.0, 0);
    d.post(cx, FY, cz, 0.3, 4);
  }

  // ---- stacked rail and ties, and the Tin Hand's freight
  d.place(
    336.2,
    469.3,
    0.07,
    (m) => {
      for (const x of [-3.2, 0, 3.2]) m.box(x, 0.09, 0, 0.22, 0.18, 1.5, TIM_D, 0);
      for (let l = 0; l < 3; l++) {
        if (l > 0) for (const x of [-2.6, 2.6]) m.box(x, 0.18 + l * 0.22 - 0.02, 0, 0.1, 0.04, 1.3, TIM, 0);
        for (let k = 0; k < 6 - l; k++) {
          const z = -0.55 + k * 0.22 + l * 0.11;
          const y = 0.18 + l * 0.22;
          const c = hash1(k * 3.7 + l * 5.1) > 0.6 ? shade(RUST, 0.9) : shade(STEEL, 0.8 + 0.3 * hash1(k + l));
          const off = (hash1(k * 9.3 + l) - 0.5) * 0.5;
          m.box(off, y + 0.015, z, 8.4, 0.03, 0.14, c, 0.4);
          m.box(off, y + 0.08, z, 8.4, 0.1, 0.03, c, 0.4);
          m.box(off, y + 0.15, z, 8.4, 0.045, 0.075, shade(c, 1.3), 0.6);
        }
      }
      // a keg of spikes and a track gauge leaning on the stack
      barrel(m, -4.8, 0.3, 0, WOOD.dark);
      m.rod([4.5, 0, 0.9], [4.5, 0.85, 0.2], 0.03, 0.03, 4, STEEL, 0.5);
    },
    FY,
  );
  d.solid(336.2, 469.3, 0.07, FY, 0, 0.42, 0, 4.2, 0.42, 0.75);
  d.place(
    338.4,
    464.9,
    0.35,
    (m) => {
      for (let l = 0; l < 5; l++) {
        for (let k = 0; k < 5; k++) {
          const c = shade(0x3b2a20, 0.85 + 0.5 * hash1(k * 3.3 + l * 7.7));
          if (l % 2) m.box(-1.0 + k * 0.5, 0.1 + l * 0.2, (hash1(k + l) - 0.5) * 0.15, 0.24, 0.19, 2.5, c, 0);
          else m.box((hash1(k * 2 + l) - 0.5) * 0.15, 0.1 + l * 0.2, -1.0 + k * 0.5, 2.5, 0.19, 0.24, c, 0);
        }
      }
      m.box(1.9, 0.1, 0.4, 0.24, 0.19, 2.5, 0x3b2a20, 0);
      m.push().translate(-1.9, 0.5, 0.3).rotate(0, 0, 0.42);
      m.box(0, 0, 0, 0.19, 2.5, 0.24, shade(0x3b2a20, 1.2), 0);
      m.pop();
    },
    FY,
  );
  d.solid(338.4, 464.9, 0.35, FY, 0, 0.55, 0, 1.3, 0.55, 1.3);
  // cases with the Tin Hand's mark, stacked for the next train
  {
    const S = 0.88;
    const spots: [number, number, number, number][] = [
      [331.6, 464.6, 0, 0.1],
      [332.5, 464.7, 0, -0.05],
      [333.4, 464.5, 0, 0.2],
      [331.7, 465.55, 0, 0.0],
      [332.6, 465.6, 0, 0.12],
      [332.0, 464.65, 1, 0.3],
      [332.95, 464.6, 1, -0.2],
      [332.1, 465.6, 1, 0.05],
      [332.5, 464.7, 2, 0.5],
      [334.9, 465.8, 0, 0.7],
      [327.3, 462.2, 0, 0.4],
      [328.3, 462.0, 0, -0.1],
      [327.7, 462.1, 1, 0.2],
    ];
    spots.forEach(([x, z, l, yaw], i) => d.put('ms_tincrate', x, FY + l * S * 0.98, z, yaw, 1, 0.8 + 0.3 * hash1(i * 3.7)));
    d.solid(332.5, 465.1, 0.05, FY, 0, 0.9, 0, 1.45, 0.9, 1.0);
    d.solid(327.8, 462.1, 0.1, FY, 0, 0.8, 0, 0.95, 0.8, 0.5);
    d.solid(334.9, 465.8, 0.7, FY, 0, 0.43, 0, 0.43, 0.43, 0.43);
    d.place(
      330.4,
      463.6,
      0,
      (m) => {
        barrel(m, 0, 0, 0, WOOD.dark);
        barrel(m, -0.8, 0.2, 0);
        barrel(m, -0.4, -0.6, 0, WOOD.dark);
        // a tarpaulin thrown over the low end of the stack
        m.taper(3.9, 0.5, 2.3, 1.2, 0.95, 1.1, 0.8, 0.8, 0x5a5c4a, 0);
        // an open case: rifles in straw
        m.push().translate(-2.0, 0, 1.0).rotate(0, 0.5, 0);
        m.box(0, 0.2, 0, 1.5, 0.4, 0.55, 0x7d6648, 0);
        m.box(0, 0.41, 0, 1.36, 0.03, 0.42, 0xb8a060, 0);
        for (let k = 0; k < 3; k++) m.box(0, 0.45, -0.13 + k * 0.13, 1.2, 0.05, 0.05, k % 2 ? 0x4a2a1a : IRON, 0.4);
        m.push().translate(0.2, 0.42, -0.5).rotate(0.9, 0, 0);
        m.box(0, 0.25, 0, 1.5, 0.5, 0.04, 0x7d6648, 0);
        m.pop();
        m.pop();
      },
      FY,
    );
    d.post(330.2, FY, 463.5, 0.7, 0.9);
  }

  // ---- the blacksmith's corner, against the north-east wall
  d.place(
    339.2,
    445.2,
    -0.5,
    (m) => {
      // the hearth: a stone box, a bed of coals, a tin hood and flue up into the dark
      for (let k = 0; k < 3; k++) m.box(0, 0.16 + k * 0.32, -1.6, 2.0 - k * 0.04, 0.3, 1.4 - k * 0.04, shade(0x6a625a, 0.8 + 0.25 * hash1(k * 3)), 0);
      m.box(0, 0.98, -1.6, 1.5, 0.06, 0.95, 0x1a1614, 0);
      m.blob(0.1, 1.02, -1.6, 0.5, 0.1, 0.34, 6, 2, [7, 2.2, 0.4], 0);
      m.blob(-0.3, 1.04, -1.5, 0.25, 0.08, 0.2, 5, 2, [9, 4.2, 0.9], 0);
      m.taper(0, 2.5, -1.6, 2.1, 0.9, 1.5, 0.22, 0.3, shade(0x7f8388, 0.6), 0.3);
      m.cyl(0, 2.9, 9.5, -1.6, 0.2, 0.2, 6, shade(0x7f8388, 0.5), 0.3);
      for (const sx of [-1, 1]) m.box(sx * 1.0, 1.55, -2.2, 0.1, 1.2, 0.1, IRON, 0.3);
      d.lamps.push({ pos: m.xf(0.3, 1.7, -0.9), color: 0xff6a22, radius: 16, flicker: 0.3 });
      d.fires.push(m.xf(0, 1.0, -1.6));
      // bellows on a frame, worked by a pole
      m.push().translate(-1.9, 1.0, -1.6).rotate(0, 0, 0.1);
      m.taper(0, 0, 0, 1.5, 0.12, 0.9, 0.3, 0.5, 0x4a3020, 0);
      m.taper(0, 0.2, 0, 1.5, 0.3, 0.9, 0.3, 0.5, 0x2a2018, 0);
      m.taper(0, 0.4, 0, 1.5, 0.1, 0.9, 0.3, 0.5, 0x4a3020, 0);
      m.pop();
      for (const sz of [-1, 1]) m.box(-2.1, 0.5, -1.6 + sz * 0.4, 0.1, 1.0, 0.1, TIM_D, 0);
      m.rod([-2.3, 1.5, -1.6], [-0.6, 2.6, -0.6], 0.03, 0.03, 4, TIM_D, 0);
      // the anvil on its stump, hammer laid across it
      m.cyl(0.3, 0, 0.6, 0.4, 0.34, 0.3, 7, 0x5a4634, 0);
      m.box(0.3, 0.68, 0.4, 0.26, 0.16, 0.5, IRON, 0.6);
      m.box(0.3, 0.82, 0.4, 0.3, 0.14, 0.78, 0x3a3836, 0.7);
      m.taper(0.3, 0.82, 0.92, 0.26, 0.12, 0.34, 0.2, 0.1, 0x3a3836, 0.7);
      m.rod([0.1, 0.92, 0.3], [0.65, 0.93, 0.55], 0.02, 0.02, 4, 0x8a6a48, 0);
      m.box(0.1, 0.93, 0.3, 0.1, 0.08, 0.2, IRON, 0.5);
      // quench tub and a bar still glowing in the tongs
      barrel(m, 1.5, 0.2, 0, WOOD.dark);
      m.cyl(1.5, 0.9, 0.93, 0.2, 0.3, 0.3, 8, 0x1c2a30, 0.9);
      m.rod([0.9, 1.0, -1.4], [1.7, 1.1, -0.7], 0.018, 0.018, 4, [5, 1.4, 0.3], 0);
      // bench with a vise, and drill steels racked for sharpening
      m.box(2.9, 0.82, -1.0, 0.8, 0.08, 2.2, shade(PLANK, 0.8), 0);
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) m.box(2.9 + sx * 0.32, 0.4, -1.0 + sz * 1.0, 0.09, 0.8, 0.09, TIM_D, 0);
      m.box(2.9, 0.98, -0.2, 0.2, 0.24, 0.3, IRON, 0.5);
      m.rod([2.9, 1.02, -0.4], [2.9, 1.02, 0.15], 0.015, 0.015, 4, STEEL, 0.6);
      m.box(2.8, 0.9, -1.5, 0.3, 0.08, 0.14, IRON, 0.4);
      m.box(3.0, 0.9, -1.8, 0.1, 0.06, 0.36, STEEL, 0.5);
      for (const sz of [-2.6, -0.4]) m.box(4.0, 0.9, sz, 0.1, 1.8, 0.1, TIM_D, 0);
      m.box(4.0, 1.5, -1.5, 0.08, 0.1, 2.3, TIM_D, 0);
      m.box(4.0, 0.25, -1.5, 0.3, 0.1, 2.3, TIM_D, 0);
      for (let k = 0; k < 8; k++) m.rod([3.92, 0.3, -2.4 + k * 0.26], [3.7 - 0.02 * k, 2.0 + 0.2 * hash1(k * 5), -2.4 + k * 0.26], 0.018, 0.018, 4, k % 3 ? STEEL : RUST, 0.5);
      // pick heads and horseshoes on a board, coal in a bin
      m.box(-0.6, 1.5, 2.2, 1.8, 0.9, 0.05, shade(PLANK, 0.7), 0);
      for (const sx of [-1, 1]) m.box(-0.6 + sx * 0.85, 0.95, 2.2, 0.09, 1.9, 0.09, TIM_D, 0);
      for (let k = 0; k < 4; k++) m.box(-1.2 + k * 0.4, 1.55, 2.16, 0.3, 0.06, 0.03, STEEL, 0.5);
      for (let k = 0; k < 4; k++) m.box(-1.2 + k * 0.4, 1.3, 2.16, 0.05, 0.3, 0.03, 0x8a6a48, 0);
      m.box(-2.3, 0.3, 0.8, 1.0, 0.6, 0.8, shade(TIM_D, 0.9), 0);
      m.blob(-2.3, 0.6, 0.8, 0.42, 0.14, 0.32, 6, 2, 0x0e0c0c, 0.2);
      // a lean-to of posts and tin over the work
      for (const [x, z] of [
        [-2.9, -2.5],
        [4.4, -2.9],
        [-2.9, 2.6],
        [4.4, 2.6],
      ] as [number, number][]) m.box(x, 1.75, z, 0.16, 3.6, 0.16, TIM_D, 0);
      m.box(0.75, 3.5, -2.7, 7.6, 0.16, 0.16, TIM, 0);
      m.box(0.75, 3.5, 2.6, 7.6, 0.16, 0.16, TIM, 0);
      spark(m, 3.3, 3.1, 2.6);
    },
    FY,
  );
  {
    const fr = { x: 339.2, z: 445.2, yaw: -0.5 };
    d.solid(fr.x, fr.z, fr.yaw, FY, 0, 0.55, -1.6, 1.0, 0.55, 0.7);
    d.solid(fr.x, fr.z, fr.yaw, FY, 2.9, 0.45, -1.0, 0.4, 0.45, 1.1);
    for (const [x, z, r] of [
      [0.3, 0.4, 0.4],
      [1.5, 0.2, 0.4],
      [-2.9, -2.5, 0.12],
      [4.4, -2.9, 0.12],
      [-2.9, 2.6, 0.12],
      [4.4, 2.6, 0.12],
      [-2.1, -1.6, 0.6],
      [4.0, -1.5, 0.5],
    ] as V3[]) {
      const [px, pz] = loc(fr, x, z);
      d.post(px, FY, pz, r, r > 0.3 ? 1.0 : 3.4);
    }
  }

  // ---- the back door: an iron blast door standing open in a concrete collar
  {
    const path = galleryPath('back_door');
    const p: V3 = [0, 0, 0];
    const t: V3 = [0, 0, 0];
    const s = path.length - 2.4;
    path.at(s, p);
    path.tangent(s, t);
    const yaw = Math.atan2(t[0], t[2]);
    const fr = { x: p[0], z: p[2], yaw };
    const HINGE_X = 2.25;
    const OPEN = 1.36;
    d.place(
      p[0],
      p[2],
      yaw,
      (m) => {
        // the collar: jambs keyed into the rock, a deep lintel, the marks of the form boards
        for (const sx of [-1, 1]) {
          m.box(sx * 3.0, 2.2, 0, 1.5, 5.6, 1.1, shade(CONCRETE, 0.95 + 0.05 * sx), 0);
          for (let k = 0; k < 6; k++) m.box(sx * 3.0, 0.5 + k * 0.72, 0.56, 1.5, 0.03, 0.02, shade(CONCRETE, 0.7), 0);
          m.box(sx * 2.28, 2.0, 0.5, 0.08, 4.1, 0.14, IRON, 0.4);
        }
        m.box(0, 4.75, 0, 7.5, 1.5, 1.1, CONCRETE, 0);
        m.box(0, 4.06, 0.5, 4.6, 0.12, 0.14, IRON, 0.4);
        for (let k = 0; k < 2; k++) m.box(0, 4.4 + k * 0.6, 0.56, 7.5, 0.03, 0.02, shade(CONCRETE, 0.7), 0);
        m.box(0, -0.2, 0, 4.6, 0.3, 1.2, shade(CONCRETE, 0.8), 0);
        // hazard stripes on the jamb edges
        for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) m.box(sx * 2.28, 0.35 + k * 0.8, 0.58, 0.1, 0.4, 0.02, k % 2 ? 0x1a1816 : 0xd0a020, 0);
        m.push().translate(0, 4.85, 0.57);
        d.sign(m, 'MOTHER LODE', 0, 0, 0, 3.8, 0.8, { bg: '#2c2420', ink: '#d8dce0', border: '#8a8e92', sub: 'No man below this door without C. Crowe’s word' });
        m.pop();
        // the leaf, swung out into the cavern
        m.push().translate(HINGE_X, 0, 0.62).rotate(0, OPEN, 0);
        const W = 4.4;
        const H = 3.95;
        m.box(-W / 2, H / 2 + 0.05, 0, W, H, 0.16, 0x3a3634, 0.45);
        for (let k = 0; k < 4; k++) m.box(-W / 2, 0.3 + k * 1.15, 0, W + 0.04, 0.16, 0.24, IRON, 0.5);
        for (const x of [-0.12, -W / 2, -W + 0.12]) m.box(x, H / 2 + 0.05, 0, 0.16, H, 0.24, IRON, 0.5);
        for (const side of [-1, 1]) {
          for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) m.box(-0.3 - i * 0.48, 0.3 + k * 1.15, side * 0.13, 0.06, 0.06, 0.03, 0x5a5856, 0.7);
          // the locking wheel and its bars
          m.push().translate(-W / 2 - 0.9, 2.0, side * 0.16).rotate(Math.PI / 2, 0, 0);
          m.cyl(0, -0.03, 0.03, 0, 0.44, 0.44, 10, 0x8a2a20, 0.4);
          m.cyl(0, -0.06, 0.06, 0, 0.1, 0.1, 6, IRON, 0.5);
          m.pop();
          m.box(-W / 2 - 0.9, 2.0, side * 0.14, 2.6, 0.08, 0.04, STEEL, 0.5);
          // rust weeping from the bottom rail
          m.box(-W / 2, 0.18, side * 0.09, W - 0.3, 0.26, 0.02, shade(RUST, 0.8), 0.1);
        }
        for (const y of [0.5, 2.0, 3.5]) m.cyl(0, y - 0.25, y + 0.25, 0, 0.13, 0.13, 6, IRON, 0.5);
        m.pop();
        hang(d, m, -1.2, 3.75, 0.9, 16);
        spark(m, 1.4, 3.75, 0.9);
      },
      p[1],
    );
    for (const sx of [-1, 1]) d.solid(fr.x, fr.z, yaw, p[1], sx * 3.0, 2.2, 0, 0.75, 2.8, 0.55);
    const [hx, hz] = loc(fr, HINGE_X, 0.62);
    d.solid(hx, hz, yaw + OPEN, p[1], -2.2, 2.0, 0, 2.2, 2.0, 0.14);
  }

  // ---- the west side of the cavern: what came down the shaft and has not gone out yet
  for (let i = 0; i < 9; i++) {
    const a = 2.3 + i * 0.26 + hash1(i * 3.3) * 0.15;
    const fr = 0.66 + 0.2 * hash1(i * 7.7);
    d.put('ore_heap', 322 + Math.cos(a) * 32 * fr, FY - 0.05, 452 + Math.sin(a) * 22 * fr, a * 3, 0.9 + 0.8 * hash1(i * 9.1), 0.8 + 0.3 * hash1(i));
  }
  for (let i = 0; i < 5; i++) {
    const a = -1.2 + i * 0.3;
    d.put('ore_heap', 324 + Math.cos(a) * 20, FY - 0.05, 450 + Math.sin(a) * 15, a * 5, 0.8 + 0.6 * hash1(i * 4.1), 0.8 + 0.3 * hash1(i * 2));
  }
  d.place(
    303.5,
    455.5,
    0.3,
    (m) => {
      // spare timber for sets, stacked on bolsters; lagging boards; a row of empties
      for (const z of [-1.6, 1.6]) m.box(0, 0.1, z, 2.4, 0.2, 0.22, TIM_D, 0);
      for (let l = 0; l < 3; l++) for (let k = 0; k < 6 - l; k++) m.box(-0.85 + k * 0.34 + l * 0.17, 0.36 + l * 0.3, (hash1(k * 3 + l) - 0.5) * 0.4, 0.3, 0.28, 4.4, shade(TIM, 0.8 + 0.4 * hash1(k * 2.7 + l * 5)), 0);
      for (let k = 0; k < 7; k++) m.box(2.6, 0.06 + k * 0.07, 0.3 + (hash1(k) - 0.5) * 0.3, 0.9, 0.06, 3.2, shade(PLANK, 0.7 + 0.4 * hash1(k * 3.9)), 0);
      oreCart(m, -3.4, 0, -4.2, 0.9, false);
      oreCart(m, -2.2, 0, -5.4, 0.7, false);
    },
    FY,
  );
  d.solid(303.5, 455.5, 0.3, FY, 0, 0.6, 0, 1.2, 0.6, 2.3);

  // ---- light: two wheels of lanterns high over the platform and the yard
  chandelier(d, 319.5, FY + 9.5, 468.5, 10.5, 48);
  chandelier(d, 329, FY + 11.5, 452.5, 7.6, 44, 0xffa860);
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

export function buildMinesSouth(d: Dresser, _keep: KeepOut[]): void {
  kinds(d);
  underhalt(d);
  for (const id of ['deep_1', 'deep_2', 'deep_3', 'deep_4', 'mother_lode']) plain(d, id);
}
