// The foreman, running for it with the deed. He goes round the ranch's own
// range, so he is never far, and his horse has only so much run in it: on
// foot, or on a bad day, he is still caught.

/** Round the range: Pa's fence, west of the mound under the Sisters, the dry wash, home. Open, level ground all the way (chase.test.ts). */
export const RUN: readonly (readonly [number, number])[] = [
  [437, 241],
  [436, 257], // between the well and the wagon
  [431.9, 262],
  [431.5, 275], // between the barn's lean-to and the rock
  [430.63, 279.9],
  [431.32, 282],
  [425, 296],
  [430, 316],
  [429, 330],
  [416, 326],
  [406, 308],
  [408, 284],
  [416, 264],
  [423, 254],
  [430, 244],
];
export const FAST = 9.5;
/** After this long the horse is done, and this is all it has left. */
export const BLOWN_AFTER = 28;
export const BLOWN = 2.2;
/** Alongside: this near, this long. */
export const REACH = 5;
export const HOLD = 0.6;

/** How fast he goes: flat out while chased, easing a little when nobody is near (he looks back), then blown. */
export function pace(t: number, gap: number): number {
  const spent = t > BLOWN_AFTER ? Math.max(BLOWN, FAST - (t - BLOWN_AFTER) * 0.8) : FAST;
  return Math.min(spent, gap > 45 ? 6 : FAST);
}

/** A point `s` metres round the run, and the way it goes. */
export function runAt(s: number): { x: number; z: number; yaw: number } {
  const n = RUN.length;
  let left = s;
  for (let k = 0; k < 1000; k++) {
    const a = RUN[k % n]!;
    const b = RUN[(k + 1) % n]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= L) {
      const u = left / L;
      return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    left -= L;
  }
  return { x: RUN[0]![0], z: RUN[0]![1], yaw: 0 };
}

export const LEAD = 24;
/** Where on the run he sets off from: well ahead of wherever the drifter is standing, never under their hand. */
export function startFor(x: number, z: number): number {
  let best = 0;
  let bd = Infinity;
  for (let s = 0; s < 400; s += 2) {
    const p = runAt(s);
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd - 0.01) (bd = d), (best = s);
  }
  let s = best + LEAD;
  while (Math.hypot(runAt(s).x - x, runAt(s).z - z) < LEAD * 0.75 && s < best + 120) s += 2;
  return s;
}
