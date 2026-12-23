// Bakes the country beyond the zone (src/world/far.ts): the mesas and the
// canyon's further reaches as real rock, carved by the same hand as the zone's
// (scarp.ts), thinned to what can be seen from inside it; the plain; and the
// map of what lies on the plain, its low sun and long shadows included.
//   npx tsx tools/bake/far.ts [--out dir]     (alone; bake.ts runs it too)
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clamp, fbm2, hash1, noise2, smoothstep } from '../../src/core/noise';
import { CANYON_BACK, canyonRun, mesaTop, profileSD, warpAt } from '../../src/world/density';
import { APRON, RIVER_Y, ZONE } from '../../src/world/layout';
import { sampleSpline } from '../../src/world/spline';
import { Scarp, courseAt, runOf, type Field } from '../../src/world/scarp';
import { CANYON_ON, FAR_C, FAR_HALF, MAP_N, MESAS, TRACKS, mapInv, outside, plainAt, riverOff, scrubAt, washBed, type Mesa } from '../../src/world/far';

const groundAt = (x: number, z: number): number => plainAt(x, z, mesaTop(x, z));

/** Heights of rock over a patch of country, for shadows and shade. */
export interface Raster {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  h: Float32Array;
  max: number;
}
export interface Rock {
  name: string;
  rank: number;
  step: number;
  pos: Float32Array;
  /** Height in the rock, by vertex: which bed it is. */
  bed: Float32Array;
  /** 0 cliff, 1 the plain's own ground. */
  kind: Uint8Array;
  tone: Uint8Array;
  idx: Uint32Array;
  raster: Raster | null;
}

// ---------------------------------------------------------------- the solids

/** A thing that can be asked, a column at a time, whether there is rock at a height. */
interface Solid {
  name: string;
  rank: number;
  step: number;
  /** Thinned to about this many triangles, and no face moved more than `err` metres to get there. */
  tris: number;
  err: number;
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  column(x: number, z: number): void;
  at(y: number): number;
  bed(x: number, y: number, z: number): number;
  kind(x: number, y: number, z: number, ny: number): number;
  /** Is this place wanted in the mesh? */
  keep(x: number, y: number, z: number): boolean;
}

