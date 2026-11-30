// The canyon floor: Rosa's camp, the Tin Hand camps, the river's edge.
//
// Everything down in the Sorrow that is not the railroad or the Halt. Each
// prop stands on the baked ground at its own spot; positions are surveyed
// against the height map and the game's spawn / chest / post tables.
import type { MeshBuilder } from '../../chars/build';
import { shade, type Col } from '../../chars/build';
import { Rng, hash1 } from '../../core/noise';
import type { Dresser } from '../dress';
import type { KeepOut } from '../scatter';
import { WOOD, barrel, campfire, crate, trough } from '../props/town';

type V3 = [number, number, number];

const IRON: Col = 0x2f2c2a;
const PLANK: Col = 0x8a6a48;
const TIMBER: Col = 0x5a4130;
const TIMBER_LT: Col = 0x74563c;
const BARK: Col = 0x4a3526;
const CUT: Col = 0xb89b70;
const ROPE: Col = 0x9a8460;
const CANVAS: Col = 0xd2c6a6;
const CANVAS_WARM: Col = 0xd9c08c;
const LEATHER: Col = 0x6a3f24;
const STRAW: Col = 0xc9a94e;
const BRASS: Col = 0xc9973a;
const FLAME: Col = [6.5, 3.4, 1.0];
const GLOW: Col = [3.2, 1.7, 0.6];
/** Rosa's colours: the red of her poncho, gold, teal and indigo off a Saltillo blanket. */
const SERAPE: Col[] = [0xa8322a, 0xe0c070, 0x2f6a6a, 0x3a4a7a, 0xd8ccb4];

/** World (x, z) of a point in the local frame of (x, z, yaw): x right, z forward. */
function loc(x: number, z: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

/** Yaw that turns local +z from (ax, az) toward (bx, bz). */
const toward = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az);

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

/** A rope through points (one thin rod per piece). */
function rope(m: MeshBuilder, pts: V3[], r = 0.018, col: Col = ROPE, sides = 3): void {
  for (let i = 0; i < pts.length - 1; i++) m.rod(pts[i]!, pts[i + 1]!, r, r, sides, col, 0);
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

/** A rope lashing round a joint. */
function lash(m: MeshBuilder, x: number, y: number, z: number, r = 0.15, h = 0.16): void {
  m.cyl(x, y - h / 2, y + h / 2, z, r, r, 5, ROPE, 0);
}

/** A hanging lantern (glass, cap, bail) with its light; `lit` false for a cold one. */
function lantern(d: Dresser, m: MeshBuilder, x: number, y: number, z: number, lit = true, radius = 10): void {
  m.box(x, y + 0.22, z, 0.02, 0.3, 0.02, IRON, 0.3);
  m.box(x, y + 0.06, z, 0.22, 0.04, 0.22, IRON, 0.4);
  m.taper(x, y + 0.12, z, 0.2, 0.08, 0.2, 0.4, 0.4, IRON, 0.4);
  m.box(x, y - 0.24, z, 0.2, 0.04, 0.2, IRON, 0.4);
  m.box(x, y - 0.09, z, 0.14, 0.26, 0.14, lit ? FLAME : 0x3a3a32, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * 0.085, y - 0.09, z + sz * 0.085, 0.025, 0.3, 0.025, IRON, 0.3);
  if (lit) d.lamps.push({ pos: m.xf(x, y - 0.1, z), color: 0xffa040, radius, flicker: 0.12 });
}

/** A crooked pole with a lantern hung off its arm. */
function lanternPole(d: Dresser, m: MeshBuilder, h = 2.6, lit = true, radius = 10): void {
  m.rod([0, -0.4, 0], [0.06, h, 0], 0.07, 0.05, 5, TIMBER, 0);
  m.rod([0.04, h - 0.25, 0], [0.62, h - 0.05, 0], 0.035, 0.03, 4, TIMBER_LT, 0);
  lash(m, 0.05, h - 0.2, 0, 0.075, 0.1);
  lantern(d, m, 0.56, h - 0.42, 0, lit, radius);
}

// ====================================================================== cloth and tents

/** A point on a tent's slope: u along the ridge (0..1), v up the cloth (0..1), lifted `off` off the canvas. */
function onSlope(sx: number, W: number, H: number, L: number, u: number, v: number, off: number): V3 {
  const nl = Math.hypot(H, W);
  return [sx * W * (1 - v) + (sx * H * off) / nl, H * v + (W * off) / nl, -L / 2 + L * u];
}

/** The Tin Hand's mark as flat patches in the plane (o, ux, uy): a spread hand about `s` tall. */
function handMark(m: MeshBuilder, at: (x: number, y: number) => V3, s: number, col: Col): void {
  const q = (x0: number, y0: number, x1: number, y1: number) =>
    m.poly([at(x0 * s, y0 * s), at(x1 * s, y0 * s), at(x1 * s, y1 * s), at(x0 * s, y1 * s)], col, 0, 0, true);
  q(-0.27, -0.44, 0.27, 0.02);
  q(-0.15, -0.62, 0.15, -0.44);
  const tops = [0.34, 0.46, 0.5, 0.38];
  for (let i = 0; i < 4; i++) q(-0.27 + i * 0.145, 0.02, -0.27 + i * 0.145 + 0.105, tops[i]!);
  m.poly([at(0.25 * s, -0.4 * s), at(0.52 * s, -0.12 * s), at(0.43 * s, -0.02 * s), at(0.25 * s, -0.2 * s)], col, 0, 0, true);
}

interface TentSpec {
  L?: number;
  /** Half width at the ground. */
  W?: number;
  H?: number;
  col: Col;
  /** Patch colours sewn on (bandit canvas). */
  patches?: Col[];
  /** Paint the red hand on the right-hand slope. */
  hand?: Col;
  seed?: number;
  /** A blanket thrown over the ridge. */
  drape?: Col[];
  bed?: Col;
}

/** An A-frame tent, opening toward local +z: ridge pole, guys and pegs, flaps tied back. */
function aTent(m: MeshBuilder, s: TentSpec): void {
  const L = s.L ?? 3.4;
  const W = s.W ?? 1.55;
  const H = s.H ?? 1.95;
  const rng = new Rng((s.seed ?? 1) * 7919 + 13);
  const z0 = -L / 2;
  const z1 = L / 2;
  const N = 4;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const a = z0 + (L * i) / N;
      const b = z0 + (L * (i + 1)) / N;
      const c = shade(s.col, (sx < 0 ? 0.8 : 0.96) * (0.88 + rng.next() * 0.2));
      const bx = sx * W * 0.47;
      const by = H * 0.5;
      m.grid(
        [
          [{ p: [sx * W, 0, a], col: shade(c, 0.8) }, { p: [sx * W, 0, b], col: shade(c, 0.8) }],
          [{ p: [bx, by, a], col: c }, { p: [bx, by, b], col: c }],
          [{ p: [0, H, a], col: shade(c, 1.06) }, { p: [0, H, b], col: shade(c, 1.06) }],
        ],
        false,
        true,
      );
    }
  }
  m.poly([[-W, 0, z0], [0, H, z0], [W, 0, z0]], shade(s.col, 0.62), 0, 0, true);
  // the way in: darkness, and the two flaps tied back
  m.poly([[-W * 0.56, 0, z1 - 0.05], [0, H * 0.9, z1 - 0.05], [W * 0.56, 0, z1 - 0.05]], 0x15100d, 0, 0, true);
  for (const sx of [-1, 1]) {
    m.poly([[sx * W, 0, z1], [sx * W * 0.56, 0, z1], [0, H, z1]], shade(s.col, 0.84), 0, 0, true);
    m.poly([[sx * W * 0.56, 0, z1], [sx * W * 0.86, 0, z1 + 0.55], [sx * W * 0.1, H * 0.84, z1 + 0.02]], shade(s.col, 1.02), 0, 0, true);
  }
  // poles, guys, pegs
  m.rod([0, 0, z1 + 0.02], [0, H + 0.18, z1 + 0.02], 0.04, 0.035, 4, TIMBER, 0);
  m.rod([0, 0, z0 - 0.02], [0, H + 0.18, z0 - 0.02], 0.04, 0.035, 4, TIMBER, 0);
  m.rod([0, H + 0.02, z0 - 0.2], [0, H + 0.02, z1 + 0.2], 0.035, 0.035, 4, TIMBER_LT, 0);
  for (const sz of [-1, 1]) {
    rope(m, [[0, H + 0.1, sz * (L / 2 + 0.02)], [0, 0.05, sz * (L / 2 + 1.5)]], 0.014);
    m.box(0, 0.08, sz * (L / 2 + 1.5), 0.05, 0.3, 0.05, TIMBER_LT, 0);
  }
  for (const sx of [-1, 1]) {
    for (const u of [0.08, 0.5, 0.92]) {
      const z = z0 + L * u;
      rope(m, [[sx * W * 0.96, 0.08, z], [sx * (W + 0.42), 0.02, z]], 0.012);
      m.box(sx * (W + 0.42), 0.07, z, 0.045, 0.26, 0.045, TIMBER_LT, 0);
    }
  }
  if (s.patches) {
    for (let i = 0; i < 5; i++) {
      const sx = i % 2 ? 1 : -1;
      const u = 0.12 + rng.next() * 0.7;
      const v = 0.12 + rng.next() * 0.62;
      const du = (0.28 + rng.next() * 0.3) / L;
      const dv = 0.12 + rng.next() * 0.1;
      const c = s.patches[i % s.patches.length]!;
      m.poly([onSlope(sx, W, H, L, u, v, 0.02), onSlope(sx, W, H, L, u + du, v + 0.02, 0.02), onSlope(sx, W, H, L, u + du, v + dv, 0.02), onSlope(sx, W, H, L, u - 0.01, v + dv - 0.02, 0.02)], c, 0, 0, true);
    }
  }
  if (s.hand !== undefined) handMark(m, (x, y) => onSlope(1, W, H, L, 0.5 - x / L, 0.46 + y / Math.hypot(W, H), 0.03), 1.25, s.hand);
  if (s.drape) {
    // a blanket over the ridge, stripes running down both slopes
    const n = s.drape.length;
    for (let i = 0; i < n; i++) {
      const u0 = 0.2 + (0.3 * i) / n;
      const u1 = 0.2 + (0.3 * (i + 1)) / n;
      for (const sx of [-1, 1]) m.poly([onSlope(sx, W, H, L, u0, 0.62, 0.025), onSlope(sx, W, H, L, u1, 0.62, 0.025), onSlope(sx, W, H, L, u1, 1, 0.03), onSlope(sx, W, H, L, u0, 1, 0.03)], s.drape[i]!, 0, 0, true);
    }
  }
  if (s.bed !== undefined) bedroll(m, 0.25, z1 - 0.9, 0.08, s.bed, SERAPE[1]!);
}

