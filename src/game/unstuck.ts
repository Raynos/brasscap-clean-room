// The unstuck facility (docs/SAVES.md): the drifter is never left stuck in the
// world. It keeps the last safe spot (open ground he stood on and walked off:
// what a save writes), sets a loaded save down on open ground, checks every
// spot he is put on (every teleport, the end of every ride), watches every
// frame for the stuck states (unstuck-logic.ts, and never-stuck.ts's
// no-progress watch for the traps no geometric test sees) and pulls him out to
// open ground he can reach (never through a wall, a gate or the mission door),
// and answers the pause menu's Unstuck button: the nearest open ground, or
// pressed again within a few seconds (or with nothing open near), the nearest
// hitching post found.
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { NoProgressWatch } from '../physics/never-stuck';
import { buried, checkSpot, embeddingOf, nearestOpen, OPEN, placeLoaded, reachable, SafeSpot, type GroundProbe, type V3 } from '../physics/open-ground';
import { QUERY_SOLID } from '../physics/physics';
import type { Game, System } from './game';
import { travelSpotAt, wakePost, type TravelSpot } from './rpg/posts';
import { CLIMBABLE } from '../world/bank-ladders';
import { knownShut, ON_FOOT, ON_HORSE, wayOn, type Seen, type Walker } from '../physics/way-on';
import { RiderWatch, StuckWatch, UNSTUCK_AGAIN, type StuckKind } from './unstuck-logic';

/** How often the safe spot is offered and the body tested (seconds). */
const EVERY = 0.2;
/** A second rescue this soon (s) after one does not look nearby again (it may be the same trap): the safe spot, else the post. */
const AGAIN = 3;
/** Carried this recently (s: a lift, a car, a horse, a ladder): the no-progress watch leaves him be. */
const CARRIED = 0.3;
/** Where he stands to take each ladder, foot and head: a deck of the Hanging Houses' cliff walk has no other way off, and is no trap. */
const BY_LADDER = CLIMBABLE.map((l) => [l.bottom, l.top].map(([x, y, z]) => ({ x, y, z })) as [V3, V3]);
const DOWN = new THREE.Vector3(0, -1, 0);
const _o = new THREE.Vector3();

export class Unstuck implements System {
  readonly probe: GroundProbe;
  readonly safe: SafeSpot;
  /** The post spots as the props place them (set by the RPG layer; the bare POI math until then). */
  posts: ((poiId: string) => TravelSpot | null) | null = null;
  private readonly watch = new StuckWatch();
  private readonly rider = new RiderWatch();
  /** Going nowhere while pushed: a trap, not a wall (never-stuck.ts). */
  readonly noProgress = new NoProgressWatch();
  private t = 0;
  /** Game seconds, for AGAIN. */
  private clock = 0;
  private lastRescue = -Infinity;
  private buried = false;
  private footing = true;
  private wasOwned = false;
  private placing = false;
  private lastPress = -Infinity;
  /** What it last did, for tests and bots. */
  last: { kind: StuckKind | 'button' | 'load'; how: string } | null = null;

  constructor(private readonly g: Game) {
    this.probe = { physics: g.physics, heightAt: (x, z) => g.terrain.heightAt(x, z) };
    this.safe = new SafeSpot(this.probe);
    g.player.onPlaced = () => this.placed();
  }

  // ------------------------------------------------------------ posts

  private postSpot(from: V3 | null): TravelSpot {
    const post = wakePost(from, this.g.state.save);
    return this.posts?.(post.id) ?? travelSpotAt(post.id, this.probe.heightAt)!;
  }

  /**
   * The spot a save writes: the last safe spot, else the post he would wake at. Between the two: set down by a
   * teleport and not gone a step since (the line of the bottles, and then a raid), the open ground he stands on, if
   * there is a way off it. The post was 102 m from the farm.
   */
  spotToSave(): [number, number, number] {
    const p = this.g.player.pos;
    const s = this.safe.get() ? null : this.safe.pending();
    return this.safe.toSave(s && wayOn(this.probe, s, ON_FOOT, new Set(), BY_LADDER) ? s : this.postSpot(p));
  }

  // ------------------------------------------------------------ reach

  /** Open ground a body at `from` can reach: no wall, gate or door between, but the solids it stands in. */
  private reachFrom(from: V3): (to: V3) => boolean {
    const ph = this.g.physics;
    const at = { x: from.x, y: from.y, z: from.z };
    const skip = embeddingOf(ph, at.x, at.y, at.z);
    return (to) => reachable(ph, at, to, skip);
  }

  /** The nearest open ground he can reach from `from`, rings from `ring` out. */
  nearest(from: V3, ring = 0): V3 | null {
    return nearestOpen(this.probe, from.x, from.y, from.z, OPEN.reach, ring, this.reachFrom(from));
  }

  /** The same, but only where a body `w` gets well away from: not another spot on the ledge he is shut on. */
  nearestOut(from: V3, ring: number, w: Walker): V3 | null {
    const reach = this.reachFrom(from);
    const shut: Seen = new Set();
    return nearestOpen(this.probe, from.x, from.y, from.z, OPEN.reach, ring, (to) => reach(to) && !knownShut(shut, to) && wayOn(this.probe, to, w, shut, w === ON_FOOT ? BY_LADDER : []));
  }

