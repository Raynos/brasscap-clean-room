// Offline world bake: density volume -> surface-nets mesh -> AO -> chunk files.
//   npx tsx tools/bake/bake.ts [--if-stale] [--cell 2.5] [--as-built] [--out dir]
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { bakeThreads } from './threads';
import { mkdirSync, readFileSync, writeFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, gzipSync } from 'node:zlib';
import { groundSizes, farSizes } from '../../src/world/world-files';
import { freeAt, useAsBuilt } from '../../src/world/density';
import { RAILS } from '../../src/world/rails-data';
import { HAND_RAILS } from '../../src/world/rails-hand';
import { bakeFar } from './far';
import { packGround } from './pack-ground';
import { APRON, INTERIOR_MATS, ZONE, trackPath, riverPath } from '../../src/world/layout';
import { inside, mouthRocks, normalOf } from '../../src/world/ledges';
import { OCULUS } from '../../src/world/mission';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const args = process.argv.slice(2);
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1]! : join(root, 'public/world');
/** The rock before it was carved (density.ts): what tools/world/pins.ts reads. */
const asBuilt = args.includes('--as-built');
useAsBuilt(asBuilt);
const argVal = (name: string, def: number) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : def;
};

// Ground and collision data cannot just be omitted. Ship gzip first and keep
// the ordinary bake as a fallback if a file goes missing on the host.
function complete(): boolean {
  try {
    const m = JSON.parse(readFileSync(join(outDir, 'manifest.json'), 'utf8'));
    const ground = groundSizes(m);
    const sizes = { ...ground, ...(!asBuilt && farSizes(m.far)) };
    for (const [name, bytes] of Object.entries(sizes)) {
      if (!bytes || statSync(join(outDir, name)).size !== bytes) return false;
    }
    if (!asBuilt) packGround(outDir, m);
    if (!asBuilt) for (const name of ['manifest.json', ...Object.keys(sizes)]) {
      const raw = join(outDir, name);
      const packed = raw + '.gz.bin';
      if (!existsSync(packed) || statSync(packed).mtimeMs < statSync(raw).mtimeMs || !statSync(packed).size)
        writeFileSync(packed, gzipSync(readFileSync(raw)));
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- staleness
if (args.includes('--if-stale') && existsSync(join(outDir, 'manifest.json'))) {
  const outTime = statSync(join(outDir, 'manifest.json')).mtimeMs;
  const srcs = [
    ...readdirSync(join(root, 'src/world')).map((f) => join(root, 'src/world', f)),
    ...readdirSync(here).map((f) => join(here, f)),
    join(root, 'src/core/noise.ts'),
  ];
  const BAKE_INPUTS = /(layout|density|scarp|beds|pins|mines|houses|mission|spline|noise|bake|worker|far|pack-ground|mesh-pack|rails-data|rails-hand|ledges)\.ts$/;
  const stale = srcs.some((f) => BAKE_INPUTS.test(f) && statSync(f).mtimeMs > outTime);
  if (!stale && complete()) {
    console.log('[bake] up to date');
    process.exit(0);
  }
}

const t0 = performance.now();
const lap = (label: string) => console.log(`[bake] ${label} (${((performance.now() - t0) / 1000).toFixed(1)}s)`);

// ---------------------------------------------------------------- grid
const cell = argVal('--cell', 2);
// The determinism check runs the real density, crack closure and mesher on
// the north canyon wall or mission butte. It never writes to the shipping bake.
const checkRegion = args.includes('--check-region');
const butte = checkRegion && args.includes('--butte');
const x0 = butte ? 90 : checkRegion ? 338 : -APRON;
const z0 = butte ? 212 : checkRegion ? 78 : -APRON;
const y0 = 0;
const nx = Math.round((checkRegion ? 48 : ZONE + 2 * APRON) / cell) + 1;
const nz = nx;
const ny = Math.round(ZONE / cell) + 3;
const grid = { nx, ny, nz, cell, x0, y0, z0 };
const N = nx * ny * nz;
const volSab = new SharedArrayBuffer(N * 4);
const matSab = new SharedArrayBuffer(N);
const sunSab = new SharedArrayBuffer(N);
const vol = new Float32Array(volSab);
const mats = new Uint8Array(matSab);
const vi = (ix: number, iy: number, iz: number) => (iz * nx + ix) * ny + iy;

// ---------------------------------------------------------------- workers
const nWorkers = bakeThreads();
const workers = Array.from(
  { length: nWorkers },
  () =>
    new Worker(join(here, 'worker.ts'), {
      workerData: { grid, vol: volSab, mats: matSab, sun: sunSab, asBuilt },
      execArgv: ['--import', 'tsx'],
    }),
);
function runJobs(jobs: any[], got?: (m: any) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    let next = 0;
    let done = 0;
    if (jobs.length === 0) return resolve();
    for (const w of workers) {
      const feed = () => {
        if (next < jobs.length) w.postMessage(jobs[next++]);
      };
      w.removeAllListeners('message');
      w.removeAllListeners('error');
      w.on('error', reject);
      w.on('message', (m: any) => {
        got?.(m);
        done++;
        if (done === jobs.length) resolve();
        else feed();
      });
      feed();
    }
  });
}
function ranges(n: number, parts: number): [number, number][] {
  const out: [number, number][] = [];
  const size = Math.ceil(n / parts);
  for (let a = 0; a < n; a += size) out.push([a, Math.min(n, a + size)]);
  return out;
}

/** The notch by the Rim Run course: 80 m deep, a fence on most of its sides and not on all. */
const SHUT: [number, number, number][] = [[341.5, 113, 4]];
function railed(x: number, y: number, z: number): boolean {
  for (const [sx, sz, r] of SHUT) if (Math.hypot(x - sx, z - sz) < r) return false;
  for (const { a, b } of [...RAILS, ...HAND_RAILS]) {
    const ex = b[0] - a[0];
    const ez = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[2]) * ez) / (ex * ex + ez * ez || 1)));
    if (Math.abs(a[1] + (b[1] - a[1]) * t - y) < 6 && Math.hypot(x - a[0] - ex * t, z - a[2] - ez * t) < 3.5) return true;
  }
  return false;
}

/**
 * A slot one cell wide between two level pieces of ground is a crack a boot drops into and a horse
 * wedges in (tools/world/cracks.ts finds them in the mesh). Close it: at each height it takes the
 * thinner of the rock at its two sides, so it is full where both are, and stays as it was lower down
 * wherever it opens out. An inside corner of a rim is no slot and is left alone, and so is any slot
 * no one can walk up to, which is what a cliff face is made of; and one with a guard rail along it is
 * looked after already (closed, it buried the rail or left it standing in open ground), but for those
 * named in SHUT, whose rails are gone. Returns how many columns.
 */
