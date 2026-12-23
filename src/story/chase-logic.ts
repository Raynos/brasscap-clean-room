// The foreman, running for it with the deed. He goes round the ranch's own
// range, so he is never far, and his horse has only so much run in it: on
// foot, or on a bad day, he is still caught.

/** Round the range: Pa's fence, the Sisters, the dry wash, home (June's race, which is known to be open ground). */
export const RUN: readonly (readonly [number, number])[] = [
  [440, 240],
  [441, 268],
  [436, 300],
  [431, 336],
  [416, 326],
  [403, 306],
  [404, 282],
  [413, 262],
  [426, 246],
];
export const FAST = 9.5;
/** After this long the horse is done, and this is all it has left. */
export const BLOWN_AFTER = 60;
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
