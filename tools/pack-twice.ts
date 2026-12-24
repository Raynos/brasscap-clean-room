// The build's half of src/base/unpack.ts: one file in the two packings a browser may ask for.
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

export const gz = (data: Uint8Array): Buffer => gzipSync(data, { level: 9 });
export const br = (data: Uint8Array): Buffer =>
  brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 22, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } });

/** `<name>.gz.bin` and `<name>.br.bin`, with what is in them. */
export const packTwice = (name: string, data: Uint8Array): { fileName: string; source: Buffer }[] => [
  { fileName: `${name}.gz.bin`, source: gz(data) },
  { fileName: `${name}.br.bin`, source: br(data) },
];
