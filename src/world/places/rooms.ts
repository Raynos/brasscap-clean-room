// Rooms the player walks into: the Brass Bell, the sheriff's office, Fitch's,
// the mercantile and the telegraph. A building with a room is hollow: its
// front windows and its door are open holes, its walls are boxes with a way
// through them, and what is inside is one mesh drawn only from close by
// (dress.ts `room`). Behind that mesh, in the town's own cells, stands a bare
// shell of five panes, so a window down the street shows a lamplit wall and
// not the sky behind the house.
//
// The frame is the building's (frontier.ts): the front wall along x at z = 0,
// the room running back along -z, y from the ground.
import type * as THREE from 'three';
import { mixCol, shade, type Col, type MeshBuilder } from '../../chars/build';
import { hash1, Rng } from '../../core/noise';
import { indoors } from '../../render/lit';
import type { Dresser, SignStyle } from '../dress';
import { IRON_DARK, baulk, pane, quad, slab, wire, type V3 } from '../props/joinery';
import { WOOD, barrel, crate } from '../props/town';
import { smallBase } from '../small';
import { DOOR, GLASS_DIM, casingIn, doorHole, doorIn, holeOf, openLeaf, sheath, wall, type Hole } from './facade';
import {
  BRASS, MAHOGANY, backBar, bar, bars, batteries, books, bottle, brassBell, cards, chair, clock, coffeePot, cot, counter, desk, goods, gunRack, keyRing, mug, oilLamp, papers, pegs, piano,
  picture, pigeonholes, put, rifle, roundTable, sack, safe, scales, sconce, shadeLamp, shelves, spittoon, stool, stove, telegraphSet, tumbler, turned, wallMap, wheelLamp,
} from './furniture';
import { rail, newel } from './porch';

/** How thick the walls of a hollow building are. */
export const THICK = 0.16;

export type RoomKind = 'saloon' | 'sheriff' | 'guns' | 'store' | 'telegraph';

export interface RoomCtx {
  d: Dresser;
  m: MeshBuilder;
  /** Inside faces of the walls: x from -hx to hx, z from zb at the back to zf at the front. */
  hx: number;
  zb: number;
  zf: number;
  /** The floor, and the underside of the ceiling. */
  fl: number;
  top: number;
  /** Where the building's stovepipe goes through its roof. */
  flue: [x: number, z: number];
  /** A box a body meets: its middle and half its size. */
  solid(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): void;
  /** An upright round one, from the floor (or `y`). */
  post(x: number, z: number, r: number, h: number, y?: number): void;
  light(x: number, y: number, z: number, radius: number, intensity?: number): void;
  sign(text: string, x: number, y: number, z: number, yaw: number, w: number, h: number, style?: SignStyle): void;
}

interface RoomDef {
  wall: Col;
  dado: Col;
  trim: Col;
  floor: Col;
  ceiling: Col;
  /** Height of the dado's rail over the floor. */
  rail: number;
  boards: 'clap' | 'batten';
  /** Which side windows are real: all, or only an upper floor's. */
  sides: 'all' | 'upper';
  /** Barred windows in the back wall, x and y of the middle, in the building's frame. */
  back?: { x: number; y: number; w: number; h: number }[];
  /** Doors in the back wall that stay shut: x, and the floor they stand on. */
  shut?: { x: number; y: number }[];
  /** How much of the sky's light comes in at the front, and at the back. */
  fill: [number, number];
  build(c: RoomCtx): void;
}

const ROOM_BOXES: { mid: THREE.Vector3; half: THREE.Vector3; front: THREE.Vector3; fill: [number, number] }[] = [];

/**
 * Each frame: the room nearest the camera is the one the light knows about
 * (render/lit.ts `indoors`). Two are never looked into at once: they are a
 * street or a shop apart.
 */
export function lightRooms(cam: THREE.Vector3): void {
  let best = 45;
  let on: (typeof ROOM_BOXES)[number] | null = null;
  for (const r of ROOM_BOXES) {
    const dx = Math.max(0, Math.abs(cam.x - r.mid.x) - r.half.x);
    const dy = Math.max(0, Math.abs(cam.y - r.mid.y) - r.half.y);
    const dz = Math.max(0, Math.abs(cam.z - r.mid.z) - r.half.z);
    const dist = Math.hypot(dx, dy, dz);
    if (dist < best) {
      best = dist;
      on = r;
    }
  }
  if (!on) {
    indoors.mid.set(0, -9999, 0);
    return;
  }
  indoors.mid.copy(on.mid);
  indoors.half.copy(on.half);
  indoors.front.copy(on.front);
  indoors.fill.set(on.fill[0], on.fill[1]);
}

// ------------------------------------------------------------------ the shell

export interface HollowSpec {
  kind: RoomKind;
  x: number;
  z: number;
  yaw: number;
  gy: number;
  w: number;
  dep: number;
  h: number;
  fl: number;
  /** Holes in the front, doors among them, and in the two sides (each in that wall's own frame, seen from outside). */
  front: Hole[];
  /** Those of the front that are ways through. */
  doors: Hole[];
  left: Hole[];
  right: Hole[];
  /** The street door's paint, and how many leaves of it stand open into the room. */
  leaf: Col;
  leaves: 0 | 1 | 2;
  flue: [number, number];
  seed: number;
}

const flip = (h: Hole): Hole => ({ ...h, x0: -h.x1, x1: -h.x0 });

/** A room's windows in the back wall, in that wall's frame seen from outside. */
export const backHoles = (kind: RoomKind): Hole[] => (ROOMS[kind].back ?? []).map((b) => flip(holeOf(b)));
export const realSides = (kind: RoomKind): 'all' | 'upper' => ROOMS[kind].sides;

/** The bare panes a window shows from down the street, in the town's own cells. */
export function shell(m: MeshBuilder, s: HollowSpec): void {
  // (close behind the outer skin, a hand from the room's own lining: these throw the walls' shadow into
  // the room, and nearer than the shadow's bias they let a thread of sun in at every corner)
  const T = 0.02;
  const { w, dep, h, fl } = s;
  const lo = shade(GLASS_DIM, 0.14);
  const hi = shade(GLASS_DIM, 0.78);
  const def = ROOMS[s.kind];
  const side = (x: number, z: number, yaw: number, width: number, holes: Hole[]): void => {
    m.push().translate(x, 0, z).rotate(0, yaw, 0);
    sheath(m, width, fl, h, holes, 0, lo, hi);
    m.pop();
  };
  side(0, -dep + T, 0, w - T * 2, [...(def.back ?? []).map(holeOf), ...(def.shut ?? []).map((o) => doorHole('single', o.x, o.y, false))]);
  side(w / 2 - T, -dep / 2, -Math.PI / 2, dep - T * 2, s.right.map(flip));
  side(-w / 2 + T, -dep / 2, Math.PI / 2, dep - T * 2, s.left.map(flip));
  const a = w / 2 - T;
  // (the floor and the ceiling: the last also keeps the sun out of the room from above)
  quad(m, [-a, fl - 0.03, -T], [a, fl - 0.03, -T], [a, fl - 0.03, -dep + T], [-a, fl - 0.03, -dep + T], lo);
  quad(m, [-a, h - 0.02, -dep + T], [a, h - 0.02, -dep + T], [a, h - 0.02, -T], [-a, h - 0.02, -T], shade(GLASS_DIM, 0.3));
}

/** A hollow building's walls, floor and roof as boxes, with its doors left open. */
export function hollowSolids(d: Dresser, s: HollowSpec): void {
  const { x, z, yaw, gy, w, dep, h, fl } = s;
  const t = THICK / 2;
  const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number) => d.solid(x, z, yaw, gy, cx, cy, cz, hx, hy, hz);
  // the front, in columns: a column a door stands in is solid under it and over it
  const xs = [-w / 2, ...s.doors.flatMap((o) => [o.x0, o.x1]), w / 2].sort((p, q) => p - q);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i]!;
    const b = xs[i + 1]!;
    if (b - a < 0.01) continue;
    const mid = (a + b) / 2;
    let y = -0.6;
    for (const o of s.doors.filter((q) => q.x0 < mid && q.x1 > mid).sort((p, q) => p.y0 - q.y0)) {
      if (o.y0 > y + 0.01) box(mid, (y + o.y0) / 2, -t, (b - a) / 2, (o.y0 - y) / 2, t);
      y = o.y1;
    }
    if (h > y) box(mid, (y + h) / 2, -t, (b - a) / 2, (h - y) / 2, t);
  }
  const hy = (h + 0.6) / 2;
  for (const sx of [-1, 1]) box(sx * (w / 2 - t), h / 2 - 0.3, -dep / 2, t, hy, dep / 2);
  box(0, h / 2 - 0.3, -dep + t, w / 2, hy, t);
  box(0, fl / 2 - 0.3, -dep / 2, w / 2, fl / 2 + 0.3, dep / 2);
  box(0, h + 0.47, -dep / 2, w / 2, 0.53, dep / 2);
}