  // ------------------------------------------------------------ moves

  /**
   * Every spot he is put on goes through open ground (Player.onPlaced: every
   * teleport, and the end of every ride): put in a solid, he goes to the
   * nearest open ground he can reach. A teleport forgets the old safe spot
   * (it may be a world away; `forget`), and this one waits to be walked off.
   */
  placed(forget = true): void {
    if (this.placing) return;
    const pl = this.g.player;
    const p = pl.pos;
    this.watch.reset();
    this.noProgress.reset(p);
    this.buried = false;
    this.footing = true;
    if (forget) this.safe.forget();
    if (![p.x, p.y, p.z].every(Number.isFinite)) return;
    // (the feet themselves, as they are: a settle ray that starts inside a deck sets them 0.25 m into it)
    if (buried(this.g.physics, p.x, p.y, p.z)) {
      const c = checkSpot(this.probe, p.x, p.y, p.z);
      // open ground right over the feet (the deck's top): up onto it; else the nearest he can reach
      const n = c.ok && c.y > p.y && c.y - p.y <= 0.6 ? { x: p.x, y: c.y, z: p.z } : this.nearest(p);
      if (n) {
        this.placing = true;
        pl.placeUnchecked(n.x, n.y + 0.02, n.z);
        this.placing = false;
      }
    }
    this.safe.offer(p.x, p.y, p.z);
  }