function mesaSolid(m: Mesa): Solid {
  const base = groundAt(m.x, m.z);
  const s = m.s;
  const T = m.bed;
  const topY = Math.max(...m.tiers.map((t) => t.top));
  const hh = (y: number): number => T - (topY - (y - base)) / s;
  // (each mesa is cut from its own part of the country, so no two have the same joints)
  const ox = 3000 + (hash1(m.id * 3) * 4000);
  const oz = 3000 + (hash1(m.id * 7) * 4000);
  const plan = (t: Mesa['tiers'][number], lx: number, lz: number): number => {
    let d = Infinity;
    const P = t.spine;
    if (P.length === 1) d = Math.hypot(lx - P[0]![0], lz - P[0]![1]) - P[0]![2];
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az, ar] = P[i]!;
      const [bx, bz, br] = P[i + 1]!;
      const ex = bx - ax;
      const ez = bz - az;
      const k = clamp(((lx - ax) * ex + (lz - az) * ez) / (ex * ex + ez * ez), 0, 1);
      d = Math.min(d, Math.hypot(lx - ax - ex * k, lz - az - ez * k) - ar - (br - ar) * k);
    }
    return d;
  };
  const size = Math.max(...m.tiers.flatMap((t) => t.spine.map((p) => p[2])));
  // bays and prows in its outline, by its size
  const wander = (lx: number, lz: number): number => size * (0.34 * fbm2(lx / (size * 1.5) + m.id, lz / (size * 1.5), 2) + 0.12 * noise2(lx / (size * 0.42), lz / (size * 0.42) + m.id));
  const fields: Field[] = m.tiers.map((t, i) => {
    const r = Math.max(...t.spine.map((p) => p[2])) / s;
    return {
      id: 40 + (m.id % 100) * 3 + i,
      raw: (x, z) => (plan(t, (x - ox) * s, (z - oz) * s) - wander((x - ox) * s, (z - oz) * s) * Math.min(1, (r * s) / size)) / s,
      j1: clamp(r * 0.8, 8, 27),
      j2: clamp(r * 0.36, 5, 10),
      stand: clamp(r / 30, 0.35, 1),
      lead: 1,
      spire: r < 12 ? (t.top - t.foot) / s : 0,
      // (broken here and there. Every column's top at its own height, a mesa was a castle's battlement)
      broken: m.rank < 2 ? clamp(r * 0.2, 2, 6) : 0,
      held: () => false,
    };
  });
  const scarps = m.tiers.map(() => new Scarp());
  const reach = m.skirt.w * 1.12;
  let skirtY = 0;
  let ground = 0;
  let R = 0;
  for (const t of m.tiers) for (const p of t.spine) R = Math.max(R, Math.hypot(p[0], p[1]) + p[2] * 1.5);
  R += reach;
  // the outline of all its feet together, which the scree lies against
  const foot = (lx: number, lz: number): number => {
    let d = Infinity;
    const w = wander(lx, lz);
    for (const t of m.tiers) if (t.foot < topY * 0.6) d = Math.min(d, plan(t, lx, lz) - w);
    return d;
  };
  const step = Math.max(m.rank === 1 ? 4 : 0, (R * 2) / (m.rank === 2 ? 150 : m.rank === 1 ? 84 : 92));
  const S: Solid = {
    name: `mesa ${m.id}`,
    rank: m.rank,
    step,
    tris: [0, 850, 2600, 1100, 480][m.rank]! * (m.tiers.length > 2 ? 1.25 : 1),
    err: [0, 4, 9, 18, 40][m.rank]!,
    box: { x0: m.x - R, x1: m.x + R, z0: m.z - R, z1: m.z + R, y0: base - 26, y1: base + topY + 12 },
    column(x, z) {
      const lx = x - m.x;
      const lz = z - m.z;
      ground = groundAt(x, z);
      m.tiers.forEach((t, i) => {
        const w = scarps[i]!;
        const f = fields[i]!;
        w.set(f, lx / s + ox, lz / s + oz);
        const top = T - (topY - t.top) / s;
        const low = T - (topY - t.foot) / s - 12;
        const brow = Math.max(low + 8, top - w.drop);
        const k = 0.55;
        w.push(-1e4, brow);
        const a = w.lay(runOf(top, brow) * k, brow, low, k);
        w.push(a + 0.02, -1e4);
      });
      // The scree: a long slope that eases out onto the plain, ribbed by gullies that run straight down
      // it, with one or two harder beds breaking through as low cliffs.
      const d = foot(lx, lz);
      const t = clamp(d / reach, 0, 1);
      if (t >= 1) {
        skirtY = -1e3;
        return;
      }
      const e = size * 0.08;
      let gx = foot(lx + e, lz) - foot(lx - e, lz);
      let gz = foot(lx, lz + e) - foot(lx, lz - e);
      const l = Math.hypot(gx, gz) || 1;
      gx /= l;
      gz /= l;
      const px = lx - gx * d;
      const pz = lz - gz * d;
      const L = m.skirt.w * 0.26;
      const rib = 1 - Math.abs(noise2(px / L + m.id, pz / L)) * 2.2;
      const rib2 = 1 - Math.abs(noise2(px / (L * 0.4) - m.id, pz / (L * 0.4))) * 2;
      let y = m.skirt.h * (1 - t) ** 1.4;
      y += m.skirt.h * (0.16 * (rib - 0.4) + 0.07 * (rib2 - 0.4)) * 4 * t * (1 - t) * Math.min(1, (1 - t) * 1.6);
      const wob = 0.035 * noise2(lx / (size * 0.9), lz / (size * 0.9) - m.id);
      for (const [at, c] of [[0.6, 0.1], [0.34, 0.085]] as const) {
        const hb = m.skirt.h * (at + wob);
        const cut = m.skirt.h * c * smoothstep(-0.5, 0.1, noise2(px / (L * 1.7), pz / (L * 1.7) + at * 31));
        if (y < hb) y -= cut * smoothstep(0, 0.3, y / hb);
      }
      skirtY = Math.max(0, y);
    },
    at(y) {
      const h = hh(y);
      const ci = courseAt(h);
      let d = Math.max((ground + skirtY - y) * 0.7, (ground - y) * 1);
      for (const w of scarps) {
        // (a tier's foot goes down into whatever stands under it)
        const g = profileSD(w.pt, w.py, w.n, w.a - w.proud(h, ci), h) * s;
        if (g > d) d = g;
      }
      return d;
    },
    bed: (_x, y) => hh(y),
    kind(x, y, z, ny) {
      const lx = x - m.x;
      const lz = z - m.z;
      const t = clamp(foot(lx, lz) / reach, 0, 1);
      // scree takes on the plain's colour as it nears it; a cliff is rock wherever it stands
      return smoothstep(0.62, 0.86, ny) * (0.35 + 0.65 * smoothstep(0.45, 1, t)) * (y - base < topY * 0.6 ? 1 : 0.6);
    },
    keep: (x, y, z) => outside(x, z) > 20 && y > groundAt(x, z) - step * 0.4,
  };
  return S;
}

function canyonSolid(side: number): Solid {
  const line = sampleSpline(CANYON_ON[side]!.map((p) => [...p]), 8);
  const n = { d: 0, hw: 0, floor: 0, along: 0, side: 1 };
  const run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1]! + Math.hypot(line[i]![0]! - line[i - 1]![0]!, line[i]![1]! - line[i - 1]![1]!));
  const near = (x: number, z: number): void => {
    let best = Infinity;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i]!;
      const b = line[i + 1]!;
      const ex = b[0]! - a[0]!;
      const ez = b[1]! - a[1]!;
      const t = clamp(((x - a[0]!) * ex + (z - a[1]!) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      const d = Math.hypot(x - a[0]! - ex * t, z - a[1]! - ez * t);
      if (d < best) {
        best = d;
        n.d = d;
        n.hw = a[2]! + (b[2]! - a[2]!) * t;
        n.floor = a[3]! + (b[3]! - a[3]!) * t;
        n.along = run[i]! + (run[i + 1]! - run[i]!) * t;
        n.side = ex * (z - a[1]!) - ez * (x - a[0]!) >= 0 ? 1 : -1;
      }
    }
  };
  // (the same wall as the zone's great canyon, joint for joint: its number and its sizes are that one's)
  const raw = (x: number, z: number): number => {
    near(x, z);
    return n.hw - n.d + warpAt(x, z);
  };
  const f: Field = { id: 1, raw, j1: 27, j2: 9, stand: 1, lead: 0.45, spire: 0, broken: 5, held: () => false };
  const w = new Scarp();
  let ground = 0;
  let inside = false;
  let floorY = 18;
  let xs = Infinity, xe = -Infinity, zs = Infinity, ze = -Infinity;
  for (const p of line) {
    xs = Math.min(xs, p[0]!);
    xe = Math.max(xe, p[0]!);
    zs = Math.min(zs, p[1]!);
    ze = Math.max(ze, p[1]!);
  }
  const M = 122;
  const lim = ZONE / 2 + APRON - 12;
  return {
    name: side ? 'canyon west' : 'canyon east',
    rank: 0,
    step: 5,
    tris: 7000,
    err: 6,
    box: { x0: side ? xs - M : 250 + lim - 10, x1: side ? 250 - lim + 10 : xe + M, z0: zs - M, z1: ze + M, y0: 0, y1: 282 },
    column(x, z) {
      ground = groundAt(x, z);
      const a = raw(x, z);
      inside = a > -34;
      if (!inside) return;
      const { hw, floor } = n;
      floorY = floor + 2.5 * fbm2(x / 40, z / 40, 2);
      const lat = Math.abs(n.d * n.side - riverOff(n.along));
      floorY = Math.max(floorY - 14 * (1 - smoothstep(6, 26, lat)), 1);
      w.set(f, x, z);
      const rim = ground - w.drop;
      w.push(-1e4, rim);
      const b = -CANYON_BACK * clamp(hw / 64, 0.3, 1);
      w.push(b, rim);
      w.lay(b, rim, floorY, canyonRun(hw));
      w.push(1e4, floorY);
    },
    at(y) {
      if (!inside) return ground - y;
      return profileSD(w.pt, w.py, w.n, w.a - w.proud(y, courseAt(y - w.dip)), y);
    },
    bed: (_x, y) => y,
    kind: (x, y, z, ny) => smoothstep(0.75, 0.95, ny) * (y > groundAt(x, z) - 9 ? 1 : 0.45),
    keep: (x, _y, z) => (Math.abs(x - 250) > lim || Math.abs(z - 250) > lim) && raw(x, z) > -27,
  };
}

