// Open ground: a spot the drifter can stand on and walk away from (docs/SAVES.md).
//
// A save never holds a spot that is not open ground, a loaded spot is checked
// again in the world just built, and the unstuck facility looks for the nearest
// open ground when the drifter is buried or wedged. Open ground is:
//   - finite numbers, inside the world (the baked volume);
//   - walkable ground under the feet within a short drop (a fixed collider, not
//     a train car or a lift, no steeper than the climb limit);
//   - the body clear: no prop solid in its capsule nor in a ball at the feet
//     (feet sunk into a crate's top, chest clear), neither the feet, the knees
//     nor the chest inside the rock (physics/rock.ts: a capsule wholly inside
//     the rock touches nothing Rapier can see), and not inside any other closed
//     mesh (never-stuck.ts insideMesh: ray-crossing parity);
//   - not in a lift shaft (the cage and the landing blocks take turns in it,
//     and where the cage stands is not saved: ride-solids.ts inShaft);
//   - not with the head under the river.
// The body is tested where a capsule would stand: on a slope its feet sit
// above the ground under its axis.
//
// Every spot the drifter is put on goes through here: a load, a save (the last
// safe spot), a rescue's target (which must also be reachable: `reachable`), a
// teleport (travel, a death, a duel's mark), the end of every ride.
import * as THREE from 'three';
import { APRON, RIVER_Y, ZONE } from '../world/layout';
import { inShaft } from '../game/ride-solids';
import { insideMesh, lineClear, overlapsInto } from './never-stuck';
import { GROUP, QUERY_WORLD_ONLY, RAPIER, type Physics } from './physics';

/** Why a spot is not open ground. */
export type NotOpen = 'nan' | 'bounds' | 'no-ground' | 'steep' | 'buried' | 'water' | 'shaft';

export type SpotCheck = { ok: true; y: number } | { ok: false; why: NotOpen };

export interface V3 {
  x: number;
  y: number;
  z: number;
}

/** What the checks read: the physics, and the top of the ground (for the river). */
export interface GroundProbe {
  physics: Physics;
  heightAt(x: number, z: number): number;
}

export const OPEN = {
  /** The baked volume (layout.ts), less a margin. */
  min: -APRON + 1,
  max: ZONE + APRON - 1,
  minY: -2,
  maxY: 600,
  /** Ground is looked for from this far over the feet... */
  over: 0.6,
  /** ...to this far under them. */
  drop: 1.2,
  /** cos of the steepest walkable ground (the controller climbs 54°). */
  walkable: Math.cos((54 * Math.PI) / 180),
  /** A test capsule a little inside the drifter's (r 0.3, half 0.56): touching a wall is not being in it. */
  radius: 0.22,
  half: 0.45,
  centre: 0.95,
  /** Head under water from this depth of water at the feet. */
  deep: 1.3,
  /** The feet ball: this radius, its centre this far over the feet (5 cm inside the drifter's capsule, r 0.3). */
  feetR: 0.2,
  feetUp: 0.25,
  /** The drifter's capsule radius (a slope lifts its feet off the ground under its axis). */
  bodyR: 0.3,
  /** A rescue's target is reached along lines at these heights over the feet (knees, chest)... */
  reachLow: 0.6,
  reachHigh: 1.4,
  /** ...unless it is this close (no wall fits between: the body needs its radius each side). */
  near: 0.9,
  /** How far the nearest-open search goes, and its step. */
  reach: 10,
  ring: 1,
} as const;

const DOWN = new THREE.Vector3(0, -1, 0);
const _o = new THREE.Vector3();
const _q = { x: 0, y: 0, z: 0, w: 1 };
/** The body test meets what a body meets, but not the moving platforms. */
const QUERY_BODY = (0xffff << 16) | (GROUP.WORLD | GROUP.RAIL);
let capsule: RAPIER.Capsule | null = null;

let ball: RAPIER.Ball | null = null;
/** Not the rock (rock.ts reads it) nor the moving platforms: the closed meshes the inside test counts. */
const notRock = (ph: Physics) => (c: RAPIER.Collider) => !ph.terrainHandles.has(c.handle);

/**
 * True when the drifter's body, feet at (x, y, z), is in a solid: feet, knees,
 * chest, or wholly inside a mesh. `feet` false leaves out the feet ball (a spot
 * taken at the ground under the axis, before a slope lifts the feet).
 */
export function buried(ph: Physics, x: number, y: number, z: number, feet = true): boolean {
  if (ph.rock.inside(x, y + 0.1, z) || ph.rock.inside(x, y + 0.4, z) || ph.rock.inside(x, y + 1.3, z)) return true;
  capsule ??= new RAPIER.Capsule(OPEN.half, OPEN.radius);
  let hit = false;
  ph.world.intersectionsWithShape({ x, y: y + OPEN.centre, z }, _q, capsule, () => ((hit = true), false), undefined, QUERY_BODY);
  if (hit || (feet && feetSunk(ph, x, y, z))) return true;
  return insideMesh(RAPIER, ph.world, x, y + 1.0, z, QUERY_BODY, notRock(ph)) !== null;
}