  /** Set him down on checked open ground (no settle: that would put him on a roof over it). `trusted`: it is safe now (a loaded save's). */
  private setDown(at: V3, yaw = this.g.player.yaw, trusted = false): void {
    const pl = this.g.player;
    pl.mode = pl.mode === 'dead' ? 'dead' : 'move';
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    pl.teleport(at.x, at.y + 0.02, at.z, yaw, false);
    if (trusted) this.safe.record(at.x, at.y, at.z);
    bus.emit('player:respawned', { pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z } });
  }

  /** To the hitching post he would wake at, as a death wakes him (but alive). */
  toPost(from: V3 | null): void {
    const g = this.g;
    const spot = this.postSpot(from);
    const pl = g.player;
    pl.mode = pl.mode === 'dead' ? 'dead' : 'move';
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    pl.teleport(spot.x, spot.y + 0.5, spot.z, spot.yaw);
    g.cam.director.cutTo(spot.yaw);
    setTimeout(() => g.cam.arrive(pl, spot.yaw, spot.post), 160);
    bus.emit('player:respawned', { pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z } });
  }

  /**
   * Where a loaded save sets him down: `spot` (null when the save's world
   * stamp is not this world's) if it is open ground, else the nearest open
   * ground to it, else the post nearest to `near` (the old spot, as a guide).
   * Called once everything with a solid is built (the lifts, the mission door).
   */
  placeLoaded(spot: readonly [number, number, number] | null, near: readonly [number, number, number] | null): string {
    const p = placeLoaded(this.probe, spot);
    if (p.at) this.setDown(p.at, undefined, p.how === 'saved');
    else this.toPost(near ? { x: near[0], y: near[1], z: near[2] } : null);
    this.last = { kind: 'load', how: p.how };
    return p.how;
  }

  /** A spot to go back to that is still open ground, and not where he is held. */
  private usable(s: V3 | null, from: V3): V3 | null {
    if (!s || Math.hypot(s.x - from.x, s.y - from.y, s.z - from.z) <= 0.3) return null;
    const c = checkSpot(this.probe, s.x, s.y, s.z);
    return c.ok ? { x: s.x, y: c.y, z: s.z } : null;
  }

  /**
   * Out of trouble now: the nearest open ground he can reach (from ring 1 when
   * the spot itself is the trouble), else the last safe spot, else the post.
   * A second rescue within AGAIN seconds skips the nearby look.
   */
  rescue(kind: StuckKind): string {
    const pl = this.g.player;
    const from = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z };
    const again = this.clock - this.lastRescue < AGAIN;
    this.lastRescue = this.clock;
    let how: string;
    if (kind === 'nan') {
      this.toPost(null);
      how = 'post';
    } else if (kind === 'bounds' || kind === 'fallen') {
      const s = this.usable(this.safe.get(), from);
      if (s) this.setDown(s);
      else this.toPost(null);
      how = s ? 'safe' : 'post';
    } else {
      const ring = kind === 'buried' ? 0 : 1;
      const n = again && kind !== 'buried' ? null : (this.nearestOut(from, ring, ON_FOOT) ?? this.nearest(from, ring));
      // (in the air, wedged between faces: the ground he stood on a moment ago)
      const back = kind === 'wedged' || kind === 'crease' ? this.usable(this.safe.pending(), from) : null;
      const s = n ?? back ?? this.usable(this.safe.get(), from);
      if (s) {
        this.setDown(s);
        how = n ? 'nearby' : 'safe';
      } else {
        this.toPost(from);
        how = 'post';
      }
    }
    this.last = { kind, how };
    return how;
  }

  /** The same in the saddle: she goes with him, to ground she can get away from, else to the post. */
  private freeRider(kind: StuckKind | 'button', again = false): string {
    const h = this.g.horse;
    const from = { x: h.pos.x, y: h.pos.y, z: h.pos.z };
    const n = again ? null : this.nearestOut(from, 1, ON_HORSE);
    if (n) h.setDown(n.x, n.y + 0.05, n.z);
    else this.toPost(from);
    this.rider.reset();
    const how = n ? 'nearby' : 'post';
    this.last = { kind, how };
    return how;
  }

  /** The Unstuck button. */
  press(now = performance.now() / 1000): string {
    const again = now - this.lastPress < UNSTUCK_AGAIN;
    this.lastPress = now;
    const pl = this.g.player;
    const from = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z };
    let how: string;
    if (this.g.horse?.mounted) how = this.freeRider('button', again);
    else if (again) {
      this.toPost(from);
      how = 'post';
    } else {
      const n = this.nearestOut(from, 1, ON_FOOT);
      if (n) {
        this.setDown(n);
        how = 'nearby';
      } else {
        this.toPost(from);
        how = 'post';
      }
    }
    this.last = { kind: 'button', how };
    bus.emit('toast', {
      text: how === 'post' ? 'Back at the hitching post.' : 'Pulled free. Unstuck again within a few seconds for the hitching post.',
      kind: 'info',
    });
    return how;
  }

  // ------------------------------------------------------------ the watch

  /** Walkable ground (or a car's floor) under the feet: any of five rays a body's width apart. */
  private hasFooting(): boolean {
    const ph = this.g.physics;
    const p = this.g.player.pos;
    for (const [dx, dz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]] as const) {
      const h = ph.raycast(_o.set(p.x + dx, p.y + 0.5, p.z + dz), DOWN, 0.9, QUERY_SOLID);
      if (h && h.normal.y >= Math.cos((54 * Math.PI) / 180)) return true;
    }
    return false;
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    this.clock += dt;
    const owned = pl.mode === 'dead' || pl.mode === 'ride' || pl.mode === 'leap' || g.state.dead;
    const finite = [pl.pos.x, pl.pos.y, pl.pos.z].every(Number.isFinite);
    // the end of a ride (a horse, a ladder, a zipline, a leap): where it left him goes through open ground
    if (this.wasOwned && !owned && finite) this.placed(false);
    this.wasOwned = owned;
    // (in the saddle: pushed, and she stays where she is, and there is no way on)
    const h = g.horse;
    if (h?.mounted && !g.state.dead) {
      if (this.rider.feed(h.pos.x, h.pos.z, Math.hypot(input.moveX, input.moveY), dt) && !wayOn(this.probe, h.pos, ON_HORSE)) {
        this.freeRider('trapped');
        bus.emit('toast', { text: 'There was no way out of there. You lead her round.', kind: 'info' });
      }
    } else this.rider.reset();
    const carried = pl.sinceCarried < CARRIED || pl.platformVel.lengthSq() > 1e-4;
    // the no-progress watch: on his own feet, nothing carrying him, the stick his own (not an attack's)
    const free = !owned && finite && pl.mode === 'move' && !carried && pl.moveScale > 0.5;
    const fx = Math.sin(g.cam.yaw);
    const fz = Math.cos(g.cam.yaw);
    const mx = input.moveX;
    const my = input.moveY;
    this.noProgress.step(dt, pl.pos, free, fx * my - fz * mx, fz * my + fx * mx, input.pressed('jump'), !pl.grounded && pl.vel.y <= 0);
    this.t += dt;
    if (this.t >= EVERY) {
      this.t = 0;
      if (!owned && finite) {
        this.buried = buried(g.physics, pl.pos.x, pl.pos.y, pl.pos.z);
        this.footing = this.hasFooting();
        // the last safe spot: on foot on the world itself (not a car, a cage, a leap), never in a solid nor going nowhere
        if (pl.grounded && pl.mode === 'move' && !pl.ghost && !carried && !this.buried && !this.noProgress.suspect) this.safe.offer(pl.pos.x, pl.pos.y, pl.pos.z);
      }
    }
    let kind = this.watch.feed(
      {
        x: pl.pos.x,
        y: pl.pos.y,
        z: pl.pos.z,
        vx: pl.vel.x,
        vy: pl.vel.y,
        vz: pl.vel.z,
        owned: owned && finite,
        grounded: pl.grounded || pl.platformVel.lengthSq() > 1e-4,
        footing: this.footing,
        push: Math.min(1, Math.hypot(input.moveX, input.moveY)),
        buried: this.buried,
      },
      dt,
    );
    // pushed and going nowhere, two ways far apart (a wall lets him go back or along it; a trap does not)
    if (!kind && free && this.noProgress.trapped(this.buried)) kind = 'trapped';
    if (kind) {
      this.rescue(kind);
      this.watch.reset();
      this.noProgress.reset(pl.pos);
      this.buried = false;
      this.footing = true;
    }
  }
}
