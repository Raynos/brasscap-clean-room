// Rapier world: baked rock as trimeshes (streamed in around the player),
// static props, moving platforms, a character controller and ray / shape casts.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { tier } from '../base/tier';
import type { TerrainChunk } from '../world/terrain';
import { strikesFence, type Fence } from './fence';
import { RockColumns } from './rock';

export { RAPIER };

/** Collision group bits. */
export const GROUP = {
  WORLD: 0x0001, // terrain + static props
  PLATFORM: 0x0002, // train cars, lifts, carts
  PLAYER: 0x0004,
  SENSOR: 0x0008,
  RAIL: 0x0010, // thin guards (cage bars, chains): stop the body, never the camera or a bullet
  LENS: 0x0020, // what the eye must not go into (a juniper's crown): stops the camera's arm, never a body or a bullet
} as const;

/** membership << 16 | filter */
const groups = (member: number, filter: number) => ((member & 0xffff) << 16) | (filter & 0xffff);
export const GROUPS_WORLD = groups(GROUP.WORLD, 0xffff);
export const GROUPS_PLATFORM = groups(GROUP.PLATFORM, 0xffff);
export const GROUPS_PLAYER = groups(GROUP.PLAYER, GROUP.WORLD | GROUP.PLATFORM | GROUP.RAIL);
export const GROUPS_RAIL = groups(GROUP.RAIL, GROUP.PLAYER);
/** A fence with a fall past it: solid wood to a bullet, a ray and the lens, and a guard to whoever would climb it by walking on. */
export const GROUPS_GUARD_FENCE = groups(GROUP.WORLD | GROUP.RAIL, 0xffff);
/** Query filter: hit the solid world (rock, props, platforms). */
export const QUERY_SOLID = groups(0xffff, GROUP.WORLD | GROUP.PLATFORM);
export const QUERY_WORLD_ONLY = groups(0xffff, GROUP.WORLD);
/**
 * A lens-only collider: it filters nothing out itself, but nothing else's
 * filter takes LENS (the drifter's, a horse's, QUERY_SOLID for bullets and
 * the ground), so only the camera's query meets it.
 */
export const GROUPS_LENS = groups(GROUP.LENS, 0xffff);
/** The camera's arm: the solid world and what the eye must not go into. */
export const QUERY_LENS = groups(0xffff, GROUP.WORLD | GROUP.PLATFORM | GROUP.LENS);
const QUERY_LENS_ONLY = groups(0xffff, GROUP.LENS);

export interface RayHit {
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  collider: RAPIER.Collider;
}

const _ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 } };
const _hit: RayHit = { dist: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), collider: null as unknown as RAPIER.Collider };
const _to = new THREE.Vector3();
const _out = new THREE.Vector3();
const _face = new THREE.Vector3();
const IDENT = { x: 0, y: 0, z: 0, w: 1 };

/** Triangles of far rock made solid in one step, once there is one chunk in it. */
const STEP_TRIS = 3000;

/** A stretch of a piece's triangles, with only the points they have. */
function partOf(c: TerrainChunk, from: number, to: number): [Float32Array, Uint32Array] {
  const of = new Map<number, number>();
  const ends = new Uint32Array(to - from);
  for (let i = from; i < to; i++) {
    const v = c.indices[i]!;
    let n = of.get(v);
    if (n === undefined) of.set(v, (n = of.size));
    ends[i - from] = n;
  }
  const points = new Float32Array(of.size * 3);
  for (const [v, n] of of) for (let k = 0; k < 3; k++) points[n * 3 + k] = c.positions[v * 3 + k]!;
  return [points, ends];
}

