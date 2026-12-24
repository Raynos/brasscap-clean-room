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

/** Through the gust a first ride sets out in (game/late-world.ts) nothing is seen further off than this, metres. */
export const GUST = 46;
/** How far from the middle of the line the lens may stand, up on a roof with an arm behind him. */
const LEAN = 5;
/** Between how high over the rails. */
const EYES = [3, 9] as const;

/** Is any of the box within `r` metres of a lens at `p` of the line? */
export function sees([x, y, z]: readonly [number, number, number], c: Pick<Chunk, 'min' | 'max'>, r = GUST + LEAN): boolean {
  const off = (k: number, lo: number, hi: number) => Math.max(c.min[k]! - hi, 0, lo - c.max[k]!);
  return Math.hypot(off(0, x, x), off(1, y + EYES[0], y + EYES[1]), off(2, z, z)) < r;
}

/** Which chunks of the corridor a first ride sets out with: all that can be seen from the train through the gust, from
 * where it starts to where it would wait. The Halt and the trailhead come with the rest, before anybody can be there. */
export function rideMask(near: Chunk[], mouth: number) {
  const path = ridePath(mouth);
  return Uint8Array.from(near, c => Number(path.some((p) => sees(p, c))));
}
