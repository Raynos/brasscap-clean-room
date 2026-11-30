// Where something can stand under rock: the floor under a point and the air
// over it, read straight from the density field the bake meshes (so caverns,
// galleries and the Mission's rooms are all in it; props are not). Used by the
// dungeon spawn and pickup tests, and by tools that vet a spot.
import { densityColumn } from './density';

/** How far under the feet the floor may be (metres). */
export const FLOOR_BELOW = 0.6;
/** How far over the given feet the floor may stand (a mob looks for ground from above its feet). */
export const FLOOR_ABOVE = 0.5;
/** Air wanted over the floor (metres). */
export const HEADROOM = 2.2;

const STEP = 0.05;
const N = Math.round((FLOOR_ABOVE + FLOOR_BELOW) / STEP) + 1;
const UP = Math.round(HEADROOM / STEP) + 1;
const col = new Float32Array(Math.max(N, UP, 64));
const mats = new Uint8Array(col.length);

/**
 * The rock surface under (x, z), searching down from `yTop` for `depth`
 * metres; null when there is only air (or the search starts inside rock and
 * stays there).
 */
export function floorUnder(x: number, z: number, yTop: number, depth: number): number | null {
  const n = Math.min(col.length, Math.round(depth / STEP) + 1);
  for (let y0 = yTop; y0 > yTop - depth; y0 -= (n - 1) * STEP) {
    densityColumn(x, z, y0 - (n - 1) * STEP, STEP, n, col, mats);
    // walk down from the top of this window
    for (let i = n - 1; i > 0; i--) {
      if (col[i]! <= 0 && col[i - 1]! > 0) {
        // linear zero crossing between i-1 (rock) and i (air)
        const t = col[i - 1]! / (col[i - 1]! - col[i]!);
        return y0 - (n - 1) * STEP + (i - 1 + t) * STEP;
      }
    }
  }
  return null;
}

/** Air from y up to y + h (sampled every 5 cm)? */
export function clearAbove(x: number, z: number, y: number, h = HEADROOM): boolean {
  const n = Math.round(h / STEP) + 1;
  const out = n <= col.length ? col : new Float32Array(n);
  densityColumn(x, z, y + STEP, STEP, n, out, n <= mats.length ? mats : new Uint8Array(n));
  for (let i = 0; i < n; i++) if (out[i]! > 0) return false;
  return true;
}

/**
 * Why a body with its feet at (x, y, z) would not stand there: no rock
 * within FLOOR_BELOW under it (or the floor is more than FLOOR_ABOVE over it),
 * or less than HEADROOM of air over the floor. Empty when it stands.
 */
export function footingProblems(x: number, y: number, z: number): string[] {
  const f = floorUnder(x, z, y + FLOOR_ABOVE, FLOOR_ABOVE + FLOOR_BELOW);
  if (f === null) {
    const deeper = floorUnder(x, z, y + FLOOR_ABOVE, 40);
    return [deeper === null ? 'no floor under it' : `no floor within ${FLOOR_BELOW} m (floor at ${deeper.toFixed(2)})`];
  }
  if (!clearAbove(x, z, f)) return [`under ${HEADROOM} m of air over the floor at ${f.toFixed(2)}`];
  return [];
}
