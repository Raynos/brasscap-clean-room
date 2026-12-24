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
