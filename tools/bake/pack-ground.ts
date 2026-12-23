// Make two lossless transport files beside the ordinary terrain bake.
import { readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { trackPath } from '../../src/world/layout';
import { packMesh, type Buffers, type Chunk } from '../../src/world/mesh-pack';
import { rockDigest } from '../../src/physics/stamp';
import type { TerrainManifest } from '../../src/world/terrain';

function openingChunks(chunks: Chunk[]): number[] {
  const track = trackPath();
  const p: [number, number, number] = [0, 0, 0];
  return chunks.flatMap((c, i) => {
    // All the way round, since the player can stay on the roof indefinitely.
    // Keep a 40 m square clear in every direction, plus half a sample
    // spacing on each side. The opening catches falls within 16 m. The
    // plateau above the tunnel is for free play, after the full delivery.
    const near = (x: number, z: number, r: number) =>
      c.min[0]! <= x + r && c.max[0]! >= x - r && c.min[2]! <= z + r && c.max[2]! >= z - r;
    // Halt, and the initial spawn at North Trailhead before the camera cuts.
    if (near(264, 206, 48) || near(250, 8, 40)) return [i];
    if (c.min[1]! < 100) for (let s = 0; s < track.length; s += 8) {
      track.at(s, p);
      if (near(p[0], p[2], 44)) return [i];
    }
    return [];
  });
}

export function packGround(dir: string, m: TerrainManifest): void {
  const path = join(dir, 'manifest.json');
  const files = ['opening.bin.gz.bin', 'country.bin.gz.bin'].map(name => join(dir, name));
  if (m.stream && files.every((f, i) => existsSync(f) && statSync(f).size === m.stream!.sizes[i])) return;
  const buffers: Buffers = {};
  for (const key of ['pos', 'idx', 'att', 'west']) {
    const name = 'terrain.' + key + '.bin';
    buffers[name] = Uint8Array.from(readFileSync(join(dir, name))).buffer;
  }
  const first = openingChunks(m.chunks);
  const rock = rockDigest(m.chunks.map(c => ({
    positions: new Float32Array(buffers['terrain.pos.bin']!, c.vo * 12, c.v * 3),
    indices: new Uint16Array(buffers['terrain.idx.bin']!, c.io * 2, c.i),
  })));
  const sizes = files.map((f, i) => {
    const chunks = m.chunks.filter((_, j) => first.includes(j) === (i === 0));
    const data = gzipSync(packMesh(chunks, buffers));
    writeFileSync(f, data);
    return data.length;
  });
  m.stream = { first, rock, sizes };
  writeFileSync(path, JSON.stringify(m));
}
