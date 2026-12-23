import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { DRIFTERS } from '../src/story/drifters';

/** The KTX2 level table is largest first, but its payload is smallest first.
 * Preserve the table so appending the last range restores the original file. */
export function splitLocks(packed: Uint8Array, first = 2) {
  const data = gunzipSync(packed);
  const cut = Number(data.readBigUInt64LE(80 + 24 * (first - 1)));
  if (data.readUInt32BE(0) !== 0xab4b5458 || first < 1 || data.readUInt32LE(40) <= first ||
      Number(data.readBigUInt64LE(80)) + Number(data.readBigUInt64LE(88)) !== data.length) throw Error('Unexpected rider mip layout');
  return { ride: gzipSync(data.subarray(0, cut)), detail: gzipSync(data.subarray(cut)) };
}

export function rideLocksAsset(): Plugin {
  let dir: string;
  return {
    name: 'ride-pictures', apply: 'build',
    configResolved(config) { dir = join(config.publicDir, 'people'); },
    buildStart() {
      const atlases = DRIFTERS.flatMap(({ body }) => [body + '-color', body + '-detail']);
      for (const name of ['locks', ...atlases]) {
        const parts = splitLocks(readFileSync(join(dir, name + '.ktx2')), name === 'locks' ? 2 : 1);
        for (const [part, source] of Object.entries(parts))
          this.emitFile({ type: 'asset', fileName: `people/${name}.${part}.bin`, source });
      }
    },
  };
}
