// Node-side loader for the baked heightmap in public/world (see tools/bake).
// For tests and scripts only; the runtime gets heights from world/terrain.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeightField, type HeightGrid } from './heightfield';

/** public/world of this checkout. */
export const BAKE_DIR = fileURLToPath(new URL('../../public/world/', import.meta.url));

/** True when `npm run bake` has produced the heightmap. */
export function hasBake(dir = BAKE_DIR): boolean {
  return existsSync(join(dir, 'manifest.json')) && existsSync(join(dir, 'height.bin'));
}

/** Load the baked heightmap, or null when the bake is absent. */
export function loadHeightField(dir = BAKE_DIR): HeightField | null {
  if (!hasBake(dir)) return null;
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { height: HeightGrid };
  const buf = readFileSync(join(dir, 'height.bin'));
  const heights = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  return new HeightField(manifest.height, heights);
}
