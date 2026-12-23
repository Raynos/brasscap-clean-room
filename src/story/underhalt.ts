// Coordinates in the rail survey: a along the strip, o out toward the
// platform, y above the rail. The strip curves but the freight deck is flat.
import { Vector3 } from 'three';
import { frame } from '../world/rail-survey';
import type { P3 } from './scene-def';
import { ABOARD } from './sets/marks';

export const STRIP = 775;
export const DECK = 1.15;
export const DIRT = -0.24;
export const RETURN: P3 = [10.6, 7.4, DIRT];

export function station([a, o, y]: P3, out = new Vector3()): Vector3 {
  const f = frame(STRIP + a);
  return out.set(f.x - f.nx * o, f.y + y, f.z - f.nz * o);
}

export const heading = (a: number) => frame(STRIP + a).yaw;

/** One drive, starting against the signal, ending with the coach at
 * the side stairs. The long middle stretch passes behind the cut. */
export function arriving(t: number, start: number, stop: number): number {
  if (t < ABOARD.brake) {
    const s = Math.max(t - ABOARD.wheels, 0);
    return start + 2.4 * (s < 1 ? s * s / 2 : s - 0.5);
  }
  return stop - 4.5 * Math.max(0, (ABOARD.stop - t) / (ABOARD.stop - ABOARD.brake)) ** 2;
}
