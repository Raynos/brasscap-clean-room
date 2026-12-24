// The row at the Halt: everybody the mine ever bought, in the book's own order,
// on the platform's edge with the train at their backs. After the last of the
// living it goes on: eleven places left open, a lamp standing at each, and Sato
// at the end of them. The lens walks along it once, at the pace of the names.
import { alongAt, CALLS, COUNT } from '../roll';

/** Metres along the platform (+ the way the train runs) and off the line (- the platform), in the Halt's frame. */
export const ROW = {
  /**
   * The first of them, and metres to the next: the living stand close, three deep, the places of the eleven are a man
   * wide. All of it is between the crates at one end of the platform and the barrow at the other (z 9.4 to -9.4).
   */
  from: 9,
  step: 0.21,
  gap: 0.66,
  /** Those who are read out stand a step nearer than the rest. */
  front: -3.4,
  back: [-2.8, -2.2],
  /** The lens. */
  lens: -5.9,
  high: 1.52,
} as const;

const living = CALLS.filter((c) => !c.who.dead && c.t < COUNT.sam).length;

/** How far along the platform the `i`th called stands (a part of one: between two of them). */
export function placeOf(i: number): number {
  const of = Math.min(i, living);
  return ROW.from - of * ROW.step - Math.max(0, i - living) * ROW.gap - Math.max(0, Math.min(1, i - living + 1)) * 0.5;
}

/** Where Sato stands: past the last of his eleven. */
export const SATO_AT = placeOf(living + 11) - 0.35;

/** The place abreast of a part of a call. (The last of the living is not left while his name is up: it is under the next that the lens goes on, to where there is nobody.) */
function abreast(i: number): number {
  const last = placeOf(living - 1);
  if (i < living - 1) return placeOf(i);
  if (i < living) return last;
  const first = placeOf(living);
  if (i >= living + 1) return placeOf(i);
  const k = i - living;
  return k < 0.5 ? last + (first - last) * k * 2 : first + (placeOf(living + 1) - first) * (k - 0.5) * 2;
}

/** Where the lens is along the platform at `t`: abreast of whoever is up, a little before the name, and never in a hurry. */
export function lensAt(t: number): number {
  let sum = 0;
  let weight = 0;
  for (let k = -6; k <= 6; k++) {
    const w = Math.exp(-(k * k) / 14);
    sum += w * abreast(Math.min(alongAt(t + 0.35 + k * 0.28), living + 11));
    weight += w;
  }
  return sum / weight;
}
