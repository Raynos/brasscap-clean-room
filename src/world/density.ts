// The solid/air function of the whole zone. density > 0 is rock.
// Evaluated a column (fixed x,z) at a time so the per-(x,z) work is shared.
//
// There are two walls in here. The first (`ledge`, `joint`, `canyonProfile`,
// `riserProfile`) is the rock the zone was built on: soft, wavy, and exactly
// where every road, deck, rail and camp was set down. The second (`scarp` and
// what is above it) is the rock as it is meant to look: buttresses, alcoves,
// terraces, a broken cap, scree. The second is used everywhere but within a few
// metres of a pin (pins.ts: every place something is built or stood on), where
// the first is kept, and one grades into the other over eight metres.

import { clamp, fbm2, fbm3, hash1, hash2, hash3, noise2, smax, smin, smoothstep } from '../core/noise';
import {
  APRON,
  BASINS,
  CANYONS,
  MAT,
  MESA_Y,
  PADS,
  RISERS,
  RIVER_Y,
  RIVER_POOLS,
  ZONE,
  riverPath,
  worldOps,
  type Op,
} from './layout';
import { dip } from './beds';
import { UNDERHALT_Y } from './mines';
import { PIN_SIZE, pins } from './pins';
import { Scarp, blockTone, courseAt, runOf, type Cone, type Field } from './scarp';
import { sampleSpline } from './spline';

// ------------------------------------------------------------ strata ledges

const LEDGE_RES = 4; // samples per metre
const LEDGE_N = 560 * LEDGE_RES;
const ledgeTable = new Float32Array(LEDGE_N);
{
  const n1 = (y: number, seed: number) => noise2(y, seed * 7.31 + 0.5);
  for (let i = 0; i < LEDGE_N; i++) {
    const y = i / LEDGE_RES - 20;
    let a = n1(y / 9.5, 1);
    a = Math.sign(a) * Math.pow(Math.abs(a), 0.55); // plateaus: distinct hard / soft beds
    let b = n1(y / 3.1, 2);
    b = Math.sign(b) * Math.pow(Math.abs(b), 0.7);
    const c = n1(y / 1.1, 3);
    ledgeTable[i] = 2.3 * a + 1.15 * b + 0.3 * c;
  }
}
/** Horizontal push of the rock face at height y (+ = rock stands proud). */
export function ledge(y: number): number {
  const f = (y + 20) * LEDGE_RES;
  const i = clamp(Math.floor(f), 0, LEDGE_N - 2);
  const t = f - i;
  return ledgeTable[i]! * (1 - t) + ledgeTable[i + 1]! * t;
}

// ------------------------------------------------------------ jointing

/**
 * Sandstone breaks along vertical joints: each Voronoi column of rock stands a
 * little proud of or behind its neighbours, re-rolled every few storeys.
 */
function joint(x: number, y: number, z: number): number {
  const J = 8.5;
  const gx = x / J;
  const gz = z / J;
  const cx = Math.floor(gx);
  const cz = Math.floor(gz);
  let best = Infinity;
  let second = Infinity;
  let id = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const ix = cx + a;
      const iz = cz + b;
      const px = ix + hash2(ix, iz);
      const pz = iz + hash2(ix + 71, iz - 113);
      const d = (gx - px) * (gx - px) + (gz - pz) * (gz - pz);
      if (d < best) {
        second = best;
        best = d;
        id = ix * 7349 + iz * 9151;
      } else if (d < second) second = d;
    }
  }
  const band = Math.floor((y + hash1(id) * 40) / 30);
  const off = hash1(id * 31 + band * 1013) - 0.5;
  // a shallow groove along each joint line
  const edge = Math.sqrt(second) - Math.sqrt(best);
  return off * 3.4 - Math.max(0, 0.22 - edge) * 3.0;
}

// ------------------------------------------------------------ dense polylines

