// The wire ride's rules: the shape of a slung cable, how the grade pulls a
// trolley down it, and how it comes in at the far end. No three.js, no DOM.

export const ZIP = {
  /** Pull of the grade, m/s² per unit of sin(slope). Over true: it should feel like falling. */
  gravity: 26,
  /** Air and bearing drag, 1/m. */
  drag: 0.006,
  /** Speed of the kick off the deck. */
  push: 6.5,
  /** The trolley never crawls: a tailwind holds it to this. */
  min: 6.5,
  max: 21,
  /** Cable to boot soles, hanging off the bar. */
  hang: 2.6,
  /** Cable to the bar the hands hold. */
  bar: 0.55,
  /** The rider takes the bar this far down the wire from its top end, and lets go this far short of the bottom (m). */
  on: 1.4,
  off: 1.6,
  /** Over this far from the end the buffer spring brings her down to `landing` speed (m, m/s). */
  buffer: 14,
  landing: 7,
  /** Jump lets go only if the ground is this near under the boots. */
  letGo: 5,
} as const;

type V = readonly [number, number, number];

export interface Wire {
  top: V;
  bottom: V;
  /** How far the belly hangs under the straight line, m. */
  sag: number;
}

/** Point a fraction t down the wire: the straight line, lowered by 4·sag·t·(1−t). */
export function wirePoint(w: Wire, t: number, out: [number, number, number]): [number, number, number] {
  out[0] = w.top[0] + (w.bottom[0] - w.top[0]) * t;
  out[1] = w.top[1] + (w.bottom[1] - w.top[1]) * t - 4 * w.sag * t * (1 - t);
  out[2] = w.top[2] + (w.bottom[2] - w.top[2]) * t;
  return out;
}

/** Length of the wire, m (near enough: it is close to straight). */
export function wireLength(w: Wire): number {
  let len = 0;
  const a: [number, number, number] = [0, 0, 0];
  const b: [number, number, number] = [0, 0, 0];
  wirePoint(w, 0, a);
  const N = 24;
  for (let i = 1; i <= N; i++) {
    wirePoint(w, i / N, b);
    len += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    a[0] = b[0];
    a[1] = b[1];
    a[2] = b[2];
  }
  return len;
}

/** sin of the downhill grade at t (positive = going down). */
export function wireGrade(w: Wire, t: number): number {
  const flat = Math.hypot(w.bottom[0] - w.top[0], w.bottom[2] - w.top[2]);
  const dy = w.bottom[1] - w.top[1] - 4 * w.sag * (1 - 2 * t);
  return -dy / Math.hypot(flat, dy);
}

/** Trolley speed after dt on a grade, `left` metres short of where the rider lets go. */
export function zipSpeed(v: number, grade: number, left: number, dt: number): number {
  let n = v + (ZIP.gravity * grade - ZIP.drag * v * v) * dt;
  n = Math.min(ZIP.max, Math.max(ZIP.min, n));
  if (left < ZIP.buffer) {
    // the spring: no faster than it can take off by the frame
    const cap = ZIP.landing + (ZIP.max - ZIP.landing) * Math.max(0, left / ZIP.buffer);
    if (n > cap) n = Math.max(cap, v - 30 * dt);
  }
  return n;
}