/** The room itself: its lining, then what is in it. */
export function hollow(d: Dresser, s: HollowSpec): void {
  const def = ROOMS[s.kind];
  const { w, dep, h, fl, x, z, yaw, gy } = s;
  const T = THICK;
  const top = h - 0.07;
  const glows: Glow[] = [];
  d.room(`room:${s.kind}`, 14, x, z, yaw, gy, (m) => {
    const c: RoomCtx = {
      d,
      m,
      hx: w / 2 - T,
      zb: -dep + T,
      zf: -T,
      fl,
      top,
      flue: s.flue,
      solid: (cx, cy, cz, hx, hy, hz) => d.solid(x, z, yaw, gy, cx, cy, cz, hx, hy, hz),
      post: (px, pz, r, ph, y = fl) => {
        const p = m.xf(px, y, pz);
        d.post(p.x, p.y, p.z, r, ph);
      },
      light: (px, py, pz, radius, intensity = 1) => {
        d.lamps.push({ pos: m.xf(px, py, pz), color: 0xffa24a, radius, flicker: 0.1, intensity });
        glows.push({ x: px, y: py, z: pz, r: radius, k: intensity });
      },
      sign: (text, sx, sy, sz, syaw, sw, sh, style) => {
        m.push().translate(sx, sy, sz).rotate(0, syaw, 0);
        d.sign(m, text, 0, 0, 0, sw, sh, style ?? {});
        m.pop();
      },
    };
    const line = (px: number, pz: number, r: number, width: number, holes: Hole[], doors: Hole[], seed: number): void => {
      m.push().translate(px, 0, pz).rotate(0, r, 0);
      lining(m, def, { w: width, fl, top, holes, doors, seed });
      m.pop();
    };
    line(0, -T, Math.PI, w - T * 2, s.front.filter((o) => !s.doors.includes(o)).map(flip), s.doors.map(flip), s.seed + 1);
    line(w / 2 - T, -dep / 2, -Math.PI / 2, dep - T * 2, s.right.map(flip), [], s.seed + 2);
    line(-w / 2 + T, -dep / 2, Math.PI / 2, dep - T * 2, s.left.map(flip), [], s.seed + 3);
    const shut = (def.shut ?? []).map((o) => doorHole('single', o.x, o.y, false));
    line(0, -dep + T, 0, w - T * 2, (def.back ?? []).map(holeOf), shut, s.seed + 4);
    for (const o of def.shut ?? []) {
      m.push().translate(0, 0, -dep + T);
      doorIn(m, { kind: 'single', x: o.x, y: o.y, trim: def.trim, col: shade(def.trim, 0.55), glow: null, finish: 'sawn', over: false }, (_, fn) => fn());
      m.pop();
    }
    boards(m, c, def.floor, s.seed);
    ceiling(m, c, def.ceiling);
    // a strip in each corner, over the joint of the two walls
    m.grainPush(1, 0, 1, 0);
    for (const sx of [-1, 1]) for (const pz of [c.zf, c.zb]) slab(m, sx * (c.hx - 0.02), (fl + top) / 2, pz + (pz === c.zf ? -0.02 : 0.02), 0.07, top - fl, 0.07, shade(def.trim, 0.8), 'xXzZ', 0.1);
    m.grainPop();
    // the street door stands open, back against what is beside it
    const way = s.doors[0]!;
    const lw = (way.x1 - way.x0) / Math.max(1, s.leaves);
    for (const sx of s.leaves === 2 ? ([-1, 1] as const) : s.leaves === 1 ? ([-1] as const) : []) {
      const hx = sx < 0 ? way.x0 : way.x1;
      openLeaf(m, hx, fl, lw, sx, 1.75, s.leaf);
      c.solid(hx + sx * 0.12, fl + 1.1, -0.13 - lw / 2, 0.12, 1.1, lw / 2);
    }
    def.build(c);
    settleLight(m, c, glows);
  });
  // where the light finds it: just inside the lining, so no outside face is ever in it
  const f = d.at(x, z, yaw, gy);
  const mid = f.xf(0, (fl + h) / 2, -dep / 2);
  const corner = f.xf(w / 2 - T * 0.55, h - 0.02, -T * 0.55);
  const front = f.xf(0, (fl + h) / 2, 0).sub(mid);
  f.pop();
  corner.sub(mid);
  ROOM_BOXES.push({
    mid,
    half: corner.set(Math.abs(corner.x), Math.abs(corner.y), Math.abs(corner.z)),
    front: front.divideScalar(Math.max(0.01, front.lengthSq())),
    fill: def.fill,
  });
}

/** One wall from the inside: a dado of upright boards, a rail, the wall over it, its skirting and its crown, and the frames of its holes. */
function lining(m: MeshBuilder, def: RoomDef, s: { w: number; fl: number; top: number; holes: Hole[]; doors: Hole[]; seed: number }): void {
  const all = [...s.holes, ...s.doors];
  const yr = s.fl + def.rail;
  wall(m, { w: s.w, y0: s.fl, y1: yr, col: def.dado, style: 'batten', holes: all, seed: s.seed, inside: true });
  wall(m, { w: s.w, y0: yr, y1: s.top, col: def.wall, style: def.boards, holes: all, seed: s.seed + 9, inside: true });
  const run = (y: number, h: number, d: number, k: number): void => {
    let a = -s.w / 2;
    const cuts = all.filter((o) => o.y0 < y + h / 2 && o.y1 > y - h / 2).sort((p, q) => p.x0 - q.x0);
    m.grainPush(1, 1, 0, 0);
    for (const o of [...cuts, null]) {
      const b = o ? o.x0 - 0.1 : s.w / 2;
      if (b > a + 0.05) slab(m, (a + b) / 2, y, d / 2, b - a, h, d, shade(def.trim, k), 'xXyYZ', 0.15);
      if (o) a = o.x1 + 0.1;
    }
    m.grainPop();
  };
  run(yr, 0.08, 0.05, 1.06);
  run(s.fl + 0.09, 0.18, 0.035, 0.84);
  run(s.top - 0.07, 0.14, 0.06, 0.92);
  for (const o of all) casingIn(m, o, def.trim, s.doors.includes(o));
}

/** The floor, boards running back from the street, worn pale down the middle where the boots go. */
function boards(m: MeshBuilder, c: RoomCtx, col: Col, seed: number): void {
  const rng = new Rng(seed * 401 + 3);
  const n = Math.round((c.hx * 2) / 0.24);
  const y = c.fl + 0.002;
  quad(m, [-c.hx, y - 0.012, c.zf + 0.1], [c.hx, y - 0.012, c.zf + 0.1], [c.hx, y - 0.012, c.zb], [-c.hx, y - 0.012, c.zb], shade(col, 0.16));
  m.grainPush(1, 0, 0, 1);
  for (let i = 0; i < n; i++) {
    const a = -c.hx + (2 * c.hx * i) / n + 0.004;
    const b = -c.hx + (2 * c.hx * (i + 1)) / n - 0.004;
    const worn = Math.exp(-(((a + b) / 2) ** 2) / 2.6);
    let z = c.zf + 0.1;
    while (z > c.zb + 0.01) {
      let q = z - 1.7 - rng.next() * 2.2;
      if (q < c.zb + 0.7) q = c.zb;
      const k = (0.76 + 0.36 * rng.next()) * (1 + 0.22 * worn);
      const t = mixCol(col, 0xa8845e, 0.22 * worn);
      quad(m, [a, y, z], [b, y, z], [b, y, q], [a, y, q], shade(t, k), shade(t, k * 0.97), shade(t, k * 0.94), shade(t, k * 0.97), 0.12);
      z = q - 0.004;
    }
  }
  m.grainPop();
}

/** The ceiling from below: boards across, on joists. */
function ceiling(m: MeshBuilder, c: RoomCtx, col: Col): void {
  const n = Math.max(4, Math.round((c.zf - c.zb) / 0.5));
  m.grainPush(1, 1, 0, 0);
  for (let i = 0; i < n; i++) {
    const a = c.zb + ((c.zf - c.zb) * i) / n;
    const b = c.zb + ((c.zf - c.zb) * (i + 1)) / n;
    const k = 0.74 + 0.26 * hash1(i * 13 + 5);
    quad(m, [-c.hx, c.top, a], [c.hx, c.top, a], [c.hx, c.top, b], [-c.hx, c.top, b], shade(col, k));
  }
  m.grainPop();
  const j = Math.max(3, Math.round((c.hx * 2) / 1.3));
  for (let i = 1; i < j; i++) baulk(m, [-c.hx + (c.hx * 2 * i) / j, c.top - 0.1, c.zb + 0.02], [-c.hx + (c.hx * 2 * i) / j, c.top - 0.1, c.zf - 0.02], 0.12, 0.2, shade(col, 0.8), { caps: 0, arris: true, seed: i });
}

/** A lamp of a room, in the room's frame. */
interface Glow {
  x: number;
  y: number;
  z: number;
  r: number;
  k: number;
}

/**
 * Corners hold the dark: whatever stands within a pace of two walls, or under the
 * ceiling, is taken down a little. And where the fixed lamps are a map of floors
 * (the phone: base/pools.ts), a wall gets nothing from them, so there the lamps'
 * light on what stands upright is put in its colours here.
 */
