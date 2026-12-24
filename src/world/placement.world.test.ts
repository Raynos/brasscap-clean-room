import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import type * as THREE from 'three';
import { it, expect } from 'vitest';
import type { StaticSolids } from './dress';
import type { Fence } from '../physics/fence';
import { BAKE_DIR, hasBake } from './heightfield.node';
import { stubDocument } from './headless.node';
import { readPack } from './props/packs';
import { loadPacksFromDisk } from './props/packs.node';
import { gathering } from './handover';
import { Terrain } from './terrain';
import { buildWorld, type World } from './world';
import { assemble, Solids, survey, type Placement } from './placement';
import { WORK_SPOTS } from './places/spots';
import { ROOM_BOXES } from './places/rooms';
import { PIECES } from './props/packs';
import { firstLevel, splitPacks } from './props/ride-detail';
import { reachOf } from './props/field';
import { GUST, ridePath } from './ride-path';
import { splitOpening } from '../../tools/ride-ground';
import { splitPack } from '../../tools/ride-packs';
import { gunzipSync } from 'node:zlib';
import { BUILT_PLANTS } from './lens-logic';

async function threaded(t: Terrain): Promise<Placement> {
  // Give the worker only the bytes that a new ride has. The reference build
  // below sees full packs, so the mesh comparison also detects a builder
  // permanently baking a deferred shape into an instance batch.
  const input = survey(t);
  const packs = new Map(input.packs);
  for (const name of splitPacks) {
    const packed = splitPack(join(BAKE_DIR, '..'), name).ride;
    packs.set(name, readPack(name, gunzipSync(packed), 'ride'));
  }
  const worker = new Worker(new URL('./place-test.node.mjs', import.meta.url), { workerData: { ...input, packs } });
  try {
    return await new Promise<Placement>((resolve, reject) => {
      const take = gathering();
      worker.on('message', (p) => { const all = typeof p === 'number' ? undefined : take(p); if (all) resolve(all); });
      worker.once('error', reject);
      worker.once('exit', code => reject(new Error('No placement from worker, exit ' + code)));
    });
  } finally {
    await worker.terminate();
  }
}

// Hash every byte, including all indices, instance transformations and colours.
// Shared buffers are large. Hash one once and record each mesh's draw range.
function snapshot(w: World) {
  const hashes = new Map<THREE.TypedArray, string>();
  const hash = (a: THREE.TypedArray) => {
    if (!hashes.has(a)) hashes.set(a, createHash('sha256').update(a).digest('hex'));
    return hashes.get(a);
  };
  const meshes: unknown[] = [];
  w.group.traverse(o => {
    const m = o as THREE.InstancedMesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    meshes.push([m.name, m.userData.cost, g.drawRange, g.index && hash(g.index.array),
      Object.entries(g.attributes).map(([key, v]) => [key, hash(v.array)]),
      m.instanceMatrix && hash(m.instanceMatrix.array), m.instanceColor && hash(m.instanceColor.array)]);
  });
  return structuredClone({ meshes, boards: w.dresser.boards, lights: w.dresser.lamps, fires: w.dresser.fires,
    spots: WORK_SPOTS, rooms: ROOM_BOXES, plants: BUILT_PLANTS, rail: w.rail.kinds, movers: [...w.dresser.movers.keys()] });
}

it.skipIf(!hasBake())('the real worker returns the same world and every solid in placement order', async () => {
  stubDocument();
  loadPacksFromDisk();
  const read = (name: string) => readFileSync(join(BAKE_DIR, name));
  const t = Terrain.fromFields({
    manifest: JSON.parse(read('manifest.json').toString()),
    heights: new Float32Array(Uint8Array.from(read('height.bin')).buffer),
    sky: Uint8Array.from(read('probe.bin')),
  });
  t.setRoadMask = () => {};
  const direct = new Solids(), replay = new Solids();
  // Observe both calls outside the recorder. Using only Solids on both
  // sides would also pass if its addBox silently dropped argument five.
  function watch(s: StaticSolids, fences: Map<number, Fence>): StaticSolids {
    let box = 0;
    return {
      addBox(...args) {
        if (args[4]) fences.set(box, args[4]);
        box++;
        s.addBox(...args);
      },
      addHull: s.addHull.bind(s),
      addCylinder: s.addCylinder.bind(s),
      addTrimesh: s.addTrimesh.bind(s),
    };
  }
  const expected = new Map<number, Fence>(), actual = new Map<number, Fence>();
  const before = snapshot(buildWorld(t, watch(direct, expected), () => {}));
  const p = await threaded(t);
  // Check every placement, including scenery behind a rider who turns
  // around. Allow 16 m for the camera, deck height and sample spacing.
  const route = ridePath(p.portals.find(v => v.out < 0)?.s ?? 527);
  const near = t.manifest.chunks.filter((_, i) => t.manifest.stream!.first.includes(i));
  const mask = splitOpening(BAKE_DIR)!.outset.subarray(0, near.length);
  const deferred = near.filter((_, i) => !mask[i]);
  expect(deferred.length).toBeGreaterThan(0);
  // The gust the ride sets out in lets nothing through past GUST metres (base/air.ts). From wherever the lens
  // may stand on the roofs, all along the way the train may go before the rest is here, no rock within that is missing.
  const lens = route.flatMap(([x, y, z]) => [3.5, 8.5].flatMap((up) => [[-4, 0], [4, 0], [0, -4], [0, 4]].map(([a, b]) => [x + a!, y + up, z + b!])));
  expect(deferred.some(c => lens.some((p) => Math.hypot(...p.map((v, k) => Math.max(c.min[k]! - v, 0, v - c.max[k]!))) < GUST)),
    'all the rock that can be seen from the train is there').toBe(false);
  const missed = new Set<string>();
  for (const { name, c, r } of p.placed) {
    const def = PIECES.get(name)!;
    if (!splitPacks.includes(def.pack)) continue;
    const first = firstLevel(def.pack, name, def);
    if (!first) continue;
    // A silhouette-only piece must also be outside the middle level's reach.
    const reach = Math.max(5, reachOf(def, first - 1, r)) + r * 0.5 + 16;
    if (route.some(([x, y, z]) => Math.hypot(c.x - x, c.y - y - 4, c.z - z) < reach)) missed.add(name);
  }
  expect(p.placed.length).toBeGreaterThan(500);
  expect([...missed], 'close props missing on the opening ride').toEqual([]);
  const after = snapshot(assemble(p, t, watch(replay, actual), () => {}));
  expect(expected.size).toBeGreaterThan(200);
  expect(actual.size).toBe(expected.size);
  expect(actual).toEqual(expected);
  expect(direct.list.length).toBeGreaterThan(1000);
  expect(replay.list).toEqual(direct.list);
  expect(after.meshes.length).toBeGreaterThan(100);
  expect(after).toEqual(before);
});
