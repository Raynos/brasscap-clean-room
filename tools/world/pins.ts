// Everything that is built on, or stood on, in the zone, as a list of 4 m
// cubes: src/world/pins.ts. The rock (src/world/density.ts) is carved afresh
// everywhere but near a pin, where it keeps the shape the thing was set on.
// Run it again when something is built, or a spot set, somewhere new.
//
//   npx tsx tools/bake/bake.ts --as-built --out <dir>   (the rock before the carving)
//   npx tsx tools/world/routes.ts --world <dir> --out <walks.json>
//   npx tsx tools/world/pins.ts <dir> <walks.json>
//
// Read from the world itself, not from lists kept by hand: every vertex the
// places model (all but the scatter, which seats itself), the guard rails,
// the wagon roads, every spot the game data names (spawns, chests,
// collectibles, people, vistas, activities) with the ground round it, and the
// 80 walks of routes.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { Physics } from '../../src/physics/physics';
import { densityColumn, useAsBuilt } from '../../src/world/density';
import { loadHeightField } from '../../src/world/heightfield.node.ts';
import { headlessWorld, loadChunks } from '../../src/world/headless.node.ts';
import { Dresser } from '../../src/world/dress';
import { RAILS } from '../../src/world/rails-data';
import { ROADS } from '../../src/world/roads';

const root = join(import.meta.dirname, '../..');
const [dir, walks] = process.argv.slice(2);
if (!dir || !walks) throw new Error('usage: pins.ts <a bake made with --as-built> <walks.json>');
useAsBuilt(true);
const S = 4;
const cubes = new Map<string, number>();
const hf = loadHeightField(dir)!;
const out = new Float32Array(1);
const mat = new Uint8Array(1);
const rockAt = (x: number, y: number, z: number): number => {
  densityColumn(x, z, y, 1, 1, out, mat);
  return out[0]!;
};
let far = 0;
/** `stood`: somebody walks here, so the air over it is kept however deep in the rock it lies. */
function pin(x: number, y: number, z: number, stood = false): void {
  if (x < -110 || z < -110 || x > 610 || z > 610) return;
  const k = `${Math.floor(x / S)},${Math.floor(y / S)},${Math.floor(z / S)}`;
  if (cubes.has(k) && !(stood && cubes.get(k) === 2)) return;
  // a thing in the open air (a bridge's middle, a tower's top) holds no rock
  if (rockAt(x, y, z) < -5) {
    far++;
    return;
  }
  // 1: under the open sky. 0: under rock, but open to the air (a ledge below an overhang, a window).
  // 2: deep inside (a mine, a stair up through a butte): no way out in a straight line within 24 m
  const cx = (Math.floor(x / S) + 0.5) * S;
  const cy = (Math.floor(y / S) + 0.5) * S;
  const cz = (Math.floor(z / S) + 0.5) * S;
  if (hf.heightAt(cx, cz) < y + 6) return void cubes.set(k, 1);
  for (let i = 0; i < 26; i++) {
    const v = 1 - (2 * (i + 0.5)) / 26;
    const r = Math.sqrt(1 - v * v);
    const a = i * 2.399963;
    let t = 0;
    for (; t < 24; t += 1.5) if (rockAt(cx + r * Math.cos(a) * t, cy + v * t, cz + r * Math.sin(a) * t) > 0) break;
    if (t >= 24) return void cubes.set(k, 0);
  }
  cubes.set(k, stood ? 0 : 2);
}

// ---- what the places model
let dresser: any = null;
const at0 = Dresser.prototype.at;
Dresser.prototype.at = function (this: Dresser, ...a: Parameters<Dresser['at']>) {
  dresser = this;
  return at0.apply(this, a);
} as Dresser['at'];
// (headlessWorld itself is called for its stub of a canvas; the build is run again here to stop it at the scatter)
await headlessWorld(dir);
const physics = await Physics.create();
physics.setTerrain(loadChunks(dir));
const { buildWorld } = await import('../../src/world/world');
const quiet = console.warn;
console.warn = () => {};
const _p = new THREE.Vector3();
buildWorld({ heightAt: (x: number, z: number) => hf.heightAt(x, z), setRoadMask() {}, skyAt: () => 1 } as never, physics, (f) => {
  if (f !== 0.2) return;
  for (const m of dresser.cells.values()) {
    const p = m.pos as number[];
    const idx = m.idx as number[];
    for (let t = 0; t < idx.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = idx[t + e]! * 3;
        const b = idx[t + ((e + 1) % 3)]! * 3;
        const n = Math.max(1, Math.ceil(Math.hypot(p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!) / S));
        for (let i = 0; i < n; i++) {
          const k = i / n;
          pin(p[a]! + (p[b]! - p[a]!) * k, p[a + 1]! + (p[b + 1]! - p[a + 1]!) * k, p[a + 2]! + (p[b + 2]! - p[a + 2]!) * k);
        }
      }
  }
  for (const k of dresser.kinds.values()) for (const c of k.cells.values()) for (let i = 0; i < c.m.length; i += 16) pin(c.m[i + 12], c.m[i + 13], c.m[i + 14]);
});
console.warn = quiet;
const built = cubes.size;