/** A wall tent: low canvas walls, a pitched fly, the door laced half open and lamplight inside. */
function wallTent(d: Dresser, m: MeshBuilder, col: Col, lit: boolean, seed = 1): void {
  const W = 1.9;
  const L = 4.4;
  const WH = 1.15;
  const H = 2.65;
  const rng = new Rng(seed * 331);
  const z0 = -L / 2;
  const z1 = L / 2;
  const N = 5;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const a = z0 + (L * i) / N;
      const b = z0 + (L * (i + 1)) / N;
      const c = shade(col, (sx < 0 ? 0.8 : 0.95) * (0.9 + rng.next() * 0.18));
      m.grid(
        [
          [{ p: [sx * W, 0, a], col: shade(c, 0.78) }, { p: [sx * W, 0, b], col: shade(c, 0.78) }],
          [{ p: [sx * (W + 0.06), WH, a], col: shade(c, 0.9) }, { p: [sx * (W + 0.06), WH, b], col: shade(c, 0.9) }],
          [{ p: [0, H, a], col: shade(c, 1.05) }, { p: [0, H, b], col: shade(c, 1.05) }],
        ],
        false,
        true,
      );
    }
    // eave poles and their guys
    for (const u of [0, 0.5, 1]) {
      const z = z0 + L * u;
      rope(m, [[sx * (W + 0.06), WH, z], [sx * (W + 1.1), 0.04, z]], 0.012);
      m.box(sx * (W + 1.1), 0.08, z, 0.045, 0.28, 0.045, TIMBER_LT, 0);
    }
  }
  // seams down the roof and a weathered hem round the walls
  for (const sx of [-1, 1]) {
    for (let i = 1; i < N; i++) {
      const z = z0 + (L * i) / N;
      beam(m, [sx * (W + 0.075), WH + 0.01, z], [sx * 0.02, H + 0.015, z], 0.05, 0.012, shade(col, 0.66));
    }
    m.box(sx * (W + 0.01), 0.14, 0, 0.03, 0.28, L, shade(col, 0.6), 0);
    m.box(sx * (W + 0.07), WH, 0, 0.05, 0.07, L + 0.1, shade(col, 0.7), 0);
  }
  // the fly: a square of canvas out over the door on two poles
  {
    const fz = z1 + 2.1;
    const c = shade(col, 0.92);
    m.grid(
      [
        [{ p: [-1.5, H - 0.25, z1 + 0.02], col: c }, { p: [0, H + 0.02, z1 + 0.02], col: shade(c, 1.06) }, { p: [1.5, H - 0.25, z1 + 0.02], col: c }],
        [{ p: [-1.6, 2.02, z1 + 1.1], col: shade(c, 0.9) }, { p: [0, 2.12, z1 + 1.1], col: shade(c, 0.96) }, { p: [1.6, 2.02, z1 + 1.1], col: shade(c, 0.9) }],
        [{ p: [-1.65, 2.05, fz], col: shade(c, 0.8) }, { p: [0, 1.94, fz], col: shade(c, 0.86) }, { p: [1.65, 2.05, fz], col: shade(c, 0.8) }],
      ],
      false,
      true,
    );
    for (const sx of [-1, 1]) {
      m.rod([sx * 1.65, -0.3, fz], [sx * 1.65, 2.2, fz], 0.045, 0.04, 5, TIMBER, 0);
      rope(m, [[sx * 1.65, 2.1, fz], [sx * 2.5, 0.04, fz + 1.0]], 0.012);
      m.box(sx * 2.5, 0.08, fz + 1.0, 0.045, 0.28, 0.045, TIMBER_LT, 0);
    }
  }
  const gable = (z: number, c: Col): void => {
    m.poly([[-W, 0, z], [-W - 0.06, WH, z], [0, H, z], [W + 0.06, WH, z], [W, 0, z]], c, 0, 0, true);
  };
  gable(z0, shade(col, 0.62));
  // front: the door is a dark slot with one flap hooked back and light inside
  m.poly([[-W, 0, z1], [-W - 0.06, WH, z1], [0, H, z1], [-0.55, 0, z1]], shade(col, 0.86), 0, 0, true);
  m.poly([[W, 0, z1], [W + 0.06, WH, z1], [0, H, z1], [0.55, 0, z1]], shade(col, 0.82), 0, 0, true);
  m.poly([[-0.55, 0, z1 - 0.04], [0, H * 0.96, z1 - 0.04], [0.55, 0, z1 - 0.04]], lit ? shade(GLOW, 0.55) : 0x15100d, 0, 0, true);
  m.poly([[0.55, 0, z1], [1.25, 0, z1 + 0.35], [0.05, H * 0.82, z1 + 0.02]], shade(col, 1.03), 0, 0, true);
  // poles: uprights at both gables, a ridge, a stub of stove pipe
  for (const z of [z0 - 0.02, z1 + 0.02]) m.rod([0, 0, z], [0, H + 0.22, z], 0.05, 0.04, 5, TIMBER, 0);
  m.rod([0, H + 0.03, z0 - 0.25], [0, H + 0.03, z1 + 0.25], 0.04, 0.04, 4, TIMBER_LT, 0);
  m.cyl(-0.9, H * 0.55, H + 0.55, -L * 0.22, 0.09, 0.09, 6, IRON, 0.4);
  m.cyl(-0.9, H + 0.55, H + 0.64, -L * 0.22, 0.15, 0.08, 6, IRON, 0.4);
  for (const sz of [-1, 1]) {
    rope(m, [[0, H + 0.12, sz * (L / 2 + 0.02)], [0, 0.05, sz * (L / 2 + 1.9)]], 0.014);
    m.box(0, 0.08, sz * (L / 2 + 1.9), 0.05, 0.3, 0.05, TIMBER_LT, 0);
  }
  if (lit) d.lamps.push({ pos: m.xf(0, 1.3, z1 - 0.6), color: 0xffa040, radius: 7, flicker: 0.1 });
}

/** A lean-to: two forked posts, a ridge pole, canvas pegged down behind. Open toward local +z. */
function leanTo(m: MeshBuilder, col: Col, seed = 1, w = 3.4): void {
  const rng = new Rng(seed * 577);
  const hw = w / 2;
  const H = 1.85;
  const ZF = 0.9;
  const ZB = -1.5;
  for (const sx of [-1, 1]) {
    m.rod([sx * hw, -0.3, ZF], [sx * hw, H + 0.25, ZF], 0.06, 0.05, 5, TIMBER, 0);
    m.rod([sx * hw, H + 0.02, ZF], [sx * (hw + 0.16), H + 0.3, ZF + 0.05], 0.035, 0.025, 4, TIMBER, 0);
    lash(m, sx * hw, H, ZF, 0.075, 0.12);
    // rafters
    m.rod([sx * hw, H, ZF], [sx * hw, 0.02, ZB], 0.04, 0.035, 4, TIMBER_LT, 0);
  }
  m.rod([-hw - 0.3, H, ZF], [hw + 0.3, H, ZF], 0.05, 0.045, 5, TIMBER_LT, 0);
  const N = 5;
  for (let i = 0; i < N; i++) {
    const a = -hw + (w * i) / N;
    const b = -hw + (w * (i + 1)) / N;
    const c = shade(col, 0.82 + rng.next() * 0.22);
    m.grid(
      [
        [{ p: [a, 0.02, ZB], col: shade(c, 0.78) }, { p: [b, 0.02, ZB], col: shade(c, 0.78) }],
        [{ p: [a, H * 0.5 - 0.06, (ZF + ZB) / 2], col: c }, { p: [b, H * 0.5 - 0.06, (ZF + ZB) / 2], col: c }],
        [{ p: [a, H + 0.03, ZF + 0.04], col: shade(c, 1.05) }, { p: [b, H + 0.03, ZF + 0.04], col: shade(c, 1.05) }],
      ],
      false,
      true,
    );
  }
  // one side closed with a triangle of canvas, the other open
  m.poly([[-hw, 0, ZB], [-hw, H, ZF], [-hw, 0, ZF]], shade(col, 0.7), 0, 0, true);
  for (const x of [-hw, 0, hw]) m.box(x, 0.06, ZB - 0.1, 0.045, 0.24, 0.045, TIMBER_LT, 0);
}

/** A bedroll laid out along local z, pillow roll at the -z end. */
function bedroll(m: MeshBuilder, x: number, z: number, yaw: number, col: Col, band: Col): void {
  m.push().translate(x, 0, z).rotate(0, yaw, 0);
  m.box(0, 0.05, 0.1, 0.72, 0.07, 1.7, col, 0);
  m.box(0, 0.09, 0.45, 0.74, 0.03, 0.2, band, 0);
  m.box(0, 0.09, -0.1, 0.74, 0.03, 0.08, band, 0);
  m.rod([-0.36, 0.13, -0.88], [0.36, 0.13, -0.88], 0.13, 0.13, 6, shade(col, 0.8), 0);
  for (const sx of [-0.2, 0.2]) m.rod([sx - 0.03, 0.13, -0.88], [sx + 0.03, 0.13, -0.88], 0.14, 0.14, 6, LEATHER, 0);
  m.pop();
}

/** A stockman's saddle over a striped blanket, sitting on something at height y (spine along local x). */
function saddle(m: MeshBuilder, x: number, y: number, z: number, yaw: number, stripes: Col[]): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  const n = stripes.length;
  for (let i = 0; i < n; i++) {
    const cx = -0.36 + (0.72 * (i + 0.5)) / n;
    m.box(cx, 0.03, 0, 0.72 / n, 0.05, 0.56, stripes[i]!, 0);
    for (const sz of [-1, 1]) m.box(cx, -0.17, sz * 0.29, 0.72 / n, 0.4, 0.035, shade(stripes[i]!, 0.86), 0);
  }
  m.blob(0, 0.14, 0, 0.3, 0.1, 0.22, 6, 2, LEATHER, 0.25);
  m.push().translate(-0.25, 0.23, 0).rotate(0, 0, 0.35);
  m.box(0, 0, 0, 0.07, 0.2, 0.38, shade(LEATHER, 0.85), 0.25);
  m.pop();
  m.taper(0.22, 0.2, 0, 0.16, 0.2, 0.3, 0.6, 0.5, shade(LEATHER, 0.9), 0.25);
  m.cyl(0.24, 0.3, 0.42, 0, 0.03, 0.035, 5, shade(LEATHER, 0.7), 0.3);
  m.cyl(0.24, 0.42, 0.45, 0, 0.06, 0.06, 6, shade(LEATHER, 1.2), 0.3);
  for (const sz of [-1, 1]) {
    m.box(0, -0.1, sz * 0.32, 0.5, 0.36, 0.03, shade(LEATHER, 0.75), 0.2);
    m.box(0.03, -0.5, sz * 0.33, 0.07, 0.5, 0.025, shade(LEATHER, 0.6), 0.2);
    m.box(0.03, -0.78, sz * 0.33, 0.13, 0.1, 0.05, WOOD.tan, 0);
  }
  m.pop();
}