interface Poly2 {
  /** flat [x, z, a0, a1, ...] * n */
  data: Float32Array;
  stride: number;
  n: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function poly2(ctrl: number[][], step: number): Poly2 {
  const pts = sampleSpline(ctrl, step);
  const stride = ctrl[0]!.length;
  const data = new Float32Array(pts.length * stride);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  pts.forEach((p, i) => {
    for (let c = 0; c < stride; c++) data[i * stride + c] = p[c]!;
    minX = Math.min(minX, p[0]!);
    maxX = Math.max(maxX, p[0]!);
    minZ = Math.min(minZ, p[1]!);
    maxZ = Math.max(maxZ, p[1]!);
  });
  return { data, stride, n: pts.length, minX, maxX, minZ, maxZ };
}

// Scratch result of nearest(): distance, attrs interpolated, side.
const nr = { dist: 0, side: 1, a: new Float32Array(8) };
function nearest(poly: Poly2, x: number, z: number): void {
  const { data, stride, n } = poly;
  let best = Infinity;
  let bi = 0;
  let bt = 0;
  let bside = 1;
  for (let i = 0; i < n - 1; i++) {
    const o = i * stride;
    const ax = data[o]!;
    const az = data[o + 1]!;
    const ex = data[o + stride]! - ax;
    const ez = data[o + stride + 1]! - az;
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - (ax + ex * t);
    const dz = z - (az + ez * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < best) {
      best = d2;
      bi = i;
      bt = t;
      bside = ex * dz - ez * dx >= 0 ? 1 : -1;
    }
  }
  nr.dist = Math.sqrt(best);
  nr.side = bside;
  const o = bi * stride;
  for (let c = 2; c < stride; c++) nr.a[c - 2] = data[o + c]! * (1 - bt) + data[o + stride + c]! * bt;
}

const canyonPolys = CANYONS.map((c) => poly2(c.ctrl, 5));
const riserPolys = RISERS.map((r) => (r.spine.length > 1 ? poly2(r.spine, 4) : null));
const riverPoly = (() => {
  const p = riverPath().pts;
  const data = new Float32Array(p.length * 2);
  p.forEach((q, i) => {
    data[i * 2] = q[0];
    data[i * 2 + 1] = q[2];
  });
  return { data, stride: 2, n: p.length, minX: 0, maxX: 0, minZ: 0, maxZ: 0 } as Poly2;
})();

// ------------------------------------------------------------ profiles

/** Signed distance to a (t, y) polyline; positive below it (inside rock). */
export function profileSD(pt: Float64Array, py: Float64Array, n: number, t: number, y: number): number {
  let best = Infinity;
  let yAt = py[n - 1]!;
  let found = false;
  for (let i = 0; i < n - 1; i++) {
    const ax = pt[i]!;
    const ay = py[i]!;
    const bx = pt[i + 1]!;
    const by = py[i + 1]!;
    const ex = bx - ax;
    const ey = by - ay;
    const l2 = ex * ex + ey * ey;
    let s = l2 > 0 ? ((t - ax) * ex + (y - ay) * ey) / l2 : 0;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    const dx = t - (ax + ex * s);
    const dy = y - (ay + ey * s);
    const d2 = dx * dx + dy * dy;
    if (d2 < best) best = d2;
    if (!found && t >= ax && t <= bx) {
      found = true;
      yAt = ex > 1e-6 ? ay + (ey * (t - ax)) / ex : Math.max(ay, by);
    }
  }
  if (!found) yAt = t < pt[0]! ? py[0]! : py[n - 1]!;
  const d = Math.sqrt(best);
  return y < yAt ? d : -d;
}

const MAXP = 12;

interface Entry {
  t: number;
  /** How strongly ledges / joints bite (slender spires take less). */
  k: number;
  n: number;
  pt: Float64Array;
  py: Float64Array;
}

function canyonProfile(e: Entry, top: number, floor: number, bench: number): void {
  const raw: [number, number][] = [
    [-1e4, top],
    [0, top],
    [4, top - 50],
    [10, top - 85],
    [13, top - 122],
    [13 + bench, top - 127],
    [16 + bench, 60],
    [24 + bench, 24],
    [28 + bench, floor],
  ];
  let n = 0;
  for (let i = 0; i < raw.length; i++) {
    const [t, y] = raw[i]!;
    if (y <= floor && i > 1) {
      const [pt, pyv] = raw[i - 1]!;
      const k = pyv - y > 1e-6 ? (pyv - floor) / (pyv - y) : 1;
      e.pt[n] = pt + (t - pt) * k;
      e.py[n] = floor;
      n++;
      break;
    }
    e.pt[n] = t;
    e.py[n] = y;
    n++;
  }
  e.pt[n] = 1e4;
  e.py[n] = floor;
  n++;
  e.n = n;
}

function riserProfile(e: Entry, base: number, top: number, talus: number, radius: number): void {
  const h = top - base;
  const s = clamp(radius / 9, 0.45, 1);
  const P: [number, number][] = [
    [-talus - 0.02, -1e4],
    [-talus, base - 1.5],
    [-2.5, base + 0.3 * h],
    [0, base + 0.37 * h],
    [1.4 * s, top - 0.2 * h],
    [1.9 * s, top - 2.5],
    [2.6 * s, top],
    [1e4, top],
  ];
  for (let i = 0; i < P.length; i++) {
    e.pt[i] = P[i]![0];
    e.py[i] = P[i]![1];
  }
  e.n = P.length;
}

// ------------------------------------------------------------ ops binning

const BIN = 20;
const BIN0 = -APRON - 40;
const BINS = Math.ceil((ZONE + 2 * APRON + 80) / BIN);

interface SegRef {
  op: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
}
interface OpIndex {
  ops: Op[];
  segBins: SegRef[][];
  opBins: number[][];
}
let _opIndex: OpIndex | null = null;

function opIndex(): OpIndex {
  if (_opIndex) return _opIndex;
  const ops = worldOps();
  const segBins: SegRef[][] = Array.from({ length: BINS * BINS }, () => []);
  const opBins: number[][] = Array.from({ length: BINS * BINS }, () => []);
  const addBox = (x0: number, x1: number, z0: number, z1: number, f: (b: number) => void) => {
    const i0 = clamp(Math.floor((x0 - BIN0) / BIN), 0, BINS - 1);
    const i1 = clamp(Math.floor((x1 - BIN0) / BIN), 0, BINS - 1);
    const k0 = clamp(Math.floor((z0 - BIN0) / BIN), 0, BINS - 1);
    const k1 = clamp(Math.floor((z1 - BIN0) / BIN), 0, BINS - 1);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) f(k * BINS + i);
  };
  ops.forEach((op, oi) => {
    if (op.kind === 'tube') {
      const m = op.w / 2 + op.fill * 0.9 + 3;
      for (let i = 0; i < op.pts.length - 1; i++) {
        const a = op.pts[i]!;
        const b = op.pts[i + 1]!;
        const ref: SegRef = { op: oi, ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2] };
        addBox(Math.min(a[0], b[0]) - m, Math.max(a[0], b[0]) + m, Math.min(a[2], b[2]) - m, Math.max(a[2], b[2]) + m, (bn) =>
          segBins[bn]!.push(ref),
        );
      }
    } else if (op.kind === 'cavern') {
      const m = op.noise + 2;
      addBox(op.c[0] - op.r[0] - m, op.c[0] + op.r[0] + m, op.c[2] - op.r[2] - m, op.c[2] + op.r[2] + m, (bn) =>
        opBins[bn]!.push(oi),
      );
    } else {
      addBox(op.x - op.r - 3, op.x + op.r + 3, op.z - op.r - 3, op.z + op.r + 3, (bn) => opBins[bn]!.push(oi));
    }
  });
  _opIndex = { ops, segBins, opBins };
  return _opIndex;
}

