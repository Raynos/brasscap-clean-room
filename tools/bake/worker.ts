// Bake worker: fills density slabs and bakes per-vertex / per-probe visibility.
import { parentPort, workerData } from 'node:worker_threads';
import { densityColumn, toneAt, useAsBuilt } from '../../src/world/density';

interface Grid {
  nx: number;
  ny: number;
  nz: number;
  cell: number;
  x0: number;
  y0: number;
  z0: number;
}

const grid = workerData.grid as Grid;
useAsBuilt(!!workerData.asBuilt);
const vol = new Float32Array(workerData.vol as SharedArrayBuffer);
const mats = new Uint8Array(workerData.mats as SharedArrayBuffer);
const { nx, ny, nz, cell, x0, y0, z0 } = grid;

const solid = (ix: number, iy: number, iz: number): boolean => {
  if (ix < 0 || iz < 0 || ix >= nx || iz >= nz || iy >= ny) return false;
  if (iy < 0) return true;
  return vol[(iz * nx + ix) * ny + iy]! > 0;
};

/** March from p along d; true if the ray gets `maxDist` away or leaves the grid. */
function open(px: number, py: number, pz: number, dx: number, dy: number, dz: number, maxDist: number, step: number): boolean {
  for (let t = step; t <= maxDist; t += step) {
    const ix = Math.round((px + dx * t - x0) / cell);
    const iy = Math.round((py + dy * t - y0) / cell);
    const iz = Math.round((pz + dz * t - z0) / cell);
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz || iy >= ny) return true;
    if (iy < 0) return false;
    if (vol[(iz * nx + ix) * ny + iy]! > 0) return false;
  }
  return true;
}

// Sky directions: upper hemisphere, cosine-ish weighted.
const SKY: number[][] = [];
{
  const rings = [
    [78, 3],
    [52, 6],
    [28, 8],
    [10, 8],
  ];
  for (const [elev, n] of rings) {
    for (let i = 0; i < n!; i++) {
      const a = ((i + (elev! % 20) / 20) / n!) * Math.PI * 2;
      const e = (elev! * Math.PI) / 180;
      SKY.push([Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a), Math.sin(e) * 0.75 + 0.25]);
    }
  }
}
const SKY_W = SKY.reduce((s, d) => s + d[3]!, 0);

// Hemisphere directions for short-range AO, in a tangent frame (z = normal).
const HEMI: number[][] = [];
{
  for (let i = 0; i < 10; i++) {
    const u = (i + 0.5) / 10;
    const a = i * 2.39996;
    const ct = Math.sqrt(1 - u * 0.92);
    const st = Math.sqrt(1 - ct * ct);
    HEMI.push([st * Math.cos(a), st * Math.sin(a), ct]);
  }
}

function skyVis(px: number, py: number, pz: number): number {
  let s = 0;
  for (const d of SKY) if (open(px, py, pz, d[0]!, d[1]!, d[2]!, 170, cell)) s += d[3]!;
  return s / SKY_W;
}