/** A rail on two trestles with saddles thrown over it (rail along local x). */
function saddleRail(m: MeshBuilder, len: number, saddles: Col[][]): void {
  const y = 1.05;
  for (const sx of [-1, 1]) {
    const x = sx * (len / 2 - 0.25);
    m.rod([x, -0.2, -0.42], [x, y + 0.12, 0.08], 0.05, 0.045, 4, TIMBER, 0);
    m.rod([x, -0.2, 0.42], [x, y + 0.12, -0.08], 0.05, 0.045, 4, TIMBER, 0);
    lash(m, x, y - 0.02, 0, 0.09, 0.1);
  }
  m.rod([-len / 2, y, 0], [len / 2, y, 0], 0.075, 0.07, 6, TIMBER_LT, 0);
  saddles.forEach((st, i) => saddle(m, -len / 2 + ((i + 0.5) * len) / saddles.length + (i % 2 ? 0.05 : -0.04), y + 0.08, 0, i % 2 ? 0.06 : -0.05, st));
  // a bridle hung off the end
  rope(m, [[len / 2 - 0.08, y, 0.02], [len / 2 - 0.02, y - 0.5, 0.06], [len / 2 - 0.14, y - 0.52, 0.05], [len / 2 - 0.1, y, -0.02]], 0.014, LEATHER);
}

/** Rifles stacked muzzles-up in a cone. */
function rifleStack(m: MeshBuilder, n = 4): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const bx = Math.cos(a) * 0.36;
    const bz = Math.sin(a) * 0.36;
    const tx = -Math.cos(a) * 0.05;
    const tz = -Math.sin(a) * 0.05;
    const mid: V3 = [bx + (tx - bx) * 0.42, 0.52, bz + (tz - bz) * 0.42];
    m.rod([bx, 0, bz], mid, 0.05, 0.035, 4, i % 2 ? 0x6b4428 : 0x5a3620, 0.15);
    m.rod(mid, [tx, 1.26, tz], 0.02, 0.016, 4, IRON, 0.5);
    m.box(mid[0], mid[1] + 0.05, mid[2], 0.05, 0.1, 0.05, BRASS, 0.7);
  }
  lash(m, 0, 1.0, 0, 0.07, 0.05);
}

/** A cook pot hung from a tripod (stand it over a fire). */
function cookTripod(m: MeshBuilder): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    m.rod([Math.cos(a) * 0.95, -0.1, Math.sin(a) * 0.95], [-Math.cos(a) * 0.08, 2.05, -Math.sin(a) * 0.08], 0.035, 0.03, 4, IRON, 0.4);
  }
  lash(m, 0, 1.86, 0, 0.07, 0.08);
  m.rod([0, 1.84, 0], [0, 0.98, 0], 0.012, 0.012, 3, IRON, 0.5);
  m.loft(
    [
      { p: [0, 0.5, 0], rx: 0.2, rz: 0.2, col: 0x1c1a19, gloss: 0.4 },
      { p: [0, 0.62, 0], rx: 0.3, rz: 0.3, col: 0x242120, gloss: 0.4 },
      { p: [0, 0.86, 0], rx: 0.3, rz: 0.3, col: 0x2b2826, gloss: 0.4 },
    ],
    8,
    true,
    false,
  );
  m.cyl(0, 0.82, 0.83, 0, 0.27, 0.27, 8, 0x8a4a22, 0.3);
  m.rod([-0.3, 0.86, 0], [0, 0.99, 0], 0.012, 0.012, 3, IRON, 0.5);
  m.rod([0.3, 0.86, 0], [0, 0.99, 0], 0.012, 0.012, 3, IRON, 0.5);
}

/** A log to sit on, along local x. */
function logSeat(m: MeshBuilder, x: number, z: number, yaw: number, len = 1.9, r = 0.21): void {
  m.push().translate(x, r * 0.8, z).rotate(0, yaw, 0);
  m.rod([-len / 2, 0, 0], [len / 2, 0, 0], r, r * 0.92, 7, BARK, 0);
  m.rod([-len / 2 - 0.01, 0, 0], [-len / 2 + 0.01, 0, 0], r * 0.86, r * 0.86, 7, CUT, 0);
  m.rod([len / 2 - 0.01, 0, 0], [len / 2 + 0.01, 0, 0], r * 0.8, r * 0.8, 7, CUT, 0);
  m.pop();
}

/** A sack of feed or flour, slumped. */
function sack(m: MeshBuilder, x: number, z: number, y = 0, col: Col = 0xb8a57c, s = 1): void {
  m.blob(x, y + 0.22 * s, z, 0.3 * s, 0.24 * s, 0.24 * s, 6, 2, col, 0);
  m.cyl(x + 0.02, y + 0.4 * s, y + 0.52 * s, z, 0.07 * s, 0.11 * s, 5, shade(col, 0.85), 0);
}

function hayBale(m: MeshBuilder, x: number, z: number, y: number, yaw: number): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.box(0, 0.26, 0, 1.0, 0.5, 0.55, STRAW, 0);
  m.box(0, 0.53, 0, 0.9, 0.06, 0.48, shade(STRAW, 1.12), 0);
  for (const sx of [-0.28, 0.28]) m.box(sx, 0.26, 0, 0.03, 0.53, 0.58, shade(STRAW, 0.6), 0);
  m.pop();
}

/** A coil of rope lying flat or hung (set `up` to stand it on edge). */
function coil(m: MeshBuilder, x: number, y: number, z: number, r = 0.22, up = false, col: Col = ROPE): void {
  m.push().translate(x, y, z);
  if (up) m.rotate(Math.PI / 2, 0, 0);
  for (let k = 0; k < 3; k++) {
    const rr = r - k * 0.03;
    const pts: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push([Math.cos(a) * rr, k * 0.035, Math.sin(a) * rr]);
    }
    rope(m, pts, 0.022, shade(col, 0.9 + k * 0.08), 3);
  }
  m.pop();
}

// ====================================================================== wheels and wagons

/** A spoked wagon wheel standing in the local YZ plane (axle along x) at (x, y, z). */
function wheel(m: MeshBuilder, x: number, y: number, z: number, r: number, col: Col = TIMBER): void {
  m.push().translate(x, y, z);
  const N = 10;
  const chord = 2 * r * Math.sin(Math.PI / N) * 1.08;
  for (let i = 0; i < N; i++) {
    m.push().rotate((i / N) * Math.PI * 2, 0, 0);
    m.box(0, r - 0.04, 0, 0.07, 0.09, chord, shade(col, 0.85 + (i % 3) * 0.08), 0);
    if (i % 2 === 0) m.box(0, r - 0.005, 0, 0.075, 0.02, chord, IRON, 0.4);
    m.box(0, r * 0.5, 0, 0.035, r - 0.1, 0.045, WOOD.tan, 0);
    m.pop();
  }
  m.push().rotate(0, 0, Math.PI / 2);
  m.cyl(0, -0.1, 0.1, 0, 0.1, 0.1, 6, IRON, 0.4);
  m.pop();
  m.pop();
}

/** A freight wagon bed on its running gear (length along local z, tongue toward +z). */
function wagonBed(m: MeshBuilder, seed: number, opts: { wheels?: boolean[]; col?: Col; tongue?: boolean } = {}): void {
  const col = opts.col ?? WOOD.raw;
  const rng = new Rng(seed * 811);
  const on = opts.wheels ?? [true, true, true, true];
  if (on[0]) wheel(m, -0.92, 0.5, 1.25, 0.5);
  if (on[1]) wheel(m, 0.92, 0.5, 1.25, 0.5);
  if (on[2]) wheel(m, -0.92, 0.62, -1.25, 0.62);
  if (on[3]) wheel(m, 0.92, 0.62, -1.25, 0.62);
  m.rod([-0.95, 0.5, 1.25], [0.95, 0.5, 1.25], 0.05, 0.05, 4, IRON, 0.3);
  m.rod([-0.95, 0.62, -1.25], [0.95, 0.62, -1.25], 0.05, 0.05, 4, IRON, 0.3);
  m.box(0, 0.72, 0, 0.16, 0.14, 2.7, TIMBER, 0);
  for (const z of [1.25, -1.25]) m.box(0, 0.84, z, 1.5, 0.14, 0.2, TIMBER, 0);
  // bed: floor planks, two side boards a side, end gates
  for (let i = 0; i < 5; i++) m.box(-0.6 + i * 0.3, 0.96, 0, 0.29, 0.07, 3.5, shade(col, 0.74 + rng.next() * 0.3), 0);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 2; k++) m.box(sx * 0.76, 1.16 + k * 0.3, 0, 0.06, 0.28, 3.5, shade(col, 0.78 + rng.next() * 0.3), 0);
    for (const z of [-1.5, -0.5, 0.5, 1.5]) m.box(sx * 0.81, 1.26, z, 0.05, 0.62, 0.09, shade(TIMBER, 1.1), 0);
  }
  for (const sz of [-1, 1]) m.box(0, 1.3, sz * 1.74, 1.5, 0.58, 0.06, shade(col, 0.72), 0);
  if (opts.tongue ?? true) {
    m.rod([0, 0.62, 1.7], [0, 0.34, 4.3], 0.055, 0.045, 4, WOOD.grey, 0);
    m.box(0, 0.6, 2.25, 1.3, 0.07, 0.09, WOOD.grey, 0);
  }
}

