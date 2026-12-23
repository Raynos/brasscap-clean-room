import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

/** The KTX2 level table is largest first, but its payload is smallest first.
 * Preserve the table so appending the last range restores the original file. */
export function splitLocks(packed: Uint8Array) {
  const data = gunzipSync(packed);
  const cut = Number(data.readBigUInt64LE(80));
  if (data.readUInt32BE(0) !== 0xab4b5458 || data.readUInt32LE(40) < 2 ||
      cut + Number(data.readBigUInt64LE(88)) !== data.length) throw Error('Unexpected hair mip layout');
  return { ride: gzipSync(data.subarray(0, cut)), detail: gzipSync(data.subarray(cut)) };
}

export function rideLocksAsset(): Plugin {
  let path: string;
  return {
    name: 'ride-locks', apply: 'build',
    configResolved(config) { path = join(config.publicDir, 'people/locks.ktx2'); },
    buildStart() {
      for (const [part, source] of Object.entries(splitLocks(readFileSync(path))))
        this.emitFile({ type: 'asset', fileName: 'people/locks.' + part + '.bin', source });
    },
  };
}