function settleLight(m: MeshBuilder, c: RoomCtx, glows: readonly Glow[]): void {
  const PHONE = smallBase.per < 1000; // (base/gfx.ts sets it by tier before the world is built)
  const inv = m.xf(0, 0, 0);
  const ax = m.xf(1, 0, 0).sub(inv);
  const az = m.xf(0, 0, 1).sub(inv);
  const near = (d: number): number => {
    const t = Math.min(1, Math.max(0, d / 0.9));
    return 0.66 + 0.34 * t * (2 - t);
  };
  for (let i = 0; i < m.pos.length / 3; i++) {
    const k0 = i * 4;
    if (Math.max(m.col[k0]!, m.col[k0 + 1]!, m.col[k0 + 2]!) > 1.25) continue; // a flame
    const px = m.pos[i * 3]! - inv.x;
    const pz = m.pos[i * 3 + 2]! - inv.z;
    const lx = px * ax.x + pz * ax.z;
    const lz = px * az.x + pz * az.z;
    const ly = m.pos[i * 3 + 1]! - inv.y;
    const a = near(c.hx - Math.abs(lx));
    const b = near(Math.min(c.zf - lz, lz - c.zb));
    const e = near(c.top - ly);
    const k = Math.min(a, b) * 0.4 + a * b * 0.6;
    const q = k * (0.7 + 0.3 * e);
    let warm = 0;
    // (the floor has its light from the map)
    if (PHONE && ly > c.fl + 0.03) {
      for (const g of glows) {
        const dist = Math.hypot(lx - g.x, ly - g.y, lz - g.z);
        const t = Math.max(0, 1 - dist / g.r);
        warm += 1.5 * g.k * t * t;
      }
      // (and so have a counter and a chair, which stand in the map's own band of light: this starts over them)
      warm = Math.min(1.1, warm) * Math.min(1, Math.max(0, (ly - c.fl - 0.9) / 1.1));
    }
    // (kept under 1: brighter than that a colour is a light of its own, lit.ts)
    const lift = (i: number, tint: number): void => {
      m.col[k0 + i] = Math.min(Math.max(0.92, m.col[k0 + i]! * q), m.col[k0 + i]! * q * (1 + warm * tint));
    };
    lift(0, 1);
    lift(1, 0.86);
    lift(2, 0.6);
  }
}

/** A square post from the floor to `top`, chamfered, with a base and a cap. */
function pillar(m: MeshBuilder, x: number, z: number, y0: number, y1: number, col: Col, w = 0.19): void {
  baulk(m, [x, y0, z], [x, y1, z], w, w, col, { caps: 0, arris: true, seed: Math.round(x * 7 + z * 3) });
  slab(m, x, y0 + 0.14, z, w + 0.08, 0.28, w + 0.08, shade(col, 0.86), 'xXYzZ');
}

/** A knee from a post to the beam it carries, along (dx, dz). */
function knee(m: MeshBuilder, x: number, z: number, y: number, dx: number, dz: number, col: Col, r = 0.62): void {
  baulk(m, [x + dx * 0.06, y - r, z + dz * 0.06], [x + dx * r, y - 0.03, z + dz * r], 0.1, 0.12, col, { caps: 0, up: [dx, 1, dz], seed: 3 });
}

// ------------------------------------------------------------------ the rooms

const ROOMS: Record<RoomKind, RoomDef> = {
  saloon: { wall: 0x4f7058, dado: 0x7c4230, trim: 0x74402a, floor: 0x6a4630, ceiling: 0x6c4a34, rail: 1.05, boards: 'batten', sides: 'upper', shut: [{ x: 1.4, y: 0.34 }, { x: -4.2, y: 3.75 }, { x: 0, y: 3.75 }, { x: 4.0, y: 3.75 }], fill: [0.6, 0.42], build: saloon },
  sheriff: { wall: 0xb4a284, dado: 0x7a5e44, trim: 0x5a4230, floor: 0x6e5238, ceiling: 0x76593e, rail: 0.95, boards: 'clap', sides: 'all', back: [{ x: -2.2, y: 2.3, w: 0.85, h: 0.6 }, { x: 2.2, y: 2.3, w: 0.85, h: 0.6 }], fill: [0.6, 0.42], build: sheriff },
  guns: { wall: 0x9c7a56, dado: 0x6c4c36, trim: 0x54402e, floor: 0x5e4632, ceiling: 0x6a4e38, rail: 0.9, boards: 'clap', sides: 'all', fill: [0.6, 0.42], build: guns },
  store: { wall: 0xc0ac84, dado: 0x8a5038, trim: 0x8a4028, floor: 0x705236, ceiling: 0x76593e, rail: 0.9, boards: 'clap', sides: 'all', fill: [0.6, 0.42], build: store },
  telegraph: { wall: 0xb4a272, dado: 0x745a3e, trim: 0x5e4230, floor: 0x6e5238, ceiling: 0x76593e, rail: 1.0, boards: 'clap', sides: 'all', fill: [0.6, 0.42], build: telegraph },
};

/**
 * The Brass Bell. A hall two storeys high with a gallery round it: the bar down
 * one side under the gallery, tables where the sun comes in, the shot piano at
 * the back, a stair up the other wall to the rooms, and on round the gallery to
 * the balcony over the street.
 */