/** Rosa's chuck wagon: canvas over bows, the chuck box at the tail, a striped fly off the right side. */
function chuckWagon(d: Dresser, m: MeshBuilder): void {
  wagonBed(m, 3, { col: 0x7a5a3c });
  // seat and footboard
  m.box(0, 1.78, 1.55, 1.5, 0.08, 0.46, TIMBER, 0);
  m.box(0, 2.02, 1.34, 1.5, 0.42, 0.06, TIMBER_LT, 0);
  m.box(0, 1.38, 1.95, 1.4, 0.06, 0.4, TIMBER, 0);
  m.rod([0.86, 1.0, 1.0], [0.92, 2.2, 0.82], 0.03, 0.025, 4, IRON, 0.4); // brake
  // bows and the cover over the back two thirds
  const zc = [-1.74, -1.1, -0.45, 0.2, 0.85];
  const rows: { p: V3; col?: Col }[][] = [];
  zc.forEach((z, k) => {
    const row: { p: V3; col?: Col }[] = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI;
      const flare = k === 0 || k === zc.length - 1 ? 1.06 : 1;
      row.push({ p: [Math.cos(a) * 0.88 * flare, 1.42 + Math.sin(a) * 1.3 * flare, z], col: shade(CANVAS, (0.8 + ((k + i) % 2) * 0.1) * (i < 2 ? 0.85 : 1)) });
    }
    rows.push(row);
    for (let i = 0; i < 6; i++) m.rod(row[i]!.p, row[i + 1]!.p, 0.022, 0.022, 3, TIMBER_LT, 0);
  });
  m.grid(rows, false, true);
  // dark under the cover at both ends
  for (const z of [-1.7, 0.82]) {
    const pts: V3[] = [];
    for (let i = 0; i <= 6; i++) pts.push([Math.cos((i / 6) * Math.PI) * 0.82, 1.42 + Math.sin((i / 6) * Math.PI) * 1.22, z]);
    m.poly(pts, 0x1a1512, 0, 0, true);
  }
  // the chuck box: a cupboard of drawers at the tail, its lid dropped as the cook's table
  m.push().translate(0, 1.0, -2.02);
  m.box(0, 0.62, 0, 1.5, 1.25, 0.5, 0x6a4a30, 0);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      m.box(-0.48 + c * 0.48, 0.2 + r * 0.38, -0.26, 0.42, 0.32, 0.03, shade(0x8a6642, 0.8 + hash1(r * 7 + c * 3) * 0.3), 0);
      m.box(-0.48 + c * 0.48, 0.2 + r * 0.38, -0.285, 0.06, 0.04, 0.03, BRASS, 0.8);
    }
  }
  m.box(0, 0.0, -0.75, 1.5, 0.06, 1.0, shade(PLANK, 0.95), 0);
  m.rod([0, -0.02, -1.15], [0, -1.0, -1.05], 0.035, 0.03, 4, TIMBER, 0);
  // on the table: the coffee pot, tin plates, a dutch oven
  m.taper(-0.42, 0.2, -0.8, 0.22, 0.34, 0.22, 0.7, 0.7, 0x2c3a44, 0.6);
  m.rod([-0.34, 0.24, -0.8], [-0.2, 0.36, -0.8], 0.025, 0.015, 4, 0x2c3a44, 0.6);
  for (let i = 0; i < 4; i++) m.cyl(0.1, 0.035 + i * 0.022, 0.05 + i * 0.022, -0.95, 0.15, 0.15, 8, 0x9aa0a4, 0.7);
  m.cyl(0.46, 0.03, 0.2, -0.62, 0.2, 0.2, 8, 0x1c1a19, 0.4);
  m.cyl(0.46, 0.2, 0.24, -0.62, 0.22, 0.22, 8, 0x242120, 0.4);
  m.pop();
  // water barrel lashed to the near side, a skillet and a lantern off the bows
  barrel(m, -1.12, -0.2, 0.95, WOOD.dark);
  m.box(-1.12, 0.92, -0.2, 0.7, 0.07, 0.7, TIMBER, 0);
  m.cyl(-0.94, 1.5, 1.54, 1.0, 0.17, 0.17, 8, 0x1c1a19, 0.4);
  // the fly: striped canvas from the bows out to two poles on the right
  const FX = 3.7;
  const fz0 = -2.1;
  const fz1 = 1.2;
  const stripes = 7;
  for (let i = 0; i < stripes; i++) {
    const a = fz0 + ((fz1 - fz0) * i) / stripes;
    const b = fz0 + ((fz1 - fz0) * (i + 1)) / stripes;
    const c = i % 2 ? shade(SERAPE[0]!, 0.95) : shade(CANVAS_WARM, 0.95);
    m.grid(
      [
        [{ p: [0.7, 2.5, a], col: c }, { p: [0.7, 2.5, b], col: c }],
        [{ p: [(0.7 + FX) / 2, 2.2, a], col: shade(c, 0.92) }, { p: [(0.7 + FX) / 2, 2.2, b], col: shade(c, 0.92) }],
        [{ p: [FX, 2.12, a], col: shade(c, 0.88) }, { p: [FX, 2.12, b], col: shade(c, 0.88) }],
        [{ p: [FX + 0.08, 1.92, a], col: shade(c, 0.74) }, { p: [FX + 0.08, 1.92, b], col: shade(c, 0.74) }],
      ],
      false,
      true,
    );
  }
  for (const z of [fz0 + 0.05, fz1 - 0.05]) {
    m.rod([FX, -0.3, z], [FX, 2.3, z], 0.05, 0.04, 5, TIMBER, 0);
    rope(m, [[FX, 2.2, z], [FX + 1.3, 0.04, z + (z < 0 ? -0.5 : 0.5)]], 0.014);
    m.box(FX + 1.3, 0.08, z + (z < 0 ? -0.5 : 0.5), 0.05, 0.28, 0.05, TIMBER_LT, 0);
  }
  m.rod([FX, 2.14, fz0], [FX, 2.14, fz1], 0.035, 0.035, 4, TIMBER_LT, 0);
  lantern(d, m, FX - 0.25, 1.8, fz0 + 0.5, true, 9);
  // under the fly: a plank on two barrels, sacks, a crate of tins
  barrel(m, 2.5, -1.3);
  barrel(m, 2.5, 0.3);
  m.box(2.5, 0.97, -0.5, 0.6, 0.06, 2.3, shade(PLANK, 0.9), 0);
  m.box(2.5, 1.06, -1.0, 0.36, 0.12, 0.3, 0x9aa0a4, 0.6);
  m.cyl(2.45, 1.0, 1.26, -0.1, 0.11, 0.09, 6, 0x6a3a22, 0.3);
  m.cyl(2.6, 1.0, 1.18, 0.25, 0.08, 0.07, 6, 0x35523a, 0.7);
  sack(m, 1.5, 0.9, 0, 0xc2b08a);
  sack(m, 1.85, 1.25, 0, 0xb8a57c, 0.9);
  sack(m, 1.6, 1.1, 0.4, 0xc9b890, 0.85);
  crate(m, 3.1, 0.9, 0, 0.62, 0.3);
}

// ====================================================================== towers and corrals

interface TowerSpec {
  H: number;
  base: number;
  top: number;
  wood?: Col;
  roof?: 'canvas' | 'plank' | 'none';
  roofCol?: Col;
  /** Pennant colours (a long swallow-tail off a mast), or none. */
  flag?: Col[];
  lamp?: boolean;
  /** Rags and the gang's mark hung off the rail. */
  hand?: Col;
  seed?: number;
}

