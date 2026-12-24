// What the build packs twice, the browser unpacks once: as Brotli where it can (a fifth smaller), as gzip everywhere else.
// The files are `<name>.br.bin` and `<name>.gz.bin`: under those names no server packs or labels them a second time.

import { steady } from '../core/steady';

/** Does this browser unpack Brotli itself? */
export const brotli = ((): boolean => {
  try {
    return !!new DecompressionStream('brotli' as CompressionFormat);
  } catch {
    return false;
  }
})();

/** `url` without its ending. A Brotli file that is missing or broken is asked for again as gzip. */
export async function fetchPacked(url: string, br = brotli): Promise<ArrayBuffer> {
  const as = async (end: string, format: string, pauses?: readonly number[]): Promise<ArrayBuffer> => {
    return steady(url + end, (r) => {
      if (!r.body) throw new Error(`${url}${end}: empty`);
      return new Response(r.body.pipeThrough(new DecompressionStream(format as CompressionFormat))).arrayBuffer();
    }, pauses);
  };
  if (br) {
    try {
      return await as('.br.bin', 'brotli', [400]);
    } catch { /* An older deployment, or a proxy that has unpacked it. */ }
  }
  return as('.gz.bin', 'gzip');
}