function saloon(c: RoomCtx): void {
  const { m, fl, hx, zb, zf, top } = c;
  const G = 3.75; // the gallery's floor: the balcony's too
  const X = 4.9; // its edge over the bar
  const ZB = -10.24; // and along the back
  const ZF = -1.76; // and along the front
  const XL = -5.6; // the landing at the head of the stair
  const ZL = -8.2;
  const wood = 0x5a2e1e;
  const dark = shade(wood, 0.8);

  // ---- the gallery: joists, boards over and under, a deep beam at its edge
  const deck = (x0: number, x1: number, z0: number, z1: number, along: 'x' | 'z'): void => {
    const L = along === 'x' ? x1 - x0 : z1 - z0;
    const W = along === 'x' ? z1 - z0 : x1 - x0;
    const n = Math.max(2, Math.round(W / 0.26));
    m.grainPush(1, along === 'x' ? 1 : 0, 0, along === 'x' ? 0 : 1);
    for (let i = 0; i < n; i++) {
      const p = i / n;
      const q = (i + 1) / n;
      const k = 0.78 + 0.34 * hash1(i * 7 + Math.round(x0 * 3 + z0));
      const [ax, bx, az, bz] = along === 'x' ? [x0, x1, z0 + (z1 - z0) * p, z0 + (z1 - z0) * q] : [x0 + (x1 - x0) * p, x0 + (x1 - x0) * q, z0, z1];
      quad(m, [ax, G, bz], [bx, G, bz], [bx, G, az], [ax, G, az], shade(0x7a5236, k));
      quad(m, [ax, G - 0.05, az], [bx, G - 0.05, az], [bx, G - 0.05, bz], [ax, G - 0.05, bz], shade(0x5a3c28, k));
    }
    m.grainPop();
    const j = Math.max(2, Math.round(L / 1.1));
    for (let i = 0; i <= j; i++) {
      const t = i / j;
      if (along === 'x') baulk(m, [x0 + L * t, G - 0.13, z0], [x0 + L * t, G - 0.13, z1], 0.09, 0.15, dark, { caps: 0, seed: i });
      else baulk(m, [x0, G - 0.13, z0 + L * t], [x1, G - 0.13, z0 + L * t], 0.09, 0.15, dark, { caps: 0, seed: i });
    }
    c.solid((x0 + x1) / 2, G - 0.1, (z0 + z1) / 2, (x1 - x0) / 2, 0.1, (z1 - z0) / 2);
  };
  deck(-hx, hx, zb, ZB, 'x');
  deck(-hx, hx, ZF, zf, 'x');
  deck(X, hx, ZB, ZF, 'z');
  deck(-hx, XL, ZB, ZL, 'z');
  const edge = (a: V3, b: V3): void => baulk(m, a, b, 0.16, 0.3, wood, { caps: 0, arris: true, seed: 6 });
  edge([-hx, G - 0.15, ZB], [hx, G - 0.15, ZB]);
  edge([-hx, G - 0.15, ZF], [hx, G - 0.15, ZF]);
  edge([X, G - 0.15, ZB], [X, G - 0.15, ZF]);
  edge([XL, G - 0.15, ZB], [XL, G - 0.15, ZL]);
  // the balustrade round the drop
  const rails: [V3, V3][] = [
    [[XL, G, ZB], [-1.0, G, ZB]],
    [[-1.0, G, ZB], [X, G, ZB]],
    [[X, G, ZB], [X, G, -6]],
    [[X, G, -6], [X, G, ZF]],
    [[2.2, G, ZF], [X, G, ZF]],
    [[-2.2, G, ZF], [2.2, G, ZF]],
    [[-hx + 0.05, G, ZF], [-2.2, G, ZF]],
    [[XL, G, ZL], [XL, G, ZB]],
  ];
  for (const [a, b] of rails) {
    rail(m, a, b, 0x6a3422);
    const cx = (a[0] + b[0]) / 2;
    const cz = (a[2] + b[2]) / 2;
    c.solid(cx, G + 0.5, cz, Math.max(0.06, Math.abs(b[0] - a[0]) / 2), 0.5, Math.max(0.06, Math.abs(b[2] - a[2]) / 2));
  }
  // posts from the floor to the roof, a knee each way under the gallery and under the ceiling
  for (const [x, z, dirs] of [
    [X, ZB, [[-1, 0], [0, 1]]],
    [X, -6, [[0, 1], [0, -1]]],
    [X, ZF, [[-1, 0], [0, -1]]],
    [-1.0, ZB, [[1, 0], [-1, 0]]],
    [XL, ZB, [[1, 0]]],
    [2.2, ZF, [[1, 0]]],
    [-2.2, ZF, [[-1, 0]]],
  ] as const) {
    pillar(m, x, z, fl, top, wood);
    for (const [dx, dz] of dirs) {
      knee(m, x, z, G - 0.3, dx, dz, dark);
      knee(m, x, z, top - 0.2, dx, dz, dark, 0.8);
    }
    c.solid(x, (fl + G) / 2, z, 0.11, (G - fl) / 2, 0.11);
  }
  newel(m, XL, ZL, G, 0x6a3422);

  // ---- the stair up the left wall, going back
  {
    const N = 17;
    const rise = (G - fl) / N;
    const run = 0.27;
    const z0 = ZL + N * run; // its foot
    const xa = -hx;
    const xb = XL;
    for (let i = 0; i < N; i++) {
      const y = fl + (i + 1) * rise;
      const za = z0 - i * run;
      m.grainPush(1, 1, 0, 0);
      const k = 0.86 + 0.24 * hash1(i * 5 + 2);
      slab(m, (xa + xb) / 2, y - 0.018, za - run / 2 + 0.02, xb - xa, 0.036, run + 0.04, shade(0x7a5236, k), 'XyYZ');
      pane(m, xa, xb, y - rise, y - 0.03, za - 0.01, shade(wood, 0.6), shade(wood, 0.76));
      m.grainPop();
      c.solid((xa + xb) / 2, y - rise * 1.2, za - run / 2, (xb - xa) / 2, rise * 1.2, run / 2 + 0.01);
    }
    const foot: V3 = [xb, fl + 0.02, z0];
    const head: V3 = [xb, G, ZL];
    baulk(m, [xb, foot[1] - 0.02, foot[2] + 0.05], [xb, head[1] - 0.2, head[2]], 0.07, 0.34, wood, { caps: 1, seed: 2 });
    // boarded in under it, a cupboard door in the boards
    face3(m, [xb, fl, z0 - 0.4], [xb, fl, ZL], [xb, G - 0.35, ZL], shade(0x5a2c1e, 0.8));
    newel(m, xb, z0 + 0.06, fl, 0x6a3422);
    baulk(m, [xb, fl + 1.0, z0 + 0.06], [xb, G + 0.98, ZL], 0.085, 0.07, 0x6a3422, { caps: 0, arris: true, seed: 5 });
    for (let i = 0; i < N * 2 - 1; i++) {
      const t = (i + 1) / (N * 2);
      const z = z0 + 0.06 + (ZL - z0 - 0.06) * t;
      const y = fl + (G - fl) * t;
      wire(m, [xb, y + 0.03, z], [xb, y + 0.96, z], 0.017, 0x6a3422);
    }
    // (the rail, and the boards under the stair)
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      c.solid(xb, fl + (G - fl) * t + 0.15, z0 + (ZL - z0) * t, 0.05, 0.95, (N * run) / 8);
    }
  }

  // ---- the bar, under the gallery on the right
  const BX = X - 0.22; // its face
  const BL = 7.2;
  const BZ = -6.4;
  put(m, BX, fl, BZ, -Math.PI / 2, () => bar(m, BL));
  c.solid(BX + 0.3, fl + 0.55, BZ, 0.36, 0.55, BL / 2 + 0.05);
  put(m, hx, fl, BZ, -Math.PI / 2, () => backBar(m, 6.6));
  c.solid(hx - 0.22, fl + 1.3, BZ, 0.24, 1.3, 3.35);
  const tp = fl + 1.09; // the bar's top
  oilLamp(m, BX + 0.3, tp, BZ + 2.7, 1.15);
  for (const [dx, dz, full] of [[0.12, 1.9, true], [0.14, 0.4, true], [0.2, 0.55, false], [0.12, -1.1, true], [0.5, -2.2, false], [0.42, -2.3, false], [0.5, -2.42, false]] as const) tumbler(m, BX + dx, tp, BZ + dz, full);
  bottle(m, BX + 0.26, tp, BZ + 0.2, 3, 1.05);
  bottle(m, BX + 0.34, tp, BZ - 1.3, 5, 1.05);
  // a cloth left on the bar, and the till
  m.push().translate(BX + 0.25, tp + 0.006, BZ + 1.35).rotate(0, 0.5, 0);
  slab(m, 0, 0, 0, 0.3, 0.012, 0.2, 0xbab09a, 'xXYzZ');
  slab(m, 0, 0.007, 0.05, 0.3, 0.002, 0.02, 0x8a3028, 'Y');
  m.pop();
  put(m, BX + 0.36, tp, BZ - 3.0, -Math.PI / 2, () => {
    slab(m, 0, 0.13, 0, 0.42, 0.26, 0.36, BRASS, 'xXyYzZ', 0.7);
    slab(m, 0, 0.33, -0.05, 0.36, 0.16, 0.2, shade(BRASS, 1.1), 'xXyYzZ', 0.75);
    pane(m, -0.12, 0.12, 0.29, 0.37, 0.051, 0xd8ccac);
    for (let i = 0; i < 5; i++) slab(m, -0.14 + i * 0.07, 0.18, 0.19, 0.03, 0.03, 0.03, 0xd8ccac, 'xXyYZ', 0.5);
  });
  for (const dz of [2.2, 0.9, -0.5, -1.9]) {
    put(m, BX - 0.62, fl, BZ + dz, dz, () => stool(m, 0.74));
    c.post(BX - 0.62, BZ + dz, 0.17, 0.74);
  }
  put(m, BX - 0.38, fl, BZ + 3.1, 0, () => spittoon(m));
  // the bell, off the gallery's beam at the end of the bar by the door
  put(m, X - 0.05, G - 0.32, -3.6, Math.PI / 2, () => brassBell(m, 0.27));
  shadeLamp(m, BX + 0.35, fl + 2.35, BZ + 1.6, G - 0.05);
  shadeLamp(m, BX + 0.35, fl + 2.35, BZ - 1.8, G - 0.05);
  c.light(BX + 0.1, fl + 2.1, BZ - 0.1, 7, 1.25);

  // ---- the piano against the back wall, its stool, a picture either side
  put(m, -3.0, fl, zb, 0, () => piano(m));
  c.solid(-3.0, fl + 0.68, zb + 0.3, 0.8, 0.68, 0.32);
  put(m, -2.9, fl, zb + 1.05, 0, () => stool(m, 0.5));
  c.post(-2.9, zb + 1.05, 0.16, 0.5);
  m.push().translate(0, 0, zb + 0.02);
  picture(m, -5.2, fl + 2.0, 1.1, 0.7, 3);
  picture(m, -0.5, fl + 2.0, 0.9, 0.62, 8);
  sconce(m, -4.2, fl + 2.0);
  sconce(m, -1.7, fl + 2.0);
  picture(m, -2.1, G + 1.55, 1.0, 0.7, 5);
  sconce(m, 2.0, G + 1.6);
  sconce(m, -2.9, G + 1.6);
  m.pop();
  c.light(-2.9, fl + 2.1, zb + 1.0, 6);
  c.light(2.4, G + 1.7, zb + 1.1, 7, 1.1);

  // ---- the stove in the middle of the floor, its pipe going up through both storeys
  put(m, c.flue[0], fl, c.flue[1], -Math.PI / 2, () => stove(m, top - fl));
  c.post(c.flue[0], c.flue[1], 0.33, 1.1);
  c.post(c.flue[0], c.flue[1], 0.09, 3, fl + 1);

  // ---- tables: each says who has just left it
  const table = (x: number, z: number, seats: number[], fn: () => void): void => {
    put(m, x, fl, z, 0, () => {
      roundTable(m, 0.55);
      fn();
    });
    c.post(x, z, 0.5, 0.78);
    for (const a of seats) {
      const r = 0.8 + 0.16 * hash1(Math.round(a * 100 + x * 10));
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      put(m, px, fl, pz, a + Math.PI + (hash1(Math.round(a * 37 + z * 9)) - 0.5) * 0.7, () => chair(m));
      c.post(px, pz, 0.19, 0.95);
    }
  };
  table(-2.7, -4.0, [0.4, 2.0, 3.6, 5.1], () => {
    oilLamp(m, 0.05, 0.768, -0.02);
    cards(m, -0.05, 0.768, 0.22, 4);
    tumbler(m, 0.3, 0.768, -0.2);
    tumbler(m, -0.34, 0.768, -0.12, false);
    bottle(m, -0.2, 0.768, -0.3, 11);
  });
  table(-3.2, -7.4, [0.9, 3.0, 4.7], () => {
    mug(m, 0.2, 0.768, 0.1);
    papers(m, -0.1, 0.768, 0.05, 2, 5, 0.3, 0.42);
    tumbler(m, -0.3, 0.768, -0.2);
  });
  table(0.4, -8.4, [0.2, 2.2, 4.2], () => {
    oilLamp(m, -0.02, 0.768, 0.03);
    bottle(m, 0.2, 0.768, 0.12, 21);
    tumbler(m, 0.28, 0.768, -0.1);
    tumbler(m, -0.24, 0.768, 0.2);
    // a plate of beans, the fork still in it
    m.push().translate(-0.22, 0.768, -0.2);
    turned(m, [[0.09, 0], [0.13, 0.016]], 12, 0x8a8c88, 0.5, false, 3);
    turned(m, [[0.08, 0.014], [0.05, 0.034]], 9, 0x5a2414);
    m.pop();
  });
  table(3.4, -11.7, [1.2, 4.6], () => {
    mug(m, 0.1, 0.768, 0.1);
    books(m, -0.15, 0.768, 0, 2, 9);
  });
  shadeLamp(m, -2.7, fl + 2.3, -4.0, top);
  wheelLamp(m, -0.4, G + 0.55, -6.2, top, 1.05);
  c.light(-0.4, G + 0.5, -6.2, 11, 1.3);
  c.light(-2.7, fl + 1.9, -4.0, 6, 1.1);
  // barrels and a crate under the stair's head, where the stock is waiting to be carried in
  barrel(m, -6.3, -9.0, fl, WOOD.raw);
  barrel(m, -6.25, -9.75, fl, WOOD.raw);
  c.post(-6.3, -9.0, 0.36, 0.95);
  c.post(-6.25, -9.75, 0.36, 0.95);
  crate(m, -5.4, -9.6, fl, 0.6, 0.3);
  c.solid(-5.4, fl + 0.3, -9.6, 0.36, 0.3, 0.36);
  c.sign('The Brass Bell', hx - 0.02, G + 1.55, BZ, -Math.PI / 2, 3.2, 0.8, { bg: '#5a1c16', sub: 'Break a glass, buy a glass' });
  put(m, 0, 0, zf - 0.02, Math.PI, () => pegs(m, 4.0, fl + 1.72, 4, 2));
}