/** A lashed-pole look-out: four raking legs, a plank floor, a rail, a ladder up the +z face. */
function tower(d: Dresser, x: number, z: number, yaw: number, s: TowerSpec): void {
  const g = d.ground;
  const gy = g.heightAt(x, z);
  const H = s.H;
  const hb = s.base / 2;
  const ht = s.top / 2;
  const wood = s.wood ?? TIMBER;
  const rng = new Rng((s.seed ?? 1) * 4409);
  const roofY = H + 2.15;
  const legTop = s.roof && s.roof !== 'none' ? roofY : H + 1.05;
  const legAt = (sx: number, sz: number, y: number): V3 => {
    const t = Math.min(1, Math.max(0, y / H));
    return [sx * (hb + (ht - hb) * t), y, sz * (hb + (ht - hb) * t)];
  };
  d.place(
    x,
    z,
    yaw,
    (m) => {
      const corners: [number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      for (const [sx, sz] of corners) {
        const [wx, wz] = loc(x, z, yaw, sx * hb, sz * hb);
        const foot = Math.min(0, g.heightAt(wx, wz) - gy) - 0.5;
        m.rod([sx * hb, foot, sz * hb], [sx * ht, legTop + (sx * sz > 0 ? 0.12 : 0), sz * ht], 0.13, 0.085, 5, shade(wood, 0.85 + rng.next() * 0.3), 0);
      }
      // girts, braces and lashings, level by level
      const levels = Math.max(2, Math.round(H / 2.3));
      for (let k = 0; k <= levels; k++) {
        const y = 0.5 + ((H - 0.75) * k) / levels;
        for (let i = 0; i < 4; i++) {
          const a = corners[i]!;
          const b = corners[(i + 1) % 4]!;
          const pa = legAt(a[0], a[1], y);
          const pb = legAt(b[0], b[1], y);
          m.rod(pa, pb, 0.055, 0.05, 4, shade(wood, 1.0 + rng.next() * 0.25), 0);
          lash(m, pa[0], pa[1], pa[2], 0.14, 0.14);
          if (k < levels) {
            const y2 = 0.5 + ((H - 0.75) * (k + 1)) / levels;
            const flip = (k + i) % 2 === 0;
            m.rod(flip ? pa : pb, flip ? legAt(b[0], b[1], y2) : legAt(a[0], a[1], y2), 0.04, 0.035, 4, shade(wood, 0.9), 0);
          }
        }
      }
      // the floor
      const fw = s.top + 0.7;
      const np = Math.round(fw / 0.28);
      for (let i = 0; i < np; i++) {
        const px = -fw / 2 + ((i + 0.5) * fw) / np;
        m.box(px, H + 0.04, 0, fw / np - 0.02, 0.07, fw + (i % 3 === 0 ? 0.16 : 0), shade(PLANK, 0.72 + rng.next() * 0.34), 0);
      }
      for (const sz of [-1, 1]) m.rod([-fw / 2 - 0.2, H - 0.06, sz * ht], [fw / 2 + 0.2, H - 0.06, sz * ht], 0.07, 0.06, 5, wood, 0);
      // rail on three sides and half of the front
      const rail = (a: V3, b: V3): void => {
        m.rod([a[0], H + 1.0, a[2]], [b[0], H + 1.0, b[2]], 0.045, 0.04, 4, shade(wood, 1.2), 0);
        m.rod([a[0], H + 0.52, a[2]], [b[0], H + 0.52, b[2]], 0.035, 0.035, 4, shade(wood, 1.05), 0);
      };
      const e = fw / 2 - 0.06;
      rail([-e, 0, -e], [e, 0, -e]);
      rail([-e, 0, -e], [-e, 0, e]);
      rail([e, 0, -e], [e, 0, e]);
      rail([-e, 0, e], [-0.1, 0, e]);
      for (const [px, pz] of [[-e, -e], [e, -e], [-e, e], [e, e], [0, -e], [-e, 0], [e, 0], [-0.1, e]] as [number, number][]) m.rod([px, H, pz], [px, H + 1.08, pz], 0.04, 0.035, 4, wood, 0);
      // roof
      if (s.roof === 'canvas') {
        const rc = s.roofCol ?? CANVAS_WARM;
        const r = ht + 0.75;
        const apex: V3 = [0, roofY + 0.75, 0];
        const cs: V3[] = [
          [-r, roofY - 0.1, -r],
          [r, roofY, -r],
          [r, roofY - 0.14, r],
          [-r, roofY - 0.04, r],
        ];
        for (let i = 0; i < 4; i++) m.poly([cs[i]!, cs[(i + 1) % 4]!, apex], shade(rc, 0.78 + i * 0.07), 0, 0, true);
        m.rod([0, roofY - 0.1, 0], [0, roofY + 0.95, 0], 0.035, 0.03, 4, wood, 0);
      } else if (s.roof === 'plank') {
        const rc = s.roofCol ?? WOOD.grey;
        const r = ht + 0.6;
        for (let i = 0; i < 6; i++) {
          const px = -r + ((i + 0.5) * 2 * r) / 6;
          beam(m, [px, roofY + 0.5, -r], [px, roofY - 0.05, r + 0.3], (2 * r) / 6 - 0.03, 0.05, shade(rc, 0.7 + rng.next() * 0.4));
        }
      }
      // ladder up the front
      const lx = 0.45;
      const zb = hb + 1.25;
      const zt = ht + 0.36;
      for (const sx of [-0.27, 0.27]) m.rod([lx + sx, -0.3, zb], [lx + sx, H + 0.9, zt - 0.04], 0.045, 0.04, 4, shade(wood, 1.1), 0);
      const rungs = Math.round(H / 0.36);
      for (let i = 1; i <= rungs; i++) {
        const t = i / (rungs + 0.5);
        m.rod([lx - 0.3, H * t, zb + (zt - zb) * t], [lx + 0.3, H * t, zb + (zt - zb) * t], 0.028, 0.028, 4, shade(PLANK, 0.8 + (i % 3) * 0.12), 0);
      }
      if (s.lamp) lantern(d, m, -ht + 0.25, s.roof && s.roof !== 'none' ? roofY - 0.45 : H + 1.5, ht - 0.25, true, 13);
      // the mast and its pennant
      if (s.flag) {
        const base = legAt(1, -1, H);
        const top: V3 = [base[0], legTop + 3.2, base[2]];
        m.rod([base[0], legTop - 0.6, base[2]], top, 0.04, 0.025, 4, shade(wood, 1.15), 0);
        const rows: { p: V3; col?: Col }[][] = [[], [], []];
        const FL = 2.6;
        for (let i = 0; i <= 5; i++) {
          const t = i / 5;
          const wav = Math.sin(t * 5.2) * 0.16 * t;
          const drop = t * t * 0.5;
          const half = 0.42 * (1 - t * 0.78);
          s.flag.forEach((c, k) => {
            const v = k / (s.flag!.length - 1) - 0.5;
            rows[k]!.push({ p: [top[0] - t * FL, top[1] - 0.5 - drop - v * 2 * half, top[2] + wav], col: shade(c, 0.85 + 0.25 * Math.cos(t * 6)) });
          });
        }
        m.grid(rows.slice(0, s.flag.length), false, true);
      }
      if (s.hand !== undefined) {
        // rags off the front edge of the floor, the mark on the middle one
        for (let i = 0; i < 3; i++) {
          const px = -e + 0.4 + i * 0.85 - 0.5;
          const len = 1.3 + rng.next() * 0.9;
          const c = i === 1 ? 0x2a2422 : shade(s.hand, 0.8 + rng.next() * 0.3);
          const wv = 0.28;
          m.poly([[px - wv, H - 0.02, e + 0.07], [px + wv, H - 0.02, e + 0.07], [px + wv * 0.8, H - len, e + 0.14], [px, H - len - 0.25, e + 0.16], [px - wv * 0.9, H - len + 0.1, e + 0.12]], c, 0, 0, true);
          if (i === 1) handMark(m, (hx, hy) => [px + hx, H - len * 0.5 + hy, e + 0.14 + 0.02], 0.62, s.hand);
        }
      }
    },
    gy,
  );
  // legs, floor and ladder are solid
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) {
    const [wx, wz] = loc(x, z, yaw, sx * (hb + ht) * 0.5, sz * (hb + ht) * 0.5);
    d.post(wx, gy - 0.3, wz, 0.2 + (hb - ht) * 0.5, H + 0.3);
  }
  d.solid(x, z, yaw, gy, 0, H - 0.05, 0, s.top / 2 + 0.35, 0.1, s.top / 2 + 0.35);
  d.solid(x, z, yaw, gy, 0.45, H / 2, (hb + 1.25 + ht + 0.36) / 2, 0.32, H / 2, 0.12 + (hb + 0.9 - ht) / 2);
}

/** A rope corral: posts in a ring, two strands of rope, a gap for the gate. */
function ropeCorral(d: Dresser, cx: number, cz: number, r: number, n: number, gapAt: number): void {
  const g = d.ground;
  const gy = g.heightAt(cx, cz);
  const pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = gapAt + ((i + 0.5) / n) * Math.PI * 2;
    const px = Math.cos(a) * r * (0.94 + 0.12 * hash1(i * 31 + n));
    const pz = Math.sin(a) * r * (0.94 + 0.12 * hash1(i * 17 + 3));
    pts.push([px, g.heightAt(cx + px, cz + pz) - gy, pz]);
  }
  d.place(
    cx,
    cz,
    0,
    (m) => {
      pts.forEach((p, i) => {
        m.rod([p[0], p[1] - 0.4, p[2]], [p[0] + 0.03, p[1] + 1.5, p[2] - 0.02], 0.07, 0.055, 5, shade(TIMBER, 0.85 + (i % 3) * 0.12), 0);
        lash(m, p[0], p[1] + 1.2, p[2], 0.085, 0.08);
        lash(m, p[0], p[1] + 0.7, p[2], 0.085, 0.07);
      });
      for (let i = 0; i < n - 1; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        rope(m, sagPts([a[0], a[1] + 1.2, a[2]], [b[0], b[1] + 1.2, b[2]], 0.1, 4), 0.02);
        rope(m, sagPts([a[0], a[1] + 0.7, a[2]], [b[0], b[1] + 0.7, b[2]], 0.08, 4), 0.02);
      }
      // the gate: a rope looped back on its post
      const a = pts[n - 1]!;
      coil(m, a[0] + 0.02, a[1] + 1.05, a[2] + 0.1, 0.2, true);
    },
    gy,
  );
  pts.forEach((p, i) => {
    d.post(cx + p[0], gy + p[1], cz + p[2], 0.1, 1.5);
    if (i < n - 1) {
      const b = pts[i + 1]!;
      const mx = cx + (p[0] + b[0]) / 2;
      const mz = cz + (p[2] + b[2]) / 2;
      d.solid(mx, mz, toward(p[0], p[2], b[0], b[2]), gy + (p[1] + b[1]) / 2, 0, 0.65, 0, 0.05, 0.65, Math.hypot(b[0] - p[0], b[2] - p[2]) / 2);
    }
  });
}

/** A horse standing easy, nose toward local +z. `graze` 0 = head up, 1 = head down. */
function horse(m: MeshBuilder, coat: Col, mane: Col, graze = 0, blanket?: Col[]): void {
  const dark = shade(coat, 0.72);
  m.blob(0, 1.26, -0.02, 0.34, 0.36, 0.84, 7, 3, coat, 0.12);
  m.blob(0, 1.3, 0.52, 0.31, 0.38, 0.4, 6, 3, coat, 0.12);
  m.blob(0, 1.32, -0.6, 0.35, 0.4, 0.44, 6, 3, shade(coat, 0.95), 0.12);
  const nb: V3 = [0, 1.48, 0.74];
  const ne: V3 = [0, 2.0 - graze * 1.25, 1.24 + graze * 0.32];
  m.rod(nb, ne, 0.22, 0.13, 6, coat, 0.12);
  // the mane along the crest
  m.rod([0, nb[1] + 0.2, nb[2] - 0.12], [0, ne[1] + 0.12, ne[2] - 0.1], 0.05, 0.04, 3, mane, 0);
  // head
  const pitch = 0.75 + graze * 0.55;
  m.push().translate(ne[0], ne[1], ne[2]).rotate(pitch, 0, 0);
  m.taper(0, 0.0, 0.2, 0.2, 0.26, 0.56, 0.9, 1, coat, 0.12);
  m.taper(0, -0.03, 0.56, 0.16, 0.2, 0.24, 0.9, 1, dark, 0.12);
  for (const sx of [-1, 1]) m.taper(sx * 0.075, 0.2, -0.02, 0.06, 0.15, 0.05, 0.3, 0.6, dark, 0);
  m.box(0, 0.14, 0.14, 0.06, 0.03, 0.34, mane, 0);
  m.pop();
  // legs and hooves
  for (const [sx, sz, lean] of [[-1, 0.52, 0.03], [1, 0.56, -0.02], [-1, -0.62, -0.05], [1, -0.58, 0.04]] as [number, number, number][]) {
    m.rod([sx * 0.19, 1.05, sz], [sx * 0.2, 0.52, sz + lean], 0.1, 0.06, 5, coat, 0.12);
    m.rod([sx * 0.2, 0.52, sz + lean], [sx * 0.2, 0.08, sz + lean * 0.5], 0.055, 0.05, 5, dark, 0.1);
    m.cyl(sx * 0.2, 0, 0.1, sz + lean * 0.5, 0.075, 0.06, 5, 0x1c1714, 0.3);
  }
  // tail
  m.rod([0, 1.5, -0.98], [0, 1.2, -1.16], 0.07, 0.07, 4, mane, 0);
  m.rod([0, 1.2, -1.16], [0.03, 0.55, -1.12], 0.07, 0.025, 4, mane, 0);
  if (blanket) {
    const n = blanket.length;
    for (let i = 0; i < n; i++) {
      const z = -0.38 + (0.76 * (i + 0.5)) / n;
      m.box(0, 1.63, z, 0.5, 0.04, 0.76 / n, blanket[i]!, 0);
      for (const sx of [-1, 1]) m.box(sx * 0.33, 1.42, z, 0.04, 0.42, 0.76 / n, shade(blanket[i]!, 0.88), 0);
    }
  }
}

