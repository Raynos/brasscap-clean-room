// A picture of the scan: reachable ground by height, brinks by drop, roads, places.
import { readFileSync, writeFileSync } from 'node:fs';
import { POIS } from '../../src/world/pois';
import { ROADS } from '../../src/world/roads';
import { RAILS } from '../../src/world/rails-data';

const DIR = process.argv[2]!;
const extra = process.argv[3]; // optional json of [x,z,r,g,b] points
const N = 1021, X0 = -5, STEP = 0.5;
const top = new Float32Array(readFileSync(DIR + '/reach.bin').buffer.slice(0));
const img = new Uint8Array(N * N * 3);
for (let q = 0; q < N * N; q++) {
  const y = top[q]!;
  if (Number.isNaN(y)) { img[q * 3] = 25; img[q * 3 + 1] = 25; img[q * 3 + 2] = 30; continue; }
  const t = Math.min(1, Math.max(0, y / 380));
  img[q * 3] = 60 + 150 * t; img[q * 3 + 1] = 70 + 120 * t; img[q * 3 + 2] = 60 + 60 * t;
}
const put = (x: number, z: number, r: number, g: number, b: number, s = 0) => {
  const i = Math.round((x - X0) / STEP), j = Math.round((z - X0) / STEP);
  for (let dj = -s; dj <= s; dj++) for (let di = -s; di <= s; di++) {
    const a = i + di, c = j + dj;
    if (a < 0 || c < 0 || a >= N || c >= N) continue;
    const q = (c * N + a) * 3; img[q] = r; img[q + 1] = g; img[q + 2] = b;
  }
};
for (const r of ROADS) for (let k = 0; k + 1 < r.pts.length; k++) {
  const [ax, az] = r.pts[k]!, [bx, bz] = r.pts[k + 1]!;
  const L = Math.hypot(bx - ax, bz - az);
  for (let t = 0; t <= L; t += 0.5) put(ax + (bx - ax) * t / L, az + (bz - az) * t / L, 240, 220, 120);
}
for (const [x, , z, drop] of JSON.parse(readFileSync(DIR + '/drops.json', 'utf8'))) {
  if (drop > 28) put(x, z, 255, 0, 0); else put(x, z, 255, 140, 0);
}
for (const r of RAILS) {
  const L = Math.hypot(r.b[0] - r.a[0], r.b[2] - r.a[2]);
  const c = r.kind === 'fence' ? [255, 0, 255] : r.kind === 'rocks' ? [170, 170, 170] : r.kind === 'rope' ? [0, 200, 255] : [0, 255, 120];
  for (let t = 0; t <= L; t += 0.5) put(r.a[0] + ((r.b[0] - r.a[0]) * t) / L, r.a[2] + ((r.b[2] - r.a[2]) * t) / L, c[0]!, c[1]!, c[2]!);
}
if (extra) for (const [x, z, r, g, b] of JSON.parse(readFileSync(extra, 'utf8'))) put(x, z, r, g, b, 1);
for (const p of POIS) put(p.x, p.z, 80, 200, 255, 2);
// grid every 50 m
for (let v = 0; v <= 500; v += 50) for (let t = 0; t <= 500; t += 2) { put(v, t, 90, 90, 140); put(t, v, 90, 90, 140); }
const head = `P6 ${N} ${N} 255\n`;
writeFileSync(DIR + '/map.ppm', Buffer.concat([Buffer.from(head), Buffer.from(img)]));
