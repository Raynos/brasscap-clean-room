// Where no camp may hunt the drifter: Brasscap's streets, always; and while
// the first quest runs, the road from the lift to the sheriff. Pure.
//
// A foe of a camp takes no notice of somebody in either, and one already
// hunting, or shot from there, goes home and mends: the street is no place to
// farm a camp from. What a story,
// a duel or a happening puts there is not a camp's, and is not bound by it.

/** The mesa top the town stands on. The canyon under it is another level. */
export const MESA = { y: 250, level: 30 };
/** The streets, a little inside the 70 m that camps keep clear of (spawn-sites.ts). */
export const STREETS = { x: 228, z: 84, r: 64 };
/** Lift, pier head, the road's bend, the foot of Main Street, the sheriff. */
export const FIRST_WALK: readonly (readonly [number, number])[] = [
  [258, 187],
  [250, 152],
  [236, 140],
  [228, 126],
  [228, 74],
];
/** Metres to either side of it. */
export const WALK_SIDE = 28;

export function onFirstWalk(x: number, z: number): boolean {
  for (let i = 0; i < FIRST_WALK.length - 1; i++) {
    const [ax, az] = FIRST_WALK[i]!;
    const [bx, bz] = FIRST_WALK[i + 1]!;
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < WALK_SIDE) return true;
  }
  return false;
}

/** Is the drifter where no camp may hunt? `first`: the first quest is still running. */
export function inHaven(p: { x: number; y: number; z: number }, first: boolean): boolean {
  if (Math.abs(p.y - MESA.y) > MESA.level) return false;
  return Math.hypot(p.x - STREETS.x, p.z - STREETS.z) < STREETS.r || (first && onFirstWalk(p.x, p.z));
}