/** One triangle, both ways round: a boarded side seen from the room and from behind. */
function face3(m: MeshBuilder, a: V3, b: V3, c: V3, col: Col): void {
  m.grainPush(1, 0, 1, 0);
  const k = shade(col, 0.8);
  m.tri(m.vert(...a, k), m.vert(...b, k), m.vert(...c, col));
  m.tri(m.vert(...a, k), m.vert(...c, col), m.vert(...b, k));
  m.grainPop();
}

/** Ada Larkin's office: her desk by the window, the stove Amos keeps his coffee on, two cells with the low sun through their bars. */
function sheriff(c: RoomCtx): void {
  const { m, fl, hx, zb, zf, top } = c;
  const CZ = zb + 2.55; // the front of the cells
  // ---- the cells
  put(m, 0, fl, CZ, 0, () => {
    bars(m, -hx, -1.25, top - fl);
    bars(m, -0.3, 0, top - fl);
    bars(m, 0, 1.0, top - fl);
    bars(m, 1.95, hx, top - fl);
    // over the doors
    m.push().translate(0, 2.12, 0);
    bars(m, -1.25, -0.3, top - fl - 2.12);
    bars(m, 1.0, 1.95, top - fl - 2.12);
    m.pop();
    // one door stands open, the other is shut
    m.push().translate(-1.25, 0, 0).rotate(0, -1.25, 0);
    bars(m, 0.02, 0.93, 2.1);
    slab(m, 0.86, 1.0, 0, 0.12, 0.2, 0.05, 0x3c3633, 'xXyYzZ', 0.5);
    m.pop();
    bars(m, 1.02, 1.93, 2.1);
    slab(m, 1.1, 1.0, 0, 0.12, 0.2, 0.06, 0x3c3633, 'xXyYzZ', 0.5);
  });
  put(m, 0, fl, (CZ + zb) / 2, Math.PI / 2, () => bars(m, -(CZ - zb) / 2, (CZ - zb) / 2, top - fl));
  const wallTo = (x0: number, x1: number, z: number) => c.solid((x0 + x1) / 2, (fl + top) / 2, z, (x1 - x0) / 2, (top - fl) / 2, 0.05);
  wallTo(-hx, -1.25, CZ);
  wallTo(-0.3, hx, CZ);
  c.solid(-0.775, (fl + 2.12 + top) / 2, CZ, 0.475, (top - fl - 2.12) / 2, 0.05);
  c.solid(0, (fl + top) / 2, (CZ + zb) / 2, 0.05, (top - fl) / 2, (CZ - zb) / 2);
  for (const s of [-1, 1]) {
    put(m, s * (hx - 1.0), fl, zb + 0.42, s > 0 ? Math.PI : 0, () => cot(m));
    c.solid(s * (hx - 1.0), fl + 0.28, zb + 0.42, 0.95, 0.28, 0.36);
    // the bars in the window, close to the glass
    m.push().translate(s * 2.2, 2.0, zb - 0.05);
    for (let i = 0; i < 5; i++) m.rod([-0.34 + i * 0.17, 0, 0], [-0.34 + i * 0.17, 0.6, 0], 0.014, 0.014, 5, 0x34302e, 0.45);
    m.pop();
  }
  put(m, -0.4, fl, zb + 0.35, 0, () => turned(m, [[0.12, 0], [0.15, 0.26], [0.155, 0.28]], 9, 0x7a7a74, 0.4, false, 2));
  // somebody has been counting days
  m.push().translate(-2.9, 1.7, zb + 0.045);
  for (let g = 0; g < 4; g++) {
    for (let i = 0; i < 4; i++) pane(m, g * 0.24 + i * 0.04, g * 0.24 + i * 0.04 + 0.009, -0.07, 0.06 + 0.02 * hash1(g * 9 + i), 0, 0x2a2018);
    if (g < 3) quad(m, [g * 0.24 - 0.02, -0.05, 0.001], [g * 0.24 - 0.012, -0.06, 0.001], [g * 0.24 + 0.15, 0.05, 0.001], [g * 0.24 + 0.142, 0.06, 0.001], 0x2a2018);
  }
  m.pop();

  // ---- the desk, square to the door, a lamp and the day's papers on it
  const DX = -2.35;
  const DZ = -3.3;
  put(m, DX, fl, DZ, 0.12, () => {
    desk(m, 1.6);
    oilLamp(m, -0.6, 0.788, -0.12, 1.15);
    papers(m, 0.02, 0.788, 0.02, 5, 2);
    books(m, 0.58, 0.788, -0.14, 3, 4);
    mug(m, 0.4, 0.788, 0.18);
    // the star, and the pen in its well
    m.push().translate(-0.3, 0.792, 0.2);
    for (let i = 0; i < 5; i++) {
      const p = (k: number, r: number): V3 => [Math.sin(k) * r, 0.004, Math.cos(k) * r];
      const a = (i / 5) * 6.283;
      quad(m, [0, 0.012, 0], p(a - 0.628, 0.02), p(a, 0.05), p(a + 0.628, 0.02), BRASS, shade(BRASS, 0.8), shade(BRASS, 1.1), BRASS, 0.9);
    }
    m.pop();
    turned2(m, 0.26, 0.788, -0.24, [[0.03, 0], [0.032, 0.04], [0.016, 0.05]], 0x1c2430);
    wire(m, [0.26, 0.82, -0.24], [0.33, 0.98, -0.28], 0.004, 0xb8ae94);
  });
  c.solid(DX, fl + 0.4, DZ, 0.8, 0.4, 0.42);
  put(m, DX - 0.1, fl, DZ - 0.85, 0.3, () => chair(m, 0x4a2e1c));
  c.post(DX - 0.1, DZ - 0.85, 0.2, 0.95);
  put(m, DX + 0.5, fl, DZ + 0.95, 3.4, () => chair(m, 0x4a2e1c));
  c.post(DX + 0.5, DZ + 0.95, 0.2, 0.95);
  shadeLamp(m, DX + 0.3, fl + 2.15, DZ, top, 0x3a3a34);
  c.light(DX + 0.2, fl + 1.9, DZ, 7.5, 1.25);

  // ---- the stove and the coffee
  const [sx, sz] = c.flue;
  put(m, sx, fl, sz, 0, () => {
    stove(m, top - fl);
    coffeePot(m, 0.03, 0.995, 0.06);
  });
  c.post(sx, sz, 0.33, 1.1);
  put(m, sx - 0.5, fl, sz + 1.05, 2.6, () => chair(m, 0x4a2e1c));
  c.post(sx - 0.5, sz + 1.05, 0.2, 0.95);
  // split wood in a box by it
  put(m, hx - 0.42, fl, sz - 0.1, Math.PI / 2, () => {
    slab(m, 0, 0.2, 0, 0.8, 0.4, 0.5, WOOD.dark, 'xXzZ');
    for (let i = 0; i < 9; i++) m.rod([-0.34, 0.36 + 0.06 * (i % 3), -0.18 + (i % 5) * 0.09], [0.34, 0.38 + 0.05 * (i % 2), -0.2 + ((i * 3) % 5) * 0.1], 0.05, 0.045, 5, shade(0x8a6844, 0.7 + 0.4 * hash1(i)));
  });
  c.solid(hx - 0.42, fl + 0.25, sz - 0.1, 0.27, 0.25, 0.42);

  // ---- right of the door: the guns, the safe, a bench; left: the mesa, and who is wanted on it
  put(m, hx, fl, -1.75, -Math.PI / 2, () => gunRack(m, 6, WOOD.dark, 4));
  c.solid(hx - 0.12, fl + 0.7, -1.75, 0.13, 0.7, 0.55);
  put(m, hx - 0.42, fl, -0.68, -Math.PI / 2, () => safe(m, 0.72, 0.9));
  c.solid(hx - 0.42, fl + 0.5, -0.68, 0.33, 0.5, 0.38);
  put(m, -hx, fl, 0, Math.PI / 2, () => {
    // (this wall's x runs back from the street)
    wallMap(m, 1.75, 1.72, 1.35, 0.95);
    for (let i = 0; i < 6; i++) {
      const x = 5.05 + (i % 3) * 0.38;
      const y = 1.95 - Math.floor(i / 3) * 0.5;
      m.push().translate(x, y, 0.05).rotate(0, 0, (hash1(i * 7) - 0.5) * 0.14);
      slab(m, 0, 0, 0, 0.32, 0.43, 0.004, shade(0xd8c8a0, 0.8 + 0.25 * hash1(i * 3)), 'Z');
      slab(m, 0, 0.15, 0.003, 0.25, 0.05, 0.002, 0x2e2018, 'Z');
      slab(m, 0, 0.01, 0.003, 0.2, 0.16, 0.002, 0xb8a47c, 'Z');
      slab(m, 0, -0.02, 0.005, 0.07, 0.08, 0.002, 0x2e2018, 'Z');
      slab(m, 0, 0.035, 0.005, 0.14, 0.012, 0.002, 0x2e2018, 'Z');
      slab(m, 0, 0.056, 0.005, 0.07, 0.04, 0.002, 0x2e2018, 'Z');
      slab(m, 0, -0.13, 0.003, 0.2, 0.025, 0.002, 0x8a2a1a, 'Z');
      m.pop();
    }
  });
  put(m, 0, 0, zf - 0.02, Math.PI, () => pegs(m, -1.15, fl + 1.72, 3, 5));
  keyRing(m, 0.42, fl + 1.6);
  put(m, 0.0, 0, CZ + 0.02, 0, () => {
    slab(m, 0, fl + 1.62, 0.02, 0.2, 0.2, 0.03, WOOD.dark, 'xXyYZ');
    keyRing(m, 0, fl + 1.6);
  });
}

