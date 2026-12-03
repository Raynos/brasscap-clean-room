// Going round small things: when the drifter (or the horse) walks into
// something narrow (a well, a post, a barrel, a box's corner) the character
// controller stops dead or crawls along its face. A walker would step round
// it. These pick the way round from what the casts found; the casts live in
// player.ts and horse.ts.

/** What a body found looking past one side of what stopped it. */
export interface SideRoom {
  /** Metres clear sideways from where it stands (up to `lateral`). */
  side: number;
  /** Metres clear straight on, from that side-stepped spot (up to `ahead`). */
  ahead: number;
}

export const ROUND = {
  /** How far to the side to look for a way round, and how much of it must be clear. */
  lateral: 0.8,
  sideNeed: 0.65,
  /** How far on, from the side-stepped spot, must be clear for the way round to count. */
  ahead: 1.2,
  aheadNeed: 1.0,
  /** Below this share of the wanted step actually made, the body counts as stopped. */
  stopped: 0.45,
} as const;

/**
 * +1 (toward the perpendicular (-dz, dx) of travel), -1 (the other way),
 * or 0 when neither side is open: a wall, not something to go round.
 * `lean` (-1..1) breaks a tie toward the side chosen a moment ago, so the choice does not flicker.
 */
export function pickSide(left: SideRoom, right: SideRoom, lean = 0): -1 | 0 | 1 {
  const open = (r: SideRoom) => r.side >= ROUND.sideNeed && r.ahead >= ROUND.aheadNeed;
  const l = open(left);
  const r = open(right);
  if (l && !r) return 1;
  if (r && !l) return -1;
  if (!l && !r) return 0;
  if (lean > 0.05) return 1;
  if (lean < -0.05) return -1;
  // both open, square on: the side with more room
  return left.ahead + left.side >= right.ahead + right.side ? 1 : -1;
}

/**
 * The step to take instead: mostly sideways round the obstacle, still a little
 * forward, at the speed that was wanted. (dx, dz) is the unit direction of travel.
 */
export function roundStep(dx: number, dz: number, side: -1 | 1, len: number): { x: number; z: number } {
  const px = -dz * side;
  const pz = dx * side;
  const x = dx * 0.35 + px * 0.94;
  const z = dz * 0.35 + pz * 0.94;
  const l = Math.hypot(x, z) || 1;
  return { x: (x / l) * len, z: (z / l) * len };
}