const solids = (): Solid[] => [canyonSolid(0), canyonSolid(1), ...MESAS.map(mesaSolid)];
let _solids: Solid[] | null = null;

// ---------------------------------------------------------------- meshing

/** Dual contouring of one solid, as bake.ts does the zone. */
async function mesh(S: Solid): Promise<Rock> {
  const h = S.step;
  const { x0, y0, z0 } = S.box;
  const nx = Math.ceil((S.box.x1 - x0) / h) + 1;
  const ny = Math.ceil((S.box.y1 - y0) / h) + 1;
  const nz = Math.ceil((S.box.z1 - z0) / h) + 1;
  const D = new Float32Array(nx * ny * nz);
  const vi = (i: number, j: number, k: number): number => (k * nx + i) * ny + j;
  const H = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      S.column(x0 + i * h, z0 + k * h);
      let top = -1e3;
      for (let j = 0; j < ny; j++) {
        const d = (D[vi(i, j, k)] = S.at(y0 + j * h));
        if (d > 0) top = y0 + j * h + Math.min(h, d);
      }
      H[k * nx + i] = top;
    }
  const f = (x: number, y: number, z: number): number => {
    S.column(x, z);
    return S.at(y);
  };
  // where the surface crosses each edge of the lattice, and which way it faces there
  const cross = new Map<number, number[]>();
  const e = h * 0.06;
  const crossing = (i: number, j: number, k: number, ax: number): number[] => {
    const key = vi(i, j, k) * 3 + ax;
    let c = cross.get(key);
    if (c) return c;
    const x = x0 + i * h, y = y0 + j * h, z = z0 + k * h;
    const dx = ax === 0 ? h : 0, dy = ax === 1 ? h : 0, dz = ax === 2 ? h : 0;
    let a = 0, b = 1;
    let da = D[vi(i, j, k)]!;
    const db = D[vi(i + (ax === 0 ? 1 : 0), j + (ax === 1 ? 1 : 0), k + (ax === 2 ? 1 : 0))]!;
    const up = da > 0;
    let t = da / (da - db);
    for (let q = 0; q < 6; q++) {
      const d = f(x + dx * t, y + dy * t, z + dz * t);
      if (d > 0 === up) (a = t), (da = d);
      else b = t;
      t = (a + b) / 2;
    }
    const px = x + dx * t, py = y + dy * t, pz = z + dz * t;
    let gx = f(px - e, py, pz) - f(px + e, py, pz);
    S.column(px, pz);
    let gy = S.at(py - e) - S.at(py + e);
    let gz = f(px, py, pz - e) - f(px, py, pz + e);
    const l = Math.hypot(gx, gy, gz) || 1;
    c = [t, gx / l, gy / l, gz / l];
    cross.set(key, c);
    return c;
  };
  const cells = new Map<number, number>();
  const pos: number[] = [];
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const ci = (i: number, j: number, k: number): number => (k * cx + i) * cy + j;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < cz; k++)
    for (let i = 0; i < cx; i++)
      for (let j = 0; j < cy; j++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) if (D[vi(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]! > 0) mask |= 1 << c;
        if (mask === 0 || mask === 255) continue;
        const Q: number[][] = [];
        for (let q = 0; q < 12; q++) {
          const [a, b] = E[q]!;
          if (((mask >> a!) & 1) === ((mask >> b!) & 1)) continue;
          const ax = q >> 2;
          const c = crossing(i + (a! & 1), j + ((a! >> 1) & 1), k + (a! >> 2), ax);
          Q.push([(a! & 1) + (ax === 0 ? c[0]! : 0), ((a! >> 1) & 1) + (ax === 1 ? c[0]! : 0), (a! >> 2) + (ax === 2 ? c[0]! : 0), c[1]!, c[2]!, c[3]!]);
        }
        let mx = 0, my = 0, mz = 0;
        for (const p of Q) (mx += p[0]!), (my += p[1]!), (mz += p[2]!);
        mx /= Q.length;
        my /= Q.length;
        mz /= Q.length;
        let a = 0.05 * Q.length, b = 0, c = 0, d = a, ee = 0, ff = a, r0 = 0, r1 = 0, r2 = 0;
        for (const p of Q) {
          const [X, Y, Z] = [p[3]!, p[4]!, p[5]!];
          const w = X * (p[0]! - mx) + Y * (p[1]! - my) + Z * (p[2]! - mz);
          a += X * X; b += X * Y; c += X * Z; d += Y * Y; ee += Y * Z; ff += Z * Z;
          r0 += X * w; r1 += Y * w; r2 += Z * w;
        }
        const A = d * ff - ee * ee, B = c * ee - b * ff, C = b * ee - c * d;
        const det = a * A + b * B + c * C || 1;
        const D2 = a * ff - c * c, E2 = b * c - a * ee, F2 = a * d - b * b;
        const v = (n: number): number => clamp(n, 0.03, 0.97);
        cells.set(ci(i, j, k), pos.length / 3);
        pos.push(
          x0 + (i + v(mx + (A * r0 + B * r1 + C * r2) / det)) * h,
          y0 + (j + v(my + (B * r0 + D2 * r1 + E2 * r2) / det)) * h,
          z0 + (k + v(mz + (C * r0 + E2 * r1 + F2 * r2) / det)) * h,
        );
      }
  const tris: number[] = [];
  const kept = pos.length ? new Uint8Array(pos.length / 3) : new Uint8Array(0);
  for (let i = 0; i < kept.length; i++) kept[i] = S.keep(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!) ? 1 : 0;
  const quad = (a: number | undefined, b: number | undefined, c: number | undefined, d: number | undefined, flip: boolean, n: number[]): void => {
    if (a === undefined || b === undefined || c === undefined || d === undefined) return;
    if (!(kept[a]! | kept[b]! | kept[c]! | kept[d]!)) return;
    if (flip) [b, d] = [d, b];
    const facing = (p: number, q: number, r: number): number => {
      const ux = pos[q * 3]! - pos[p * 3]!, uy = pos[q * 3 + 1]! - pos[p * 3 + 1]!, uz = pos[q * 3 + 2]! - pos[p * 3 + 2]!;
      const vx = pos[r * 3]! - pos[p * 3]!, vy = pos[r * 3 + 1]! - pos[p * 3 + 1]!, vz = pos[r * 3 + 2]! - pos[p * 3 + 2]!;
      const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
      return (X * n[1]! + Y * n[2]! + Z * n[3]!) / (Math.hypot(X, Y, Z) || 1);
    };
    if (Math.min(facing(a, b, c), facing(a, c, d)) > Math.min(facing(a, b, d), facing(b, c, d))) tris.push(a, b, c, a, c, d);
    else tris.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < cz; k++)
    for (let i = 1; i < cx; i++)
      for (let j = 1; j < cy; j++) {
        const d0 = D[vi(i, j, k)]! > 0;
        if (d0 !== D[vi(i + 1, j, k)]! > 0) quad(cells.get(ci(i, j - 1, k - 1)), cells.get(ci(i, j, k - 1)), cells.get(ci(i, j, k)), cells.get(ci(i, j - 1, k)), !d0, crossing(i, j, k, 0));
        if (d0 !== D[vi(i, j + 1, k)]! > 0) quad(cells.get(ci(i - 1, j, k - 1)), cells.get(ci(i - 1, j, k)), cells.get(ci(i, j, k)), cells.get(ci(i, j, k - 1)), !d0, crossing(i, j, k, 1));
        if (d0 !== D[vi(i, j, k + 1)]! > 0) quad(cells.get(ci(i - 1, j - 1, k)), cells.get(ci(i, j - 1, k)), cells.get(ci(i, j, k)), cells.get(ci(i - 1, j, k)), !d0, crossing(i, j, k, 2));
      }
  // thinned to what an eye in the zone can tell
  // @ts-expect-error three ships the simplifier without types
  const { MeshoptSimplifier: M } = await import('three/addons/libs/meshopt_simplifier.module.js');
  await M.ready;
  const P = new Float32Array(pos);
  const [thin] = M.simplify(new Uint32Array(tris), P, 3, Math.round(S.tris) * 3, S.err, ['ErrorAbsolute', 'Prune']) as [Uint32Array, number];
  const map = new Map<number, number>();
  const out: number[] = [];
  const idx = new Uint32Array(thin.length);
  for (let i = 0; i < thin.length; i++) {
    let v = map.get(thin[i]!);
    if (v === undefined) {
      map.set(thin[i]!, (v = out.length / 3));
      out.push(P[thin[i]! * 3]!, P[thin[i]! * 3 + 1]!, P[thin[i]! * 3 + 2]!);
    }
    idx[i] = v;
  }
  const n = out.length / 3;
  const bed = new Float32Array(n);
  const kind = new Uint8Array(n);
  const tone = new Uint8Array(n);
  const nrm = normalsOf(new Float32Array(out), idx);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [out[i * 3]!, out[i * 3 + 1]!, out[i * 3 + 2]!];
    bed[i] = S.bed(x, y, z);
    kind[i] = Math.round(255 * clamp(S.kind(x, y, z, nrm[i * 3 + 1]!), 0, 1));
    tone[i] = Math.round(255 * hash1(Math.imul(i + 1, 7919) ^ Math.round(y)));
  }
  return { name: S.name, rank: S.rank, step: h, pos: new Float32Array(out), bed, kind, tone, idx, raster: S.rank ? { x0, z0, step: h, nx, nz, h: H, max: S.box.y1 } : null };
}

