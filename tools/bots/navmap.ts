// Where a pair of boots can go, for the honest bot (player.js): a one-metre
// grid walked outwards over the real baked rock and every built solid, floor
// by floor, so the mines and the undersides of bridges are in it as well.
//   npx tsx tools/bots/navmap.ts        writes .shots/nav.json and .shots/nav.bin
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { headlessWorld } from '../../src/world/headless.node.ts';
import { LIFTS } from '../../src/game/ride-solids.ts';
import { LADDERS } from '../../src/world/houses.ts';
import { POIS } from '../../src/world/pois.ts';

const DIRS: readonly [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
/** A step the body takes by itself, a hop it can make, a drop that does not hurt (m). */
const STEP = 0.5;
const HOP = 1.05;
const DROP = 3.2;
const MAX = 900_000;

const { physics, heightAt } = await headlessWorld();
// every chunk at once
physics.streamTerrain(new THREE.Vector3(250, 100, 250), true, 1e9, 1e9);
for (let i = 0; i < 4000; i++) physics.streamTerrain(new THREE.Vector3(250, 100, 250), false, 1e9, 1e9);
physics.step();

const xs: number[] = [];
const ys: number[] = [];
const zs: number[] = [];
/** Eight bits: which neighbours can be walked to; eight more: which only by a hop. */
const walk: number[] = [];
const hop: number[] = [];
const to: number[][] = [];
const at = new Map<string, number>();
const key = (x: number, z: number, y: number) => `${x},${z},${Math.round(y / 1.5)}`;

function find(x: number, z: number, y: number): number {
  for (const d of [0, 1.5, -1.5]) {
    const n = at.get(key(x, z, y + d));
    if (n !== undefined && Math.abs(ys[n]! - y) < 0.9) return n;
  }
  return -1;
}
const queue: number[] = [];
function add(x: number, z: number, y: number): number {
  const was = find(x, z, y);
  if (was >= 0) return was;
  const n = xs.length;
  xs.push(x);
  ys.push(y);
  zs.push(z);
  walk.push(0);
  hop.push(0);
  to.push([-1, -1, -1, -1, -1, -1, -1, -1]);
  at.set(key(x, z, y), n);
  queue.push(n);
  return n;
}

const o = new THREE.Vector3();
const d = new THREE.Vector3();
/** Room for a body between two floors: a ball at the knee and one at the chest. */
function open(x: number, y: number, z: number, x2: number, y2: number, z2: number): boolean {
  const hi = Math.max(y, y2);
  d.set(x2 - x, 0, z2 - z);
  const L = d.length();
  d.divideScalar(L);
  for (const h of [0.82, 1.42]) if (physics.sphereCast(o.set(x, hi + h, z), d, 0.3, L) < L - 0.02) return false;
  return true;
}

const seeds: [number, number, number][] = POIS.map((p) => [p.x, p.y ?? heightAt(p.x, p.z), p.z]);
for (const l of LIFTS) l.stops.forEach((y, i) => seeds.push([l.x, y, l.z + (l.sides[i] || 1) * 2.6]));
for (const l of LADDERS) seeds.push([...l.bottom] as never, [...l.top] as never);
for (const [x, y, z] of seeds) {
  for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
    const gx = Math.round(x + dx);
    const gz = Math.round(z + dz);
    const f = physics.groundY(gx, y + 1.4, gz, 5);
    if (f > -Infinity) add(gx, gz, f);
  }
}
const t0 = Date.now();
while (queue.length && xs.length < MAX) {
  const n = queue.pop()!;
  const [x, y, z] = [xs[n]!, ys[n]!, zs[n]!];
  for (let k = 0; k < 8; k++) {
    const [dx, dz] = DIRS[k]!;
    const nx = x + dx;
    const nz = z + dz;
    if (nx < -20 || nz < -20 || nx > 520 || nz > 520) continue;
    const f = physics.groundY(nx, y + HOP + 0.6, nz, HOP + 0.6 + DROP);
    if (f === -Infinity) continue;
    const up = f - y;
    if (up > HOP + 0.2) continue;
    let by: 'walk' | 'hop' = 'walk';
    if (up > STEP) {
      // a slope, or a ledge?
      const mid = physics.groundY(x + dx / 2, y + HOP + 0.6, z + dz / 2, 4);
      if (Math.abs(mid - (y + f) / 2) > 0.28) {
        if (up > HOP) continue;
        by = 'hop';
      }
    }
    if (!open(x, y, z, nx, f, nz)) continue;
    const m = add(nx, nz, f);
    to[n]![k] = m;
    if (by === 'walk') walk[n]! |= 1 << k;
    else hop[n]! |= 1 << k;
  }
}
const N = xs.length;
const buf = new ArrayBuffer(N * (4 + 32 + 2));
const f32 = new Float32Array(buf, 0, N);
f32.set(ys);
const i32 = new Int32Array(buf, N * 4, N * 8);
to.forEach((row, n) => i32.set(row, n * 8));
const u8 = new Uint8Array(buf, N * 36, N * 2);
u8.set(walk);
u8.set(hop, N);
const root = join(import.meta.dirname, '../..');
mkdirSync(join(root, '.shots'), { recursive: true });
writeFileSync(join(root, '.shots/nav.bin'), new Uint8Array(buf));
writeFileSync(join(root, '.shots/nav.json'), JSON.stringify({ n: N, xs, zs, lifts: LIFTS.map((l) => ({ id: l.id, x: l.x, z: l.z, stops: l.stops, sides: l.sides, lock: l.lock, lockDown: l.lockDown })), ladders: LADDERS.map((l) => ({ id: l.id, top: l.top, bottom: l.bottom })) }));

// which places are joined on foot?
const comp = new Int32Array(N).fill(-1);
let c = 0;
for (let s = 0; s < N; s++) {
  if (comp[s]! >= 0) continue;
  const st = [s];
  comp[s] = c;
  while (st.length) for (const m of to[st.pop()!]!) if (m >= 0 && comp[m]! < 0) (comp[m] = c), st.push(m);
  c++;
}
console.log(`${N} spots, ${c} pieces, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const by = new Map<number, string[]>();
for (const p of POIS) {
  const y = p.y ?? heightAt(p.x, p.z);
  let best = -1;
  let bd = 1e9;
  for (let n = 0; n < N; n++) {
    const q = Math.hypot(xs[n]! - p.x, zs[n]! - p.z, (ys[n]! - y) * 2);
    if (q < bd) (bd = q), (best = n);
  }
  const k = best < 0 ? -1 : comp[best]!;
  by.set(k, [...(by.get(k) ?? []), p.id]);
}
for (const [k, ids] of by) console.log(k, ids.join(' '));
