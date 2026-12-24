import * as THREE from 'three';
import { afterEach, expect, it } from 'vitest';
import { setTier, tier } from '../base/tier';
import type { TerrainChunk } from '../world/terrain';
import { Physics } from './physics';

afterEach(() => setTier(false));

/** A row of rock, a piece every 20 m. */
function row(n: number): TerrainChunk[] {
  return Array.from({ length: n }, (_, i) => {
    const z = -i * 20;
    return { positions: new Float32Array([-10, 0, z - 10, 10, 0, z - 10, 0, 0, z + 10]), indices: new Uint32Array([0, 2, 1]), center: new THREE.Vector3(0, 0, z), radius: 12 } as unknown as TerrainChunk;
  });
}

it('on a phone the rock is made solid a piece at a time, and always long before he is there', async () => {
  setTier(true);
  const ph = await Physics.create();
  const chunks = row(120);
  (ph as unknown as { chunks: TerrainChunk[] }).chunks = chunks;
  const solid = (ph as unknown as { chunkColliders: Map<TerrainChunk, unknown> }).chunkColliders;
  const at = new THREE.Vector3();
  ph.streamTerrain(at, true);
  let most = 0;
  let nearest = Infinity;
  // (thirty metres a second: twice a gallop)
  for (let step = 0; step < 60 * 60; step++) {
    at.z = -(step / 60) * 30;
    const was = solid.size;
    ph.streamTerrain(at);
    most = Math.max(most, solid.size - was);
    for (const c of chunks) if (!solid.has(c)) nearest = Math.min(nearest, c.center.distanceTo(at) - c.radius);
  }
  expect(most).toBe(tier.rockMost);
  // (it was all there within the first steps of standing on it, and never less than 100 m ahead after)
  expect(nearest).toBeGreaterThan(60);
});

it('makes a large piece solid in parts, the same rock in the end, and whole at once for whoever is put down on it', async () => {
  setTier(true);
  const n = 40;
  const positions = new Float32Array((n + 1) * (n + 1) * 3);
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) positions.set([i - n / 2, Math.sin(i * 0.7) + Math.cos(k * 0.5), k - n / 2], (i * (n + 1) + k) * 3);
  const indices: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k; indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const hill = { positions, indices: new Uint32Array(indices), center: new THREE.Vector3(), radius: 30 } as unknown as TerrainChunk;
  const down = new THREE.Vector3(0, -1, 0);
  const heights = (ph: Physics) => Array.from({ length: 60 }, (_, i) => ph.raycast(new THREE.Vector3(Math.sin(i * 3) * 18, 20, Math.cos(i * 5) * 18), down, 40, undefined as never)?.dist.toFixed(3));
  const make = async (): Promise<Physics> => { const ph = await Physics.create(); (ph as any).chunks = [hill]; return ph; };

  const once = await make();
  once.streamTerrain(new THREE.Vector3(), true);
  expect(once.terrainHandles.size).toBe(1);
  const parts = await make();
  const far = new THREE.Vector3(150, 0, 0);
  for (let i = 0; i < 40; i++) parts.streamTerrain(far);
  parts.world.step();
  expect(parts.terrainHandles.size).toBe(Math.ceil(indices.length / 3 / tier.rockTris));
  expect(heights(parts)).toEqual(heights(once));
  expect(new Set(heights(once)).size).toBeGreaterThan(30);
  // gone too far off: all of it goes
  parts.streamTerrain(new THREE.Vector3(900, 0, 0));
  expect(parts.terrainHandles.size).toBe(0);

  // begun, and then he is put down there
  const cut = await make();
  cut.streamTerrain(far);
  expect(cut.terrainHandles.size).toBe(1);
  cut.streamTerrain(new THREE.Vector3(), true);
  expect(heights(cut)).toEqual(heights(once));
  // begun, and he is gone
  const left = await make();
  left.streamTerrain(far);
  left.streamTerrain(new THREE.Vector3(900, 0, 0));
  for (let i = 0; i < 9; i++) left.streamTerrain(new THREE.Vector3(900, 0, 0));
  expect(left.terrainHandles.size).toBe(0);
});