function turned2(m: MeshBuilder, x: number, y: number, z: number, rings: [number, number][], col: Col): void {
  m.push().translate(x, y, z);
  turned(m, rings, 7, col, 0.4);
  m.pop();
}

/** Gideon Fitch's: a counter with the good revolvers under its light, rifles on the wall, and his bench behind. */
function guns(c: RoomCtx): void {
  const { m, fl, hx, zb, zf, top } = c;
  const CZ = -4.0;
  const L = 5.6;
  const cx = -hx + L / 2 + 0.05;
  put(m, cx, fl, CZ, 0, () => {
    counter(m, L, 0x5a3a26, 3);
    const y = 1.045;
    // a tray lined with green cloth, and five revolvers on it
    slab(m, 0.6, y + 0.01, -0.22, 1.5, 0.05, 0.42, 0x3a2418, 'xXYzZ', 0.3);
    slab(m, 0.6, y + 0.037, -0.22, 1.42, 0.004, 0.34, 0x2a4a34, 'Y');
    for (let i = 0; i < 5; i++) revolver(m, 0.06 + i * 0.27, y + 0.052, -0.22, 0.5 + 0.2 * hash1(i));
    oilLamp(m, -0.7, y, -0.3, 1.15);
    goods(m, -2.3, -1.2, y, -0.12, 'ammo', 7, 0.3);
    papers(m, 1.9, y, -0.2, 2, 8);
  });
  c.solid(cx, fl + 0.5, CZ - 0.27, L / 2 + 0.05, 0.52, 0.36);
  // the back wall: his stock, two rows of it
  m.push().translate(0, fl, zb);
  slab(m, -0.7, 1.75, 0.02, 5.6, 1.5, 0.03, 0x8a6a4a, 'xXyYZ');
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 4; i++) {
      if (r === 3 && i > 2) continue;
      const x = -2.75 + i * 1.36 + (r % 2) * 0.12;
      const y = 2.3 - r * 0.34;
      rifle(m, x, y, 0.09, 1.16, r * 7 + i);
      for (const s of [-0.28, 0.26]) wire(m, [x + s, y - 0.04, 0.03], [x + s, y - 0.02, 0.13], 0.012, WOOD.raw);
    }
  m.pop();
  // the bench under them: a vice, a barrel in it, tools, tins of oil
  put(m, -0.9, fl, zb + 0.36, 0, () => {
    const col = 0x6a4a30;
    slab(m, 0, 0.88, 0, 4.4, 0.08, 0.66, shade(col, 1.1), 'xXyYzZ', 0.15);
    for (const x of [-2.1, -0.7, 0.7, 2.1]) for (const z of [-0.26, 0.26]) baulk(m, [x, 0, z], [x, 0.84, z], 0.1, 0.1, shade(col, 0.84), { caps: 0, seed: 3 });
    slab(m, 0, 0.22, 0, 4.2, 0.04, 0.56, shade(col, 0.8), 'xXyYZ');
    goods(m, -2.0, -0.3, 0.24, 0.24, 'boxes', 12, 0.5);
    slab(m, 1.2, 1.0, 0.2, 0.1, 0.18, 0.2, 0x3a3836, 'xXyYzZ', 0.5);
    slab(m, 1.2, 1.12, 0.12, 0.2, 0.08, 0.05, 0x46423e, 'xXyYzZ', 0.5);
    slab(m, 1.2, 1.12, 0.24, 0.2, 0.08, 0.05, 0x46423e, 'xXyYzZ', 0.5);
    m.rod([0.75, 1.14, 0.18], [1.75, 1.14, 0.18], 0.016, 0.014, 7, 0x2c2c32, 0.7);
    goods(m, -2.1, -0.9, 0.92, 0.0, 'tins', 9, 0.2);
    for (let i = 0; i < 6; i++) m.rod([-0.5 + i * 0.13, 0.93, 0.02], [-0.44 + i * 0.13, 0.935, 0.22], 0.012, 0.008, 5, i % 2 ? 0x6a4a2a : 0x4a4844, 0.3);
    oilLamp(m, 0.35, 0.92, -0.12, 1.1);
  });
  c.solid(-0.9, fl + 0.45, zb + 0.36, 2.2, 0.46, 0.34);
  c.light(-0.6, fl + 1.9, zb + 1.3, 6, 1.1);
  // the stove by the bench
  put(m, c.flue[0] + 0.6, fl, c.flue[1], 0, () => stove(m, 1.25));
  void 0;
  wire(m, [c.flue[0] + 0.6, fl + 1.2, c.flue[1]], [c.flue[0], fl + 1.75, c.flue[1]], 0.075, 0x34302e, 0.4);
  m.push().translate(c.flue[0], 0, c.flue[1]);
  turned(m, [[0.075, fl + 1.7], [0.075, top]], 9, 0x34302e, 0.4, false, 0);
  m.pop();
  c.post(c.flue[0] + 0.6, c.flue[1], 0.33, 1.1);
  // the walls out front: shelves of cartridges, a stand of the cheaper guns, a target he is proud of
  put(m, -hx, fl, -1.75, Math.PI / 2, () => shelves(m, 1.9, 1.9, ['boxes', 'ammo', 'ammo', 'ammo', 'tins'], 0x5a3e2a, 5));
  c.solid(-hx + 0.19, fl + 0.95, -1.75, 0.2, 0.95, 0.98);
  put(m, hx, fl, -1.7, -Math.PI / 2, () => gunRack(m, 8, 0x3a281c, 9));
  c.solid(hx - 0.12, fl + 0.7, -1.7, 0.13, 0.7, 0.7);
  put(m, 2.6, fl, -0.55, 0.3, () => {
    barrelOfRods(m);
  });
  c.post(2.6, -0.55, 0.28, 0.8);
  shadeLamp(m, -0.9, fl + 2.1, CZ - 0.2, top, 0x2a3a34);
  c.light(-0.9, fl + 1.95, CZ, 7, 1.25);
  put(m, 0, 0, zf - 0.02, Math.PI, () => targetSheet(m, -1.15, fl + 1.8));
}