export class Physics {
  world!: RAPIER.World;
  private ray!: RAPIER.Ray;
  /** The rock that is solid; on a phone a large piece is so in several parts. */
  private chunkColliders = new Map<TerrainChunk, RAPIER.Collider[]>();
  /** The piece that is being made solid, and how much of its list is. */
  private making: { c: TerrainChunk; cols: RAPIER.Collider[]; at: number } | null = null;
  private chunks: TerrainChunk[] = [];
  private pending: TerrainChunk[] = [];
  /** Arbitrary data attached to colliders (platform owners, surface kinds). */
  readonly userData = new Map<number, unknown>();
  /** Handles of the streamed rock's colliders (the world stamp hashes the baked rock itself instead). */
  readonly terrainHandles = new Set<number>();
  /** Inside the rock or not, from every baked chunk, streamed in or not (rock.ts). */
  rock: RockColumns = new RockColumns([]);

  static async create(): Promise<Physics> {
    await RAPIER.init();
    const p = new Physics();
    p.world = new RAPIER.World({ x: 0, y: -24, z: 0 });
    p.world.timestep = 1 / 60;
    // After each step Rapier 0.21 asks its solver for the handle of every body and collider, twice over,
    // to find those a soft body made or took away. With our 5,000 that was 850 KB thrown away a frame,
    // half of all the game's garbage. There is no soft body here, and what we add and take away ourselves
    // is kept up as it is done (step.test.ts).
    (p.world as unknown as { mapNewSoftBodies(): void }).mapNewSoftBodies = () => {};
    p.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    return p;
  }

  setTerrain(chunks: TerrainChunk[]): void {
    this.chunks = chunks;
    this.rock = new RockColumns(chunks);
  }

  /** Every baked chunk (the world stamp hashes them all, built or not). */
  get terrainChunks(): readonly TerrainChunk[] {
    return this.chunks;
  }

  /**
   * Build the rock within `near` of `pos` now, dropping none (a spot checked
   * away from the drifter: a save's, an unstuck search's). True if any was added.
   */
  ensureTerrain(pos: { x: number; y: number; z: number }, near = 40): boolean {
    let added = false;
    for (const c of this.chunks) {
      if (this.chunkColliders.has(c)) continue;
      const d = Math.hypot(c.center.x - pos.x, c.center.y - pos.y, c.center.z - pos.z) - c.radius;
      if (d < near) {
        this.addChunk(c);
        added = true;
      }
    }
    if (added) this.world.step();
    return added;
  }

  /** Steps to go before the next far piece. */
  private wait = 0;
  private readonly streamed = new THREE.Vector3(Infinity, 0, 0);
  /**
   * Make sure rock near `pos` is solid. `blocking` builds everything within
   * `near` right now (spawn / teleport); otherwise a few chunks per call.
   */
  streamTerrain(pos: THREE.Vector3, blocking = false, near = 70, far = 230): void {
    const drop = far + 60;
    // (nothing left to build, and he has not gone three metres since: nothing to do)
    if (!blocking && !this.pending.length && this.streamed.distanceToSquared(pos) < 9) return;
    // (on a phone the rock that is far off is made solid a piece at a time, and not in every step)
    if (!blocking && this.pending.length && this.wait-- > 0) return;
    this.streamed.copy(pos);
    this.pending.length = 0;
    for (const c of this.chunks) {
      const d = c.center.distanceTo(pos) - c.radius;
      const has = this.chunkColliders.has(c);
      if (!has && d < far) {
        if (blocking && d < near) this.addChunk(c);
        else this.pending.push(c);
      } else if (has && d > drop) {
        this.soften(this.chunkColliders.get(c)!);
        this.chunkColliders.delete(c);
      }
    }
    // (a piece that is begun is finished first, wherever he has gone; if it is out of reach by now it goes)
    if (this.making && !this.pending.includes(this.making.c)) {
      this.soften(this.making.cols);
      this.making = null;
    }
    if (this.pending.length) {
      this.pending.sort((a, b) => a.center.distanceToSquared(pos) - b.center.distanceToSquared(pos));
      // (rock close by first, three at a time; what is far off waits, with so many triangles a step: the
      // largest take 5 ms each, and three of those in one step were a dropped frame)
      const most = Math.min(this.pending.length, blocking ? 6 : tier.rockMost);
      let n = 0;
      if (this.making && !blocking) this.pending.unshift(...this.pending.splice(this.pending.indexOf(this.making.c), 1));
      for (let tris = 0; n < most; n++) {
        const c = this.pending[n]!;
        if (!blocking && c.indices.length / 3 > tier.rockTris) {
          if (!this.addPart(c, tier.rockTris * 3)) break;
          continue;
        }
        if (n && !blocking && tris > STEP_TRIS && c.center.distanceTo(pos) - c.radius > near) break;
        this.addChunk(c);
        tris += c.indices.length / 3;
      }
      this.pending.splice(0, n);
      const next = this.pending[0];
      this.wait = next && next.center.distanceTo(pos) - next.radius > near ? tier.rockWait : 0;
    }
    if (blocking) this.world.step();
  }

