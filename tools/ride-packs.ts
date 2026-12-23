import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { pack, packLength, unpack, type Run } from '../src/world/props/pack-bytes';
import { firstLevel, splitPacks } from '../src/world/props/ride-detail';

export function splitPack(dir: string, name: string) {
  const defs: { pieces: Record<string, { levels: number[][] }> } = JSON.parse(readFileSync(join(dir, '../src/world/props/packs', name + '.json'), 'utf8'));
  const all: Run[] = [], ride: Run[] = [], detail: Run[] = [];
  for (const [piece, def] of Object.entries(defs.pieces)) for (const [l, run] of def.levels.entries()) {
    all.push(run);
    (l < firstLevel(name, piece, def) ? detail : ride).push(run);
  }
  const raw = new Uint8Array(packLength(all));
  unpack(gunzipSync(readFileSync(join(dir, 'packs', name + '.pack'))), all, raw);
  const file = (runs: Run[]) => gzipSync(pack(raw, runs, b => gzipSync(b).length), { level: 9 });
  return { ride: file(ride), detail: file(detail) };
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