function revolver(m: MeshBuilder, x: number, y: number, z: number, yaw: number): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  const s = 0x3a3a42;
  m.rod([0.03, 0, 0], [0.17, 0, 0], 0.009, 0.008, 6, s, 0.8);
  m.rod([-0.03, 0, 0], [0.03, 0, 0], 0.02, 0.02, 7, shade(s, 1.2), 0.8);
  slab(m, -0.01, 0, 0.0, 0.1, 0.02, 0.03, s, 'xXyYzZ', 0.75);
  slab(m, -0.07, 0, 0.045, 0.04, 0.024, 0.1, 0x5a2e18, 'xXyYzZ', 0.35);
  wire(m, [-0.03, 0, 0.018], [0.0, 0, 0.04], 0.004, BRASS, 0.8);
  m.pop();
}

function barrelOfRods(m: MeshBuilder): void {
  turned(m, [[0.2, 0], [0.24, 0.2], [0.245, 0.4], [0.21, 0.62]], 10, WOOD.raw, 0, false, 0);
  turned(m, [[0.2, 0.52, 0x1c1410], [0.205, 0.62, shade(WOOD.raw, 0.6)]], 10, WOOD.raw, 0, true);
  for (const y of [0.08, 0.5]) {
    m.push().translate(0, y, 0);
    turned(m, [[0.236, 0], [0.24, 0.05]], 10, IRON_DARK, 0.4, false, 0);
    m.pop();
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    m.rod([Math.sin(a) * 0.06, 0.3, Math.cos(a) * 0.06], [Math.sin(a) * 0.17, 1.15 + 0.12 * hash1(i), Math.cos(a) * 0.17], 0.014, 0.012, 5, i % 2 ? 0x2c2c32 : 0x6a4a2a, i % 2 ? 0.6 : 0.1);
  }
}

/** Rings on a sheet of paper, five holes in the middle of them. */
function targetSheet(m: MeshBuilder, x: number, y: number): void {
  m.push().translate(x, y, 0.03);
  slab(m, 0, 0, 0, 0.5, 0.56, 0.004, 0xd0c098, 'Z');
  const disc = (r: number, z: number, col: Col): void => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      const b = ((i + 1) / 16) * 6.283;
      m.tri(m.vert(0, 0, z, col), m.vert(Math.cos(a) * r, Math.sin(a) * r, z, col), m.vert(Math.cos(b) * r, Math.sin(b) * r, z, col));
    }
  };
  disc(0.21, 0.004, 0x2a2018);
  disc(0.165, 0.006, 0xd0c098);
  disc(0.115, 0.008, 0x2a2018);
  disc(0.065, 0.01, 0x8a2a1c);
  for (const [hx, hy] of [[0.01, 0.02], [-0.02, 0.0], [0.03, -0.015], [0.0, -0.03], [-0.012, 0.035]] as const) pane(m, hx - 0.007, hx + 0.007, hy - 0.007, hy + 0.007, 0.012, 0x0c0808);
  m.pop();
}

/** Odalys Quint's: shelves to the ceiling on three sides, a long counter, and a table of cloth in the light from the street. */
function store(c: RoomCtx): void {
  const { m, fl, hx, zb, top } = c;
  const col = 0x7a5a3a;
  // ---- shelves: the back wall and both sides, a ladder leaning on them
  put(m, 0, fl, zb, 0, () => shelves(m, hx * 2 - 0.9, 2.75, ['sacks', 'boxes', 'tins', 'jars', 'tins', 'boxes'], col, 3, 0.12));
  c.solid(0, fl + 1.4, zb + 0.19, hx - 0.45, 1.4, 0.2);
  put(m, -hx, fl, -7.9, Math.PI / 2, () => shelves(m, 3.4, 2.4, ['boxes', 'cloth', 'cloth', 'boxes', 'tins'], col, 7, 0.12));
  c.solid(-hx + 0.19, fl + 1.2, -7.9, 0.2, 1.2, 1.72);
  put(m, hx, fl, -7.9, -Math.PI / 2, () => shelves(m, 3.4, 2.4, ['sacks', 'jars', 'tins', 'jars', 'bottles'], col, 11, 0.12));
  c.solid(hx - 0.19, fl + 1.2, -7.9, 0.2, 1.2, 1.72);
  put(m, -1.6, fl, zb + 0.75, 0, () => {
    for (const s of [-1, 1]) baulk(m, [s * 0.22, 0, 0.35], [s * 0.19, 2.85, -0.3], 0.05, 0.08, WOOD.tan, { caps: 2, seed: 4 });
    for (let i = 1; i < 9; i++) wire(m, [-0.21, i * 0.31, 0.35 - i * 0.071], [0.21, i * 0.31, 0.35 - i * 0.071], 0.018, WOOD.raw);
  });
  // ---- the counter, along the left, and what is on it
  const CZ = -5.7;
  put(m, -0.9, fl, CZ - 0.6, 0, () => {
    counter(m, 6.4, 0x8a5a34, 8);
    const y = 1.045;
    scales(m, 1.7, y, -0.26);
    papers(m, 0.5, y, -0.2, 3, 12);
    // the book you sign for dynamite
    slab(m, -0.1, y + 0.02, -0.22, 0.42, 0.03, 0.3, 0x3a1c16, 'xXyYzZ', 0.2);
    slab(m, -0.2, y + 0.037, -0.22, 0.19, 0.006, 0.27, 0xd8c8a0, 'Y');
    slab(m, 0.0, y + 0.037, -0.22, 0.19, 0.006, 0.27, 0xe0d2ac, 'Y');
    // sweets in jars, the coffee mill
    goods(m, -1.7, -0.7, y, -0.12, 'jars', 21, 0.4);
    put(m, 2.6, y, -0.26, 0.3, () => {
      slab(m, 0, 0.09, 0, 0.2, 0.18, 0.2, 0x7a2a1c, 'xXyYzZ', 0.3);
      turned(m, [[0.04, 0.18], [0.1, 0.27], [0.1, 0.29]], 9, 0x3a3a3c, 0.6);
      wire(m, [0, 0.29, 0], [0.12, 0.33, 0], 0.008, 0x3a3a3c, 0.6);
      wire(m, [0.12, 0.33, 0], [0.12, 0.38, 0], 0.014, WOOD.raw);
      m.push().translate(-0.105, 0.09, 0);
      m.pop();
    });
    oilLamp(m, -2.4, y, -0.3, 1.2);
  });
  c.solid(-0.9, fl + 0.5, CZ - 0.87, 3.27, 0.52, 0.36);
  shadeLamp(m, -2.0, fl + 2.25, CZ - 0.6, top, 0x3a3a34);
  shadeLamp(m, 1.0, fl + 2.25, CZ - 0.6, top, 0x3a3a34);
  c.light(-0.6, fl + 2.0, CZ - 0.2, 8.5, 1.35);
  // ---- cloth on a table where the sun gets at it, a dress form beside it
  put(m, -2.7, fl, -2.5, 0, () => {
    slab(m, 0, 0.76, 0, 1.9, 0.05, 0.95, shade(col, 1.2), 'xXyYzZ', 0.15);
    for (const x of [-0.86, 0.86]) for (const z of [-0.4, 0.4]) baulk(m, [x, 0, z], [x, 0.74, z], 0.08, 0.08, shade(col, 0.9), { caps: 0, seed: 2 });
    goods(m, -0.92, 0.92, 0.785, 0.42, 'cloth', 33, 0.24);
    goods(m, -0.92, 0.92, 0.785, -0.06, 'cloth', 35, 0.16);
  });
  c.solid(-2.7, fl + 0.4, -2.5, 0.96, 0.4, 0.5);
  put(m, -4.7, fl, -1.5, 0.7, () => {
    turned(m, [[0.2, 0], [0.03, 0.04], [0.025, 0.7]], 7, WOOD.dark, 0.2);
    turned(m, [[0.34, 0.5, 0x3a5060], [0.28, 0.8, 0x44606f], [0.15, 1.02, 0x4a6878], [0.19, 1.28, 0x4a6878], [0.17, 1.44, 0x44606f], [0.06, 1.5, 0xb8a880], [0.05, 1.58, 0xb8a880]], 10, 0x44606f);
  });
  c.post(-4.7, -1.5, 0.3, 1.5);
  // ---- barrels, sacks and a keg on the other side of the door
  for (const [x, z] of [[4.55, -1.1], [4.5, -1.95]] as const) {
    barrel(m, x, z, fl, WOOD.raw);
    c.post(x, z, 0.36, 0.95);
  }
  put(m, 4.55, fl + 0.92, -1.1, 0, () => {
    // crackers
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const r = 0.05 + 0.017 * i;
      m.push().translate(Math.sin(a) * r, 0.01 + 0.03 * hash1(i), Math.cos(a) * r).rotate(0.3 * hash1(i * 3), a, 0.25);
      slab(m, 0, 0, 0, 0.1, 0.012, 0.1, 0xb8925a, 'xXYzZ');
      m.pop();
    }
  });
  for (const [x, z, s] of [[3.5, -0.75, 1], [3.05, -0.6, 2], [3.3, -1.2, 3]] as const) {
    sack(m, x, fl, z, s);
    c.post(x, z, 0.22, 0.55);
  }
  crate(m, 3.0, -8.9, fl, 0.7, 0.2);
  crate(m, 3.0, -8.9, fl + 0.7, 0.5, 0.6);
  c.solid(3.0, fl + 0.6, -8.9, 0.38, 0.6, 0.38);
  // ---- hung from the joists: pans, a coil of rope, lanterns nobody has bought
  for (let i = 0; i < 6; i++) {
    const x = -4.2 + i * 0.42;
    wire(m, [x, top - 0.2, -4.3], [x, top - 0.42, -4.3], 0.006, IRON_DARK, 0.4);
    m.push().translate(x, top - 0.56, -4.3).rotate(Math.PI / 2 - 0.15, 0.3 * i, 0);
    turned(m, [[0.08 + 0.018 * (i % 3), 0], [0.11 + 0.018 * (i % 3), 0.05]], 10, i % 2 ? 0x2e2c2c : 0x8a5a34, 0.6, false, 3);
    m.pop();
  }
  for (let i = 0; i < 3; i++) {
    m.push().translate(2.2 + i * 0.7, top - 0.5, -4.2).rotate(Math.PI / 2, 0, 0);
    for (let k = 0; k < 3; k++) {
      m.push().translate(0, k * 0.035, 0);
      const n = 10;
      for (let q = 0; q < n; q++) {
        const a = (q / n) * 6.283;
        const b = ((q + 1) / n) * 6.283;
        wire(m, [Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17], [Math.sin(b) * 0.17, 0, Math.cos(b) * 0.17], 0.017, 0x9a7e50);
      }
      m.pop();
    }
    m.pop();
    wire(m, [2.2 + i * 0.7, top - 0.2, -4.18], [2.2 + i * 0.7, top - 0.34, -4.18], 0.006, IRON_DARK, 0.4);
  }
  c.sign('Cash on the counter', 0, fl + 2.94, zb + 0.46, 0, 2.6, 0.65, { bg: '#4a2a1a', sub: 'Credit died with my husband' });
}