  private addChunk(c: TerrainChunk): void {
    // (what is left of one that was begun)
    this.addPart(c, Infinity);
  }

  /** Make the next `most` corners' worth of a piece solid. True when all of it is. */
  private addPart(c: TerrainChunk, most: number): boolean {
    let m = this.making?.c === c ? this.making : null;
    if (!m) {
      m = { c, cols: [], at: 0 };
      if (most < c.indices.length) {
        if (this.making) this.soften(this.making.cols);
        this.making = m;
      }
    }
    const to = Math.min(c.indices.length, m.at + most);
    const whole = m.at === 0 && to === c.indices.length;
    const [points, ends] = whole ? [new Float32Array(c.positions), new Uint32Array(c.indices)] : partOf(c, m.at, to);
    const col = this.world.createCollider(RAPIER.ColliderDesc.trimesh(points, ends).setCollisionGroups(GROUPS_WORLD).setFriction(0.9));
    this.terrainHandles.add(col.handle);
    m.cols.push(col);
    m.at = to;
    if (to < c.indices.length) return false;
    this.chunkColliders.set(c, m.cols);
    if (this.making === m) this.making = null;
    return true;
  }

  private soften(cols: RAPIER.Collider[]): void {
    for (const col of cols) {
      this.terrainHandles.delete(col.handle);
      this.world.removeCollider(col, false);
    }
  }

  // ------------------------------------------------------------ static props

