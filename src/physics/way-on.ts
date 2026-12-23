// Is there a way on from here? A spot can be open ground (open-ground.ts) and
// still go nowhere: a ledge with rock over it and a long drop under it, a
// pocket a horse rode down into. This floods out from the spot over ground a
// body can walk, jump up to or drop from, and answers as soon as it has got
// well away. Asked only when somebody is stuck, never every frame.
import * as THREE from 'three';
import { OPEN, type GroundProbe, type V3 } from './open-ground';
import { GROUP, QUERY_WORLD_ONLY, RAPIER } from './physics';

/** What a body can do. */
export interface Walker {
  /** Its own width, metres. */
  radius: number;
  /** Middle of its test ball over the feet: clear of what it steps over. */
  middle: number;
  /** The most it climbs from one cell to the next, jump and all, and the most it may drop. */
  up: number;
  down: number;
}

/** He jumps up 1.4 m; from over 6 m a fall hurts (game.ts, `player:land`). */
export const ON_FOOT: Walker = { radius: 0.3, middle: 1.05, up: 1.4, down: 6 };
/** She goes over or up onto 1.2 m (stride.ts), and will not take a drop of more than 3 (horse-logic.ts `cliff`). */
export const ON_HORSE: Walker = { radius: 0.5, middle: 1.15, up: 1.2, down: 3 };

export const WAY_ON = {
  /** Cells this wide. */
  cell: 0.6,
  /** This far off in a straight line is away (the ledge at 382, 217, 87 is 21 m long, and at 9 its far end was "away"). */
  away: 20,
  /** Never more cells than this: a flat this big is no trap either. */
  most: 900,
} as const;

const DOWN = new THREE.Vector3(0, -1, 0);
const _o = new THREE.Vector3();
const _q = { x: 0, y: 0, z: 0, w: 1 };
/** A fence stops a body too; a car or a lift is not a wall. */
const QUERY_WALLS = (0xffff << 16) | (GROUP.WORLD | GROUP.RAIL);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Where a flood has been: every spot it reached goes nowhere, when it answers no. */
export type Seen = Set<string>;
const key = (i: number, j: number, y: number) => `${i},${j},${Math.round(y)}`;
const cellOf = (v: number) => Math.round(v / WAY_ON.cell);

/** Was this spot in a flood that got nowhere? */
export const knownShut = (seen: Seen, at: V3): boolean => [-1, 0, 1].some((d) => seen.has(key(cellOf(at.x), cellOf(at.z), at.y + d)));

/**
 * Can a body go well away from `from`? `seen` gets every cell it tried, so that spots on the same ledge need no second
 * flood. It goes up and down `ladders` too, by where one stands to take each at its two ends: two decks with a ladder
 * between them and no other way off are as shut as one.
 */
export function wayOn(p: GroundProbe, from: V3, w: Walker, seen: Seen = new Set(), ladders: readonly (readonly [V3, V3])[] = []): boolean {
  const ph = p.physics;
  ph.ensureTerrain(from, WAY_ON.away + 6);
  const ball = new RAPIER.Ball(w.radius);
  const steep = Math.cos((50 * Math.PI) / 180);
  const at = { x: 0, y: 0, z: 0 };
  const dir = { x: 0, y: 0, z: 0 };
  // (`x`, `z` where it stands off the middle of its cell: at the start, and at a ladder's end)
  const queue: { i: number; j: number; y: number; x?: number; z?: number }[] = [{ i: cellOf(from.x), j: cellOf(from.z), y: from.y, x: from.x, z: from.z }];
  seen.add(key(queue[0]!.i, queue[0]!.j, from.y));
  for (let n = 0; n < queue.length; n++) {
    if (n > WAY_ON.most) return true;
    const c = queue[n]!;
    const x = c.x ?? c.i * WAY_ON.cell;
    const z = c.z ?? c.j * WAY_ON.cell;
    for (const [foot, head] of ladders) {
      for (const [here, there] of [[foot, head], [head, foot]] as const) {
        if (Math.abs(here.y - c.y) > 0.8 || Math.hypot(here.x - x, here.z - z) > 1) continue;
        const [i, j] = [cellOf(there.x), cellOf(there.z)];
        if (seen.has(key(i, j, there.y))) continue;
        seen.add(key(i, j, there.y));
        ph.ensureTerrain(there, WAY_ON.away + 6);
        queue.push({ i, j, y: there.y, x: there.x, z: there.z });
      }
    }
    for (const [di, dj] of SIDES) {
      const i = c.i + di;
      const j = c.j + dj;
      const tx = i * WAY_ON.cell;
      const tz = j * WAY_ON.cell;
      // the ground there, from as high as this body gets
      const top = c.y + w.up;
      const hit = ph.raycast(_o.set(tx, top + 0.3, tz), DOWN, w.up + 0.3 + w.down, QUERY_WORLD_ONLY);
      if (!hit || hit.normal.y < steep) continue;
      const gy = hit.point.y;
      if (gy > top || seen.has(key(i, j, gy))) continue;
      // nothing before the body on the way over, at the height of the higher of the two
      const base = Math.max(c.y, gy);
      at.x = x;
      at.z = z;
      const len = Math.hypot(tx - x, tz - z);
      dir.x = (tx - x) / len;
      dir.z = (tz - z) / len;
      const clear = (y: number) => {
        at.y = y;
        return !ph.world.castShape(at, _q, dir, ball, 0, len, true, undefined, QUERY_WALLS);
      };
      // (walked, or jumped: over a fence)
      if (!clear(base + w.middle) && !clear(base + w.up + w.radius + 0.1)) continue;
      // (under water is not a way)
      if (gy < OPEN.minY) continue;
      seen.add(key(i, j, gy));
      if (Math.hypot(tx - from.x, tz - from.z) >= WAY_ON.away) return true;
      queue.push({ i, j, y: gy });
    }
  }
  return false;
}