/** The feet ball (OPEN.feetR, OPEN.feetUp over the feet) is in a solid: feet sunk into a crate's top, a step, a ledge. */
export function feetSunk(ph: Physics, x: number, y: number, z: number): boolean {
  ball ??= new RAPIER.Ball(OPEN.feetR);
  let hit = false;
  ph.world.intersectionsWithShape({ x, y: y + OPEN.feetUp, z }, _q, ball, () => ((hit = true), false), undefined, QUERY_BODY);
  return hit;
}

/**
 * The solids a body with feet at (x, y, z) stands in (what buried() sees: the
 * feet ball, the body's test capsule, a closed mesh): a way out of them is not
 * through a wall (`reachable` leaves them out). In the rock: all of it.
 */
export function embeddingOf(ph: Physics, x: number, y: number, z: number): Set<number> {
  const s = new Set<number>();
  overlapsInto(RAPIER, ph.world, x, y + OPEN.feetUp, z, OPEN.feetR, QUERY_BODY, s);
  // (the body test's radius, as buried() sees it: a body touching a wall, or a hair into it, does not stand in it)
  overlapsInto(RAPIER, ph.world, x, y + OPEN.centre - OPEN.half, z, OPEN.radius, QUERY_BODY, s);
  overlapsInto(RAPIER, ph.world, x, y + OPEN.centre + OPEN.half, z, OPEN.radius, QUERY_BODY, s);
  const m = insideMesh(RAPIER, ph.world, x, y + 1.0, z, QUERY_BODY, notRock(ph));
  if (m) s.add(m.handle);
  if (ph.rock.inside(x, y + 0.1, z) || ph.rock.inside(x, y + 0.4, z) || ph.rock.inside(x, y + 1.3, z)) for (const h of ph.terrainHandles) s.add(h);
  return s;
}

/**
 * A body with feet at `from` can get to `to`: nothing solid on the straight
 * lines at the knees and the chest (a wall, a gate, the mission door, a cliff),
 * but the solids it stands in (`skip`, embeddingOf). A spot within OPEN.near is
 * reachable: no wall fits between.
 */
export function reachable(ph: Physics, from: V3, to: V3, skip: ReadonlySet<number>): boolean {
  if (Math.hypot(to.x - from.x, to.z - from.z) <= OPEN.near) return true;
  for (const h of [OPEN.reachLow, OPEN.reachHigh]) {
    if (!lineClear(RAPIER, ph.world, { x: from.x, y: from.y + h, z: from.z }, { x: to.x, y: to.y + h, z: to.z }, QUERY_BODY, skip)) return false;
  }
  return true;
}

/** Is the spot with feet near (x, y, z) open ground? Its ground height when it is. */
export function checkSpot(p: GroundProbe, x: number, y: number, z: number): SpotCheck {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return { ok: false, why: 'nan' };
  if (x < OPEN.min || x > OPEN.max || z < OPEN.min || z > OPEN.max || y < OPEN.minY || y > OPEN.maxY) return { ok: false, why: 'bounds' };
  if (inShaft(x, z, OPEN.radius)) return { ok: false, why: 'shaft' };
  const ph = p.physics;
  ph.ensureTerrain({ x, y, z });
  if (buried(ph, x, y, z, false)) return { ok: false, why: 'buried' };
  const hit = ph.raycast(_o.set(x, y + OPEN.over, z), DOWN, OPEN.over + OPEN.drop, QUERY_WORLD_ONLY);
  if (!hit) return { ok: false, why: 'no-ground' };
  if (hit.normal.y < OPEN.walkable) return { ok: false, why: 'steep' };
  // where the feet stand: a capsule on a slope rests above the ground under its axis
  const gy = hit.point.y + OPEN.bodyR * (1 / Math.max(hit.normal.y, OPEN.walkable) - 1);
  if (buried(ph, x, gy, z)) return { ok: false, why: 'buried' };
  if (gy < RIVER_Y - OPEN.deep && p.heightAt(x, z) < RIVER_Y) return { ok: false, why: 'water' };
  return { ok: true, y: gy };
}

/**
 * The nearest open ground to (x, y, z), out to `reach` metres: rings a metre
 * apart, each column tried at every floor between 6 m over and 10 m under the
 * spot (a gallery under a ledge, a porch over a street). `from`: the first
 * ring (1 when the spot itself is the trouble: wedged, in a crease).
 * `canReach`: a spot it refuses is passed over (a rescue's: not through a wall,
 * a gate or the mission door). Null if none.
 */