function normalsOf(pos: Float32Array, idx: Uint32Array): Float32Array {
  const out = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]! * 3, idx[t + 1]! * 3, idx[t + 2]! * 3];
    const ux = pos[b]! - pos[a]!, uy = pos[b + 1]! - pos[a + 1]!, uz = pos[b + 2]! - pos[a + 2]!;
    const vx = pos[c]! - pos[a]!, vy = pos[c + 1]! - pos[a + 1]!, vz = pos[c + 2]! - pos[a + 2]!;
    const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
    for (const v of [a, b, c]) (out[v] += X), (out[v + 1] += Y), (out[v + 2] += Z);
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i]!, out[i + 1]!, out[i + 2]!) || 1;
    out[i] /= l;
    out[i + 1] /= l;
    out[i + 2] /= l;
  }
  return out;
}

// ------------------------------------------------------------------- light

/** (the sun of src/render/atmosphere.ts) */
const L = [-0.8, 0.235, 0.45].map((v) => v / Math.hypot(-0.8, 0.235, 0.45)) as [number, number, number];
const LH = Math.hypot(L[0], L[2]);
const SX = L[0] / LH;
const SZ = L[2] / LH;
const TAN = L[1] / LH;

function rasterAt(r: Raster, x: number, z: number): number {
  const fx = (x - r.x0) / r.step;
  const fz = (z - r.z0) / r.step;
  if (fx < 0 || fz < 0 || fx >= r.nx - 1 || fz >= r.nz - 1) return -1e3;
  const i = Math.floor(fx);
  const k = Math.floor(fz);
  const tx = fx - i;
  const tz = fz - k;
  const g = (a: number, b: number): number => r.h[(k + b) * r.nx + i + a]!;
  return (g(0, 0) * (1 - tx) + g(1, 0) * tx) * (1 - tz) + (g(0, 1) * (1 - tx) + g(1, 1) * tx) * tz;
}