// ------------------------------------------------------------ the carved walls

/** The slow wander of every wall's line. */
export const warpAt = (x: number, z: number): number => 9 * fbm2(x / 70 + 3.1, z / 70 - 1.7, 3) + 3 * fbm2(x / 23, z / 23, 2);

/** Ledges on a canyon's walls are this much of the table's width, and its rim is set this far back. */
export const canyonRun = (half: number): number => 0.72 * clamp(half / 64, 0.3, 1);
export const CANYON_BACK = 5;

const canyonFields: Field[] = canyonPolys.map((poly, c) => ({
  id: c + 1,
  raw(x, z) {
    nearest(poly, x, z);
    const hw = nr.a[0]!;
    return hw - nr.dist + warpAt(x, z) * (hw > 50 ? 1 : 0.45);
  },
  j1: c === 0 ? 27 : 17,
  j2: c === 0 ? 9 : 7,
  stand: c === 0 ? 1 : 0.55,
  lead: 0.45,
  spire: 0,
  broken: c === 0 ? 5 : 3,
  held: (x, z, r) => pinnedTop(x, z, r, MESA_Y - 12),
}));
const basinFields: Field[] = BASINS.map((b, i) => ({
  id: 8 + i,
  raw: (x, z) => b.r - Math.hypot(x - b.x, z - b.z) + warpAt(x, z),
  j1: 27,
  j2: 9,
  stand: 1,
  lead: 0.45,
  spire: 0,
  broken: 5,
  held: (x, z, r) => pinnedTop(x, z, r, MESA_Y - 12),
}));
interface Butte extends Field {
  /** Where its line stands at the top and at the foot, and the scale of its ledges between. */
  back: number;
  talus: number;
  k: number;
  radius: number;
}
const butteFields: Butte[] = RISERS.map((def, r) => {
  const poly = riserPolys[r];
  const s = def.spine[0]!;
  const radius = Math.max(...def.spine.map((p) => p[2]!));
  const talus = (def.talus ?? 10) * (radius > 13 ? 1.35 : 1.1);
  const back = def.proud ? -def.proud : Math.min(6, radius * 0.24);
  return {
    id: 10 + r,
    raw(x, z) {
      let rd: number;
      if (poly) {
        nearest(poly, x, z);
        rd = nr.dist - nr.a[0]!;
      } else rd = Math.hypot(x - s[0]!, z - s[1]!) - s[2]!;
      return rd - warpAt(x, z) * 0.22;
    },
    j1: clamp(radius * 0.95, 7.5, 25),
    j2: clamp(radius * 0.42, 4.4, 9),
    stand: clamp(radius / 30, 0.2, 0.9),
    lead: 1,
    spire: radius <= 10 ? def.top - def.base : 0,
    broken: radius > 10 ? clamp(radius * 0.3, 2.5, 8) : 0,
    held: (x, z, r) => pinnedTop(x, z, r, def.top - Math.min(40, (def.top - def.base) * 0.5)),
    back,
    talus,
    k: (talus + back) / runOf(def.top, def.base),
    radius,
  };
});

/**
 * Cones of scree: against the foot of each wall, one here and one there, where
 * a chute or a fallen buttress has emptied. Found once, by asking a loose grid
 * of places which stand near a wall's foot, and binned.
 */
