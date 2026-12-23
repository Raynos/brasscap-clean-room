import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { rockDigest } from '../physics/stamp';
import { trackPath } from './layout';
import { meshBytes, unpackMesh, type Buffers } from './mesh-pack';
import type { TerrainManifest } from './terrain';
import { groundSizes } from './world-files';

const read = (name: string) => readFileSync('public/world/' + name);

it('reconstructs every byte of the current bake and its whole rock digest from the two packs', async () => {
  const m: TerrainManifest = JSON.parse(read('manifest.json').toString());
  const { first, rock } = m.stream!;
  const chunks = m.chunks.filter((_, i) => first.includes(i));
  const later = m.chunks.filter((_, i) => !first.includes(i));
  expect(chunks.length).toBeGreaterThan(0);
  expect(later.length).toBeGreaterThan(0);
  // Neither the Halt nor the initial trailhead has to wait for free play.
  for (const [x, z] of [[264, 206], [250, 8]] as const) {
    expect(later.some(c => c.min[0]! <= x + 40 && c.max[0]! >= x - 40 &&
      c.min[2]! <= z + 40 && c.max[2]! >= z - 40)).toBe(false);
  }
  const path = trackPath();
  const p: [number, number, number] = [0, 0, 0];
  for (let s = 0; s < path.length; s += 4) {
    path.at(s, p);
    expect(later.some(c => c.min[1]! < 100 && c.min[0]! < p[0] + 40 && c.max[0]! > p[0] - 40 &&
      c.min[2]! < p[2] + 40 && c.max[2]! > p[2] - 40)).toBe(false);
  }
  const buffers: Buffers = {};
  for (const [id, n] of Object.entries(groundSizes(m))) if (id.startsWith('terrain.')) buffers[id] = new ArrayBuffer(n);
  await expect(unpackMesh(chunks, buffers, new Uint8Array(meshBytes(chunks) - 1))).rejects.toThrow();
  await unpackMesh(chunks, buffers, gunzipSync(read('opening.bin.gz.bin')));
  await unpackMesh(later, buffers, gunzipSync(read('country.bin.gz.bin')));
  for (const [name, data] of Object.entries(buffers)) expect(read(name).equals(new Uint8Array(data)), name).toBe(true);
  expect(rockDigest(m.chunks.map(c => ({
    positions: new Float32Array(buffers['terrain.pos.bin']!, c.vo * 12, c.v * 3),
    indices: new Uint16Array(buffers['terrain.idx.bin']!, c.io * 2, c.i),
  })))).toBe(rock);
});