// ====================================================================== Rosa's Camp

function buildRosa(d: Dresser, keep: KeepOut[]): void {
  // The camp sits on a river terrace that runs NE-SW between the bank and a
  // low step up to the flats. F is the fire; (s, t) are metres along the
  // terrace (NE) and across it (toward the step, SE).
  const FX = 337.6;
  const FZ = 290.6;
  const K = Math.SQRT1_2;
  const B = (s: number, t: number): [number, number] => [FX + (s + t) * K, FZ + (t - s) * K];
  const faceFire = (x: number, z: number) => toward(x, z, FX, FZ);
  const P = (x: number, z: number, yaw: number, fn: (m: MeshBuilder, gy: number) => void) => d.place(x, z, yaw, fn);

  // ---- the fire: a ring of stones, the stew pot on its tripod, logs to sit on
  P(FX, FZ, 0.4, (m) => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      m.blob(Math.cos(a) * 0.82, 0.1, Math.sin(a) * 0.82, 0.2 + 0.06 * hash1(i * 5), 0.15, 0.17, 5, 2, i % 2 ? 0x7a655a : 0x645248, 0);
    }
    m.cyl(0, 0.01, 0.03, 0, 0.75, 0.75, 9, 0x2a2220, 0);
    campfire(d, m, 0, 0);
    cookTripod(m);
    // a coffee pot keeping warm on a flat stone, tin cups
    m.blob(1.15, 0.06, 0.5, 0.26, 0.08, 0.22, 6, 2, 0x6e5a50, 0);
    m.taper(1.15, 0.28, 0.5, 0.2, 0.3, 0.2, 0.7, 0.7, 0x2c3a44, 0.6);
    m.rod([1.23, 0.3, 0.5], [1.36, 0.42, 0.52], 0.022, 0.014, 4, 0x2c3a44, 0.6);
    m.cyl(1.0, 0.12, 0.2, 0.82, 0.045, 0.05, 6, 0x9aa0a4, 0.7);
    // a Saltillo rug to sit on, and the chopping block with the axe left in it
    for (let i = 0; i < 7; i++) m.box(-1.7 + i * 0.26, 0.025, 1.75, 0.26, 0.03, 1.5, SERAPE[[0, 1, 0, 2, 0, 1, 0][i]!]!, 0);
    m.cyl(-2.6, 0, 0.5, -0.5, 0.3, 0.27, 7, BARK, 0);
    m.cyl(-2.6, 0.5, 0.52, -0.5, 0.26, 0.26, 7, CUT, 0);
    m.rod([-2.62, 0.5, -0.5], [-2.2, 1.12, -0.42], 0.025, 0.022, 4, TIMBER_LT, 0);
    m.box(-2.6, 0.58, -0.5, 0.05, 0.16, 0.2, 0x8a8f94, 0.7);
    // split wood stacked to hand
    for (let i = 0; i < 7; i++) m.rod([-1.9 + (i % 4) * 0.19, 0.09 + Math.floor(i / 4) * 0.17, -1.5], [-1.85 + (i % 4) * 0.19, 0.09 + Math.floor(i / 4) * 0.17, -0.75], 0.085, 0.08, 5, i % 2 ? BARK : CUT, 0);
  });
  {
    const [x1, z1] = B(2.5, 0.4);
    const [x2, z2] = B(0.7, 2.5);
    const [x3, z3] = B(-0.6, -2.6);
    P(x1, z1, faceFire(x1, z1), (m) => logSeat(m, 0, 0, 0, 2.1));
    P(x2, z2, faceFire(x2, z2), (m) => logSeat(m, 0, 0, 0, 1.8, 0.19));
    P(x3, z3, faceFire(x3, z3), (m) => logSeat(m, 0, 0, 0, 1.6, 0.2));
    for (const [x, z] of [[x1, z1], [x2, z2], [x3, z3]] as [number, number][]) d.solid(x, z, faceFire(x, z), d.ground.heightAt(x, z), 0, 0.18, 0, 0.9, 0.18, 0.2);
  }
  d.post(FX, d.ground.heightAt(FX, FZ), FZ, 0.75, 0.5);

  // ---- Rosa's own tent at the head of the camp, lamp lit
  {
    const [x, z] = B(7.6, 1.0);
    const yaw = faceFire(x, z);
    P(x, z, yaw, (m) => {
      wallTent(d, m, CANVAS_WARM, true, 2);
      // her trunk, a saddle blanket airing on the guy, spurs' worth of clutter
      m.box(1.2, 0.24, 2.7, 0.9, 0.46, 0.5, 0x5a3324, 0.15);
      m.box(1.2, 0.49, 2.7, 0.94, 0.06, 0.54, 0x4a2a1e, 0.15);
      for (const sx of [-0.3, 0.3]) m.box(1.2 + sx, 0.26, 2.7, 0.06, 0.5, 0.52, BRASS, 0.7);
      bedroll(m, -1.0, 3.3, 0.5, SERAPE[2]!, SERAPE[1]!);
    });
    d.solid(x, z, yaw, d.ground.heightAt(x, z), 0, 1.2, 0, 1.9, 1.2, 2.2);
    keep.push({ x, z, r: 4 });
  }

  // ---- the hands' tents round the fire
  const tents: [number, number, Col, number, Col[] | undefined, Col][] = [
    [5.2, -4.4, CANVAS, 11, [SERAPE[0]!, SERAPE[1]!, SERAPE[0]!, SERAPE[2]!], SERAPE[3]!],
    [3.6, 6.2, 0xc8b894, 12, undefined, SERAPE[0]!],
  ];
  for (const [s, t, col, seed, drape, bed] of tents) {
    const [x, z] = B(s, t);
    const yaw = faceFire(x, z);
    P(x, z, yaw, (m) => aTent(m, { col, seed, drape, bed }));
    d.solid(x, z, yaw, d.ground.heightAt(x, z), 0, 0.8, 0, 1.2, 0.8, 1.7);
    keep.push({ x, z, r: 3 });
  }
  {
    const [x, z] = B(-1.6, 6.9);
    const yaw = faceFire(x, z);
    P(x, z, yaw, (m) => {
      leanTo(m, 0xbfae88, 5, 3.8);
      bedroll(m, -0.9, -0.1, Math.PI, SERAPE[3]!, SERAPE[1]!);
      bedroll(m, 0.2, -0.15, Math.PI + 0.1, 0x7a6a52, SERAPE[0]!);
      saddle(m, 1.25, 0.34, -0.3, 0.6, [SERAPE[0]!, SERAPE[4]!, SERAPE[2]!, SERAPE[4]!, SERAPE[0]!]);
      m.box(1.25, 0.14, -0.3, 0.6, 0.28, 0.5, TIMBER, 0);
    });
    d.solid(x, z, yaw, d.ground.heightAt(x, z), 0, 0.7, -0.5, 1.9, 0.7, 0.9);
    keep.push({ x, z, r: 3 });
  }

  // ---- the chuck wagon, its fly toward the fire
  {
    const [x, z] = B(-9.4, 5.6);
    const yaw = Math.PI * 0.75; // along the terrace, tongue up-river, fly on the fire side
    P(x, z, yaw, (m) => chuckWagon(d, m));
    const gy = d.ground.heightAt(x, z);
    d.solid(x, z, yaw, gy, 0, 1.4, -0.1, 1.0, 1.4, 2.5);
    d.solid(x, z, yaw, gy, 2.5, 0.5, -0.5, 0.4, 0.5, 1.3);
    for (const lz of [-2.05, 1.15]) {
      const [px, pz] = loc(x, z, yaw, 3.7, lz);
      d.post(px, gy, pz, 0.07, 2.2);
    }
    keep.push({ x, z, r: 4.5 });
  }

  // ---- Rosa's trade: reatas coiled on a rack, a plank of goods (she stands just west of it)
  {
    const [x, z] = [335.3, 295.4];
    const yaw = toward(x, z, 330, 293.4);
    P(x, z, yaw, (m) => {
      for (const sx of [-1, 1]) {
        m.rod([sx * 1.2, -0.3, 0], [sx * 1.2, 2.05, 0], 0.06, 0.05, 5, TIMBER, 0);
        lash(m, sx * 1.2, 1.85, 0, 0.08, 0.1);
        lash(m, sx * 1.2, 1.15, 0, 0.08, 0.1);
      }
      m.rod([-1.4, 1.85, 0], [1.4, 1.85, 0], 0.045, 0.04, 5, TIMBER_LT, 0);
      m.rod([-1.3, 1.15, 0], [1.3, 1.15, 0], 0.04, 0.04, 5, TIMBER_LT, 0);
      const cols: Col[] = [ROPE, 0xb89a68, 0x7a5a3a, 0xc2ab7a, 0x8a6a48];
      for (let i = 0; i < 5; i++) coil(m, -0.92 + i * 0.46, 1.6 - (i % 2) * 0.03, 0.06, 0.2, true, cols[i]!);
      for (let i = 0; i < 3; i++) coil(m, -0.6 + i * 0.6, 0.9, 0.06, 0.19, true, cols[(i + 2) % 5]!);
      // a bench of goods in front: spurs box, a folded blanket, a quirt
      m.box(0, 0.5, 0.75, 2.2, 0.06, 0.55, shade(PLANK, 0.92), 0);
      for (const sx of [-0.95, 0.95]) crate(m, sx, 0.75, 0, 0.46, 0.1);
      for (let i = 0; i < 4; i++) m.box(-0.6, 0.56 + i * 0.05, 0.75, 0.5, 0.05, 0.4, SERAPE[i]!, 0);
      m.box(0.2, 0.6, 0.72, 0.36, 0.14, 0.26, 0x4a2a1e, 0.2);
      m.cyl(0.2, 0.67, 0.69, 0.72, 0.07, 0.07, 6, 0xb9c0c4, 0.9);
      coil(m, 0.78, 0.55, 0.78, 0.17, false, 0xb89a68);
    });
    d.solid(x, z, yaw, d.ground.heightAt(x, z), 0, 0.9, 0.3, 1.35, 0.9, 0.6);
    keep.push({ x, z, r: 2.2 });
  }

  // ---- saddles on a rail by the hitching post, and the rifles stacked by the fire
  {
    const [x, z] = B(-15.5, -0.5);
    const yaw = Math.PI * 0.25;
    P(x, z, yaw, (m) =>
      saddleRail(m, 3.6, [
        [SERAPE[0]!, SERAPE[1]!, SERAPE[0]!, SERAPE[3]!, SERAPE[0]!],
        [SERAPE[2]!, SERAPE[4]!, SERAPE[2]!],
        [SERAPE[3]!, SERAPE[1]!, SERAPE[4]!, SERAPE[1]!, SERAPE[3]!],
      ]),
    );
    d.solid(x, z, yaw, d.ground.heightAt(x, z), 0, 0.6, 0, 1.8, 0.6, 0.35);
    keep.push({ x, z, r: 2.4 });
    const [rx, rz] = B(2.6, -2.6);
    P(rx, rz, 0.3, (m) => rifleStack(m, 4));
    d.post(rx, d.ground.heightAt(rx, rz), rz, 0.4, 1.2);
  }

  // ---- washing on a line along the bank, the river behind it
  {
    const a = B(-2.6, -5.6);
    const b = B(2.4, -6.0);
    const yaw = toward(a[0], a[1], b[0], b[1]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ga = d.ground.heightAt(a[0], a[1]);
    const gb = d.ground.heightAt(b[0], b[1]) - ga;
    P(a[0], a[1], yaw, (m) => {
      m.rod([0, -0.4, 0], [0.05, 2.25, -0.08], 0.055, 0.045, 5, TIMBER, 0);
      m.rod([0, gb - 0.4, len], [-0.04, gb + 2.3, len + 0.08], 0.055, 0.045, 5, TIMBER, 0);
      m.rod([0.05, 2.2, -0.08], [0.5, 0.0, -1.1], 0.012, 0.012, 3, ROPE, 0);
      m.rod([-0.04, gb + 2.25, len + 0.08], [-0.4, gb, len + 1.1], 0.012, 0.012, 3, ROPE, 0);
      const line = sagPts([0.04, 2.15, 0], [-0.03, gb + 2.2, len], 0.28, 12);
      rope(m, line, 0.014);
      const at = (t: number): V3 => {
        const f = t * 12;
        const i = Math.min(11, Math.floor(f));
        const u = f - i;
        const p = line[i]!;
        const q = line[i + 1]!;
        return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
      };
      // each piece hangs from the line and swings a little out of plane
      const hang = (t0: number, t1: number, drop: number, col: Col, sway: number, shape: 'sheet' | 'shirt' | 'johns'): void => {
        const p = at(t0);
        const q = at(t1);
        const sw = sway * 0.22;
        if (shape === 'sheet') {
          m.poly([p, q, [q[0] + sw, q[1] - drop, q[2]], [p[0] + sw, p[1] - drop * 0.96, p[2]]], col, 0, 0, true);
        } else if (shape === 'shirt') {
          const w = q[2] - p[2];
          m.poly([p, q, [q[0] + sw, q[1] - drop, q[2] - w * 0.12], [p[0] + sw, p[1] - drop, p[2] + w * 0.12]], col, 0, 0, true);
          m.poly([p, [p[0] + sw * 0.6, p[1] - drop * 0.62, p[2] - w * 0.3], [p[0] + sw * 0.4, p[1] - drop * 0.35, p[2] + w * 0.05]], shade(col, 0.9), 0, 0, true);
          m.poly([q, [q[0] + sw * 0.6, q[1] - drop * 0.62, q[2] + w * 0.3], [q[0] + sw * 0.4, q[1] - drop * 0.35, q[2] - w * 0.05]], shade(col, 0.9), 0, 0, true);
        } else {
          const w = q[2] - p[2];
          const mid = p[2] + w / 2;
          m.poly([p, q, [q[0] + sw * 0.5, q[1] - drop * 0.45, q[2]], [p[0] + sw * 0.5, p[1] - drop * 0.45, p[2]]], col, 0, 0, true);
          m.poly([[p[0] + sw * 0.5, p[1] - drop * 0.45, p[2]], [p[0] + sw * 0.5, p[1] - drop * 0.45, mid - 0.03], [p[0] + sw, p[1] - drop, mid - 0.1], [p[0] + sw, p[1] - drop, p[2] + 0.03]], shade(col, 0.92), 0, 0, true);
          m.poly([[q[0] + sw * 0.5, q[1] - drop * 0.45, mid + 0.03], [q[0] + sw * 0.5, q[1] - drop * 0.45, q[2]], [q[0] + sw, q[1] - drop, q[2] - 0.03], [q[0] + sw, q[1] - drop, mid + 0.1]], shade(col, 0.92), 0, 0, true);
        }
      };
      hang(0.05, 0.2, 0.85, 0xe8e0cc, 0.6, 'shirt');
      hang(0.23, 0.33, 1.15, 0xa8322a, -0.4, 'johns');
      hang(0.37, 0.58, 1.25, SERAPE[1]!, 0.8, 'sheet');
      hang(0.415, 0.435, 1.26, SERAPE[0]!, 0.8, 'sheet');
      hang(0.5, 0.53, 1.26, SERAPE[2]!, 0.8, 'sheet');
      hang(0.62, 0.74, 0.8, 0x3a4a7a, -0.7, 'shirt');
      hang(0.78, 0.94, 1.05, 0xd8ccb4, 0.3, 'sheet');
      // the wash tub and board under it
      m.cyl(0.9, 0, 0.42, len * 0.5, 0.42, 0.48, 9, 0x8a8f94, 0.6);
      m.cyl(0.9, 0.36, 0.38, len * 0.5, 0.44, 0.44, 9, 0x4f6a78, 0.9);
      m.box(0.75, 0.5, len * 0.5 + 0.2, 0.34, 0.6, 0.04, PLANK, 0);
    });
    d.post(a[0], ga, a[1], 0.08, 2.2);
    d.post(b[0], ga + gb, b[1], 0.08, 2.2);
  }

  // ---- the look-out, watching the Tin Hand's fire up the bank
  {
    const [x, z] = B(11.6, 5.4);
    tower(d, x, z, toward(x, z, FX, FZ) + 0.2, { H: 5.4, base: 3.0, top: 2.0, roof: 'canvas', roofCol: SERAPE[0]!, flag: [SERAPE[0]!, SERAPE[1]!, SERAPE[0]!], lamp: true, seed: 3 });
    keep.push({ x, z, r: 3.4 });
  }

  // ---- the remuda on the upper flat: a rope corral, three horses, hay and water
  {
    const cx = 356.5;
    const cz = 290.5;
    ropeCorral(d, cx, cz, 4.2, 9, 2.6);
    const hs: [number, number, number, Col, Col, number, Col[] | undefined][] = [
      [-1.3, -0.9, 0.7, 0x6a3f26, 0x1c1512, 0, [SERAPE[0]!, SERAPE[1]!, SERAPE[0]!]],
      [1.4, 0.6, -2.2, 0xb9a58a, 0xe8dcc0, 1, undefined],
      [0.1, 2.3, 2.6, 0x2c2420, 0x15100d, 0.15, undefined],
    ];
    for (const [hx, hz, yaw, coat, mane, graze, blanket] of hs) {
      d.place(cx + hx, cz + hz, yaw, (m) => horse(m, coat, mane, graze, blanket));
      d.solid(cx + hx, cz + hz, yaw, d.ground.heightAt(cx + hx, cz + hz), 0, 0.9, 0.1, 0.4, 0.9, 1.2);
    }
    d.place(cx, cz, 0, (m) => {
      hayBale(m, 2.3, -1.9, 0, 0.5);
      hayBale(m, 2.9, -1.1, 0, -0.3);
      hayBale(m, 2.5, -1.5, 0.5, 0.2);
      m.blob(1.6, 0.06, 1.5, 0.7, 0.1, 0.5, 6, 2, STRAW, 0);
      m.push().translate(-2.6, 0, 1.6);
      trough(m, 0, 0, 1.0);
      m.pop();
    });
    d.solid(cx - 2.6, cz + 1.6, 1.0, d.ground.heightAt(cx - 2.6, cz + 1.6), 0, 0.3, 0, 1.1, 0.3, 0.4);
    keep.push({ x: cx, z: cz, r: 5.4 });
  }

  // ---- three snubbing posts on the flat downstream: where Rosa teaches the loop
  for (const [x, z, h] of [[325.2, 305.8, 1.7], [329.6, 308.4, 1.5], [322.4, 309.6, 1.9]] as [number, number, number][]) {
    P(x, z, hash1(x * 7) * 6, (m) => {
      m.rod([0, -0.6, 0], [0.04, h, 0.02], 0.17, 0.14, 7, BARK, 0);
      m.cyl(0.04, h - 0.01, h + 0.02, 0.02, 0.13, 0.13, 7, CUT, 0);
      m.cyl(0.02, h * 0.62, h * 0.62 + 0.14, 0.01, 0.165, 0.165, 7, CUT, 0); // rope-burned bright
    });
    d.post(x, d.ground.heightAt(x, z), z, 0.18, h);
  }
  P(325.9, 306.3, 0, (m) => coil(m, 0, 0.03, 0, 0.3, false, 0xb89a68));

  // ---- a lamp on a pole where the path comes up from the footbridge
  P(324.4, 299.2, 2.2, (m) => lanternPole(d, m, 2.7, true, 11));
  d.post(324.4, d.ground.heightAt(324.4, 299.2), 299.2, 0.08, 2.6);

  // ---- odds and ends that make it lived in
  {
    const [x, z] = B(8.5, -3.2); // crates of trade goods by Rosa's tent
    P(x, z, 0.9, (m) => {
      crate(m, 0, 0, 0, 0.8, 0.1);
      crate(m, 0.85, 0.2, 0, 0.7, -0.2, WOOD.raw);
      crate(m, 0.3, 0.1, 0.8, 0.6, 0.5);
      sack(m, -0.7, 0.5);
      barrel(m, 0.2, 1.1);
    });
    d.solid(x, z, 0.9, d.ground.heightAt(x, z), 0.3, 0.6, 0.3, 0.9, 0.6, 0.8);
  }
  keep.push({ x: FX, z: FZ, r: 5.5 });
  keep.push({ x: 330, z: 293.4, r: 4.5 });
  keep.push({ x: 352.6, z: 288.4, r: 3.2 });
  // grass and weeds left standing round the things nobody walks through
  const rng = new Rng(1871);
  for (const [gx, gz, r, n] of [[343.7, 285.9, 3.3, 14], [338.2, 283.8, 2.6, 9], [344.5, 292.4, 2.6, 9], [341.3, 296.8, 2.8, 9], [334.9, 301.2, 3.4, 12], [349.6, 286.2, 2.4, 8], [356.5, 290.5, 4.9, 16], [326.3, 301.2, 2.2, 6], [333.4, 286.6, 2.6, 8]] as [number, number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const x = gx + Math.cos(a) * r * (0.9 + rng.next() * 0.25);
      const z = gz + Math.sin(a) * r * (0.9 + rng.next() * 0.25);
      if (Math.hypot(x - 330, z - 293.4) < 4.6) continue;
      d.put(rng.chance(0.6) ? 'grass_b' : rng.chance(0.5) ? 'grass_a' : 'sage_b', x, d.ground.heightAt(x, z), z, a, 0.7 + rng.next() * 0.6, 0.85 + rng.next() * 0.3);
    }
  }
}