/** How much of the sun a point sees past the rock in `rs`, with the soft edge a long shadow has. */
function sunlit(rs: Raster[], x: number, y: number, z: number, from: number): number {
  let vis = 1;
  for (const r of rs) {
    const cx = r.x0 + (r.nx * r.step) / 2;
    const cz = r.z0 + (r.nz * r.step) / 2;
    const R = Math.hypot(r.nx, r.nz) * r.step * 0.5;
    const along = (cx - x) * SX + (cz - z) * SZ;
    if (Math.abs((cx - x) * -SZ + (cz - z) * SX) > R || along < -R || along > R + (r.max - y) / TAN) continue;
    const t1 = Math.min(along + R, (r.max - y) / TAN);
    for (let t = Math.max(from, along - R); t < t1; t += Math.max(r.step * 0.7, t * 0.012)) {
      const clear = y + t * TAN - rasterAt(r, x + SX * t, z + SZ * t);
      vis = Math.min(vis, clamp(0.5 + clear / (t * 0.012 + 1), 0, 1));
      if (vis <= 0) return 0;
    }
  }
  return vis;
}

const DIRS: [number, number, number][] = [];
for (let i = 0; i < 16; i++)
  for (const el of [0.1, 0.42, 0.95]) DIRS.push([Math.cos((i / 16) * 6.283 + el), Math.tan(el), Math.sin((i / 16) * 6.283 + el)]);

function shade(rock: Rock, rs: Raster[]): { ao: Uint8Array; sun: Uint8Array } {
  const n = rock.pos.length / 3;
  const nrm = normalsOf(rock.pos, rock.idx);
  const ao = new Uint8Array(n);
  const sun = new Uint8Array(n);
  const self = rs[0]!;
  const h = rock.step;
  const big = rock.rank === 0 ? 34 : 60 + rock.rank * 60;
  for (let i = 0; i < n; i++) {
    const [nxx, nyy, nzz] = [nrm[i * 3]!, nrm[i * 3 + 1]!, nrm[i * 3 + 2]!];
    const x = rock.pos[i * 3]! + nxx * h * 0.9;
    const y = rock.pos[i * 3 + 1]! + nyy * h * 0.9 + h * 0.25;
    const z = rock.pos[i * 3 + 2]! + nzz * h * 0.9;
    let s = 0;
    let w = 0;
    for (const [dx, dy, dz] of DIRS) {
      const c = (dx * nxx + dy * nyy + dz * nzz) / Math.hypot(1, dy);
      const k = 0.25 + Math.max(0, c);
      w += k;
      let open = 1;
      for (let t = h * 0.6; t < big; t *= 1.5) if (rasterAt(self, x + dx * t, z + dz * t) > y + dy * t) open = Math.min(1, 0.1 + t / big);
      s += k * (open >= 1 ? 1 : open * 0.6);
    }
    ao[i] = Math.round(255 * clamp(s / w, 0, 1));
    sun[i] = Math.round(255 * sunlit(rs, x, y, z, h * 0.6));
  }
  return { ao, sun };
}

// ------------------------------------------------------------- the plain's map

let _tracks: { x0: number; x1: number; z0: number; z1: number; p: number[][] }[] | null = null;
function trackDist(x: number, z: number, far: number): number {
  if (!_tracks) {
    _tracks = [];
    for (const t of TRACKS) {
      const p = sampleSpline(t.map((q) => [...q]), 14);
      for (let i = 0; i < p.length - 1; i += 12) {
        const s = p.slice(i, i + 13);
        _tracks.push({ x0: Math.min(...s.map((q) => q[0]!)), x1: Math.max(...s.map((q) => q[0]!)), z0: Math.min(...s.map((q) => q[1]!)), z1: Math.max(...s.map((q) => q[1]!)), p: s });
      }
    }
  }
  let best = far;
  for (const s of _tracks) {
    if (x < s.x0 - best || x > s.x1 + best || z < s.z0 - best || z > s.z1 + best) continue;
    for (let i = 0; i + 1 < s.p.length; i++) {
      const a = s.p[i]!;
      const b = s.p[i + 1]!;
      const ex = b[0]! - a[0]!;
      const ez = b[1]! - a[1]!;
      const t = clamp(((x - a[0]!) * ex + (z - a[1]!) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - a[0]! - ex * t, z - a[1]! - ez * t));
    }
  }
  return best;
}

