import { ahead, RUN, startS } from '../story/opening-logic';
import { trackPath } from './layout';
import type { Chunk } from './mesh-pack';

/** Metres travelled, starting with the last coach at the opening mark. */
export const RIDE_METRES = RUN * 10;

/** Ease off only if the next section is late. Brake at up to 2 m/s²
 * (the train allows 2.6), then coast towards the limit without reaching
 * it. At 48 m both curves give 8 m/s and the same deceleration. */
export function rideSpeed(start: number, now: number, length: number) {
  const left = Math.max(0, RIDE_METRES - ahead(start, now, length));
  return left >= 48 ? Math.min(RUN, Math.sqrt(4 * (left - 32))) : 8 * Math.pow(left / 48, 1.5);
}

/** From behind the last coach through the locomotive, including the camera
 * and the ends of the train. Sample on both sides of the loop seam. */
export function ridePath(mouth: number) {
  const path = trackPath();
  const start = startS(mouth, 0, path.length);
  const points: [number, number, number][] = [];
  for (let d = -22; d <= RIDE_METRES + 110; d += 3) {
    const p: [number, number, number] = [0, 0, 0];
    path.at((start + d + path.length) % path.length, p);
    points.push(p);
  }
  return points;
}

export function rideMask(near: Chunk[], mouth: number) {
  const path = ridePath(mouth);
  return Uint8Array.from(near, c => {
    const covers = (x: number, z: number, r: number) =>
      c.min[0] <= x + r && c.max[0] >= x - r && c.min[2] <= z + r && c.max[2] >= z - r;
    // The baked corridor is 40 m wide on each side. Keep its full margin,
    // the spawn before the camera cuts, and the Halt.
    return Number(covers(250, 8, 40) || covers(264, 206, 48) || path.some(([x, , z]) => covers(x, z, 44)));
  });
}
