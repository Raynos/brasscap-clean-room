import { nearestTrackS, trackFrame } from '../../world/rail';
import { PLATFORM } from '../../world/places/halt';
import { LONG_DROP } from '../../world/places/canyon';
import type { Position } from './marker';
import type { Route, Step } from './route';

let walk: Step[] | undefined;

/** Same local frame as the bench and the lamps at Brasscap Halt. Step
 * out from the porch before turning, then cross behind the notice board.
 * The west stair starts in the gap in the rail, not at the corner. */
function litBoards(): Step[] {
  if (walk) return walk;
  const f = trackFrame(nearestTrackS(264,206));
  const deck = f.y + PLATFORM.floor;
  const at = (x: number, z: number, y = deck) =>
    ({x:f.x + x*f.tz + z*f.tx, z:f.z - x*f.tx + z*f.tz, y});
  const {x,z,bottom:y} = LONG_DROP;
  walk = [
    at(-7.08,4.18), at(-4.85,-1.25), at(-4,-6.2), at(-5,-7.66),
    at(-12.9,-7.66), at(-15,-7.2), at(-15.6,-6),
    // The two flights meet. One shared foot avoids pointing a metre
    // back down the steps when the player has already started up.
    {x,y:y-1.8,z:z+5.1}, {x,y,z:z+2.3}, {x,y,z},
  ];
  return walk;
}

const gap = (a: Position, b: Position) => Math.hypot(a.x-b.x,a.z-b.z);

/** Rejoin at the closest stretch. A human can run past a corner between
 * updates. Never send them back to touch a particular plank. Out in the
 * canyon the normal trail search handles the approach instead. */
export function liftWalk(from: Position): (Route & { leg: number }) | undefined {
  const pts = litBoards();
  let closest = 3.5, next = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i-1]!, b = pts[i]!;
    const dx = b.x-a.x, dz = b.z-a.z;
    const t = Math.max(0,Math.min(1,((from.x-a.x)*dx + (from.z-a.z)*dz)/(dx*dx+dz*dz)));
    const d = Math.hypot(from.x-a.x-t*dx,from.z-a.z-t*dz);
    if (d <= closest && Math.abs(from.y-a.y-t*(b.y-a.y)) < 1.8) {
      closest = d;
      next = i;
    }
  }
  if (!next) return;
  while (next < pts.length - 1 && gap(from,pts[next]!) < .95) next++;
  // Once on the lift stairs, the cage is visible straight ahead.
  if (Math.abs(from.x-LONG_DROP.x) < 1.5 && from.z <= LONG_DROP.z+4.8) next = pts.length-1;
  const rest = pts.slice(next);
  let walk = gap(from,rest[0]!);
  for (let i = 1; i < rest.length; i++) walk += gap(rest[i-1]!,rest[i]!);
  return {pts:rest,walk,leg:next};
}