// ====================================================================== footbridges

interface BridgeSpec {
  /** How far the deck runs onto each bank past the surveyed ends. */
  e0?: number;
  e1?: number;
  sag?: number;
  /** A lit lantern on the near / far end. */
  lamps?: [boolean, boolean];
  seed?: number;
}

/**
 * A plank-and-rope footbridge from (ax, az) to (bx, bz): two bearer ropes, a
 * plank deck that sags, hand ropes off four posts sunk in the banks. The deck
 * is solid in short level steps and the hand ropes are thin walls.
 */
function footbridge(d: Dresser, keep: KeepOut[], ax: number, az: number, bx: number, bz: number, o: BridgeSpec = {}): void {
  const g = d.ground;
  const L0 = Math.hypot(bx - ax, bz - az);
  const yaw = toward(ax, az, bx, bz);
  const E0 = o.e0 ?? 1.6;
  const E1 = o.e1 ?? 1.6;
  const W = 1.9;
  const hw = W / 2;
  const span = L0 + E0 + E1;
  const sag = o.sag ?? span * 0.03;
  const rng = new Rng((o.seed ?? 1) * 6007);
  const w0 = loc(ax, az, yaw, 0, -E0);
  const w1 = loc(ax, az, yaw, 0, L0 + E1);
  const y0 = g.heightAt(w0[0], w0[1]) + 0.12;
  const y1 = g.heightAt(w1[0], w1[1]) + 0.12;
  /** Deck top at t metres from the near surveyed end, relative to y0. */
  const deckY = (t: number): number => {
    const u = Math.min(1, Math.max(0, (t + E0) / span));
    return (y1 - y0) * u - 4 * sag * u * (1 - u);
  };
  const handY = (t: number, low = false): number => {
    const u = (t + E0) / span;
    const k = Math.abs(2 * u - 1) ** 3;
    return deckY(t) + (low ? 0.52 + 0.3 * k : 1.05 + 0.55 * k);
  };
  const tA = -E0 + 0.3;
  const tB = L0 + E1 - 0.3;
  const px = hw + 0.14;
  d.place(
    ax,
    az,
    yaw,
    (m) => {
      // ---- the deck
      const n = Math.round(span / 0.4);
      const dz = span / n;
      for (let i = 0; i < n; i++) {
        const t = -E0 + (i + 0.5) * dz;
        const slope = (deckY(t + 0.2) - deckY(t - 0.2)) / 0.4;
        const r = rng.next();
        const broken = r > 0.93 && i > 3 && i < n - 4;
        const w = broken ? W * (0.55 + rng.next() * 0.2) : W + rng.range(-0.08, 0.22);
        const off = broken ? (rng.chance(0.5) ? -1 : 1) * (W - w) * 0.5 : rng.range(-0.06, 0.06);
        const c = r < 0.07 ? shade(CUT, 0.9) : shade(PLANK, 0.62 + rng.next() * 0.46);
        m.push()
          .translate(off, deckY(t) - 0.03, t)
          .rotate(-Math.atan(slope), rng.range(-0.035, 0.035), rng.range(-0.012, 0.012));
        m.box(0, 0, 0, w, 0.055, dz - 0.035, c, 0);
        m.pop();
        // every third plank rides a cross stick that the suspenders tie to
        if (i % 3 === 1) {
          m.box(0, deckY(t) - 0.1, t, W + 0.5, 0.07, 0.09, shade(TIMBER, 0.9 + rng.next() * 0.3), 0);
          for (const sx of [-1, 1]) {
            const top = handY(t);
            const mid = handY(t, true);
            rope(m, [[sx * (hw + 0.2), deckY(t) - 0.08, t], [sx * (hw + 0.12), mid, t], [sx * (hw + 0.1), top, t]], 0.013);
          }
        }
      }
      // ---- bearer ropes under it, hand ropes either side
      const K = Math.max(8, Math.round(span / 1.3));
      for (const sx of [-1, 1]) {
        const bear: V3[] = [];
        const hi: V3[] = [];
        const lo: V3[] = [];
        for (let k = 0; k <= K; k++) {
          const t = tA + ((tB - tA) * k) / K;
          bear.push([sx * 0.7, deckY(t) - 0.12, t]);
          hi.push([sx * (hw + 0.1), handY(t), t]);
          lo.push([sx * (hw + 0.12), handY(t, true), t]);
        }
        rope(m, bear, 0.05, 0x7a6848, 4);
        rope(m, hi, 0.032, ROPE, 4);
        rope(m, lo, 0.02, shade(ROPE, 0.85), 3);
      }
      // rags knotted on the hand rope by people who got across
      for (let i = 0; i < Math.round(span / 6); i++) {
        const t = tA + 3 + rng.next() * (tB - tA - 6);
        const sx = rng.chance(0.5) ? -1 : 1;
        const c = rng.pick([0xa8322a, 0xd8ccb4, 0x2f6a6a, 0xe0c070]);
        const y = handY(t);
        m.poly([[sx * (hw + 0.1), y, t - 0.05], [sx * (hw + 0.1), y, t + 0.05], [sx * (hw + 0.16), y - 0.42, t + 0.09], [sx * (hw + 0.13), y - 0.34, t - 0.04]], c, 0, 0, true);
      }
      // ---- the four posts, their stays and deadmen
      const ends: [number, number, number][] = [
        [tA, -1, y0],
        [tB, 1, y1],
      ];
      ends.forEach(([t, dir], e) => {
        for (const sx of [-1, 1]) {
          const [wx, wz] = loc(ax, az, yaw, sx * px, t);
          const gy = g.heightAt(wx, wz) - y0;
          const top = deckY(t) + 1.75;
          m.rod([sx * px, gy - 1.2, t], [sx * px, top + 0.2, t], 0.13, 0.1, 6, shade(TIMBER, 0.85 + rng.next() * 0.25), 0);
          m.cyl(sx * px, top + 0.2, top + 0.24, t, 0.085, 0.085, 6, CUT, 0);
          lash(m, sx * px, top - 0.12, t, 0.15, 0.2);
          lash(m, sx * px, deckY(t) + 0.8, t, 0.15, 0.12);
          lash(m, sx * px, deckY(t) - 0.1, t, 0.16, 0.16);
          // back stay to a stake driven in behind
          const [sxw, szw] = loc(ax, az, yaw, sx * (px + 0.9), t + dir * 2.8);
          const sy = g.heightAt(sxw, szw) - y0;
          rope(m, [[sx * px, top - 0.1, t], [sx * (px + 0.9), sy + 0.25, t + dir * 2.8]], 0.03, ROPE, 4);
          m.rod([sx * (px + 0.9), sy - 0.5, t + dir * 2.95], [sx * (px + 0.9), sy + 0.45, t + dir * 2.7], 0.09, 0.07, 5, TIMBER, 0);
        }
        // a sill log to step up on, and a lantern off one post
        const [wx, wz] = loc(ax, az, yaw, 0, t + dir * 0.5);
        const gy = g.heightAt(wx, wz) - y0;
        m.rod([-hw - 0.3, gy + 0.03, t + dir * 0.55], [hw + 0.3, gy + 0.03, t + dir * 0.55], 0.11, 0.1, 6, BARK, 0);
        const lit = o.lamps?.[e] ?? false;
        const sx = e === 0 ? 1 : -1;
        m.rod([sx * px, deckY(t) + 1.7, t], [sx * (px + 0.6), deckY(t) + 1.86, t + dir * 0.1], 0.035, 0.03, 4, TIMBER_LT, 0);
        lantern(d, m, sx * (px + 0.55), deckY(t) + 1.5, t + dir * 0.1, lit, 11);
      });
    },
    y0,
  );
  // ---- walkable: level steps along the deck, thin walls along the hand ropes
  const SEG = 0.8;
  const ns = Math.ceil(span / SEG);
  const sl = span / ns;
  for (let i = 0; i < ns; i++) {
    const t = -E0 + (i + 0.5) * sl;
    const y = Math.max(deckY(t - sl / 2), deckY(t + sl / 2));
    d.solid(ax, az, yaw, y0, 0, y - 0.15, t, hw + 0.12, 0.15, sl / 2 + 0.01);
  }
  const nr = Math.ceil((tB - tA) / 2.2);
  const rl = (tB - tA) / nr;
  for (let i = 0; i < nr; i++) {
    const t = tA + (i + 0.5) * rl;
    for (const sx of [-1, 1]) d.solid(ax, az, yaw, y0, sx * (hw + 0.14), deckY(t) + 0.55, t, 0.05, 0.75, rl / 2);
  }
  keep.push({ x: w0[0], z: w0[1], r: 3 }, { x: w1[0], z: w1[1], r: 3 });
}

// ====================================================================== entry

export function buildCanyonCamps(d: Dresser, keep: KeepOut[]): void {
  buildRosa(d, keep);
  // Widow's Needle to Rosa's terrace, and the ford under Gate Rock
  footbridge(d, keep, 298.8, 268.3, 323.2, 295.0, { e0: 1.8, e1: 1.0, lamps: [true, false], seed: 1 });
  footbridge(d, keep, 149.3, 306, 152.1, 337.9, { e0: 1.6, e1: 1.6, lamps: [true, true], seed: 2 });
}