function closeCracks(): number {
  const DEEP = 1.6;
  const YARD = Math.ceil(120 / (cell * cell));
  const M = nx * nz;
  let sum = 0;
  for (let pass = 0; pass < 3; pass++) {
    // the ground: where each column's rock first ends, from the top
    const H = new Float32Array(M);
    for (let c = 0; c < M; c++) {
      let iy = ny - 1;
      while (iy > 0 && vol[c * ny + iy]! <= 0) iy--;
      const a = vol[c * ny + iy]!;
      const b = iy + 1 < ny ? vol[c * ny + iy + 1]! : -1;
      H[c] = y0 + (iy + (a > 0 ? a / (a - b) : 0)) * cell;
    }
    // stretches of it a boot can cross
    const yard = new Int32Array(M);
    const size = [0];
    for (let s = 0; s < M; s++) {
      if (yard[s]) continue;
      const all = [s];
      yard[s] = size.length;
      for (let q = 0; q < all.length; q++) {
        const c = all[q]!;
        const ix = c % nx;
        for (const at of [ix ? c - 1 : -1, ix < nx - 1 ? c + 1 : -1, c - nx, c + nx])
          if (at >= 0 && at < M && !yard[at] && Math.abs(H[at]! - H[c]!) < cell * 0.6) (yard[at] = size.length), all.push(at);
      }
      size.push(all.length);
    }
    const walked = (c: number): boolean => size[yard[c]!]! >= YARD;
    /** Is `c` a slot between c - d and c + d? */
    const slot = (c: number, d: number): boolean =>
      c - d >= 0 && c + d < M && H[c - d]! - H[c]! > DEEP && H[c + d]! - H[c]! > DEEP && Math.abs(H[c - d]! - H[c + d]!) < 2.5 && (walked(c - d) || walked(c + d));
    const shut: [number, number][] = [];
    for (let iz = 3; iz < nz - 3; iz++)
      for (let ix = 3; ix < nx - 3; ix++) {
        const c = iz * nx + ix;
        if (slot(c, 1)) shut.push([c, 1]);
        else if (slot(c, nx)) shut.push([c, nx]);
        // (on the slant it is a slot only if it goes on: else it is the inside of a corner)
        else if (slot(c, nx + 1) && (slot(c + nx - 1, nx + 1) || slot(c - nx + 1, nx + 1))) shut.push([c, nx + 1]);
        else if (slot(c, nx - 1) && (slot(c + nx + 1, nx - 1) || slot(c - nx - 1, nx - 1))) shut.push([c, nx - 1]);
      }
    let n = 0;
    for (const [c, d] of shut) {
      // (the cloister's well is a slot too, and open on purpose: closed, no day fell into the Cistern)
      if (Math.hypot(x0 + (c % nx) * cell - OCULUS.x, z0 + ((c / nx) | 0) * cell - OCULUS.z) < 4) continue;
      if (railed(x0 + (c % nx) * cell, Math.min(H[c - d]!, H[c + d]!), z0 + ((c / nx) | 0) * cell)) continue;
      n++;
      if (args.includes('--cracks')) console.log(`  closed (${x0 + (c % nx) * cell}, ${Math.min(H[c - d]!, H[c + d]!).toFixed(1)}, ${z0 + ((c / nx) | 0) * cell}) ${(Math.min(H[c - d]!, H[c + d]!) - H[c]!).toFixed(1)} deep`);
      for (let iy = 0; iy < ny; iy++) {
        const v = Math.min(vol[(c - d) * ny + iy]!, vol[(c + d) * ny + iy]!);
        if (v <= vol[c * ny + iy]!) continue;
        vol[c * ny + iy] = v;
        mats[c * ny + iy] = mats[(c - d) * ny + iy]!;
      }
    }
    sum += n;
    if (!n) break;
  }
  return sum;
}

/**
 * Rock that nothing holds: where the carving cuts a column through at both ends, or two cracks meet behind it, a piece
 * is left hanging in the air (there were 50 and more, some 30 m tall). What the solid rock does not reach from the
 * bottom, sample to sample, is taken away. And the other way about: a hollow in the rock that the open air does not
 * reach is seen by nobody and costs its triangles, so it is filled, if it is small and nothing is built near it (a mine
 * is a hollow too). Asked of the samples along the lattice and not across its corners: a piece that hangs by one is loose.
 * But not one that something stands on (a pin on it, or a place in HELD, built since the pins were set): a bend of the
 * gulch path lies on a column that holds by its corner. None of those hangs in the mesh (src/world/islands.test.ts).
 */
