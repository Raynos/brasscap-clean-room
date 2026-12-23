import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { loadHeightField } from '../src/world/heightfield.node';
import { trackPath } from '../src/world/layout';
import { meshBytes } from '../src/world/mesh-pack';
import { surveyRail } from '../src/world/rail-survey';
import { rideMask, ridePath } from '../src/world/ride-path';
import type { TerrainManifest } from '../src/world/terrain';

/** Keep every height bit and every sky sample for placement. Only the
 * three bounce channels beyond the storm travel with the second mesh. */
function splitFields(dir: string, m: TerrainManifest, mouth: number) {
  const height = readFileSync(join(dir, 'height.bin'));
  const light = readFileSync(join(dir, 'probe.bin'));
  const { nx, ny, nz, cell, x0, z0 } = m.probe;
  const h = m.height.nx * m.height.nz, n = nx * ny * nz;
  if (height.length !== h * 4 || light.length !== n * 4) throw Error('Incomplete placement fields');
  const fields = Buffer.alloc(height.length + light.length);
  const bounce = Buffer.alloc(3 * n);
  let prev = 0;
  for (let i = 0; i < h; i++) {
    const value = height.readUInt32LE(4 * i);
    for (let b = 0; b < 4; b++) fields[b * h + i] = (value - prev) >>> (8 * b);
    prev = value;
  }
  const path = ridePath(mouth);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const near = path.some(([u, , v]) => (u - x0 - x * cell) ** 2 + (v - z0 - z * cell) ** 2 <= 120 ** 2);
    for (let y = 0; y < ny; y++) {
      const i = (z * ny + y) * nx + x;
      fields[height.length + i] = light[i * 4]!;
      for (let c = 1; c < 4; c++) {
        const value = light[i * 4 + c]!;
        if (near) fields[height.length + n * c + i] = value;
        else bounce[n * (c - 1) + i] = value;
      }
    }
  }
  return { fields: gzipSync(fields), bounce: gzipSync(bounce) };
}

/** Repartition the finished bake, chunk by chunk. Never remesh, requantise
 * or change the manifest. The first byte per corridor chunk says which
 * delivery contains it, in the bake's own order. */
export function splitOpening(dir: string) {
  const m: TerrainManifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  if (!m.stream) return;
  const { spans } = surveyRail(loadHeightField(dir)!);
  const entrance = spans.find((a, i) => a.kind !== 'tunnel' && spans[(i + 1) % spans.length].kind === 'tunnel');
  const mouth = entrance ? entrance.s1 % trackPath().length : 527;
  const first = new Set(m.stream.first);
  const near = m.chunks.filter((_, i) => first.has(i));
  const mask = rideMask(near, mouth);
  const data = gunzipSync(readFileSync(join(dir, 'opening.bin.gz.bin')));
  if (data.length !== meshBytes(near)) throw new Error('Incomplete opening mesh');
  const ride: Uint8Array[] = [mask], track: Uint8Array[] = [];
  let at = 0;
  for (const [i, c] of near.entries()) {
    const n = meshBytes([c]);
    (mask[i] ? ride : track).push(data.subarray(at, at + n));
    at += n;
  }
  return { ride: gzipSync(Buffer.concat(ride)), track: gzipSync(Buffer.concat(track)), ...splitFields(dir, m, mouth) };
}

export function rideGround(): Plugin {
  let dir: string;
  return {
    name: 'ride-ground', apply: 'build',
    configResolved(config) { dir = join(config.publicDir, 'world'); },
    buildStart() {
      for (const [part, source] of Object.entries(splitOpening(dir) ?? {})) {
        this.emitFile({ type: 'asset', fileName: `world/${part}.bin.gz.bin`, source });
      }
    },
  };
}