function mapRows(from: number, to: number, rs: Raster[]): Uint8Array {
  const out = new Uint8Array((to - from) * MAP_N * 4);
  for (let k = from; k < to; k++) {
    const z = mapInv((k + 0.5) / MAP_N);
    const tz = mapInv((k + 1) / MAP_N) - mapInv(k / MAP_N);
    for (let i = 0; i < MAP_N; i++) {
      const x = mapInv((i + 0.5) / MAP_N);
      const o = ((k - from) * MAP_N + i) * 4;
      const out0 = outside(x, z);
      if (out0 <= 0 && Math.max(Math.abs(x - FAR_C), Math.abs(z - FAR_C)) < FAR_HALF - 90) {
        out[o] = 120;
        continue;
      }
      const tx = mapInv((i + 1) / MAP_N) - mapInv(i / MAP_N);
      const e = Math.max(2.5, Math.max(tx, tz) * 0.45);
      const y = groundAt(x, z);
      // (the plain's fine relief is a metre or two: under a sun this low that is light and shade)
      const dx = (groundAt(x + e, z) - groundAt(x - e, z)) / (2 * e);
      const dz = (groundAt(x, z + e) - groundAt(x, z - e)) / (2 * e);
      const nl = Math.max(0, (-dx * L[0] + L[1] - dz * L[2]) / Math.hypot(dx, 1, dz));
      let s = 0;
      for (const [a, b] of [[-0.25, -0.25], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25]]) s += sunlit(rs, x + a! * tx, y + 1, z + b! * tz, 6);
      const hw = Math.max(3.4, 0.5 * Math.max(tx, tz));
      const td = trackDist(x, z, hw * 2);
      out[o] = Math.round(255 * clamp((nl * s) / 4 / 0.5, 0, 1));
      out[o + 1] = Math.round(255 * washBed(x, z));
      out[o + 2] = Math.round(255 * scrubAt(x, z) * smoothstep(6, 26, td));
      out[o + 3] = Math.round(255 * (1 - smoothstep(hw * 0.55, hw * 1.25, td)) * clamp(5.5 / hw, 0.5, 1));
    }
  }
  return out;
}

/** A bush or a clump of juniper: a lump of a few flat faces. `bed` is -1 on it, and -2 on water: farmat.ts colours them. */
interface Lumps {
  pos: number[];
  bed: number[];
  ao: number[];
  sun: number[];
  tone: number[];
  idx: number[];
}
const lumps = (): Lumps => ({ pos: [], bed: [], ao: [], sun: [], tone: [], idx: [] });

/** Is this place out over one of the canyon's further reaches, or within a few metres of its rim? */
let _reach: number[][][] | null = null;
function overCanyon(x: number, z: number): boolean {
  _reach ??= CANYON_ON.map((c) => sampleSpline(c.map((p) => [...p]), 20));
  for (const line of _reach) for (const p of line) if (Math.hypot(x - p[0]!, z - p[1]!) < p[2]! + 34) return true;
  return false;
}

/** The scrub that stands near enough to be seen standing, by the bearings the rock is drawn in. */
function bushes(rs: Raster[], NS: number): Lumps[] {
  const out = Array.from({ length: NS }, lumps);
  const G = 13;
  const R = FAR_HALF + 1150;
  for (let i = Math.floor(-R / G); i <= R / G; i++)
    for (let k = Math.floor(-R / G); k <= R / G; k++) {
      const r = hash1(Math.imul(i, 73856093) ^ Math.imul(k, 19349663));
      const q = hash1(Math.imul(i, 83492791) ^ Math.imul(k, 29791));
      const x = FAR_C + (i + 0.15 + 0.7 * q) * G;
      const z = FAR_C + (k + 0.15 + 0.7 * hash1(Math.imul(i, 31) ^ Math.imul(k, 6007))) * G;
      const d = outside(x, z);
      if (d < 10 || d > 1150) continue;
      // (in clumps of a few, each clump thirty metres or so across, and fewer the further out)
      const clump = smoothstep(0.0, 0.42, noise2(x / 34 + 3.1, z / 34));
      if (r > scrubAt(x, z) * (0.12 + 0.88 * clump) * (1 - 0.7 * smoothstep(200, 1000, d))) continue;
      if (trackDist(x, z, 14) < 12 || overCanyon(x, z)) continue;
      const W = (1.7 + 2.1 * q) * (1 + 0.8 * smoothstep(300, 1100, d));
      const H = W * (0.75 + 0.5 * hash1(i * 7 + k * 131));
      const y = groundAt(x, z) - 0.3;
      let a = Math.atan2(z - FAR_C, x - FAR_C) / (2 * Math.PI);
      a -= Math.floor(a);
      const o = out[Math.floor(a * NS) % NS]!;
      const v = o.pos.length / 3;
      const t = r * 40;
      const lit = sunlit(rs, x, y + H, z, 8);
      for (let p = 0; p < 5; p++) {
        const an = t + (p / 5) * 6.283;
        const w = W * (0.8 + 0.35 * hash1(i * 3 + k * 5 + p * 77));
        o.pos.push(x + Math.cos(an) * w * 0.7, y, z + Math.sin(an) * w * 0.7, x + Math.cos(an) * w, y + H * (0.38 + 0.2 * hash1(p * 13 + i)), z + Math.sin(an) * w);
        o.ao.push(0.35, 0.85);
      }
      o.pos.push(x + Math.cos(t) * W * 0.25, y + H, z + Math.sin(t) * W * 0.25);
      o.ao.push(1);
      for (let p = 0; p < 11; p++) o.bed.push(-1), o.sun.push(lit), o.tone.push(q);
      for (let p = 0; p < 5; p++) {
        const [b0, t0, b1, t1] = [v + p * 2, v + p * 2 + 1, v + ((p + 1) % 5) * 2, v + ((p + 1) % 5) * 2 + 1];
        o.idx.push(b0, t0, b1, b1, t0, t1, t0, v + 10, t1);
      }
    }
  return out;
}