// ------------------------------------------------------------ bounced sunlight
// The sun stands still, so what it throws from one wall onto another can be
// worked out once. A sample looks out along fixed directions; where it meets
// rock, that rock is as bright as the sun falls square on it (nothing, in
// shade), with a little of what falls on it in turn; past the zone's edge and
// below the horizon lies the lit plain. No colour here: base/light.ts has it.
const SUN = [-0.8, 0.235, 0.45];
{
  const l = Math.hypot(SUN[0]!, SUN[1]!, SUN[2]!);
  for (let i = 0; i < 3; i++) SUN[i]! /= l;
}
/** By voxel: 0 not asked yet, 1 in shade, 2 in the sun. */
const sunlit = new Uint8Array(workerData.sun as SharedArrayBuffer);
function inSun(ix: number, iy: number, iz: number): boolean {
  if (ix < 0 || iz < 0 || ix >= nx || iz >= nz || iy >= ny) return true;
  const o = (iz * nx + ix) * ny + iy;
  const k = sunlit[o]!;
  if (k) return k === 2;
  let lit = true;
  for (let t = 1.6; ; t += 1) {
    const x = Math.round(ix + SUN[0]! * t);
    const y = Math.round(iy + SUN[1]! * t);
    const z = Math.round(iz + SUN[2]! * t);
    if (x < 0 || z < 0 || x >= nx || z >= nz || y >= ny) break;
    if (vol[(z * nx + x) * ny + y]! > 0) {
      lit = false;
      break;
    }
  }
  sunlit[o] = lit ? 2 : 1;
  return lit;
}
/** 144 directions all round, evenly. */
const ROUND: number[][] = [];
for (let i = 0; i < 144; i++) {
  const y = 1 - (2 * (i + 0.5)) / 144;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.399963;
  ROUND.push([r * Math.cos(a), y, r * Math.sin(a)]);
}
/** The bounce probes of the round before (light that has gone two walls), or null. */
let before: { p: Float32Array; nx: number; ny: number; nz: number; cell: number } | null = null;
const PLAIN = SUN[1]!;
/** How bright the first rock along a ray is, by the sun: 0 where the ray finds only sky. */
function seen(px: number, py: number, pz: number, dx: number, dy: number, dz: number): number {
  for (let t = cell * 0.75; t < 260; ) {
    const ix = Math.round((px + dx * t - x0) / cell);
    const iy = Math.round((py + dy * t - y0) / cell);
    const iz = Math.round((pz + dz * t - z0) / cell);
    if (ix < 1 || iz < 1 || ix >= nx - 1 || iz >= nz - 1) return dy < -0.02 && py > 200 ? PLAIN : 0;
    if (iy >= ny - 1) return 0;
    if (iy < 1) return 0;
    const o = (iz * nx + ix) * ny + iy;
    if (vol[o]! > 0) {
      const c = (v: number) => Math.max(-4, Math.min(4, v));
      const gx = c(vol[o - ny]!) - c(vol[o + ny]!);
      const gy = c(vol[o - 1]!) - c(vol[o + 1]!);
      const gz = c(vol[o - nx * ny]!) - c(vol[o + nx * ny]!);
      const l = Math.hypot(gx, gy, gz) || 1;
      let b = 0;
      const ns = (gx * SUN[0]! + gy * SUN[1]! + gz * SUN[2]!) / l;
      // (asked of the air in front of the face, a voxel back along its own normal)
      const ax = Math.round(ix + (gx / l) * 1.4);
      const ay = Math.round(iy + (gy / l) * 1.4);
      const az = Math.round(iz + (gz / l) * 1.4);
      if (ns > 0 && inSun(ax, ay, az)) b = ns;
      if (before) {
        const q = before;
        const i = Math.min(q.nx - 1, Math.max(0, Math.round((x0 + ax * cell - x0) / q.cell)));
        const j = Math.min(q.ny - 1, Math.max(0, Math.round((ay * cell) / q.cell)));
        const k = Math.min(q.nz - 1, Math.max(0, Math.round((az * cell) / q.cell)));
        // (the rock gives back about a third of what it is lit by)
        b += 0.3 * q.p[((k * q.ny + j) * q.nx + i) * 3 + 2]!;
      }
      return b;
    }
    t += cell * (1 + t * 0.012);
  }
  return dy < -0.02 && py > 200 ? PLAIN : 0;
}
/** The three ways the probes keep their light by: facing away from the sun, facing down, and the rest. */
const AWAY = [-SUN[0]! / Math.hypot(SUN[0]!, SUN[2]!), -SUN[2]! / Math.hypot(SUN[0]!, SUN[2]!)];
const SIDES = [
  [-AWAY[1]!, 0, AWAY[0]!],
  [AWAY[1]!, 0, -AWAY[0]!],
  [-AWAY[0]!, 0, -AWAY[1]!],
  [0, 1, 0],
];

