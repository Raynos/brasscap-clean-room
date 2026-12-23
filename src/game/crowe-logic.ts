// Tinplate Crowe shuts his plate and blows his boiler: the lamps go out, no
// shot is worth much, and he comes at the drifter blind, by his own furnace
// light. What opens him again is one of the timber lamp posts of his own hall,
// if he can be got to run into it. Where they stand, and what counts. Pure.
// (The fight: mobs/brains.ts `croweShut`. The posts: crowe-room.ts.)

export const HALL = { x: 393, z: 422, y: 6, r: 30 };

/** The lamp posts: a ring about the middle of the floor, clear of the doors, the dais and the silver. */
export const POSTS: readonly { x: number; z: number }[] = [0.35, 1.6, 2.86, 4.12, 5.37].map((a) => ({ x: HALL.x + Math.sin(a) * 7.2, z: HALL.z + Math.cos(a) * 7.2 }));

/** What gets through the shut plate from in front. (Wen: "See the pipes on his back? Aim there.") */
export const SHUT = 0.35;
/** Is a blow travelling along (dx, dz) into the back of somebody facing `yaw`? */
export const behind = (dx: number, dz: number, yaw: number): boolean => dx * Math.sin(yaw) + dz * Math.cos(yaw) > 0.35 * (Math.hypot(dx, dz) || 1);
/** This near a post he sets it creaking and shedding dust, m. */
export const CREAKS = 3.6;
/** How long a post coming down on him leaves him open: with more to come, and the last, s. */
export const OPENED = { more: 3.6, last: 5.5 };
/** Posts he must be run into each time he shuts, by the phase he shuts in; and how long before the boiler blows itself out. */
export const NEED: Record<number, number> = { 2: 1, 3: 2 };
// (played: at 24 s a bot with a person's hands stood the whole of it out and nothing came off him)
export const LASTS: Record<number, number> = { 2: 14, 3: 22 };

/** The last of him: the boiler splits and he cannot stop. So many runs, each from where the last one left him, and then he is spent for so long, s. */
export const LAST = { runs: 3, spent: 4.5 } as const;

/** A body of this half width running along (dx, dz) from (x, z): the post it is into now, or -1. */
export function rammed(x: number, z: number, dx: number, dz: number, half: number, posts: readonly { x: number; z: number; down: boolean }[]): number {
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i]!;
    if (p.down) continue;
    const rx = p.x - x;
    const rz = p.z - z;
    const ahead = rx * dx + rz * dz;
    const side = Math.abs(rx * dz - rz * dx);
    if (ahead > -0.2 && ahead < half + 0.75 && side < half + 0.45) return i;
  }
  return -1;
}
