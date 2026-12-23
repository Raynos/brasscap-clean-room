import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { loadHeightField } from '../src/world/heightfield.node';
import { trackPath } from '../src/world/layout';
import { meshBytes } from '../src/world/mesh-pack';
import { surveyRail } from '../src/world/rail-survey';
import { rideMask } from '../src/world/ride-path';
import type { TerrainManifest } from '../src/world/terrain';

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
  return { ride: gzipSync(Buffer.concat(ride)), track: gzipSync(Buffer.concat(track)) };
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