// The evening sky is not one brightness: low round the sun it burns, a quarter
// of the way round it is still gold, and behind you it is violet. Most of the
// great walls face away from the sun and stand wholly in their own shade, and
// this is what lights one face of a buttress and not the next (base/light.ts).
// So what each point of the rock sees of that bright quarter is worked out here.
const WEST: number[][] = [];
{
  const sa = Math.atan2(SUN[2]!, SUN[0]!);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 4; j++) {
      const da = ((i + 0.5) / 9 - 0.5) * 3.5;
      const el = 0.05 + j * 0.16;
      WEST.push([Math.cos(sa + da) * Math.cos(el), Math.sin(el), Math.sin(sa + da) * Math.cos(el), (0.5 + 0.5 * Math.cos(da)) ** 1.5 * Math.exp(-el / 0.4)]);
    }
}
/** How much of the bright quarter in front of a face can be seen from it, 0 to 1. */
function west(px: number, py: number, pz: number, a: number, b: number, c: number): number {
  let s = 0;
  let t = 0;
  for (const d of WEST) {
    const w = d[3]! * Math.max(0, d[0]! * a + d[1]! * b + d[2]! * c);
    if (w <= 0) continue;
    t += w;
    if (open(px, py, pz, d[0]!, d[1]!, d[2]!, 240, cell)) s += w;
  }
  return t > 0 ? s / t : 0;
}

const one = new Float32Array(2);
const oneMat = new Uint8Array(2);
const dens = (x: number, y: number, z: number): number => {
  densityColumn(x, z, y, 1, 1, one, oneMat);
  return one[0]!;
};

/**
 * Where the surface crosses each lattice edge of a slab, and which way it
 * faces there, asked of the density function itself and not of its samples two
 * metres apart: what the mesher needs to put a corner where the rock has one.
 * Out: [edge id, how far along, nx, ny, nz] a crossing.
 */
function crossings(S: number, zFrom: number, zTo: number, wants: (x: number, z: number) => boolean): Float64Array {
  const out: number[] = [];
  const E = 0.13;
  const lx = Math.floor((nx - 1) / S);
  const ly = Math.floor((ny - 1) / S);
  const lz = Math.floor((nz - 1) / S);
  for (let z = zFrom; z < Math.min(zTo, lz + 1); z++)
    for (let x = 0; x <= lx; x++) {
      const wx = x0 + x * S * cell;
      const wz = z0 + z * S * cell;
      if (!wants(wx, wz)) continue;
      const col = (z * S * nx + x * S) * ny;
      for (let y = 0; y <= ly; y++) {
        const i = col + y * S;
        const d0 = vol[i]!;
        const wy = y0 + y * S * cell;
        for (let ax = 0; ax < 3; ax++) {
          if (ax === 0 ? x === lx : ax === 1 ? y === ly : z === lz) continue;
          const d1 = vol[ax === 0 ? i + S * ny : ax === 1 ? i + S : i + S * nx * ny]!;
          if (d0 > 0 === d1 > 0) continue;
          const L = S * cell;
          const px = (t: number) => (ax === 0 ? wx + t * L : wx);
          const py = (t: number) => (ax === 1 ? wy + t * L : wy);
          const pz = (t: number) => (ax === 2 ? wz + t * L : wz);
          let t = d0 / (d0 - d1);
          // (the samples along the world's edge were raised by hand: there the function says otherwise)
          const a = dens(px(0), py(0), pz(0));
          const b = dens(px(1), py(1), pz(1));
          if (a > 0 === d0 > 0 && b > 0 === d1 > 0) {
            let lo = 0;
            let hi = 1;
            for (let k = 0; k < 7; k++) {
              if (dens(px(t), py(t), pz(t)) > 0 === d0 > 0) lo = t;
              else hi = t;
              t = (lo + hi) / 2;
            }
          }
          const X = px(t);
          const Y = py(t);
          const Z = pz(t);
          const gx = dens(X - E, Y, Z) - dens(X + E, Y, Z);
          const gz = dens(X, Y, Z - E) - dens(X, Y, Z + E);
          densityColumn(X, Z, Y - E, 2 * E, 2, one, oneMat);
          const gy = one[0]! - one[1]!;
          const l = Math.hypot(gx, gy, gz) || 1;
          out.push(i * 3 + ax, t, gx / l, gy / l, gz / l);
        }
      }
    }
  return new Float64Array(out);
}