const CONE_BIN = 40;
let _cones: Map<number, Cone[]> | null = null;
const coneKey = (x: number, z: number): number => (Math.floor(x / CONE_BIN) + 64) * 1024 + Math.floor(z / CONE_BIN) + 64;
function conesNear(x: number, z: number): readonly Cone[] | undefined {
  if (!_cones) {
    const bins = (_cones = new Map());
    const seed = (f: Field, G: number, x0: number, x1: number, z0: number, z1: number, chance: number, make: (x: number, z: number, q: number) => { foot: number; in: number; y0: number; H: number } | null): void => {
      for (let i = Math.floor(x0 / G); i <= x1 / G; i++)
        for (let k = Math.floor(z0 / G); k <= z1 / G; k++) {
          const id = hash2(i * 31 + f.id, k * 17 - f.id);
          if (id > chance) continue;
          const q = hash2(k * 13 - f.id, i * 7 + 5);
          const px = (i + 0.2 + 0.6 * q) * G;
          const pz = (k + 0.2 + 0.6 * hash2(i + 401, k * 3 + f.id)) * G;
          const m = make(px, pz, q);
          if (!m) continue;
          const a = f.raw(px, pz);
          if (Math.abs(a - m.foot) > G * 0.62) continue;
          let gx = f.raw(px + 3, pz) - f.raw(px - 3, pz);
          let gz = f.raw(px, pz + 3) - f.raw(px, pz - 3);
          const l = Math.hypot(gx, gz) || 1;
          gx /= l;
          gz /= l;
          const c: Cone = { x: px + gx * (m.in - a), z: pz + gz * (m.in - a), y: m.y0 + m.H, y0: m.y0, slope: 0.62 + 0.14 * hash2(i, k + 900) };
          const r = m.H / c.slope + 6;
          for (let bx = Math.floor((c.x - r) / CONE_BIN); bx <= Math.floor((c.x + r) / CONE_BIN); bx++)
            for (let bz = Math.floor((c.z - r) / CONE_BIN); bz <= Math.floor((c.z + r) / CONE_BIN); bz++) {
              const kk = (bx + 64) * 1024 + bz + 64;
              const list = bins.get(kk);
              if (list) list.push(c);
              else bins.set(kk, [c]);
            }
        }
    };
    canyonFields.forEach((f, c) => {
      const poly = canyonPolys[c]!;
      seed(f, 17, Math.max(-APRON, poly.minX - 90), Math.min(ZONE + APRON, poly.maxX + 90), Math.max(-APRON, poly.minZ - 90), Math.min(ZONE + APRON, poly.maxZ + 90), c ? 0.5 : 0.62, (x, z, q) => {
        nearest(poly, x, z);
        const floor = nr.a[1]!;
        const bench = nr.side > 0 ? nr.a[3]! : nr.a[2]!;
        const run = canyonRun(nr.a[0]!);
        if (floor > 236) return null;
        const foot = floor < 60 ? 35 + bench : runOf(250, floor) * run - CANYON_BACK;
        return { foot, in: foot - 5, y0: floor, H: c ? 3.5 + 5 * q : 7 + 15 * q * q };
      });
    });
    basinFields.forEach((f, i) => {
      const b = BASINS[i]!;
      seed(f, 17, b.x - b.r, b.x + b.r, b.z - b.r, b.z + b.r, 0.55, (_x, _z, q) => ({ foot: 35, in: 30, y0: b.floorY, H: 7 + 15 * q * q }));
    });
    butteFields.forEach((f, r) => {
      const def = RISERS[r]!;
      const m = f.radius + f.talus + 20;
      const xs = def.spine.map((p) => p[0]!);
      const zs = def.spine.map((p) => p[1]!);
      const high = def.top - def.base;
      // (one that stands on another butte's top sheds its scree there, not off the edge into the air)
      if (def.base > MESA_Y + 20) return;
      seed(f, clamp(f.radius * 0.8, 8, 17), Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m, 0.6, (_x, _z, q) => ({
        foot: f.talus * 0.6,
        in: f.talus * 0.3,
        y0: def.base,
        H: clamp(high * 0.2, 5, 24) * (0.45 + 0.75 * q),
      }));
    });
  }
  return _cones!.get(coneKey(x, z));
}

