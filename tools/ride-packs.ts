import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { detailRuns, splitPacks } from '../src/world/props/ride-detail';

export function splitPack(dir: string, name: string) {
  const defs: { pieces: Record<string, { levels: number[][] }> } = JSON.parse(readFileSync(join(dir, '../src/world/props/packs', name + '.json'), 'utf8'));
  const ride = gunzipSync(readFileSync(join(dir, 'packs', name + '.pack')));
  const details: Buffer[] = [];
  for (const [at, n] of detailRuns(Object.entries(defs.pieces))) {
    if (at < 0 || n <= 0 || at + n > ride.length) throw new Error('Invalid detail offsets in ' + name);
    details.push(Buffer.from(ride.subarray(at, at + n)));
    ride.fill(0, at, at + n);
  }
  return { ride: gzipSync(ride, { level: 9 }), detail: gzipSync(Buffer.concat(details), { level: 9 }) };
}

/** Derive both halves from the shipped pack in the same build. Leave the
 * ordinary pack available for the editor, other tiers and recovery. */
export function ridePacks(): Plugin {
  let dir: string;
  return {
    name: 'ride-packs', apply: 'build',
    configResolved(config) { dir = config.publicDir; },
    buildStart() {
      for (const name of splitPacks) {
        for (const [part, source] of Object.entries(splitPack(dir, name))) {
          this.emitFile({ type: 'asset', fileName: `packs/${name}.${part}.pack`, source });
        }
      }
    },
  };
}