// ---- guard rails and roads
for (const r of RAILS) {
  const n = Math.max(1, Math.ceil(Math.hypot(r.b[0] - r.a[0], r.b[2] - r.a[2]) / 2));
  for (let i = 0; i <= n; i++) pin(r.a[0] + ((r.b[0] - r.a[0]) * i) / n, r.a[1] + ((r.b[1] - r.a[1]) * i) / n, r.a[2] + ((r.b[2] - r.a[2]) * i) / n, true);
}
for (const r of ROADS)
  for (let s = 0; s < r.pts.length - 1; s++) {
    const [ax, az] = r.pts[s]!;
    const [bx, bz] = r.pts[s + 1]!;
    const l = Math.hypot(bx - ax, bz - az);
    for (let u = 0; u <= l; u += 2)
      for (let w = -r.width / 2 - 1; w <= r.width / 2 + 1; w += 2) {
        const x = ax + ((bx - ax) * u - (bz - az) * w) / l;
        const z = az + ((bz - az) * u + (bx - ax) * w) / l;
        pin(x, hf.heightAt(x, z), z, true);
      }
  }
const railed = cubes.size;

// ---- every spot the game data names, and the walks
/** A spot and the ground round it, as it lies: a step to any side is still where it was. */
const spot = (x: number, y: number, z: number): void => {
  pin(x, y + 0.5, z, true);
  for (const r of [S, 2 * S])
    for (let k = 0; k < 8; k++) {
      const a = x + r * Math.cos((k * Math.PI) / 4);
      const b = z + r * Math.sin((k * Math.PI) / 4);
      const h = hf.heightAt(a, b);
      if (Math.abs(h - y) < 6) pin(a, h + 0.5, b, true);
      // (a brink beside it, or the wall over it: where it stands, not how high)
      else for (const v of h < y ? [0.5, -4, -8] : [0.5]) pin(a, y + v, b, true);
    }
};
const seen = new Set<unknown>();
let spots = 0;
const walk = (o: unknown): void => {
  if (!o || typeof o !== 'object' || seen.has(o)) return;
  seen.add(o);
  if (o instanceof Map) return [...o.values()].forEach(walk);
  if (Array.isArray(o)) {
    if (o.length === 3 && o.every((v) => typeof v === 'number') && o[0] > -60 && o[0] < 560 && o[2] > -60 && o[2] < 560 && o[1] > 5) spots++, spot(o[0], o[1], o[2]);
    return o.forEach(walk);
  }
  const s = o as Record<string, unknown>;
  if (typeof s.x === 'number' && typeof s.z === 'number') {
    spots++;
    spot(s.x, typeof s.y === 'number' ? s.y : hf.heightAt(s.x, s.z), s.z);
  }
  Object.values(s).forEach(walk);
};
for (const m of ['npcs', 'spawns', 'dungeon-spawns', 'collectibles', 'containers', 'happenings', 'vistas', 'activities', 'quests', 'extras-sites']) walk({ ...(await import(`../../src/game/data/${m}`)) });
for (const m of ['pois', 'lariat', 'houses', 'mission', 'mines']) walk({ ...(await import(`../../src/world/${m}`)) });

for (const r of JSON.parse(readFileSync(walks, 'utf8')) as { trail: number[] }[]) for (let i = 0; i < r.trail.length; i += 3) spot(r.trail[i]!, r.trail[i + 1]!, r.trail[i + 2]!);

const list = [...cubes].map(([k, sky]) => [...k.split(',').map(Number), sky]).sort((a, b) => a[1]! - b[1]! || a[2]! - b[2]! || a[0]! - b[0]!);
// runs along x, as text: "y z x0 n sky", base 36, offset 32
const b36 = (v: number) => (v + 32).toString(36).padStart(2, '0');
let text = '';
for (let i = 0; i < list.length; ) {
  const [x, y, z, sky] = list[i]!;
  let n = 1;
  while (i + n < list.length && list[i + n]![1] === y && list[i + n]![2] === z && list[i + n]![0] === x! + n && list[i + n]![3] === sky) n++;
  text += b36(y!) + b36(z!) + b36(x!) + (n - 1 + 32).toString(36).padStart(2, '0') + sky;
  i += n;
}
writeFileSync(
  join(root, 'src/world/pins.ts'),
  `// Where something is built or stood on: GENERATED by tools/world/pins.ts from
// the world and the game data as they stood on the rock before it was carved.
// Near one of these ${S} m cubes the rock keeps that shape (density.ts). Do not
// edit by hand, and do not run the tool again on carved rock without cause.
//
// ${list.length} cubes: ${built} touched by what the places model, ${railed - built} by guard rails
// and roads, ${list.length - railed} by the game's own spots and walks.

export const PIN_SIZE = ${S};

const RUNS =
${text.match(/.{1,120}/g)!.map((l) => `  '${l}'`).join(' +\n')};

/** The cubes, flat: [x, y, z] of each one's middle in metres, and how it lies: 1 under the open sky, 0 under rock but open to the air, 2 deep inside the rock. */
export function pins(): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < RUNS.length; i += 9) {
    const n = (k: number) => parseInt(RUNS.slice(i + k * 2, i + k * 2 + 2), 36) - 32;
    for (let r = 0; r <= n(3); r++) out.push((n(2) + r + 0.5) * PIN_SIZE, (n(0) + 0.5) * PIN_SIZE, (n(1) + 0.5) * PIN_SIZE, +RUNS[i + 8]!);
  }
  return new Float32Array(out);
}
`,
);
console.log(`${list.length} cubes (${built} built, ${railed - built} rails and roads, ${list.length - railed} game spots of ${spots}); ${far} left out in the open air; ${(text.length / 1024).toFixed(0)} KB`);
process.exit(0);
