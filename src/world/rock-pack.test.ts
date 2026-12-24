import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { packMesh, type Buffers } from './mesh-pack';
import { packRock, settle, unpackRock } from './rock-pack';
import type { TerrainManifest } from './terrain';
import { groundSizes } from './world-files';

const read = (name: string) => readFileSync('public/world/' + name);

it('brings back the whole bake: every triangle and colour as it was, every corner within two millimetres', async () => {
  const m: TerrainManifest = JSON.parse(read('manifest.json').toString());
  const baked: Buffers = {}, back: Buffers = {};
  for (const [id, n] of Object.entries(groundSizes(m))) if (id.startsWith('terrain.')) {
    baked[id] = Uint8Array.from(read(id)).buffer;
    back[id] = new ArrayBuffer(n);
  }
  // (in two deliveries, as it travels)
  const parts = [m.chunks.filter((_, i) => m.stream!.first.includes(i)), m.chunks.filter((_, i) => !m.stream!.first.includes(i))];
  for (const chunks of parts) {
    const data = packRock(chunks, baked);
    await expect(unpackRock(chunks, back, data.subarray(0, data.length - 1))).rejects.toThrow('Incomplete');
    await unpackRock(chunks, back, data);
    expect(gzipSync(data).length).toBeLessThan(gzipSync(packMesh(chunks, baked)).length * 0.6);
  }
  for (const name of ['terrain.idx.bin', 'terrain.att.bin', 'terrain.west.bin']) expect(read(name).equals(new Uint8Array(back[name]!)), name).toBe(true);
  const was = new Float32Array(baked['terrain.pos.bin']!), is = new Float32Array(back['terrain.pos.bin']!);
  let worst = 0, astray = 0;
  for (let i = 0; i < was.length; i++) {
    worst = Math.max(worst, Math.abs(was[i]! - is[i]!));
    // (rounded by where it is and by nothing else: a corner two chunks share goes the same way in both, and no seam opens)
    if (is[i] !== settle(was[i]!)) astray++;
  }
  expect(worst).toBeLessThanOrEqual(1 / 512);
  expect(astray).toBe(0);
});