const HELD: readonly (readonly [number, number, number])[] = [[118, 86, 406], [-16, 243, 490]];
function dropLoose(): { rock: number; hollow: number } {
  const HOLLOW = 700; // samples of 8 cubic metres
  const done = new Uint8Array(N);
  let line = new Int32Array(1 << 22);
  /** Follow all of one kind from the samples in `line` up to `n`; how many there are. */
  const flood = (n: number, solid: boolean): number => {
    for (let q = 0; q < n; q++) {
      const i = line[q]!;
      const c = (i / ny) | 0;
      const iy = i - c * ny;
      const ix = c % nx;
      const iz = (c / nx) | 0;
      for (let k = 0; k < 6; k++) {
        const j =
          k === 0 ? (iy > 0 ? i - 1 : -1) : k === 1 ? (iy < ny - 1 ? i + 1 : -1)
          : k === 2 ? (ix > 0 ? i - ny : -1) : k === 3 ? (ix < nx - 1 ? i + ny : -1)
          : k === 4 ? (iz > 0 ? i - ny * nx : -1) : (iz < nz - 1 ? i + ny * nx : -1);
        if (j < 0 || done[j] || vol[j]! > 0 !== solid) continue;
        done[j] = 1;
        if (n === line.length) {
          const more = new Int32Array(line.length * 2);
          more.set(line);
          line = more;
        }
        line[n++] = j;
      }
    }
    return n;
  };
  const out = { rock: 0, hollow: 0 };
  const gone: { free: number; m: number; mid: number[]; at: number[] }[] = [];
  for (const solid of [true, false]) {
    let n = 0;
    for (let c = 0; c < nx * nz; c++) {
      const i = c * ny + (solid ? 0 : ny - 1);
      if (vol[i]! > 0 !== solid) continue;
      done[i] = 1;
      line[n++] = i;
    }
    flood(n, solid);
    for (let s = 0; s < N; s++) {
      if (done[s] || vol[s]! > 0 !== solid) continue;
      done[s] = 1;
      line[0] = s;
      const m = flood(1, solid);
      let free = 1;
      const lo = [1e9, 1e9, 1e9];
      const hi = [-1e9, -1e9, -1e9];
      for (let q = 0; q < m; q++) {
        const c = (line[q]! / ny) | 0;
        const p = [x0 + (c % nx) * cell, y0 + (line[q]! - c * ny) * cell, z0 + ((c / nx) | 0) * cell];
        if (m <= HOLLOW || solid) free = Math.min(free, freeAt(p[0]!, p[1]!, p[2]!));
        for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k]!, p[k]!)), (hi[k] = Math.max(hi[k]!, p[k]!));
      }
      const held = free < 0.1 || HELD.some((h) => h.every((v, k) => v > lo[k]! - cell && v < hi[k]! + cell));
      const go = solid ? !held : m <= HOLLOW && free > 0.99;
      if (args.includes('--loose')) console.log(`  ${solid ? 'rock  ' : 'hollow'} ${go ? 'goes ' : 'STAYS'} (${lo.map((v, k) => (v + hi[k]!) / 2).join(', ')}) ${lo.map((v, k) => hi[k]! - v + cell).join(' x ')} m, ${m} samples, free ${free.toFixed(2)}`);
      if (!go) continue;
      out[solid ? 'rock' : 'hollow']++;
      if (solid) gone.push({ free, m, mid: lo.map((v, k) => (v + hi[k]!) / 2), at: Array.from(line.subarray(0, m)).flatMap((i) => [x0 + (((i / ny) | 0) % nx) * cell, y0 + (i % ny) * cell, z0 + ((i / ny / nx) | 0) * cell]) });
      for (let q = 0; q < m; q++) vol[line[q]!] = solid ? -0.5 : 0.5;
    }
  }
  // (what goes, sample by sample, for whoever asks whether anything stands on it)
  const file = args.includes('--loose') ? args[args.indexOf('--loose') + 1] : undefined;
  if (file) writeFileSync(file, JSON.stringify(gone));
  return out;
}