parentPort!.on('message', (msg: any) => {
  if (msg.type === 'cross') {
    const { S, zFrom, zTo, lo, hi, inside } = msg as { S: number; zFrom: number; zTo: number; lo: number; hi: number; inside: boolean };
    const got = crossings(S, zFrom, zTo, (x, z) => (x > lo && x < hi && z > lo && z < hi) === inside);
    parentPort!.postMessage({ type: 'cross', got }, [got.buffer as ArrayBuffer]);
    return;
  }
  if (msg.type === 'bounce') {
    // probes: how much bounced light a face would take there, turned three ways
    const { from, to, pcell, pnx, pny, pnz } = msg;
    const out = new Float32Array(msg.out as SharedArrayBuffer);
    before = msg.before ? { p: new Float32Array(msg.before as SharedArrayBuffer), nx: pnx, ny: pny, nz: pnz, cell: pcell } : null;
    for (let k = from; k < to; k++)
      for (let j = 0; j < pny; j++)
        for (let i = 0; i < pnx; i++) {
          const x = x0 + i * pcell;
          const y = y0 + j * pcell;
          const z = z0 + k * pcell;
          const o = ((k * pny + j) * pnx + i) * 3;
          if (solid(Math.round((x - x0) / cell), Math.round((y - y0) / cell), Math.round((z - z0) / cell))) {
            out[o] = -1;
            continue;
          }
          let away = 0;
          let down = 0;
          let side = 0;
          for (const d of ROUND) {
            const b = seen(x, y, z, d[0]!, d[1]!, d[2]!);
            if (!b) continue;
            away += b * Math.max(0, d[0]! * AWAY[0]! + d[2]! * AWAY[1]!);
            down += b * Math.max(0, -d[1]!);
            for (const e of SIDES) side += 0.25 * b * Math.max(0, d[0]! * e[0]! + d[1]! * e[1]! + d[2]! * e[2]!);
          }
          const f = 4 / ROUND.length;
          out[o] = away * f;
          out[o + 1] = down * f;
          out[o + 2] = side * f;
        }
    parentPort!.postMessage({ type: 'done' });
  } else if (msg.type === 'shine') {
    // the rock's own vertices: the same light, by the way each one faces
    const { from, to, pcell, pnx, pny, pnz } = msg;
    const pos = new Float32Array(msg.pos as SharedArrayBuffer);
    const nrm = new Float32Array(msg.nrm as SharedArrayBuffer);
    const out = new Uint8Array(msg.out as SharedArrayBuffer);
    const glow = new Uint8Array(msg.west as SharedArrayBuffer);
    before = { p: new Float32Array(msg.before as SharedArrayBuffer), nx: pnx, ny: pny, nz: pnz, cell: pcell };
    for (let i = from; i < to; i++) {
      const a = nrm[i * 3]!;
      const b = nrm[i * 3 + 1]!;
      const c = nrm[i * 3 + 2]!;
      const px = pos[i * 3]! + a * cell * 0.9;
      const py = pos[i * 3 + 1]! + b * cell * 0.9;
      const pz = pos[i * 3 + 2]! + c * cell * 0.9;
      let e = 0;
      for (const d of ROUND) {
        const w = d[0]! * a + d[1]! * b + d[2]! * c;
        if (w > 0) e += w * seen(px, py, pz, d[0]!, d[1]!, d[2]!);
      }
      out[i] = Math.round(Math.sqrt(Math.min(1, (e * 4) / ROUND.length)) * 255);
      // (a face the sun is on has the sun: little of the sky about it is added to that)
      const lit = inSun(Math.round((px - x0) / cell), Math.round((py - y0) / cell), Math.round((pz - z0) / cell));
      glow[i] = Math.round(west(px, py, pz, a, b, c) * (lit ? 0.22 : 1) * 127);
    }
    parentPort!.postMessage({ type: 'done' });
  } else if (msg.type === 'density') {
    const { zFrom, zTo } = msg as { zFrom: number; zTo: number };
    for (let iz = zFrom; iz < zTo; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        densityColumn(x0 + ix * cell, z0 + iz * cell, y0, cell, ny, vol, mats, (iz * nx + ix) * ny);
      }
    }
    parentPort!.postMessage({ type: 'done' });
  } else if (msg.type === 'ao') {
    const pos = new Float32Array(msg.pos as SharedArrayBuffer);
    const nrm = new Float32Array(msg.nrm as SharedArrayBuffer);
    const out = new Uint8Array(msg.out as SharedArrayBuffer);
    const tone = new Uint8Array(msg.tone as SharedArrayBuffer);
    const { from, to } = msg as { from: number; to: number };
    for (let i = from; i < to; i++) {
      const nxv = nrm[i * 3]!;
      const nyv = nrm[i * 3 + 1]!;
      const nzv = nrm[i * 3 + 2]!;
      const px = pos[i * 3]! + nxv * cell * 0.9;
      const py = pos[i * 3 + 1]! + nyv * cell * 0.9;
      const pz = pos[i * 3 + 2]! + nzv * cell * 0.9;
      // tangent frame
      let tx = 0;
      let ty = 1;
      let tz = 0;
      if (Math.abs(nyv) > 0.9) {
        tx = 1;
        ty = 0;
      }
      let bx = ty * nzv - tz * nyv;
      let by = tz * nxv - tx * nzv;
      let bz = tx * nyv - ty * nxv;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;
      tx = by * nzv - bz * nyv;
      ty = bz * nxv - bx * nzv;
      tz = bx * nyv - by * nxv;
      let occ = 0;
      for (const h of HEMI) {
        const dx = tx * h[0]! + bx * h[1]! + nxv * h[2]!;
        const dy = ty * h[0]! + by * h[1]! + nyv * h[2]!;
        const dz = tz * h[0]! + bz * h[1]! + nzv * h[2]!;
        // distance-weighted: nearer hits occlude more
        let hit = 0;
        for (let t = cell; t <= 15; t += cell) {
          if (solid(Math.round((px + dx * t - x0) / cell), Math.round((py + dy * t - y0) / cell), Math.round((pz + dz * t - z0) / cell))) {
            hit = 1 - (t - cell) / 18;
            break;
          }
        }
        occ += hit;
      }
      tone[i] = Math.round(toneAt(pos[i * 3]! - nxv * 0.7, pos[i * 3 + 1]! - nyv * 0.7, pos[i * 3 + 2]! - nzv * 0.7) * 255);
      const ao = 1 - occ / HEMI.length;
      const sky = skyVis(px, py, pz);
      out[i * 2] = Math.round(Math.min(1, Math.max(0, ao)) * 255);
      out[i * 2 + 1] = Math.round(sky * 255);
    }
    parentPort!.postMessage({ type: 'done' });
  } else if (msg.type === 'probe') {
    const out = new Uint8Array(msg.out as SharedArrayBuffer);
    const { px0, py0, pz0, pcell, pnx, pny, pnz, from, to } = msg;
    for (let k = from; k < to; k++) {
      for (let j = 0; j < pny; j++) {
        for (let i = 0; i < pnx; i++) {
          const x = px0 + i * pcell;
          const y = py0 + j * pcell;
          const z = pz0 + k * pcell;
          const o = (k * pny + j) * pnx + i;
          const inRock = solid(Math.round((x - x0) / cell), Math.round((y - y0) / cell), Math.round((z - z0) / cell));
          // 255 = "inside rock, no data" marker handled by the dilation pass
          out[o] = inRock ? 255 : Math.min(254, Math.round(skyVis(x, y, z) * 254));
        }
      }
    }
    parentPort!.postMessage({ type: 'done' });
  }
});