/** The pins (pins.ts) by 8 m squares, each square holding all that can reach a column in it. */
// (metres from the cube's own sides)
const PIN_NEAR = 3.2;
const PIN_FAR = 11;
const PIN_HALF = PIN_SIZE / 2;
const off1 = (d: number): number => Math.max(0, Math.abs(d) - PIN_HALF);
const PIN_BIN = 8;
let asBuilt = false;
/** The rock as the zone was built on it, uncarved: for tools/world/pins.ts, and `bake.ts --as-built`. */
export function useAsBuilt(on: boolean): void {
  asBuilt = on;
}
let _pins: Map<number, number[]> | null = null;
function pinsNear(x: number, z: number): readonly number[] | undefined {
  if (!_pins) {
    _pins = new Map();
    const p = pins();
    for (let i = 0; i < p.length; i += 4) {
      const R = PIN_FAR + PIN_HALF;
      const a0 = Math.floor((p[i]! - R) / PIN_BIN);
      const a1 = Math.floor((p[i]! + R) / PIN_BIN);
      const c0 = Math.floor((p[i + 2]! - R) / PIN_BIN);
      const c1 = Math.floor((p[i + 2]! + R) / PIN_BIN);
      for (let a = a0; a <= a1; a++)
        for (let c = c0; c <= c1; c++) {
          const k = (a + 64) * 1024 + c + 64;
          const l = _pins.get(k);
          if (l) l.push(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
          else _pins.set(k, [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!]);
        }
    }
  }
  return _pins.get((Math.floor(x / PIN_BIN) + 64) * 1024 + Math.floor(z / PIN_BIN) + 64);
}

/** Is there a pin within `r` of a place, above `y`? */
function pinnedTop(x: number, z: number, r: number, y: number): boolean {
  for (let a = Math.floor((x - r) / PIN_BIN); a <= Math.floor((x + r) / PIN_BIN); a++)
    for (let c = Math.floor((z - r) / PIN_BIN); c <= Math.floor((z + r) / PIN_BIN); c++) {
      const l = pinsNear((a + 0.5) * PIN_BIN, (c + 0.5) * PIN_BIN);
      if (l) for (let i = 0; i < l.length; i += 4) if (l[i + 1]! > y && (l[i]! - x) ** 2 + (l[i + 2]! - z) ** 2 < r * r) return true;
    }
  return false;
}

/** How free the rock is to be carved at a place: 0 where something stands on it, 1 out of its reach. */
export function freeAt(x: number, y: number, z: number): number {
  if (asBuilt) return 0;
  let q = PIN_FAR * PIN_FAR;
  const l = pinsNear(x, z);
  if (l)
    for (let i = 0; i < l.length; i += 4) {
      if (l[i + 3] === 2) continue;
      q = Math.min(q, off1(l[i]! - x) ** 2 + off1(l[i + 1]! - y) ** 2 + off1(l[i + 2]! - z) ** 2);
    }
  return smoothstep(PIN_NEAR, PIN_FAR, Math.sqrt(q));
}

/** The size of a block in the railroad's bore and in Underhalt, metres. */
const HEWN: readonly [number, number, number] = [7.6, 6, 7.6];
const hewnAt = { back: 0, tone: 0.5 };
/**
 * The wall of the bore and of Underhalt is rock broken along its joints. A tube and an egg were one bare sheet, and
 * cracks drawn on it were wallpaper. Each block has a face of its own, tilted, that stands back from the smooth cut by
 * up to 3.4 m, and a cleft parts it from the next. Only ever back into the rock: nothing that stands in there is touched.
 */
function hewnBlock(x: number, y: number, z: number): typeof hewnAt {
  const [gx, gy, gz] = [Math.floor(x / HEWN[0]), Math.floor(y / HEWN[1]), Math.floor(z / HEWN[2])];
  let [d1, d2, bi, bj, bk, bx, by, bz] = [1e9, 1e9, 0, 0, 0, 0, 0, 0];
  for (let i = gx - 1; i <= gx + 1; i++)
    for (let j = gy - 1; j <= gy + 1; j++)
      for (let k = gz - 1; k <= gz + 1; k++) {
        const dx = x - (i + 0.1 + 0.8 * hash3(i, j, k)) * HEWN[0];
        const dy = y - (j + 0.1 + 0.8 * hash3(i + 911, j, k)) * HEWN[1];
        const dz = z - (k + 0.1 + 0.8 * hash3(i, j + 911, k)) * HEWN[2];
        const d = Math.sqrt(dx * dx + dy * dy * 1.3 + dz * dz);
        if (d < d1) (d2 = d1), (d1 = d), (bi = i), (bj = j), (bk = k), (bx = dx), (by = dy), (bz = dz);
        else if (d < d2) d2 = d;
      }
  const r = (n: number): number => hash3(bi + n * 131, bj - n * 57, bk + n * 23);
  const tilt = 1.15 * ((r(1) - 0.5) * bx + (r(2) - 0.5) * by + (r(3) - 0.5) * bz);
  hewnAt.back = clamp(0.2 + 2.3 * r(4) + tilt + 1.1 * (1 - smoothstep(0, 1.6, d2 - d1)), 0, 3.4);
  hewnAt.tone = r(5);
  return hewnAt;
}
/** Is this in the wall of the railroad's bore, or of Underhalt? */
function inHewn(x: number, y: number, z: number): boolean {
  if (y < UNDERHALT_Y - 2 || y > UNDERHALT_Y + 24) return false;
  const c = worldOps().find((o) => o.kind === 'cavern' && o.floorY === UNDERHALT_Y) as Extract<Op, { kind: 'cavern' }>;
  if (Math.hypot((x - c.c[0]) / c.r[0], (y - c.c[1]) / c.r[1], (z - c.c[2]) / c.r[2]) < 1.35) return true;
  const idx = opIndex();
  const bin = idx.segBins[clamp(Math.floor((z - BIN0) / BIN), 0, BINS - 1) * BINS + clamp(Math.floor((x - BIN0) / BIN), 0, BINS - 1)]!;
  for (const s of bin) {
    if (idx.ops[s.op]!.mat !== MAT.TUNNEL) continue;
    const [ex, ez] = [s.bx - s.ax, s.bz - s.az];
    const t = clamp(((x - s.ax) * ex + (z - s.az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    if (Math.hypot(x - s.ax - ex * t, z - s.az - ez * t) < 9) return mesaTop(x, z) > y + 20;
  }
  return false;
}

/** The tone of the block of rock at a place, 0 to 1 (the bake lays it on the mesh, base/mat.ts colours by it). */
export function toneAt(x: number, y: number, z: number): number {
  if (!asBuilt && inHewn(x, y, z)) return hewnBlock(x, y, z).tone;
  let best = Infinity;
  let f: Field | null = null;
  for (let i = 0; i < canyonFields.length; i++) {
    const p = canyonPolys[i]!;
    if (x < p.minX - 110 || x > p.maxX + 110 || z < p.minZ - 110 || z > p.maxZ + 110) continue;
    const a = Math.abs(canyonFields[i]!.raw(x, z) - 10);
    if (a < best) (best = a), (f = canyonFields[i]!);
  }
  for (const b of basinFields) {
    const a = Math.abs(b.raw(x, z) - 10);
    if (a < best) (best = a), (f = b);
  }
  for (let r = 0; r < butteFields.length; r++) {
    if (y < RISERS[r]!.base - 4) continue;
    const a = Math.abs(butteFields[r]!.raw(x, z)) * 0.8;
    if (a < best) (best = a), (f = butteFields[r]!);
  }
  return f ? blockTone(f, x, z, y) : 0.5;
}

const canyonScarps = Array.from({ length: 8 }, () => new Scarp());
const butteScarps = Array.from({ length: 6 }, () => new Scarp());
/** The pins this column feels, three by three: height, level distance squared, and its kind (1 under the open sky, 0 under rock, 2 deep inside it). */
const colPins = new Float32Array(3072);

// ------------------------------------------------------------ column eval

const entries: Entry[] = Array.from({ length: 8 }, () => ({
  t: 0,
  k: 1,
  n: 0,
  pt: new Float64Array(MAXP),
  py: new Float64Array(MAXP),
}));
const riserEntries: Entry[] = Array.from({ length: 6 }, () => ({
  t: 0,
  k: 1,
  n: 0,
  pt: new Float64Array(MAXP),
  py: new Float64Array(MAXP),
}));

// Per-column tube candidates: [u, pathY, opIndex] triples.
const segU = new Float32Array(256);
const segY = new Float32Array(256);
const segOp = new Int32Array(256);

/** Height of the mesa top (before canyons and risers) at x, z. */
export function mesaTop(x: number, z: number): number {
  let top = MESA_Y + 4.2 * fbm2(x / 95, z / 95, 3) + 1.1 * noise2(x / 19, z / 19) + 0.35 * noise2(x / 6, z / 6);
  for (const p of PADS) {
    const d = Math.hypot(x - p[0]!, z - p[1]!);
    const w = 1 - smoothstep(p[2]! * 0.72, p[2]!, d);
    if (w > 0) top = top + (p[3]! - top) * w;
  }
  return top;
}

/** Lay a canyon's wall for a column: rim, terraces, the bench if it has one, the lower wall, the floor. */
function layCanyon(w: Scarp, f: Field, x: number, z: number, top: number, floor: number, bench: number, half: number): void {
  w.set(f, x, z);
  const run = canyonRun(half);
  const rim = top - w.drop;
  w.push(-1e4, rim);
  let a = -CANYON_BACK * clamp(half / 64, 0.3, 1);
  w.push(a, rim);
  const shelf = top - 127;
  if (bench > 0.5 && floor < shelf) {
    a = w.lay(a, rim, shelf, run);
    a = Math.max(a, 13 + bench);
    w.push(a, shelf);
    a = w.lay(a, shelf, floor, run);
  } else a = w.lay(a, rim, floor, run);
  w.push(1e4, floor);
}

/** Lay a butte's: its broken top, its terraces, and a foot that runs under the mesa it stands on. */
function layButte(w: Scarp, f: Butte, x: number, z: number, base: number, top: number): void {
  w.set(f, x, z);
  const brow = Math.max(base + 6, top - w.drop);
  w.push(-1e4, brow);
  // (a column that lost its top is as thick where it broke as it was)
  const a = w.lay(-f.back + runOf(top, brow) * f.k, brow, base - 2, f.k);
  w.push(a + 0.02, -1e4);
}

/**
 * Evaluate the density of a whole column. `out[j]` is the density at
 * y = y0 + j * dy, `mats[j]` the material the rock would show there.
 */
export function densityColumn(
  x: number,
  z: number,
  y0: number,
  dy: number,
  ny: number,
  out: Float32Array,
  mats: Uint8Array,
  off = 0,
): void {
  const warp = warpAt(x, z);
  const tilt = 3.5 * noise2(x / 130, z / 130) + 0.8 * noise2(x / 31, z / 31);
  const top = mesaTop(x, z);

  // --- canyons this column can feel
  let ne = 0;
  for (let c = 0; c < canyonPolys.length; c++) {
    const poly = canyonPolys[c]!;
    if (x < poly.minX - 110 || x > poly.maxX + 110 || z < poly.minZ - 110 || z > poly.maxZ + 110) continue;
    nearest(poly, x, z);
    const hw = nr.a[0]!;
    const t = hw - nr.dist + warp * (hw > 50 ? 1 : 0.45);
    if (t < -18) continue;
    const floor = nr.a[1]!;
    const bench = nr.side > 0 ? nr.a[3]! : nr.a[2]!;
    const half = nr.a[0]!;
    const e = entries[ne]!;
    e.t = t;
    canyonProfile(e, top, floor, bench);
    layCanyon(canyonScarps[ne++]!, canyonFields[c]!, x, z, top, floor, bench, half);
  }
  for (let i = 0; i < BASINS.length; i++) {
    const b = BASINS[i]!;
    const t = b.r - Math.hypot(x - b.x, z - b.z) + warp;
    if (t < -18) continue;
    const e = entries[ne]!;
    e.t = t;
    canyonProfile(e, top, b.floorY, 0);
    layCanyon(canyonScarps[ne++]!, basinFields[i]!, x, z, top, b.floorY, 0, b.r);
  }

  // --- risers
  let nrz = 0;
  /** Is this about the foot or the face of a butte with rooms behind it (layout.ts `proud`)? */
  let hollow = false;
  for (let r = 0; r < RISERS.length; r++) {
    const def = RISERS[r]!;
    const poly = riserPolys[r];
    let rd: number;
    let radius: number;
    if (poly) {
      if (x < poly.minX - 70 || x > poly.maxX + 70 || z < poly.minZ - 70 || z > poly.maxZ + 70) continue;
      nearest(poly, x, z);
      radius = nr.a[0]!;
      rd = nr.dist - radius;
    } else {
      const s = def.spine[0]!;
      radius = s[2]!;
      rd = Math.hypot(x - s[0]!, z - s[1]!) - radius;
    }
    const talus = def.talus ?? 10;
    const tb = -rd + warp * 0.22 + 1.6 * noise2(x / 8 + r * 3.3, z / 8);
    if (tb < -talus - 16) continue;
    if (nrz >= riserEntries.length) break;
    const e = riserEntries[nrz]!;
    e.t = tb;
    e.k = clamp(radius / 22, 0.3, 1);
    riserProfile(e, def.base, def.top, talus, radius);
    layButte(butteScarps[nrz++]!, butteFields[r]!, x, z, def.base, def.top);
    if (def.proud && rd < 14) hollow = true;
  }

  // --- river
  nearest(riverPoly, x, z);
  let riverLat = nr.dist + 1.5 * noise2(x / 14, z / 14);
  for (const p of RIVER_POOLS) {
    const pd = Math.hypot(x - p[0]!, z - p[1]!);
    if (pd < p[2]!) riverLat -= p[3]! * (1 - smoothstep(p[2]! * 0.35, p[2]!, pd));
  }
  const nearRiver = riverLat < 26;

  // --- ops
  const idx = opIndex();
  const bi = clamp(Math.floor((x - BIN0) / BIN), 0, BINS - 1);
  const bk = clamp(Math.floor((z - BIN0) / BIN), 0, BINS - 1);
  const segs = idx.segBins[bk * BINS + bi]!;
  const colOps = idx.opBins[bk * BINS + bi]!;
  let ns = 0;
  let segYMin = Infinity;
  let segYMax = -Infinity;
  for (let i = 0; i < segs.length && ns < 256; i++) {
    const s = segs[i]!;
    const op = idx.ops[s.op]! as Extract<Op, { kind: 'tube' }>;
    const ex = s.bx - s.ax;
    const ez = s.bz - s.az;
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - s.ax) * ex + (z - s.az) * ez) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const u = Math.hypot(x - (s.ax + ex * t), z - (s.az + ez * t));
    if (u > op.w / 2 + op.fill * 0.9 + 3) continue;
    const py = s.ay + (s.by - s.ay) * t;
    segU[ns] = u;
    segY[ns] = py;
    segOp[ns] = s.op;
    ns++;
    segYMin = Math.min(segYMin, py - op.fill - 3);
    segYMax = Math.max(segYMax, py + op.h + 3);
  }

  const cones = conesNear(x, z);
  const simple = ne === 0 && nrz === 0 && !cones;
  let np = 0;
  if (!simple) {
    const pl = pinsNear(x, z);
    if (pl)
      for (let i = 0; i < pl.length && np < colPins.length; i += 4) {
        const hd = off1(pl[i]! - x) ** 2 + off1(pl[i + 2]! - z) ** 2;
        if (hd > PIN_FAR * PIN_FAR) continue;
        colPins[np++] = pl[i + 1]!;
        colPins[np++] = hd;
        colPins[np++] = pl[i + 3]!;
      }
  }
  const roll = dip(x, z);

  for (let j = 0; j < ny; j++) {
    const y = y0 + j * dy;
    let d: number;
    let mat: number = MAT.ROCK;

    if (simple) {
      d = top - y;
    } else {
      // how free the rock is here to be carved: not at all where something stands on it
      let near2 = PIN_FAR * PIN_FAR;
      let open2 = PIN_FAR * PIN_FAR;
      // (and how near, across the level, to something below that stands under the open sky)
      let sky2 = PIN_FAR * PIN_FAR;
      // (and how much of the old wall must stay under something above, so it is not left on a shelf)
      let hang = 1e9;
      // (and how near to something deep inside the rock: there rock may be added, never taken)
      let deep2 = PIN_FAR * PIN_FAR;
      for (let i = 0; i < np; i += 3) {
        const dv = colPins[i]! - y;
        const hd = colPins[i + 1]!;
        const q = off1(dv) ** 2 + hd;
        if (colPins[i + 2] === 2) {
          if (q < deep2) deep2 = q;
          continue;
        }
        if (q < near2) near2 = q;
        if (q < open2 && colPins[i + 2] === 1) open2 = q;
        // (the hollow butte's foot spreads wider than its face: high over it rock may stand out a few
        // metres, but never above its stair or anything else out there)
        if (dv < 0 && colPins[i + 2] === 1 && hd < sky2 && !(hollow && dv < -14 && hd > 30)) sky2 = hd;
        if (dv > 0) hang = Math.min(hang, Math.max(0, Math.sqrt(hd) - PIN_NEAR) * 0.8 + Math.max(0, dv - 4) * 0.3);
      }
      const free = asBuilt ? 0 : smoothstep(PIN_NEAR, PIN_FAR, Math.sqrt(near2));
      // (a butte hollowed out behind its face can still grow outward, where nothing stands before it)
      const grow = asBuilt || !hollow ? 0 : smoothstep(PIN_NEAR, PIN_FAR * 0.7, Math.sqrt(open2));
      const under = sky2 < PIN_FAR * PIN_FAR;
      d = 0;
      const deep = asBuilt ? 0 : 1 - smoothstep(PIN_NEAR, PIN_FAR, Math.sqrt(deep2));
      if (free < 1 || under || hang < 9 || deep > 0) {
        const yy = y + tilt;
        const L = ledge(yy);
        const n3 = 1.2 * fbm3(x / 15, y / 10, z / 15, 2);
        const jt = joint(x, y, z);
        const push = L + n3 + jt;
        d = 1e9;
        for (let i = 0; i < ne; i++) {
          const e = entries[i]!;
          // Ledges fade out on the flats so floors and rims stay walkable.
          const sd = profileSD(e.pt, e.py, e.n, e.t - push, y);
          d = d > 1e8 ? sd : smin(d, sd, 5);
        }
        if (ne === 0) d = top - y;
        for (let i = 0; i < nrz; i++) {
          const e = riserEntries[i]!;
          const sd = profileSD(e.pt, e.py, e.n, e.t + (L * 0.8 + n3 + jt * 0.8) * e.k, y);
          d = -smin(-d, -sd, 2);
        }
      }
      if (free > 0 || grow > 0) {
        const ci = courseAt(y - roll);
        let g = 1e9;
        for (let i = 0; i < ne; i++) {
          const w = canyonScarps[i]!;
          const sd = profileSD(w.pt, w.py, w.n, w.a - w.proud(y, ci), y);
          g = g > 1e8 ? sd : smin(g, sd, 2);
        }
        if (ne === 0) g = top - y;
        for (let i = 0; i < nrz; i++) {
          const w = butteScarps[i]!;
          const sd = profileSD(w.pt, w.py, w.n, w.a - w.proud(y, ci), y);
          g = -smin(-g, -sd, 1);
        }
        if (cones)
          for (const c of cones) {
            if (y > c.y || y < c.y0 - 4) continue;
            const r = Math.hypot(x - c.x, z - c.z) * (1 + 0.16 * noise2(x / 7, z / 7));
            const q = (c.y - c.slope * r - y) * 0.8;
            if (q > g - 1.5) g = smax(g, q, 1.5);
          }
        // what stands under the sky keeps it: no new rock leans out over a road or a mouth
        if (hang < 9 && y > 30) g = Math.max(g, d - hang);
        if (deep > 0) g = Math.max(g, d - (1 - deep) * 9);
        if (under) g = Math.min(g, d + Math.max(0, Math.sqrt(sky2) - PIN_NEAR));
        if (grow > free) g = Math.min(g, d + 5);
        d += (g - d) * (g > d ? Math.max(free, grow) : free);
      }
    }

    if (nearRiver && y < 30) {
      // Trapezoid channel: bed half-width 5.5, banks out to ~15 at floor level.
      const bank = clamp(y - (RIVER_Y - 4.2), 0, 9.5);
      const c = Math.max((riverLat - (5.5 + 1.05 * bank)) * 0.69, RIVER_Y - 4.2 - y);
      if (c < d) mat = MAT.RIVERBED;
      // rounded banks: a hard crease here turns into saw teeth in the mesh
      d = smin(d, c, 3.2);
    }

    // (how thick the rock is here, before anything is cut into it: near a mouth the bore keeps its arch)
    const thick = d;
    if (ns > 0 && y > segYMin && y < segYMax) {
      // fills first, then carves
      for (let i = 0; i < ns; i++) {
        const op = idx.ops[segOp[i]!]! as Extract<Op, { kind: 'tube' }>;
        if (op.fill <= 0) continue;
        const v = y - segY[i]!;
        if (v > 1 || v < -op.fill - 2) continue;
        if (nearRiver && riverLat < 17) continue; // bridges, not dams
        const f = Math.min(-v, v + op.fill, (op.w / 2 + 0.8 * -v - segU[i]!) * 0.78);
        if (f > d) mat = MAT.DIRT;
        if (f > d - 2.5) d = smax(d, f, 2.2);
      }
      for (let i = 0; i < ns; i++) {
        const op = idx.ops[segOp[i]!]! as Extract<Op, { kind: 'tube' }>;
        const v = y - segY[i]!;
        if (v < -2 || v > op.h + 3) continue;
        const r = op.arch ? Math.min(op.w * 0.5, op.h * 0.48) : 0.6;
        const hh = (op.h + r) / 2;
        const qx = Math.abs(segU[i]!) - (op.w / 2 - r);
        const qy = Math.abs(v - (op.h - r) / 2) - (hh - r);
        let box = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
        if (!asBuilt && op.mat === MAT.TUNNEL && y < UNDERHALT_Y + 24 && thick > 5 && box > -1 && box < 5)
          box -= hewnBlock(x, y, z).back * smoothstep(5, 14, thick) * smoothstep(0.2, 1.8, v) * (1 - 0.6 * smoothstep(op.h - 2, op.h, v));
        const c = Math.max(box, -v);
        if (c < d) {
          // only rock that was well under ground becomes tunnel wall; a grade
          // in the open keeps the colour of its fill
          if (c > -0.01 && d > 1.6) mat = op.mat;
          d = c;
        }
      }
    }

    for (let i = 0; i < colOps.length; i++) {
      const op = idx.ops[colOps[i]!]!;
      let c: number;
      if (op.kind === 'cavern') {
        const kx = (x - op.c[0]) / op.r[0];
        const ky = (y - op.c[1]) / op.r[1];
        const kz = (z - op.c[2]) / op.r[2];
        const k = Math.sqrt(kx * kx + ky * ky + kz * kz);
        if (k > 1.6) continue;
        c = (k - 1) * Math.min(op.r[0], op.r[1], op.r[2]) + op.noise * fbm3(x / 9, y / 9, z / 9, 2);
        if (!asBuilt && op.floorY === UNDERHALT_Y && c > -1 && c < 5) c -= hewnBlock(x, y, z).back * smoothstep(0.2, 1.8, y - UNDERHALT_Y);
        if (op.floorY !== undefined) c = Math.max(c, op.floorY - y);
      } else if (op.kind === 'shaft') {
        c = Math.max(Math.hypot(x - op.x, z - op.z) - op.r, op.y0 - y, y - op.y1);
      } else continue;
      if (c < d) {
        d = c;
        if (c > -0.01) mat = op.mat;
      }
    }

    // bedrock
    if (1.0 - y > d) d = 1.0 - y;

    out[off + j] = d;
    mats[off + j] = mat;
  }
}