async function main() {
  // ---- 1. density
  await runJobs(ranges(nz, nWorkers * 6).map(([zFrom, zTo]) => ({ type: 'density', zFrom, zTo })));
  // Close the canyons where they run off the apron: the world's edge is a
  // headwall of rock up to the plain, never a hole.
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      if (ix > 1 && iz > 1 && ix < nx - 2 && iz < nz - 2) continue;
      for (let iy = 0; iy < ny; iy++) {
        const y = y0 + iy * cell;
        const i = vi(ix, iy, iz);
        vol[i] = Math.max(vol[i]!, Math.min(4, 247.5 - y));
      }
    }
  }
  lap(`density ${nx}x${ny}x${nz} @ ${cell}m`);
  if (!asBuilt) {
    console.log(`[bake] cracks closed: ${closeCracks()} columns`);
    const { rock, hollow } = dropLoose();
    lap(`loose rock taken away: ${rock} pieces; hollows filled: ${hollow}`);
  }
  // (`--loose`: only list what is loose; nothing is written)
  if (args.includes('--loose')) return void (await Promise.all(workers.map((w) => w.terminate())));

  // ---- 2. the mesh: full detail inside the cube, half detail on the apron. Dual contouring: one
  // vertex to a lattice cell the surface passes through, put where the planes of the faces that cross
  // the cell meet, so a ledge has an edge and a block a corner (a vertex at the mean of the crossings,
  // as surface nets have it, rounds every one of them off by most of a metre).
  let pos: number[] = [];
  let vmat: number[] = [];
  /** By vertex: how free the rock was to be carved there. */
  const vfree: number[] = [];
  const tris: number[] = [];
  const triCell: number[] = []; // owning lattice sample (fine coords) per triangle vertex
  const corner = new Float32Array(8);
  const cornerMat = new Uint8Array(8);
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7], // x
    [0, 2], [1, 3], [4, 6], [5, 7], // y
    [0, 4], [1, 5], [2, 6], [3, 7], // z
  ];
  const EDGE = 24; // fine detail runs this far past the cube
  const Q = new Float64Array(12 * 6);
  const V = [0, 0, 0];
  /** The point nearest all the planes through the `n` crossings in Q, held near their mean and inside the cell: into V. */
  const corner3 = (n: number, mx: number, my: number, mz: number): void => {
    const hold = 0.035 * n;
    let a = hold, b = 0, c = 0, d = hold, e = 0, f = hold;
    let r0 = 0, r1 = 0, r2 = 0;
    for (let i = 0; i < n; i++) {
      const q = i * 6;
      const X = Q[q + 3]!, Y = Q[q + 4]!, Z = Q[q + 5]!;
      const w = X * (Q[q]! - mx) + Y * (Q[q + 1]! - my) + Z * (Q[q + 2]! - mz);
      a += X * X;
      b += X * Y;
      c += X * Z;
      d += Y * Y;
      e += Y * Z;
      f += Z * Z;
      r0 += X * w;
      r1 += Y * w;
      r2 += Z * w;
    }
    const A = d * f - e * e, B = c * e - b * f, C = b * e - c * d;
    const det = a * A + b * B + c * C || 1;
    const D = a * f - c * c, E = b * c - a * e, F = a * d - b * b;
    V[0] = Math.min(0.97, Math.max(0.03, mx + (A * r0 + B * r1 + C * r2) / det));
    V[1] = Math.min(0.97, Math.max(0.03, my + (B * r0 + D * r1 + E * r2) / det));
    V[2] = Math.min(0.97, Math.max(0.03, mz + (C * r0 + E * r1 + F * r2) / det));
  };
  const crossed = async (S: number): Promise<{ at: Map<number, number>; H: Float64Array }> => {
    const parts: Float64Array[] = [];
    // (a cell past the region each way: a cell asks for edges on all its sides)
    const fine = S === 1;
    const lo = fine ? -EDGE - 5 : -EDGE + 7;
    const hi = fine ? ZONE + EDGE + 5 : ZONE + EDGE - 7;
    await runJobs(
      ranges(Math.floor((nz - 1) / S) + 1, nWorkers * 8).map(([zFrom, zTo]) => ({ type: 'cross', S, zFrom, zTo, lo, hi, inside: fine })),
      (m) => parts.push(m.got),
    );
    const H = new Float64Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of parts) {
      H.set(p, o);
      o += p.length;
    }
    const at = new Map<number, number>();
    for (let i = 0; i < H.length; i += 5) at.set(H[i]!, i);
    lap(`crossings @ ${S * cell}m: ${at.size}`);
    return { at, H };
  };
  const extract = async (S: number, include: (wx: number, wz: number) => boolean) => {
    const { at: crossAt, H } = await crossed(S);
    const cnx = Math.floor((nx - 1) / S);
    const cny = Math.floor((ny - 1) / S);
    const cnz = Math.floor((nz - 1) / S);
    const cellVert = new Int32Array(cnx * cny * cnz).fill(-1);
    const ci = (x: number, y: number, z: number) => (z * cnx + x) * cny + y;
    const sv = (x: number, y: number, z: number) => vi(x * S, y * S, z * S);
    const step = cell * S;
    for (let z = 0; z < cnz; z++) {
      for (let x = 0; x < cnx; x++) {
        if (!include(x0 + (x + 0.5) * step, z0 + (z + 0.5) * step)) continue;
        for (let y = 0; y < cny; y++) {
          let mask = 0;
          for (let c = 0; c < 8; c++) {
            const i = sv(x + (c & 1), y + ((c >> 1) & 1), z + ((c >> 2) & 1));
            const d = vol[i]!;
            corner[c] = d;
            cornerMat[c] = mats[i]!;
            if (d > 0) mask |= 1 << c;
          }
          if (mask === 0 || mask === 255) continue;
          // the crossings of this cell's edges, and their mean
          let n = 0;
          let mx = 0;
          let my = 0;
          let mz = 0;
          let wx0 = 0;
          let wy0 = 0;
          let wz0 = 0;
          for (let e = 0; e < 12; e++) {
            const [a, b] = EDGES[e]!;
            if (corner[a!]! > 0 === corner[b!]! > 0) continue;
            const ax = e >> 2;
            const cx = x + (a! & 1);
            const cy = y + ((a! >> 1) & 1);
            const cz = z + ((a! >> 2) & 1);
            const k = crossAt.get(sv(cx, cy, cz) * 3 + ax);
            // (the crossing as the samples alone put it, for the rock kept as it was)
            const t0 = corner[a!]! / (corner[a!]! - corner[b!]!);
            const t = k === undefined ? t0 : H[k + 1]!;
            wx0 += (a! & 1) + (ax === 0 ? t0 : 0);
            wy0 += ((a! >> 1) & 1) + (ax === 1 ? t0 : 0);
            wz0 += ((a! >> 2) & 1) + (ax === 2 ? t0 : 0);
            const q = n * 6;
            Q[q] = (a! & 1) + (ax === 0 ? t : 0);
            Q[q + 1] = ((a! >> 1) & 1) + (ax === 1 ? t : 0);
            Q[q + 2] = ((a! >> 2) & 1) + (ax === 2 ? t : 0);
            Q[q + 3] = k === undefined ? 0 : H[k + 2]!;
            Q[q + 4] = k === undefined ? 0 : H[k + 3]!;
            Q[q + 5] = k === undefined ? 0 : H[k + 4]!;
            mx += Q[q]!;
            my += Q[q + 1]!;
            mz += Q[q + 2]!;
            n++;
          }
          mx /= n;
          my /= n;
          mz /= n;
          corner3(n, mx, my, mz);
          // (near a pin the rock is meshed as it always was, to the centimetre: decks and rails were set on that)
          const free = freeAt(x0 + (x + mx) * step, y0 + (y + my) * step, z0 + (z + mz) * step);
          V[0] = wx0 / n + (V[0]! - wx0 / n) * free;
          V[1] = wy0 / n + (V[1]! - wy0 / n) * free;
          V[2] = wz0 / n + (V[2]! - wz0 / n) * free;
          vfree.push(free);
          // material: the solid corner nearest the surface
          let bm = 0;
          let bd = Infinity;
          for (let c = 0; c < 8; c++) {
            if (corner[c]! > 0 && corner[c]! < bd) {
              bd = corner[c]!;
              bm = cornerMat[c]!;
            }
          }
          cellVert[ci(x, y, z)] = pos.length / 3;
          pos.push(x0 + (x + V[0]!) * step, y0 + (y + V[1]!) * step, z0 + (z + V[2]!) * step);
          vmat.push(bm);
        }
      }
    }
    /** How well a triangle faces the way (nx, ny, nz) the rock faces at the quad's own crossing: 1 to -1. */
    const facing = (a: number, b: number, c: number, k: number): number => {
      const ux = pos[b * 3]! - pos[a * 3]!, uy = pos[b * 3 + 1]! - pos[a * 3 + 1]!, uz = pos[b * 3 + 2]! - pos[a * 3 + 2]!;
      const vx = pos[c * 3]! - pos[a * 3]!, vy = pos[c * 3 + 1]! - pos[a * 3 + 1]!, vz = pos[c * 3 + 2]! - pos[a * 3 + 2]!;
      const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
      const l = Math.hypot(X, Y, Z);
      return l < 1e-6 ? 0 : (X * H[k + 2]! + Y * H[k + 3]! + Z * H[k + 4]!) / l;
    };
    const quad = (a: number, b: number, c: number, d: number, flip: boolean, x: number, y: number, z: number, ax: number) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) {
        const t = b;
        b = d;
        d = t;
      }
      // split so that neither half folds back over a corner; else along the shorter diagonal
      const k = crossAt.get(sv(x, y, z) * 3 + ax);
      if (k !== undefined && vfree[a]! + vfree[b]! + vfree[c]! + vfree[d]! > 2) {
        const ac = Math.min(facing(a, b, c, k), facing(a, c, d, k));
        const bd = Math.min(facing(a, b, d, k), facing(b, c, d, k));
        if (Math.abs(ac - bd) > 0.12) {
          if (ac > bd) tris.push(a, b, c, a, c, d);
          else tris.push(a, b, d, b, c, d);
          triCell.push(x * S, y * S, z * S, x * S, y * S, z * S);
          return;
        }
      }
      const dac = (pos[a * 3]! - pos[c * 3]!) ** 2 + (pos[a * 3 + 1]! - pos[c * 3 + 1]!) ** 2 + (pos[a * 3 + 2]! - pos[c * 3 + 2]!) ** 2;
      const dbd = (pos[b * 3]! - pos[d * 3]!) ** 2 + (pos[b * 3 + 1]! - pos[d * 3 + 1]!) ** 2 + (pos[b * 3 + 2]! - pos[d * 3 + 2]!) ** 2;
      if (dac <= dbd) tris.push(a, b, c, a, c, d);
      else tris.push(a, b, d, b, c, d);
      triCell.push(x * S, y * S, z * S, x * S, y * S, z * S);
    };
    for (let z = 1; z < cnz; z++) {
      for (let x = 1; x < cnx; x++) {
        for (let y = 1; y < cny; y++) {
          const d0 = vol[sv(x, y, z)]! > 0;
          if (d0 !== vol[sv(x + 1, y, z)]! > 0)
            quad(cellVert[ci(x, y - 1, z - 1)]!, cellVert[ci(x, y, z - 1)]!, cellVert[ci(x, y, z)]!, cellVert[ci(x, y - 1, z)]!, !d0, x, y, z, 0);
          if (d0 !== vol[sv(x, y + 1, z)]! > 0)
            quad(cellVert[ci(x - 1, y, z - 1)]!, cellVert[ci(x - 1, y, z)]!, cellVert[ci(x, y, z)]!, cellVert[ci(x, y, z - 1)]!, !d0, x, y, z, 1);
          if (d0 !== vol[sv(x, y, z + 1)]! > 0)
            quad(cellVert[ci(x - 1, y - 1, z)]!, cellVert[ci(x, y - 1, z)]!, cellVert[ci(x, y, z)]!, cellVert[ci(x - 1, y, z)]!, !d0, x, y, z, 2);
        }
      }
    }
  };
  await extract(1, (wx, wz) => wx > -EDGE - 2 && wx < ZONE + EDGE + 2 && wz > -EDGE - 2 && wz < ZONE + EDGE + 2);
  if (checkRegion) {
    await Promise.all(workers.map(w => w.terminate()));
    if (!tris.length) throw new Error('No rock in sample');
    const hash = createHash('sha256');
    for (const data of [vol, mats, new Float64Array(pos), new Uint8Array(vmat), new Uint32Array(tris)])
      hash.update(data);
    console.log('[sample]', hash.digest('hex'));
    return;
  }
  const fineTris = tris.length / 3;
  await extract(2, (wx, wz) => !(wx > -EDGE + 3 && wx < ZONE + EDGE - 3 && wz > -EDGE + 3 && wz < ZONE + EDGE - 3));
  // Where a canyon runs out through the edge of the baked country the mesher shuts its mouth with a
  // wall. Its mouth shows the country beyond, so that wall is left out. (The rock's shader used to
  // throw it away pixel by pixel, on every pixel of rock there is.)
  {
    const lo = -APRON + 6.5;
    const hi = ZONE + APRON - 6.5;
    let o = 0;
    for (let t = 0; t < tris.length; t += 3) {
      const [a, b, c] = [tris[t]! * 3, tris[t + 1]! * 3, tris[t + 2]! * 3];
      const cx = (pos[a]! + pos[b]! + pos[c]!) / 3;
      const cz = (pos[a + 2]! + pos[b + 2]! + pos[c + 2]!) / 3;
      const ux = pos[b]! - pos[a]!, uy = pos[b + 1]! - pos[a + 1]!, uz = pos[b + 2]! - pos[a + 2]!;
      const vx = pos[c]! - pos[a]!, vy = pos[c + 1]! - pos[a + 1]!, vz = pos[c + 2]! - pos[a + 2]!;
      const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
      const l = Math.hypot(X, Y, Z) || 1;
      const inward = Math.max(cx < lo ? X : 0, cx > hi ? -X : 0, cz < lo ? Z : 0, cz > hi ? -Z : 0) / l;
      const end = cx < lo - 2 || cx > hi + 2 || cz < lo - 2 || cz > hi + 2;
      if ((inward > 0.45 || end) && Math.abs(Y) / l < 0.7) continue;
      for (let i = 0; i < 3; i++) {
        tris[o + i] = tris[t + i]!;
        triCell[o + i] = triCell[t + i]!;
      }
      o += 3;
    }
    tris.length = triCell.length = o;
  }
  // The country past the zone is meshed from every other sample, so a neck one sample thick is lost there
  // and what it held hangs: such a scrap goes (dropLoose has seen to the rest). So does a flake of the fine land
  // that lies wholly where the two overlap: a wall that only just reaches the fine land's cut leaves one before it.
  if (!asBuilt) {
    const up = Int32Array.from({ length: pos.length / 3 }, (_, i) => i);
    const find = (a: number): number => {
      while (up[a] !== a) a = up[a] = up[up[a]!]!;
      return a;
    };
    for (let i = 0; i < tris.length; i += 3) (up[find(tris[i]!)] = find(tris[i + 1]!)), (up[find(tris[i + 1]!)] = find(tris[i + 2]!));
    const size = new Map<number, number>();
    for (let i = 0; i < tris.length; i += 3) size.set(find(tris[i]!), (size.get(find(tris[i]!)) ?? 0) + 1);
    const within = (v: number): boolean => v > -EDGE + 3 && v < ZONE + EDGE - 3;
    const own = new Set<number>(); // the pieces that reach into the land only the fine mesh covers
    for (let i = 0; i < tris.length; i++) if (within(pos[tris[i]! * 3]!) && within(pos[tris[i]! * 3 + 2]!)) own.add(find(tris[i]!));
    let o = 0;
    let n = 0;
    for (let t = 0; t < tris.length; t += 3) {
      const root = find(tris[t]!);
      if (size.get(root)! < 60 && (t >= fineTris * 3 || !own.has(root))) {
        n++;
        continue;
      }
      for (let i = 0; i < 3; i++) (tris[o + i] = tris[t + i]!), (triCell[o + i] = triCell[t + i]!);
      o += 3;
    }
    tris.length = triCell.length = o;
    console.log(`[bake] scraps past the zone's edge: ${n} tris`);
  }
  // The rock drawn by hand over the tunnel's mouths (ledges.ts): laid in with the rest, each facet with
  // corners of its own, so it takes the light by the way it faces and keeps its edges.
  /** The height of the ground's top at the lattice column nearest a place. */
  const topAt = (x: number, z: number): number => {
    const ix = Math.round((x - x0) / cell);
    const iz = Math.round((z - z0) / cell);
    for (let iy = ny - 2; iy >= 0; iy--) {
      const d = vol[vi(ix, iy, iz)]!;
      if (d > 0) return y0 + (iy + d / (d - vol[vi(ix, iy + 1, iz)]!)) * cell;
    }
    return y0;
  };
  const ledges = asBuilt ? [] : mouthRocks(topAt);
  // (a facet with every corner well inside the cliff is never seen)
  const deep = (p: readonly number[]): boolean => vol[vi(Math.round((p[0]! - x0) / cell), Math.round((p[1]! - y0) / cell), Math.round((p[2]! - z0) / cell))]! > 1.2;
  const drawn = ledges.flat().filter((f) => !f.p.every(deep));
  const firstDrawn = pos.length / 3;
  for (const f of drawn) {
    const v = pos.length / 3;
    const mid = [0, 1, 2].map((q) => (f.p[0][q]! + f.p[1][q]! + f.p[2][q]!) / 3);
    for (const p of f.p) pos.push(...p), vmat.push(f.mat);
    tris.push(v, v + 1, v + 2);
    triCell.push(Math.floor((mid[0]! - x0) / cell), Math.floor((mid[1]! - y0) / cell), Math.floor((mid[2]! - z0) / cell));
  }
  /**
   * They are not in the density, so while the light is worked out they are stood in it, and taken out
   * again before anything asks how high the ground is.
   */
  const stood: [at: number, was: number][] = [];
  const stand = (on: boolean): void => {
    if (!on) {
      for (const [i, was] of stood) vol[i] = was;
      stood.length = 0;
      return;
    }
    for (const b of ledges) {
      const lo = [0, 1, 2].map((q) => Math.min(...b.flatMap((f) => f.p.map((p) => p[q]!))));
      const hi = [0, 1, 2].map((q) => Math.max(...b.flatMap((f) => f.p.map((p) => p[q]!))));
      for (let iz = Math.floor((lo[2]! - z0) / cell); iz <= Math.ceil((hi[2]! - z0) / cell); iz++)
        for (let ix = Math.floor((lo[0]! - x0) / cell); ix <= Math.ceil((hi[0]! - x0) / cell); ix++)
          for (let iy = Math.floor((lo[1]! - y0) / cell); iy <= Math.ceil((hi[1]! - y0) / cell); iy++) {
            const i = vi(ix, iy, iz);
            if (vol[i]! > 0) continue;
            let n = 0;
            for (let c = 0; c < 8; c++) if (inside(b, x0 + (ix + (c & 1) * 0.5 - 0.25) * cell, y0 + (iy + ((c >> 1) & 1) * 0.5 - 0.25) * cell, z0 + (iz + (c >> 2) * 0.5 - 0.25) * cell)) n++;
            if (n >= 3) stood.push([i, vol[i]!]), (vol[i] = 0.5);
          }
    }
  };
  if (drawn.length) console.log(`[bake] over the tunnel's mouths: ${ledges.length} blocks, ${drawn.length} tris`);
  const nVerts = pos.length / 3;
  const posSab = new SharedArrayBuffer(nVerts * 12);
  const P = new Float32Array(posSab);
  P.set(pos);
  pos = [];
  console.log(`[bake] fine tris ${fineTris}, apron tris ${tris.length / 3 - fineTris}`);
  lap(`mesh: ${nVerts} verts, ${tris.length / 3} tris`);

  // ---- 3. normals from the density gradient, then AO + sky visibility
  const nrmSab = new SharedArrayBuffer(nVerts * 12);
  const Nrm = new Float32Array(nrmSab);
  const sample = (x: number, y: number, z: number): number => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / cell));
    const fy = Math.min(ny - 1.001, Math.max(0, (y - y0) / cell));
    const fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / cell));
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;
    const c = (a: number, b: number, cc: number) => Math.max(-6, Math.min(6, vol[vi(ix + a, iy + b, iz + cc)]!));
    const x00 = c(0, 0, 0) + (c(1, 0, 0) - c(0, 0, 0)) * tx;
    const x10 = c(0, 1, 0) + (c(1, 1, 0) - c(0, 1, 0)) * tx;
    const x01 = c(0, 0, 1) + (c(1, 0, 1) - c(0, 0, 1)) * tx;
    const x11 = c(0, 1, 1) + (c(1, 1, 1) - c(0, 1, 1)) * tx;
    const ya = x00 + (x10 - x00) * ty;
    const yb = x01 + (x11 - x01) * ty;
    return ya + (yb - ya) * tz;
  };
  for (let i = 0; i < nVerts; i++) {
    const x = P[i * 3]!;
    const y = P[i * 3 + 1]!;
    const z = P[i * 3 + 2]!;
    const e = cell * 0.75;
    let gx = sample(x - e, y, z) - sample(x + e, y, z);
    let gy = sample(x, y - e, z) - sample(x, y + e, z);
    let gz = sample(x, y, z - e) - sample(x, y, z + e);
    const l = Math.hypot(gx, gy, gz) || 1;
    gx /= l;
    gy /= l;
    gz /= l;
    Nrm[i * 3] = gx;
    Nrm[i * 3 + 1] = gy;
    Nrm[i * 3 + 2] = gz;
  }
  drawn.forEach((f, t) => {
    const n = normalOf(f);
    for (let c = 0; c < 9; c++) Nrm[(firstDrawn + t * 3) * 3 + c] = n[c % 3]!;
  });
  stand(true);
  const aoSab = new SharedArrayBuffer(nVerts * 2);
  const toneSab = new SharedArrayBuffer(nVerts);
  const Tone = new Uint8Array(toneSab);
  await runJobs(ranges(nVerts, nWorkers * 8).map(([from, to]) => ({ type: 'ao', pos: posSab, nrm: nrmSab, out: aoSab, tone: toneSab, from, to })));
  const AO = new Uint8Array(aoSab);
  drawn.forEach((f, t) => Tone.fill(Math.round(f.tone * 255), firstDrawn + t * 3, firstDrawn + t * 3 + 3));
  lap('ao + sky visibility');

  // The lie of the rock at each point: its normal, evened along the surface with the neighbours that
  // nearly agree with it, so a slab has one way it faces and the edge between two slabs stays an edge.
  // (light.ts takes the western glow by it from afar: by each facet's own turn, a wall was stripes.)
  const lie = Float32Array.from(Nrm);
  {
    const sum = new Float32Array(nVerts * 3);
    const T = tris.length / 3;
    for (let pass = 0; pass < 6; pass++) {
      sum.set(lie);
      for (let t = 0; t < T; t++)
        for (let e = 0; e < 3; e++) {
          const i = tris[t * 3 + e]! * 3;
          const j = tris[t * 3 + ((e + 1) % 3)]! * 3;
          const w = Math.max(0, lie[i]! * lie[j]! + lie[i + 1]! * lie[j + 1]! + lie[i + 2]! * lie[j + 2]! - 0.93) * 10;
          if (w)
            for (let q = 0; q < 3; q++) {
              sum[i + q]! += lie[j + q]! * w;
              sum[j + q]! += lie[i + q]! * w;
            }
        }
      for (let i = 0; i < nVerts * 3; i += 3) {
        const l = Math.hypot(sum[i]!, sum[i + 1]!, sum[i + 2]!) || 1;
        for (let q = 0; q < 3; q++) lie[i + q] = sum[i + q]! / l;
      }
    }
  }

  // ---- 3b. bounced sunlight: into the probes twice (light off one wall, then off two), then onto the mesh
  const pcell = 10;
  const pnx = Math.round((ZONE + 2 * APRON) / pcell) + 1;
  const pnz = pnx;
  const pny = Math.round(ZONE / pcell) + 1;
  const bounceOf = async (before: SharedArrayBuffer | null): Promise<SharedArrayBuffer> => {
    const out = new SharedArrayBuffer(pnx * pny * pnz * 12);
    await runJobs(ranges(pnz, nWorkers * 4).map(([from, to]) => ({ type: 'bounce', out, before, from, to, pcell, pnx, pny, pnz })));
    // a probe inside the rock takes the light of its open neighbours, so a face near it is not darkened by it
    const B = new Float32Array(out);
    for (let pass = 0; pass < 3; pass++) {
      const src = B.slice();
      for (let k = 0; k < pnz; k++)
        for (let j = 0; j < pny; j++)
          for (let i = 0; i < pnx; i++) {
            const o = ((k * pny + j) * pnx + i) * 3;
            if (src[o]! >= 0) continue;
            const s = [0, 0, 0];
            let n = 0;
            for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
              const ii = i + a!;
              const jj = j + b!;
              const kk = k + c!;
              if (ii < 0 || jj < 0 || kk < 0 || ii >= pnx || jj >= pny || kk >= pnz) continue;
              const q = ((kk * pny + jj) * pnx + ii) * 3;
              if (src[q]! < 0) continue;
              for (let e = 0; e < 3; e++) s[e]! += src[q + e]!;
              n++;
            }
            if (n) for (let e = 0; e < 3; e++) B[o + e] = s[e]! / n;
          }
    }
    for (let i = 0; i < B.length; i++) if (B[i]! < 0) B[i] = 0;
    return out;
  };
  const bounceSab = await bounceOf(await bounceOf(null));
  const Bounce = new Float32Array(bounceSab);
  const shineSab = new SharedArrayBuffer(nVerts);
  const Shine = new Uint8Array(shineSab);
  const westSab = new SharedArrayBuffer(nVerts);
  const West = new Uint8Array(westSab);
  await runJobs(ranges(nVerts, nWorkers * 8).map(([from, to]) => ({ type: 'shine', pos: posSab, nrm: nrmSab, out: shineSab, west: westSab, before: bounceSab, from, to, pcell, pnx, pny, pnz })));
  // (stored as the light it brings: what the point sees of that sky, by how squarely its slab faces it)
  {
    const w = [-1, 0.2, -0.035];
    const l = Math.hypot(...w);
    for (let i = 0; i < nVerts; i++)
      West[i] = Math.round(West[i]! * Math.max(0, (lie[i * 3]! * w[0]! + lie[i * 3 + 1]! * w[1]! + lie[i * 3 + 2]! * w[2]!) / l));
  }
  stand(false);
  lap('bounced sunlight');

  // ---- 4. chunking
  const CH = 32;
  const chunkOf = new Map<string, { g: number; cx: number; cy: number; cz: number; tris: number[] }>();
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t]!;
    const b = tris[t + 1]!;
    const c = tris[t + 2]!;
    const interior =
      INTERIOR_MATS.has(vmat[a]!) &&
      INTERIOR_MATS.has(vmat[b]!) &&
      INTERIOR_MATS.has(vmat[c]!) &&
      AO[a * 2 + 1]! < 14 &&
      AO[b * 2 + 1]! < 14 &&
      AO[c * 2 + 1]! < 14;
    const g = interior ? 1 : 0;
    const cx = Math.floor(triCell[t]! / CH);
    const cy = Math.floor(triCell[t + 1]! / CH);
    const cz = Math.floor(triCell[t + 2]! / CH);
    const key = `${g}:${cx}:${cy}:${cz}`;
    let ch = chunkOf.get(key);
    if (!ch) chunkOf.set(key, (ch = { g, cx, cy, cz, tris: [] }));
    ch.tris.push(a, b, c);
  }
  const posParts: Float32Array[] = [];
  const attParts: Uint8Array[] = [];
  const westParts: Uint8Array[] = [];
  const idxParts: Uint16Array[] = [];
  const manifestChunks: any[] = [];
  let vOff = 0;
  let iOff = 0;
  const remap = new Int32Array(nVerts).fill(-1);
  for (const ch of chunkOf.values()) {
    const used: number[] = [];
    const idx = new Uint16Array(ch.tris.length);
    for (let i = 0; i < ch.tris.length; i++) {
      const g = ch.tris[i]!;
      if (remap[g] === -1) {
        remap[g] = used.length;
        used.push(g);
      }
      idx[i] = remap[g]!;
    }
    if (used.length > 65535) throw new Error('chunk too big for uint16 indices');
    const p = new Float32Array(used.length * 3);
    const a = new Uint8Array(used.length * 4);
    const west = new Uint8Array(used.length);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    used.forEach((g, i) => {
      for (let c = 0; c < 3; c++) {
        const v = P[g * 3 + c]!;
        p[i * 3 + c] = v;
        if (v < min[c]!) min[c] = v;
        if (v > max[c]!) max[c] = v;
      }
      a[i * 4] = AO[g * 2]!;
      a[i * 4 + 1] = Shine[g]!;
      a[i * 4 + 2] = vmat[g]!;
      a[i * 4 + 3] = Tone[g]!;
      west[i] = West[g]!;
      remap[g] = -1;
    });
    posParts.push(p);
    attParts.push(a);
    westParts.push(west);
    idxParts.push(idx);
    manifestChunks.push({
      g: ch.g,
      v: used.length,
      i: idx.length,
      vo: vOff,
      io: iOff,
      min: min.map((v) => +v.toFixed(2)),
      max: max.map((v) => +v.toFixed(2)),
    });
    vOff += used.length;
    iOff += idx.length;
  }
  const cat = <T extends Float32Array | Uint8Array | Uint16Array>(parts: T[], Ctor: any): T => {
    const total = parts.reduce((s, p) => s + p.length, 0);
    const out = new Ctor(total);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  };
  mkdirSync(outDir, { recursive: true });
  const buf = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  writeFileSync(join(outDir, 'terrain.pos.bin'), buf(cat(posParts, Float32Array)));
  writeFileSync(join(outDir, 'terrain.att.bin'), buf(cat(attParts, Uint8Array)));
  writeFileSync(join(outDir, 'terrain.west.bin'), buf(cat(westParts, Uint8Array)));
  writeFileSync(join(outDir, 'terrain.idx.bin'), buf(cat(idxParts, Uint16Array)));
  lap(`chunks: ${manifestChunks.length} (${manifestChunks.filter((c) => c.g === 1).length} interior)`);

  // ---- 5. heightmap of the top surface
  const H = new Float32Array(nx * nz);
  for (let z = 0; z < nz; z++) {
    for (let x = 0; x < nx; x++) {
      let h = 0;
      for (let y = ny - 2; y >= 0; y--) {
        const d = vol[vi(x, y, z)]!;
        if (d > 0) {
          const dUp = vol[vi(x, y + 1, z)]!;
          h = y0 + (y + d / (d - dUp)) * cell;
          break;
        }
      }
      H[z * nx + x] = h;
    }
  }
  writeFileSync(join(outDir, 'height.bin'), buf(H));

  // ---- 6. sky-visibility probe volume
  stand(true); // (the arch, and whoever is under the ledge, take their light from these)
  const probeSab = new SharedArrayBuffer(pnx * pny * pnz);
  await runJobs(
    ranges(pnz, nWorkers * 4).map(([from, to]) => ({ type: 'probe', out: probeSab, px0: x0, py0: y0, pz0: z0, pcell, pnx, pny, pnz, from, to })),
  );
  const probe = new Uint8Array(probeSab);
  // Probes inside rock borrow from their open neighbours so filtering near walls stays sane.
  for (let pass = 0; pass < 3; pass++) {
    const src = probe.slice();
    for (let k = 0; k < pnz; k++)
      for (let j = 0; j < pny; j++)
        for (let i = 0; i < pnx; i++) {
          const o = (k * pny + j) * pnx + i;
          if (src[o] !== 255) continue;
          let s = 0;
          let n = 0;
          for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const ii = i + a!;
            const jj = j + b!;
            const kk = k + c!;
            if (ii < 0 || jj < 0 || kk < 0 || ii >= pnx || jj >= pny || kk >= pnz) continue;
            const v = src[(kk * pny + jj) * pnx + ii]!;
            if (v !== 255) {
              s += v;
              n++;
            }
          }
          if (n > 0) probe[o] = Math.round(s / n);
        }
  }
  for (let i = 0; i < probe.length; i++) if (probe[i] === 255) probe[i] = 0;
  // four bytes a probe: the sky it sees, then the bounced light a face takes there turned from the
  // sun, turned down, and any other way (as square roots: most of it is dim)
  const four = new Uint8Array(probe.length * 4);
  for (let i = 0; i < probe.length; i++) {
    four[i * 4] = probe[i]!;
    for (let e = 0; e < 3; e++) four[i * 4 + 1 + e] = Math.round(Math.sqrt(Math.min(1, Bounce[i * 3 + e]!)) * 255);
  }
  writeFileSync(join(outDir, 'probe.bin'), Buffer.from(four));
  lap('heightmap + probes');

  // ---- 7. the country beyond the zone
  await Promise.all(workers.map(w => w.terminate()));
  const far = asBuilt ? undefined : await bakeFar(outDir, { x0, z0, step: cell, nx, nz, h: H, max: ZONE });

  // ---- 8. manifest + debug map
  const manifest = {
    version: 2,
    cell,
    origin: [x0, y0, z0],
    dims: [nx, ny, nz],
    verts: vOff,
    indices: iOff,
    chunks: manifestChunks,
    height: { nx, nz, cell, x0, z0 },
    probe: { nx: pnx, ny: pny, nz: pnz, cell: pcell, x0, y0, z0 },
    far,
  };
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest));
  if (!complete()) throw new Error('Incomplete world bake in ' + outDir);
  writeDebugMap(H);
  lap('done');
}

