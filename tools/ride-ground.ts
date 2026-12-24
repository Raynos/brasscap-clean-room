import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { loadHeightField } from '../src/world/heightfield.node';
import { trackPath } from '../src/world/layout';
import type { Buffers, Chunk } from '../src/world/mesh-pack';
import { packRock } from '../src/world/rock-pack';
import { packSurvey } from '../src/world/survey-pack';
import { groundSizes } from '../src/world/world-files';
import { surveyRail } from '../src/world/rail-survey';
import { rideMask, ridePath } from '../src/world/ride-path';
import type { TerrainManifest } from '../src/world/terrain';

/** The two fields things are placed by, in two deliveries: src/world/survey-pack.ts. */
function splitFields(dir: string, m: TerrainManifest, mouth: number) {
  const height = Uint8Array.from(readFileSync(join(dir, 'height.bin'))), light = Uint8Array.from(readFileSync(join(dir, 'probe.bin')));
  const { nx, ny, nz, cell, x0, z0 } = m.probe;
  if (height.length !== m.height.nx * m.height.nz * 4 || light.length !== nx * ny * nz * 4) throw Error('Incomplete placement fields');
  const path = ridePath(mouth);
  const near = Array.from({ length: nx * nz }, (_, i) =>
    path.some(([u, , v]) => (u - x0 - (i % nx) * cell) ** 2 + (v - z0 - Math.floor(i / nx) * cell) ** 2 <= 90 ** 2));
  const { survey, exact } = packSurvey(new Float32Array(height.buffer), light, m.height, (i) => near[Math.floor(i / (nx * ny)) * nx + (i % nx)]!);
  return { survey: gzipSync(survey, { level: 9 }), exact: gzipSync(exact, { level: 9 }) };
}

/** The finished bake as it travels, chunk by chunk (src/world/rock-pack.ts): never remeshed, and the manifest as it is.
 * `outset`: what a new rider sees through the storm's gust, its first bytes saying which chunks of the corridor those
 * are, in the bake's own order; `along`: the rest of the corridor; `land`: the rest of the country. */
export function splitOpening(dir: string) {
  const m: TerrainManifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  if (!m.stream) return;
  const { spans } = surveyRail(loadHeightField(dir)!);
  const entrance = spans.find((a, i) => a.kind !== 'tunnel' && spans[(i + 1) % spans.length].kind === 'tunnel');
  const mouth = entrance ? entrance.s1 % trackPath().length : 527;
  const buffers: Buffers = {};
  for (const [name, bytes] of Object.entries(groundSizes(m))) if (name.startsWith('terrain.')) {
    buffers[name] = Uint8Array.from(readFileSync(join(dir, name))).buffer;
    if (buffers[name].byteLength !== bytes) throw new Error('Incomplete ' + name);
  }
  const first = new Set(m.stream.first);
  const near = m.chunks.filter((_, i) => first.has(i));
  const mask = rideMask(near, mouth);
  const packed = (chunks: Chunk[]) => packRock(chunks, buffers);
  const zip = (...data: Uint8Array[]) => gzipSync(Buffer.concat(data), { level: 9 });
  return {
    outset: zip(mask, packed(near.filter((_, i) => mask[i]))),
    along: zip(packed(near.filter((_, i) => !mask[i]))),
    land: zip(packed(m.chunks.filter((_, i) => !first.has(i)))),
    ...splitFields(dir, m, mouth),
  };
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