/** The river's surface through a further reach of the canyon. */
function water(side: number): Lumps {
  const o = lumps();
  const line = sampleSpline(CANYON_ON[side]!.map((p) => [...p]), 14);
  let along = 0;
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(line.length - 1, i + 1)]!;
    if (i) along += Math.hypot(line[i]![0]! - line[i - 1]![0]!, line[i]![1]! - line[i - 1]![1]!);
    if (line[i]![3]! > 40) break;
    const l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1;
    const nx = -(b[1]! - a[1]!) / l;
    const nz = (b[0]! - a[0]!) / l;
    const m = riverOff(along);
    for (const w of [-13, 13]) {
      o.pos.push(line[i]![0]! + nx * (m + w), RIVER_Y, line[i]![1]! + nz * (m + w));
      o.bed.push(-2);
      o.ao.push(0.6);
      o.sun.push(0);
      o.tone.push(0.5);
    }
    const v = i * 2;
    if (i) o.idx.push(v - 2, v - 1, v, v, v - 1, v + 1);
  }
  return o;
}

/** The plain as a sheet of rings, each further ring wider, ordered far to near so nearer rises cover what is behind them. */
function plain(): { pos: Float32Array; idx: Uint16Array; sectors: { io: number; i: number }[] } {
  const rings = [-12, 0, 7, 16, 27, 40, 56, 76, 100, 130, 166, 210, 264, 330, 412, 512, 634, 784, 968, 1192, 1465, 1800, 2210, 2710, 3330, 4090, 5030, 6200, 7650, 9450, 11700, 15000, 21000, 30000];
  const M = 224;
  const pos: number[] = [];
  for (const d of rings)
    for (let i = 0; i < M; i++) {
      const a = (i / M) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r = FAR_HALF / Math.max(Math.abs(c), Math.abs(s)) + d;
      const x = FAR_C + r * c;
      const z = FAR_C + r * s;
      pos.push(x, d > 12000 ? 248 : groundAt(x, z), z);
    }
  const idx: number[] = [];
  const sectors: { io: number; i: number }[] = [];
  const NS = 16;
  for (let s = 0; s < NS; s++) {
    const io = idx.length;
    for (let r = rings.length - 2; r >= 0; r--)
      for (let i = (s * M) / NS; i < ((s + 1) * M) / NS; i++) {
        const j = (i + 1) % M;
        const [a, b, c, d] = [r * M + i, r * M + j, (r + 1) * M + i, (r + 1) * M + j];
        if ((r + i) & 1) idx.push(a, b, c, b, d, c);
        else idx.push(a, b, d, a, d, c);
      }
    sectors.push({ io, i: idx.length - io });
  }
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx), sectors };
}

// --------------------------------------------------------------- the workers

if (!isMainThread && parentPort) {
  let rs: Raster[] = [];
  parentPort.on('message', async (m: { type: string; i: number; rasters: Raster[]; rock: Rock; from: number; to: number }) => {
    if (m.type === 'mesh') parentPort!.postMessage({ i: m.i, rock: await mesh((_solids ??= solids())[m.i]!) });
    else if (m.type === 'rasters') parentPort!.postMessage({ i: -1, ok: (rs = m.rasters).length });
    else if (m.type === 'shade') parentPort!.postMessage({ i: m.i, ...shade(m.rock, m.rock.raster ? [m.rock.raster, ...rs.filter((r) => r.x0 !== m.rock.raster!.x0)] : [canyonRaster(m.rock), ...rs]) });
    else if (m.type === 'map') parentPort!.postMessage({ i: m.from, map: mapRows(m.from, m.to, rs) });
  });
}

/** The canyon casts its own shadow: its walls' height, from its own mesh's neighbourhood. */
function canyonRaster(rock: Rock): Raster {
  const S = (_solids ??= solids())[rock.name === 'canyon west' ? 1 : 0]!;
  const st = 5;
  const nx = Math.ceil((S.box.x1 - S.box.x0) / st) + 1;
  const nz = Math.ceil((S.box.z1 - S.box.z0) / st) + 1;
  const h = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      S.column(S.box.x0 + i * st, S.box.z0 + k * st);
      let y = 280;
      while (y > 0 && S.at(y) <= 0) y -= 5;
      h[k * nx + i] = y;
    }
  return { x0: S.box.x0, z0: S.box.z0, step: st, nx, nz, h, max: 262 };
}