// ---------------------------------------------------------------- debug map
function writeDebugMap(H: Float32Array) {
  const S = 3;
  const W = nx * S;
  const img = new Uint8Array(W * W * 3);
  const hAt = (x: number, z: number) => H[Math.min(nz - 1, Math.max(0, z)) * nx + Math.min(nx - 1, Math.max(0, x))]!;
  for (let pz = 0; pz < W; pz++) {
    for (let px = 0; px < W; px++) {
      const x = Math.floor(px / S);
      const z = Math.floor(pz / S);
      const h = hAt(x, z);
      const sh = Math.max(0.25, Math.min(1.4, 1 + (hAt(x - 1, z) - hAt(x + 1, z)) * 0.03 + (hAt(x, z + 1) - hAt(x, z - 1)) * 0.015));
      const t = h / 500;
      let r = 60 + 190 * t;
      let g = 40 + 130 * t * t + 40 * t;
      let b = 60 + 60 * t;
      if (h < 9) {
        r = 40;
        g = 110;
        b = 150;
      }
      const wx = x0 + x * cell;
      const wz = z0 + z * cell;
      const inside = wx >= 0 && wx <= ZONE && wz >= 0 && wz <= ZONE;
      const k = sh * (inside ? 1 : 0.55);
      const o = (pz * W + px) * 3;
      img[o] = Math.min(255, r * k);
      img[o + 1] = Math.min(255, g * k);
      img[o + 2] = Math.min(255, b * k);
    }
  }
  const dot = (wx: number, wz: number, r: number, g: number, b: number, size = 1) => {
    const px = Math.round(((wx - x0) / cell) * S);
    const pz = Math.round(((wz - z0) / cell) * S);
    for (let a = -size; a <= size; a++)
      for (let c = -size; c <= size; c++) {
        const x = px + a;
        const z = pz + c;
        if (x < 0 || z < 0 || x >= W || z >= W) continue;
        const o = (z * W + x) * 3;
        img[o] = r;
        img[o + 1] = g;
        img[o + 2] = b;
      }
  };
  const tr = trackPath();
  for (let s = 0; s < tr.length; s += 1.5) {
    const p = tr.at(s);
    dot(p[0], p[2], 255, 255, 255, 0);
  }
  for (const p of riverPath().pts) dot(p[0], p[2], 90, 200, 255, 0);
  for (let g = 0; g <= ZONE; g += 50) {
    for (let s = 0; s <= ZONE; s += 2) {
      if (g % 250 === 0 || s % 10 < 2) {
        dot(g, s, 20, 20, 20, 0);
        dot(s, g, 20, 20, 20, 0);
      }
    }
  }
  writeFileSync(join(outDir, 'debug-map.png'), png(W, W, img));
}

function png(w: number, h: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  }
  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const v of b) c = crcTable[(c ^ v) & 255]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
