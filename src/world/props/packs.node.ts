// The packs' shapes from disk, for tests and tools (the browser fetches them: loadPacks).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { PACK_NAMES, giveShapes } from './packs';

const DIR = fileURLToPath(new URL('../../../public/packs/', import.meta.url));

export const packFile = (name: string): string => `${DIR}${name}.pack`;

export function loadPacksFromDisk(): void {
  for (const name of PACK_NAMES) {
    if (!existsSync(packFile(name))) continue;
    const b = gunzipSync(readFileSync(packFile(name)));
    giveShapes(name, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  }
}
