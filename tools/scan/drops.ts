// Reachable ground by flood from every named place, then every brink on it
// with a fall of more than 8 m past it. Writes drops.json.
import { writeFileSync } from 'node:fs';
import { POIS } from '../../src/world/pois';
import { ROADS } from '../../src/world/roads';
// @ts-ignore
import { load, floors, topUnder, blocks, idx, xOf, iOf, N, STEP, CLIMB_STEP, BODY, MAX_SLOPE_NY } from './grid.mjs';

const DIR = process.argv[2]!;
const t0 = Date.now();
const { cols } = load(DIR);
console.error('loaded', Date.now() - t0, 'ms');
const F: any[] = cols.map((iv: any) => floors(iv));
const TAN = Math.tan((54 * Math.PI) / 180);
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const reach = new Uint8Array(N * N * 4); // col*4 + floor index
const key = (q: number, k: number) => q * 4 + k;
const queue: number[] = [];
function seed(x: number, z: number, y?: number) {
  const i = iOf(x), j = iOf(z);
  if (i < 0 || j < 0 || i >= N || j >= N) return;
  const fl = F[idx(i, j)];
  if (!fl.length) return;
  let best = 0;
  if (y !== undefined) for (let k = 0; k < fl.length; k++) if (Math.abs(fl[k][0] - y) < Math.abs(fl[best][0] - y)) best = k;
  if (best > 3) return;
  const kk = key(idx(i, j), best);
  if (!reach[kk]) { reach[kk] = 1; queue.push(kk); }
}
for (const p of POIS) seed(p.x, p.z, p.y);
for (const r of ROADS) for (const [x, z] of r.pts) seed(x, z);
let head = 0;
while (head < queue.length) {
  const kk = queue[head++]!;
  const q = kk >> 2, k = kk & 3;
  const i = q % N, j = (q / N) | 0;
  const [y, , , ] = F[q][k];
  for (const [di, dj] of D8) {
    const ni = i + di, nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
    const d = STEP * Math.hypot(di, dj);
    const nq = idx(ni, nj);
    const fl = F[nq];
    const here = F[q][k][2];
    for (let m = 0; m < fl.length && m < 4; m++) {
      const [fy, ny, src, ceil] = fl[m];
      // rock is a slope you walk up; a prop's top is a step, taken only by the autostep
      const climb = here === -1 && src === -1 ? Math.max(CLIMB_STEP, d * TAN) : CLIMB_STEP;
      if (fy > y + climb || fy < y - 3) continue;
      if (ny < MAX_SLOPE_NY) continue;
      if (ceil < Math.max(y, fy) + BODY) continue;
      const nk = key(nq, m);
      if (!reach[nk]) { reach[nk] = 1; queue.push(nk); }
      break;
    }
  }
}
console.error('reachable nodes', queue.length, Date.now() - t0, 'ms');

// brinks
const edges: number[][] = []; // [x, y, z, drop, dirx, dirz, landY]
for (const kk of queue) {
  const q = kk >> 2, k = kk & 3;
  const i = q % N, j = (q / N) | 0;
  const y = F[q][k][0];
  let worst = 0, wd = [0, 0], land = 0;
  for (const [di, dj] of D8) {
    let low = Infinity, wall = false, openSteps = 0;
    for (let s = 1; s <= 8; s++) {
      const ni = i + di * s, nj = j + dj * s;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) break;
      const iv = cols[idx(ni, nj)];
      if (blocks(iv, y + CLIMB_STEP, y + BODY)) { wall = true; break; }
      const t = topUnder(iv, y + CLIMB_STEP);
      const g = t ? t[1] : -1e4;
      if (s === 1) {
        // a normal step on: no brink this way
        if (g >= y - 1.5 && t && t[2] >= MAX_SLOPE_NY) break;
      }
      if (g >= y - 1.5 && s > 1) break; // ground comes back: a crevice, ends the look
      openSteps++;
      low = Math.min(low, g);
    }
    if (openSteps >= 2 && y - low > worst) { worst = y - low; wd = [di, dj]; land = low; }
  }
  if (worst > 8) edges.push([+xOf(i).toFixed(1), +y.toFixed(2), +xOf(j).toFixed(1), +worst.toFixed(1), wd[0]!, wd[1]!, +land.toFixed(1), F[q][k][2] === -1 ? -1 : 1, Math.min(1e4, F[q][k][3])]);
}
console.error('brink nodes', edges.length, Date.now() - t0, 'ms');
// reachable mask (top reachable floor per column) for later passes
const top = new Float32Array(N * N).fill(NaN);
for (const kk of queue) {
  const q = kk >> 2, k = kk & 3;
  const y = F[q][k][0];
  if (!(top[q]! >= y)) top[q] = y;
}
writeFileSync(DIR + '/reach.bin', Buffer.from(top.buffer));
writeFileSync(DIR + '/drops.json', JSON.stringify(edges));
