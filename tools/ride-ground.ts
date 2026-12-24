import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { packTwice } from './pack-twice';
import { loadHeightField } from '../src/world/heightfield.node';
import { trackPath } from '../src/world/layout';
import type { Buffers, Chunk } from '../src/world/mesh-pack';
import { packRock } from '../src/world/rock-pack';
import { packSurvey } from '../src/world/survey-pack';
import { groundSizes } from '../src/world/world-files';
import { surveyRail } from '../src/world/rail-survey';
import { GUST, rideMask, ridePath } from '../src/world/ride-path';
import type { TerrainManifest } from '../src/world/terrain';

/** The two fields things are placed by, in two deliveries: src/world/survey-pack.ts. */
function splitFields(dir: string, m: TerrainManifest, mouth: number) {
  const height = Uint8Array.from(readFileSync(join(dir, 'height.bin'))), light = Uint8Array.from(readFileSync(join(dir, 'probe.bin')));
  const { nx, ny, nz, cell, x0, y0, z0 } = m.probe;
  if (height.length !== m.height.nx * m.height.nz * 4 || light.length !== nx * ny * nz * 4) throw Error('Incomplete placement fields');
  const ride = ridePath(mouth);
  // (what the gust lets through, and the probes on either side of it)
  const seen = (i: number) => {
    const [x, y, z] = [x0 + (i % nx) * cell, y0 + (Math.floor(i / nx) % ny) * cell, z0 + Math.floor(i / (nx * ny)) * cell];
    return ride.some((p) => Math.hypot(p[0] - x, p[1] + 5 - y, p[2] - z) < GUST + 2 * cell);
  };
  // (all the way round: the tunnels and the trestles of the whole line are told from the ground beside it)
  const track = trackPath();
  const beside = new Uint8Array(m.height.nx * m.height.nz);
  for (let s = 0; s < track.length; s += 1) {
    const p: [number, number, number] = [0, 0, 0];
    track.at(s, p);
    const [i, j, r] = [(p[0] - m.height.x0) / m.height.cell, (p[2] - m.height.z0) / m.height.cell, 24 / m.height.cell];
    for (let b = Math.max(0, Math.ceil(j - r)); b <= Math.min(m.height.nz - 1, j + r); b++)
      for (let a = Math.max(0, Math.ceil(i - r)); a <= Math.min(m.height.nx - 1, i + r); a++)
        if ((a - i) ** 2 + (b - j) ** 2 < r * r) beside[b * m.height.nx + a] = 1;
  }
  const { survey, exact } = packSurvey(new Float32Array(height.buffer), light, m.height, seen, (i) => !!beside[i]);
  return { survey, exact };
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
  return {
    outset: Buffer.concat([mask, packed(near.filter((_, i) => mask[i]))]),
    along: packed(near.filter((_, i) => !mask[i])),
    land: packed(m.chunks.filter((_, i) => !first.has(i))),
    ...splitFields(dir, m, mouth),
  };
}

export function rideGround(): Plugin {
  let dir: string;
  return {
    name: 'ride-ground', apply: 'build',
    configResolved(config) { dir = join(config.publicDir, 'world'); },
    buildStart() {
      for (const [part, data] of Object.entries(splitOpening(dir) ?? {}))
        for (const file of packTwice(`world/${part}`, data)) this.emitFile({ type: 'asset', ...file });
    },
  };
}
