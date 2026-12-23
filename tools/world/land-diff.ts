// What changed between two bakes: every place where the drawn rock is not the same, and how far the heights moved.
//   npx tsx tools/world/land-diff.ts <old dir> <new dir>
// Each dir is a copy of public/world. Triangles are matched by their middles (to 5 cm) and by the way they face, for a
// chunk stores its corners to about a centimetre. What is left over is gathered into places, the largest first.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import '../../docs/v3/checks/stub.ts';
import { loadChunks } from '../../src/world/headless.node.ts';

const [was, now] = process.argv.slice(2) as [string, string];
if (!was || !now) throw new Error('land-diff.ts <old dir> <new dir>');

/** Middle, normal and light of each triangle: nine numbers. */
const read = (dir: string): number[] => {
  const out: number[] = [];
  for (const c of loadChunks(dir)) {
    const p = c.positions;
    for (let i = 0; i < c.indices.length; i += 3) {
      const [a, b, d] = [c.indices[i]! * 3, c.indices[i + 1]! * 3, c.indices[i + 2]! * 3];
      const u = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
      const v = [p[d]! - p[a]!, p[d + 1]! - p[a + 1]!, p[d + 2]! - p[a + 2]!];
      const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      const l = Math.hypot(...n);
      if (l < 2e-4) continue; // (under a square centimetre: it faces nowhere, and nobody sees it)
      out.push((p[a]! + p[b]! + p[d]!) / 3, (p[a + 1]! + p[b + 1]! + p[d + 1]!) / 3, (p[a + 2]! + p[b + 2]! + p[d + 2]!) / 3, n[0]! / l, n[1]! / l, n[2]! / l);
    }
  }
  return out;
};
const W = 6;
const NEAR = 0.05;
const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
const cell = (v: number) => Math.floor(v / NEAR);

/** The triangles of `a` that have no like in `b`. */
const missing = (a: number[], b: number[]): number[][] => {
  const at = new Map<string, number[]>();
  for (let i = 0; i < b.length; i += W) {
    const k = key(cell(b[i]!), cell(b[i + 1]!), cell(b[i + 2]!));
    const got = at.get(k);
    if (got) got.push(i);
    else at.set(k, [i]);
  }
  const out: number[][] = [];
  for (let i = 0; i < a.length; i += W) {
    let like = false;
    for (let q = 0; q < 27 && !like; q++) {
      const near = at.get(key(cell(a[i]!) + (q % 3) - 1, cell(a[i + 1]!) + (Math.floor(q / 3) % 3) - 1, cell(a[i + 2]!) + Math.floor(q / 9) - 1));
      like = !!near?.some((j) => Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!, a[i + 2]! - b[j + 2]!) < NEAR && a[i + 3]! * b[j + 3]! + a[i + 4]! * b[j + 4]! + a[i + 5]! * b[j + 5]! > 0.97);
    }
    if (!like) out.push(a.slice(i, i + 3));
  }
  return out;
};

const [old, fresh] = [read(was), read(now)];
const [gone, come] = [missing(old, fresh), missing(fresh, old)];
console.log(`triangles: ${old.length / W} before, ${fresh.length / W} now; ${gone.length} gone, ${come.length} new`);

// ---- gathered: two changes within a square of 6 m, or in squares that touch, are one place
const SQ = 6;
interface Place { gone: number; come: number; lo: number[]; hi: number[] }
const squares = new Map<string, { p: number[]; come: boolean }[]>();
for (const [list, isNew] of [[gone, false], [come, true]] as const) {
  for (const p of list) {
    const k = p.map((v) => Math.floor(v / SQ)).join();
    const got = squares.get(k);
    if (got) got.push({ p, come: isNew });
    else squares.set(k, [{ p, come: isNew }]);
  }
}
const places: Place[] = [];
const seen = new Set<string>();
for (const start of squares.keys()) {
  if (seen.has(start)) continue;
  seen.add(start);
  const place: Place = { gone: 0, come: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
  const line = [start];
  while (line.length) {
    const k = line.pop()!;
    for (const { p, come: isNew } of squares.get(k)!) {
      place[isNew ? 'come' : 'gone']++;
      p.forEach((v, i) => ((place.lo[i] = Math.min(place.lo[i]!, v)), (place.hi[i] = Math.max(place.hi[i]!, v))));
    }
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    for (let q = 0; q < 27; q++) {
      const next = key(x + (q % 3) - 1, y + (Math.floor(q / 3) % 3) - 1, z + Math.floor(q / 9) - 1);
      if (squares.has(next) && !seen.has(next)) seen.add(next), line.push(next);
    }
  }
  places.push(place);
}
places.sort((a, b) => b.gone + b.come - a.gone - a.come);
console.log(`places: ${places.length}`);
for (const p of places) console.log(`  (${p.lo.map((v, i) => ((v + p.hi[i]!) / 2).toFixed(0)).join(', ')}) ${p.lo.map((v, i) => (p.hi[i]! - v).toFixed(0)).join(' x ')} m: ${p.gone} gone, ${p.come} new`);

// ---- heights
const heights = (dir: string): Float32Array => {
  const b = readFileSync(join(dir, 'height.bin'));
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const grid = JSON.parse(readFileSync(join(now, 'manifest.json'), 'utf8')).height as { nx: number; cell: number; x0: number; z0: number };
const [h0, h1] = [heights(was), heights(now)];
if (h0.length !== h1.length) throw new Error('the height maps differ in size');
const moved: { d: number; x: number; z: number; from: number; to: number }[] = [];
for (let i = 0; i < h0.length; i++) {
  const d = Math.abs(h0[i]! - h1[i]!);
  if (d > 0.01) moved.push({ d, x: grid.x0 + (i % grid.nx) * grid.cell, z: grid.z0 + Math.floor(i / grid.nx) * grid.cell, from: h0[i]!, to: h1[i]! });
}
moved.sort((a, b) => b.d - a.d);
console.log(`heights: ${moved.length} of ${h0.length} moved by more than 1 cm`);
for (const m of moved.slice(0, 40)) console.log(`  (${m.x}, ${m.z}) ${m.from.toFixed(2)} to ${m.to.toFixed(2)}`);
if (moved.length > 40) console.log(`  and ${moved.length - 40} more`);