export function nearestOpen(
  p: GroundProbe,
  x: number,
  y: number,
  z: number,
  reach: number = OPEN.reach,
  from = 0,
  canReach?: (to: V3) => boolean,
): V3 | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const ph = p.physics;
  ph.ensureTerrain({ x, y, z }, reach + 30);
  let best: V3 | null = null;
  let bestScore = Infinity;
  for (let r = from; r <= reach; r += OPEN.ring) {
    const n = r === 0 ? 1 : Math.max(6, Math.round((2 * Math.PI * r) / OPEN.ring));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const cx = x + Math.sin(a) * r;
      const cz = z + Math.cos(a) * r;
      // every floor down the column, top first
      let from = y + 6;
      for (let f = 0; f < 5; f++) {
        // (not solid: a ray that starts inside a crate goes on to its underside, and on down)
        const hit = ph.raycast(_o.set(cx, from, cz), DOWN, from - (y - 10), QUERY_WORLD_ONLY, undefined, false);
        if (!hit) break;
        const hy = hit.point.y;
        from = hy - 0.05;
        const c = checkSpot(p, cx, hy, cz);
        if (!c.ok) continue;
        const score = r + Math.abs(c.y - y) * 0.5;
        if (score < bestScore && (!canReach || canReach({ x: cx, y: c.y, z: cz }))) {
          bestScore = score;
          best = { x: cx, y: c.y, z: cz };
        }
      }
    }
    // a ring further out can only beat this one on height: one more ring, then stop
    if (best && r + OPEN.ring >= bestScore) break;
  }
  return best;
}

/** Where a loaded save sets the drifter down. */
export type Placement = { at: V3; how: 'saved' | 'nearby' } | { at: null; how: 'post' };

/**
 * A loaded spot (`spot` null when the save's world stamp is not this world's):
 * as saved when it is open ground, else the nearest open ground to it, else
 * nowhere (`at` null: the caller wakes the drifter at a hitching post).
 */
export function placeLoaded(p: GroundProbe, spot: readonly [number, number, number] | null): Placement {
  if (!spot) return { at: null, how: 'post' };
  const [x, y, z] = spot;
  const c = checkSpot(p, x, y, z);
  if (c.ok) return { at: { x, y: c.y, z }, how: 'saved' };
  if (c.why === 'nan' || c.why === 'bounds') return { at: null, how: 'post' };
  const n = nearestOpen(p, x, y, z);
  return n ? { at: n, how: 'nearby' } : { at: null, how: 'post' };
}

/**
 * The last safe spot: only ever open ground the drifter stood on and walked
 * off. A save writes it (never the spot he is in now, which may be a train
 * car's roof, a crease or the rock), and a drifter out of the world or under
 * it goes back to it. A spot he stands on waits (`offer`): it becomes the safe
 * spot once he has walked SAFE_LEAVE m off it, so a trap no check sees (it is
 * never left) is never kept. Every teleport and rescue forgets it.
 */
export const SAFE_LEAVE = 0.5;

export class SafeSpot {
  private readonly at = { x: NaN, y: NaN, z: NaN };
  private has = false;
  private readonly wait = { x: NaN, y: NaN, z: NaN };
  private waiting = false;

  constructor(private readonly p: GroundProbe) {}

  /** Open ground at (x, y, z) (its ground no more than 0.3 m off the feet), or null. */
  private open(x: number, y: number, z: number): V3 | null {
    const c = checkSpot(this.p, x, y, z);
    return c.ok && Math.abs(c.y - y) <= 0.3 ? { x, y: c.y, z } : null;
  }

  /** Keep (x, y, z) now if it is open ground: a spot already known good (a loaded save's, a new game's start). True if kept. */
  record(x: number, y: number, z: number): boolean {
    const o = this.open(x, y, z);
    if (!o) return false;
    Object.assign(this.at, o);
    this.has = true;
    this.waiting = false;
    return true;
  }

  /** He stands at (x, y, z): the spot waiting becomes safe if he has walked off it; this one waits if it is open ground. */
  offer(x: number, y: number, z: number): void {
    const w = this.wait;
    if (this.waiting && Math.hypot(x - w.x, z - w.z) > SAFE_LEAVE) {
      Object.assign(this.at, w);
      this.has = true;
      this.waiting = false;
    }
    const o = this.open(x, y, z);
    if (o) {
      Object.assign(w, o);
      this.waiting = true;
    }
  }

  /** The spot, or null when none has been open yet. */
  get(): V3 | null {
    return this.has ? { ...this.at } : null;
  }

  /** The spot waiting to be walked off, or null. */
  pending(): V3 | null {
    return this.waiting ? { ...this.wait } : null;
  }

  /** Forget both (a teleport, a rescue: the old spot may be a world away, or the trap). */
  forget(): void {
    this.has = false;
    this.waiting = false;
  }

  /** What a save writes: the last safe spot, else `fallback` (the post). Rounded to the centimetre. */
  toSave(fallback: V3): [number, number, number] {
    const s = this.get() ?? fallback;
    return [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)];
  }
}