export async function bakeFar(outDir: string, zone: Raster): Promise<object> {
  const t0 = performance.now();
  const lap = (s: string) => console.log(`[bake] far: ${s} (${((performance.now() - t0) / 1000).toFixed(1)}s)`);
  const count = 2 + MESAS.length;
  const workers = Array.from({ length: Math.max(2, Math.min(cpus().length - 2, 14)) }, () => new Worker(fileURLToPath(import.meta.url), { execArgv: ['--import', 'tsx'] }));
  const run = (jobs: object[], got: (m: any) => void): Promise<void> =>
    new Promise((resolve, reject) => {
      let next = 0;
      let done = 0;
      for (const w of workers) {
        const feed = () => void (next < jobs.length && w.postMessage(jobs[next++]));
        w.removeAllListeners('message');
        w.removeAllListeners('error');
        w.on('error', reject);
        w.on('message', (m: any) => {
          got(m);
          if (++done === jobs.length) resolve();
          else feed();
        });
        feed();
      }
    });
  const rocks: Rock[] = [];
  // (the big ones first, so no worker is left with one at the end)
  await run([0, 1, ...MESAS.map((_, i) => i + 2).sort((a, b) => MESAS[a - 2]!.rank === 2 ? -1 : MESAS[b - 2]!.rank === 2 ? 1 : 0)].map((i) => ({ type: 'mesh', i })), (m) => (rocks[m.i] = m.rock));
  lap(`${count} rocks, ${rocks.reduce((s, r) => s + r.idx.length / 3, 0)} tris: ${[0, 1, 2, 3, 4].map((k) => `rank ${k} ${rocks.filter((r) => r.rank === k).reduce((s, r) => s + r.idx.length / 3, 0)}`).join(', ')}`);
  const rasters = [zone, ...rocks.filter((r) => r.raster).map((r) => r.raster!)];
  for (const w of workers) {
    w.removeAllListeners('message');
    await new Promise<void>((ok) => (w.once('message', () => ok()), w.postMessage({ type: 'rasters', rasters })));
  }
  const ao: Uint8Array[] = [];
  const sun: Uint8Array[] = [];
  await run(rocks.map((rock, i) => ({ type: 'shade', i, rock })), (m) => ((ao[m.i] = m.ao), (sun[m.i] = m.sun)));
  lap('shade');
  const map = new Uint8Array(MAP_N * MAP_N * 4);
  const jobs: object[] = [];
  for (let a = 0; a < MAP_N; a += 16) jobs.push({ type: 'map', from: a, to: Math.min(MAP_N, a + 16) });
  await run(jobs, (m) => map.set(m.map, m.i * MAP_N * 4));
  lap('map of the plain');
  for (const w of workers) void w.terminate();

  // the rocks and the scrub by bearing, so what is behind the lens is not drawn: and the two canyons
  const NS = 24;
  const groups = new Map<string, number[]>();
  rocks.forEach((r, i) => {
    const m = MESAS[i - 2];
    const key = m ? `s${Math.floor(((Math.atan2(m.z - FAR_C, m.x - FAR_C) / (2 * Math.PI) + 1) % 1) * NS)}` : r.name;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const grown = bushes(rasters, NS);
  const extra = new Map<string, Lumps>(grown.map((g, i) => [`s${i}`, g]));
  extra.set('canyon east', water(0));
  extra.set('canyon west', water(1));
  for (const [k, g] of extra) if (g.idx.length && !groups.has(k)) groups.set(k, []);
  const pos: Float32Array[] = [];
  const att: Uint8Array[] = [];
  const idx: Uint16Array[] = [];
  const pieces: object[] = [];
  let vo = 0;
  let io = 0;
  for (const [name, list] of groups) {
    let v = 0;
    const I: number[] = [];
    for (const q of list) {
      const r = rocks[q]!;
      const n = r.pos.length / 3;
      const p = new Float32Array(n * 4);
      const a = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        p.set([r.pos[i * 3]!, r.pos[i * 3 + 1]!, r.pos[i * 3 + 2]!, r.bed[i]!], i * 4);
        a.set([ao[q]![i]!, sun[q]![i]!, r.kind[i]!, r.tone[i]!], i * 4);
      }
      pos.push(p);
      att.push(a);
      for (const t of r.idx) I.push(t + v);
      v += n;
    }
    const g = extra.get(name);
    if (g) {
      const n = g.bed.length;
      const p = new Float32Array(n * 4);
      const a = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        p.set([g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!, g.bed[i]!], i * 4);
        a.set([g.ao[i]! * 255, g.sun[i]! * 255, 0, g.tone[i]! * 255], i * 4);
      }
      pos.push(p);
      att.push(a);
      for (const t of g.idx) I.push(t + v);
      v += n;
    }
    if (v > 65535) throw new Error(`far: ${name} has ${v} vertices`);
    idx.push(new Uint16Array(I));
    pieces.push({ name, v, i: I.length, vo, io });
    vo += v;
    io += I.length;
  }
  const P = plain();
  const buf = (parts: ArrayBufferView[]) => Buffer.concat(parts.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  writeFileSync(join(outDir, 'far.pos.bin'), buf([...pos, P.pos]));
  writeFileSync(join(outDir, 'far.att.bin'), buf(att));
  writeFileSync(join(outDir, 'far.idx.bin'), buf([...idx, P.idx]));
  writeFileSync(join(outDir, 'far.map.bin'), map);
  lap(`${grown.reduce((s, g) => s + g.bed.length / 11, 0)} bushes`);
  lap(`${vo} vertices, ${io / 3} tris of rock, ${P.idx.length / 3} of plain`);
  return { verts: vo, indices: io, pieces, plain: { v: P.pos.length / 3, sectors: P.sectors } };
}

if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf('--out');
  const dir = i > 0 ? process.argv[i + 1]! : join(dirname(fileURLToPath(import.meta.url)), '../../public/world');
  const man = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const b = readFileSync(join(dir, 'height.bin'));
  const g = man.height;
  man.far = await bakeFar(dir, { x0: g.x0, z0: g.z0, step: g.cell, nx: g.nx, nz: g.nz, h: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), max: 500 });
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(man));
}