  /** `fence`: the box is a fence's, whole to a body, but a bullet meets only the rails and stakes in it (`shot`). */
  addBox(center: THREE.Vector3, half: THREE.Vector3, quat?: THREE.Quaternion, group = GROUPS_WORLD, fence?: Fence): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setTranslation(center.x, center.y, center.z)
      .setCollisionGroups(group);
    if (quat) desc.setRotation(quat);
    const c = this.world.createCollider(desc);
    if (fence) this.fences.set(c.handle, fence);
    return c;
  }
  /** Take away a static solid one of these put up. */
  drop(collider: unknown): void {
    const c = collider as RAPIER.Collider;
    for (const set of [this.fences, this.thin, this.posts]) set.delete(c.handle);
    this.world.removeCollider(c, false);
  }
  /** The boxes that are fences, and what a bullet meets of each (fence.ts). */
  readonly fences = new Map<number, Fence>();

  /** A convex solid round `points` (x, y, z in turn, metres about `at`, turned by `quat`): a roof to its slopes. */
  addHull(at: THREE.Vector3, points: Float32Array, quat?: THREE.Quaternion, group = GROUPS_WORLD): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.convexHull(points);
    if (!desc) throw new Error('addHull: the points enclose nothing');
    desc.setTranslation(at.x, at.y, at.z).setCollisionGroups(group);
    if (quat) desc.setRotation(quat);
    return this.world.createCollider(desc);
  }

  addCylinder(center: THREE.Vector3, halfHeight: number, radius: number, group = GROUPS_WORLD): RAPIER.Collider {
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(center.x, center.y, center.z).setCollisionGroups(group),
    );
    // a pole, a lamp post or a tower's leg stops the drifter, not the camera behind him
    if (radius <= Physics.THIN_R) this.thin.add(c.handle);
    if (radius <= Physics.POST_R) this.posts.add(c.handle);
    return c;
  }

  addTrimesh(positions: Float32Array, indices: Uint32Array, group = GROUPS_WORLD): RAPIER.Collider {
    return this.world.createCollider(RAPIER.ColliderDesc.trimesh(positions, indices).setCollisionGroups(group));
  }

  /** A kinematic body that carries colliders (train car, lift cage). Move it with setNextKinematic*. */
  addPlatform(): RAPIER.RigidBody {
    return this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  }

  // ------------------------------------------------------------ queries

  /** Nearest solid hit along a ray, or null. The returned object is reused. */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, filter = QUERY_SOLID, exclude?: RAPIER.Collider, solid = true): RayHit | null {
    const r = this.ray;
    r.origin.x = origin.x;
    r.origin.y = origin.y;
    r.origin.z = origin.z;
    r.dir.x = dir.x;
    r.dir.y = dir.y;
    r.dir.z = dir.z;
    const h = this.world.castRayAndGetNormal(r, maxDist, solid, undefined, filter, exclude);
    if (!h) return null;
    _hit.dist = h.timeOfImpact;
    _hit.point.set(origin.x + dir.x * h.timeOfImpact, origin.y + dir.y * h.timeOfImpact, origin.z + dir.z * h.timeOfImpact);
    _hit.normal.set(h.normal.x, h.normal.y, h.normal.z);
    _hit.collider = h.collider;
    return _hit;
  }

  /** What a bullet (or a thrown thing) meets first: as `raycast`, but it goes between a fence's rails and over them. The returned object is reused. */
  shot(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, filter = QUERY_SOLID): RayHit | null {
    const r = this.ray;
    this.flown.clear();
    let wood = -1;
    let of: RAPIER.Collider | null = null;
    for (;;) {
      r.origin.x = origin.x;
      r.origin.y = origin.y;
      r.origin.z = origin.z;
      r.dir.x = dir.x;
      r.dir.y = dir.y;
      r.dir.z = dir.z;
      const h = this.world.castRayAndGetNormal(r, wood < 0 ? maxDist : wood, true, undefined, filter, undefined, undefined, this.flown.size ? this.unflown : undefined);
      if (h) {
        const f = this.fences.get(h.collider.handle);
        if (f) {
          // through its box: on, as far as the wood it strikes in there, if it does
          this.flown.add(h.collider.handle);
          const t = strikesFence(f, origin, dir);
          if (t >= 0 && t <= maxDist && (wood < 0 || t < wood)) {
            wood = t;
            of = h.collider;
            const [ax, , az] = f.a;
            const [bx, , bz] = f.b;
            _hit.normal.set(bz - az, 0, ax - bx).normalize();
            if (_hit.normal.dot(dir) > 0) _hit.normal.negate();
          }
          continue;
        }
        wood = h.timeOfImpact;
        of = h.collider;
        _hit.normal.set(h.normal.x, h.normal.y, h.normal.z);
      }
      if (!of) return null;
      _hit.dist = wood;
      _hit.point.copy(dir).multiplyScalar(wood).add(origin);
      _hit.collider = of;
      return _hit;
    }
  }
  /** Fences the shot under way has gone through. */
  private readonly flown = new Set<number>();
  private readonly unflown = (c: RAPIER.Collider) => !this.flown.has(c.handle);

  /** True if a bullet would get from a to b past everything built and the rock (see `shot`). */
  clearShot(a: THREE.Vector3, b: THREE.Vector3): boolean {
    _to.subVectors(b, a);
    const d = _to.length();
    return d < 1e-3 || !this.shot(a, _to.divideScalar(d), d - 0.05, QUERY_WORLD_ONLY);
  }

  /** Height of the first solid surface below (x, y, z), or -Infinity. */
  groundY(x: number, y: number, z: number, maxDrop = 60): number {
    const r = this.ray;
    r.origin.x = x;
    r.origin.y = y;
    r.origin.z = z;
    r.dir.x = 0;
    r.dir.y = -1;
    r.dir.z = 0;
    const h = this.world.castRay(r, maxDrop, true, undefined, QUERY_SOLID);
    return h ? y - h.timeOfImpact : -Infinity;
  }

  /**
   * Colliders too thin to hold a camera off (a telegraph pole, a lamp post, a
   * tower's leg: any upright post at or under THIN_R): they stop a body and a
   * bullet like anything solid, but a sweep asked to `skipThin` passes through them.
   */
  readonly thin = new Set<number>();
  /** Upright posts at or under this radius are thin. */
  static readonly THIN_R = 0.25;
  /**
   * People's colliders (the townsfolk who stand at their work): they stop a
   * body, but a sweep asked to `skipThin` passes them as it passes a post. A
   * camera held off a passer-by pumped in and out of the drifter's collar;
   * they fade out of the way instead (camera code).
   */
  readonly people = new Set<number>();
  /**
   * Walls nothing draws (the world's edge behind the wire): they stop a body,
   * but a sweep asked to `skipThin` passes them. Backed against one, the
   * drifter had no camera arm at all, up, back or aside, and was not seen.
   */
  readonly veils = new Set<number>();
  /**
   * While set, a sweep asked to `skipThin` stops at the ground and the rock
   * alone: the camera's arm in a fight, where what is built fades instead.
   */
  rockOnly = false;
  /** With `rockOnly`: does the sweep stop at what only the lens meets (a porch's roof) all the same? */
  roofs = false;
  /**
   * A car, a lift, a boat: what carries people. The lens never goes through one as it does through a wall
   * (a caboose is not a wall but a room, and he would be on the far side of all of it); a crate on its deck
   * it does. Asked once of each collider.
   */
  private readonly hull = (c: RAPIER.Collider): boolean => {
    let is = this.hulls.get(c.handle);
    if (is === undefined) {
      const h = (c.collisionGroups() >>> 16) & GROUP.PLATFORM ? c.halfExtents() : null;
      this.hulls.set(c.handle, (is = !!h && Math.max(h.x, h.y, h.z) > 0.9));
    }
    return is;
  };
  private readonly hulls = new Map<number, boolean>();
  private readonly notThin = (c: RAPIER.Collider) => (!this.rockOnly || this.terrainHandles.has(c.handle) || this.hull(c) || (this.roofs && c.collisionGroups() >>> 16 === GROUP.LENS)) && !this.thin.has(c.handle) && !this.around.has(c.handle) && !this.people.has(c.handle) && !this.veils.has(c.handle);
  /** Upright posts at or under POST_R (a thin pole, a cactus trunk, a well's post): see `sphereCastPosts`. */
  readonly posts = new Set<number>();
  static readonly POST_R = 0.6;
  private readonly onlyPosts = (c: RAPIER.Collider) => this.posts.has(c.handle) && !this.people.has(c.handle);
  /** Lens-only colliders the sweep under way starts inside (see `sphereCast`). */
  private readonly around = new Set<number>();

  /**
   * How far the solids of the car he rides stand ahead of the car as it is drawn, and of him: they are set to
   * where it will be next, a frame's travel on. The lens's sweeps go along with them. Without it, at 30 frames
   * a second and 13 m/s, a wall 0.4 m behind his back was on him, and the arm shut into his collar.
   */
  readonly lead = new THREE.Vector3();
  private readonly led = new THREE.Vector3();

  /** Sweep a sphere; returns the distance travelled before touching (maxDist if clear). */
  sphereCast(origin: THREE.Vector3, dir: THREE.Vector3, radius: number, maxDist: number, filter = QUERY_SOLID, skipThin = false): number {
    if (skipThin) origin = this.led.copy(origin).add(this.lead);
    const shape = (this._ball ??= new RAPIER.Ball(radius));
    shape.radius = radius;
    // a lens-only collider the sweep starts in is passed, not stopped at: the drifter
    // standing in a juniper's crown is not seen from inside his own collar
    this.around.clear();
    if (skipThin && filter & GROUP.LENS) this.world.intersectionsWithShape(origin, IDENT, shape, (c) => (this.around.add(c.handle), true), undefined, QUERY_LENS_ONLY);
    const pred = skipThin && (this.rockOnly || this.thin.size || this.around.size || this.people.size || this.veils.size) ? this.notThin : undefined;
    const h = this.world.castShape(origin, IDENT, dir, shape, 0, maxDist, true, undefined, filter, undefined, undefined, pred);
    return h ? h.time_of_impact : maxDist;
  }
  private _ball?: RAPIER.Ball;

  /**
   * Move `at` out of the built solid it is in, or against, to `r` clear of its nearest face, if that is no further than
   * `most`. (Climbing the end of a boxcar his head goes into it: an arm that starts in there has no length at all.)
   */
  clearOf(at: THREE.Vector3, r: number, most: number): void {
    const shape = (this._ball ??= new RAPIER.Ball(r));
    shape.radius = r;
    const p = this.led.copy(at).add(this.lead);
    let out = most;
    _out.set(0, 0, 0);
    this.world.intersectionsWithShape(p, IDENT, shape, (c) => {
      const q = c.projectPoint(p, false);
      if (!q) return true;
      _face.set(q.point.x - p.x, q.point.y - p.y, q.point.z - p.z);
      const d = _face.length();
      if (d < 1e-4) return true;
      const far = q.isInside ? d + r : r - d;
      if (far > 0 && far < out) {
        out = far;
        _out.copy(_face).multiplyScalar(((q.isInside ? 1 : -1) * far) / d);
      }
      return true;
    }, undefined, QUERY_SOLID, undefined, undefined, this.isBuilt);
    at.add(_out);
  }
  private readonly isBuilt = (c: RAPIER.Collider) => !this.terrainHandles.has(c.handle) && !this.thin.has(c.handle) && !this.people.has(c.handle) && !this.veils.has(c.handle);

  /** Is there ground or rock within `r` of a point? */
  rockWithin(at: THREE.Vector3, r: number): boolean {
    const shape = (this._ball ??= new RAPIER.Ball(r));
    shape.radius = r;
    let hit = false;
    this.world.intersectionsWithShape(at, IDENT, shape, () => !(hit = true), undefined, QUERY_SOLID, undefined, undefined, this.isRock);
    return hit;
  }
  private readonly isRock = (c: RAPIER.Collider) => this.terrainHandles.has(c.handle);

  /** Does the ground or rock stand between two points? (What is built is no matter: before the lens it fades.) */
  rockBetween(a: THREE.Vector3, bx: number, by: number, bz: number): boolean {
    const dx = bx - a.x;
    const dy = by - a.y;
    const dz = bz - a.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1e-3) return false;
    const r = this.ray;
    r.origin.x = a.x;
    r.origin.y = a.y;
    r.origin.z = a.z;
    r.dir.x = dx / d;
    r.dir.y = dy / d;
    r.dir.z = dz / d;
    return !!this.world.castRay(r, d, true, undefined, QUERY_SOLID, undefined, undefined, this.isRock);
  }

  /** Sweep a sphere against the upright posts alone (see `posts`; not people); the distance travelled, maxDist if clear. */
  sphereCastPosts(origin: THREE.Vector3, dir: THREE.Vector3, radius: number, maxDist: number): number {
    const shape = (this._ball ??= new RAPIER.Ball(radius));
    shape.radius = radius;
    const h = this.world.castShape(origin, IDENT, dir, shape, 0, maxDist, true, undefined, QUERY_SOLID, undefined, undefined, this.onlyPosts);
    return h ? h.time_of_impact : maxDist;
  }

  /** True if nothing solid lies between a and b. */
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-3) return true;
    const r = this.ray;
    r.origin.x = a.x;
    r.origin.y = a.y;
    r.origin.z = a.z;
    r.dir.x = dx / d;
    r.dir.y = dy / d;
    r.dir.z = dz / d;
    return !this.world.castRay(r, d - 0.05, true, undefined, QUERY_WORLD_ONLY);
  }

  step(): void {
    this.world.step();
  }
}

void _ray;