/** Emmett Wicks's: the public side with its bench and its forms, a counter with a grille, and the key under the lamp behind it. */
function telegraph(c: RoomCtx): void {
  const { m, fl, hx, zb, zf, top } = c;
  const CZ = -3.3;
  const L = 5.4;
  const cx = -hx + L / 2 + 0.03;
  put(m, cx, fl, CZ, 0, () => {
    counter(m, L, 0x6a4428, 5, 1.05);
    const y = 1.115;
    // the grille: posts, a rail, brass bars, with a window to talk through
    slab(m, 0, y + 0.86, -0.3, L, 0.07, 0.08, 0x5a3420, 'xXyYzZ', 0.3);
    for (let i = 0; i <= 4; i++) slab(m, -L / 2 + 0.04 + ((L - 0.08) * i) / 4, y + 0.42, -0.3, 0.07, 0.84, 0.07, 0x5a3420, 'xXzZ', 0.3);
    const n = 52;
    for (let i = 1; i < n; i++) {
      const x = -L / 2 + 0.04 + ((L - 0.08) * i) / n;
      const open = i > 27 && i < 38;
      wire(m, [x, y + (open ? 0.42 : 0), -0.3], [x, y + 0.83, -0.3], 0.006, BRASS, 0.8);
    }
    slab(m, 0.68, y + 0.42, -0.3, 1.15, 0.03, 0.05, BRASS, 'xXyYzZ', 0.8);
    papers(m, -1.6, y, 0.0, 4, 6, 0.14, 0.2);
    papers(m, 0.7, y, -0.02, 2, 7, 0.14, 0.2);
    turned2(m, -1.15, y, 0.02, [[0.03, 0], [0.032, 0.04], [0.016, 0.05]], 0x1c2430);
  });
  c.solid(cx, fl + 1.0, CZ - 0.28, L / 2 + 0.03, 1.0, 0.36);
  c.sign('Telegrams', cx - 1.6, fl + 2.16, CZ - 0.26, 0, 1.4, 0.35, { bg: '#2c2a2e', sub: 'Ten words, forty cents' });
  // ---- the key, on a bench under the back wall, the wires going up from it
  put(m, -1.0, fl, zb + 0.38, 0, () => {
    const col = 0x6a4a30;
    slab(m, 0, 0.76, 0, 3.6, 0.05, 0.74, shade(col, 1.15), 'xXyYzZ', 0.25);
    for (const x of [-1.7, 0, 1.7]) for (const z of [-0.3, 0.3]) baulk(m, [x, 0, z], [x, 0.74, z], 0.08, 0.08, shade(col, 0.86), { caps: 0, seed: 2 });
    telegraphSet(m, 0.1, 0.788, 0.12);
    telegraphSet(m, -1.1, 0.788, 0.1);
    oilLamp(m, 0.75, 0.785, -0.15, 1.2);
    books(m, 1.4, 0.785, -0.1, 3, 7);
    pigeonholes(m, -0.4, 1.35, 9, 6, 4);
    slab(m, 0, 0.3, -0.12, 3.4, 0.035, 0.4, shade(col, 0.8), 'xXyYZ');
    batteries(m, -1.65, 1.65, 0.318, -0.1);
    for (let i = 0; i < 4; i++) {
      const x = 1.0 + i * 0.12;
      wire(m, [x, 0.79, -0.3], [x, 2.4, -0.36], 0.006, 0x2a5a44, 0.3);
      m.push().translate(x, 2.4, -0.3);
      turned(m, [[0.028, 0], [0.036, 0.03], [0.022, 0.05], [0.03, 0.07]], 7, 0xb8b2a0, 0.7);
      m.pop();
    }
  });
  c.solid(-1.0, fl + 0.4, zb + 0.38, 1.8, 0.4, 0.38);
  put(m, -0.9, fl, zb + 1.15, Math.PI + 0.2, () => chair(m));
  c.post(-0.9, zb + 1.15, 0.2, 0.95);
  shadeLamp(m, -0.9, fl + 2.05, zb + 1.0, top, 0x1c4a3a);
  c.light(-0.9, fl + 1.8, zb + 1.2, 7, 1.25);
  // ---- the clock the town sets itself by, and the map with the line on it
  put(m, 0, fl, zb, 0, () => clock(m, 1.9, 2.25));
  put(m, hx, fl, 0, -Math.PI / 2, () => wallMap(m, -1.6, 1.75, 1.25, 0.88));
  // ---- out front: a bench, notices, a sack of mail
  put(m, -hx + 0.3, fl, -1.7, Math.PI / 2, () => {
    slab(m, 0, 0.45, 0, 1.6, 0.05, 0.4, 0x6a4a30, 'xXyYzZ', 0.15);
    for (const x of [-0.7, 0.7]) slab(m, x, 0.21, 0, 0.06, 0.43, 0.36, 0x5a3c26, 'xXzZ');
    slab(m, 0, 0.78, -0.2, 1.6, 0.26, 0.04, 0x6a4a30, 'xXyYzZ', 0.15);
    for (const x of [-0.7, 0.7]) slab(m, x, 0.66, -0.2, 0.06, 0.5, 0.05, 0x5a3c26, 'xXzZ');
  });
  c.solid(-hx + 0.3, fl + 0.24, -1.7, 0.21, 0.24, 0.8);
  put(m, hx - 0.45, fl, -0.7, 0, () => {
    sack(m, 0, 0, 0, 8, 1.1);
    sack(m, -0.45, 0, 0.12, 5, 0.9);
  });
  c.post(hx - 0.45, -0.7, 0.26, 0.55);
  put(m, 0, fl, zf, Math.PI, () => {
    slab(m, -1.2, 1.6, 0.02, 0.7, 0.8, 0.03, 0x5a3c26, 'xXyYZ');
    papers2(m, -1.2, 1.6, 6);
  });
  void sconce;
}

/** Notices pinned to a board. */
function papers2(m: MeshBuilder, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    m.push().translate(x - 0.2 + (i % 3) * 0.2, y + 0.18 - Math.floor(i / 3) * 0.36, 0.038 + i * 0.001).rotate(0, 0, (hash1(i * 9 + 4) - 0.5) * 0.2);
    slab(m, 0, 0, 0, 0.17, 0.26, 0.002, shade(0xd8c8a0, 0.76 + 0.3 * hash1(i * 5)), 'Z');
    for (let k = 0; k < 4; k++) pane(m, -0.06, 0.02 + 0.04 * hash1(i + k), 0.07 - k * 0.04, 0.078 - k * 0.04, 0.002, 0x4a3a2a);
    m.pop();
  }
}

export { DOOR, MAHOGANY };
