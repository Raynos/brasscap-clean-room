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
import { loadPacksFromDisk } from './props/packs.node';
import { Terrain } from './terrain';
import { buildWorld, type World } from './world';
import { assemble, Solids, survey, type Placement } from './placement';
import { WORK_SPOTS } from './places/spots';
import { ROOM_BOXES } from './places/rooms';
import { BUILT_PLANTS } from './lens-logic';

async function threaded(t: Terrain): Promise<Placement> {
  const worker = new Worker(new URL('./place-test.node.mjs', import.meta.url), { workerData: survey(t) });
  try {
    return await new Promise<Placement>((resolve, reject) => {
      worker.on('message', (p) => { if (typeof p !== 'number') resolve(p); });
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
  const after = snapshot(assemble(p, t, watch(replay, actual), () => {}));
  expect(expected.size).toBeGreaterThan(200);
  expect(actual.size).toBe(expected.size);
  expect(actual).toEqual(expected);
  expect(direct.list.length).toBeGreaterThan(1000);
  expect(replay.list).toEqual(direct.list);
  expect(after.meshes.length).toBeGreaterThan(100);
  expect(after).toEqual(before);
});
