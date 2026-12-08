// The unstuck facility (docs/SAVES.md): the drifter is never left stuck in the
// world. It keeps the last safe spot (open ground only: what a save writes),
// sets a loaded save down on open ground, watches every frame for the stuck
// states (unstuck-logic.ts) and pulls him out, and answers the pause menu's
// Unstuck button: the nearest open ground, or pressed again within a few
// seconds (or with nothing open near), the nearest hitching post found.
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { buried, nearestOpen, placeLoaded, SafeSpot, type GroundProbe, type V3 } from '../physics/open-ground';
import { QUERY_SOLID } from '../physics/physics';
import type { Game, System } from './game';
import { travelSpotAt, wakePost, type TravelSpot } from './rpg/posts';
import { StuckWatch, UNSTUCK_AGAIN, type StuckKind } from './unstuck-logic';

/** How often the safe spot is taken and the body tested (seconds). */
const EVERY = 0.2;
const DOWN = new THREE.Vector3(0, -1, 0);
const _o = new THREE.Vector3();

export class Unstuck implements System {
  readonly probe: GroundProbe;
  readonly safe: SafeSpot;
  /** The post spots as the props place them (set by the RPG layer; the bare POI math until then). */
  posts: ((poiId: string) => TravelSpot | null) | null = null;
  private readonly watch = new StuckWatch();
  private t = 0;
  private buried = false;
  private footing = true;
  private lastPress = -Infinity;
  /** What it last did, for tests and bots. */
  last: { kind: StuckKind | 'button' | 'load'; how: string } | null = null;

  constructor(private readonly g: Game) {
    this.probe = { physics: g.physics, heightAt: (x, z) => g.terrain.heightAt(x, z) };
    this.safe = new SafeSpot(this.probe);
  }

  // ------------------------------------------------------------ posts

  private postSpot(from: V3 | null): TravelSpot {
    const post = wakePost(from, this.g.state.save.discovered);
    return this.posts?.(post.id) ?? travelSpotAt(post.id, this.probe.heightAt)!;
  }

  /** The spot a save writes: the last safe spot, else the post he would wake at. */
  spotToSave(): [number, number, number] {
    const p = this.g.player.pos;
    return this.safe.toSave(this.postSpot(p));
  }

  // ------------------------------------------------------------ moves

  /** Set him down on checked open ground (no settle: that would put him on a roof over it). */
  private setDown(at: V3, yaw = this.g.player.yaw): void {
    const pl = this.g.player;
    pl.mode = pl.mode === 'dead' ? 'dead' : 'move';
    pl.teleport(at.x, at.y + 0.02, at.z, yaw, false);
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    this.safe.record(at.x, at.y, at.z);
    this.watch.reset();
    bus.emit('player:respawned', { pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z } });
  }

  /** To the hitching post he would wake at, as a death wakes him (but alive). */
  toPost(from: V3 | null): void {
    const g = this.g;
    const spot = this.postSpot(from);
    const pl = g.player;
    pl.mode = pl.mode === 'dead' ? 'dead' : 'move';
    pl.teleport(spot.x, spot.y + 0.5, spot.z, spot.yaw);
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    g.cam.yaw = spot.yaw;
    setTimeout(() => g.cam.arrive(pl, spot.yaw, spot.post), 160);
    this.safe.record(pl.pos.x, pl.pos.y, pl.pos.z);
    this.watch.reset();
    bus.emit('player:respawned', { pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z } });
  }

  /**
   * Where a loaded save sets him down: `spot` (null when the save's world
   * stamp is not this world's) if it is open ground, else the nearest open
   * ground to it, else the post nearest to `near` (the old spot, as a guide).
   */
  placeLoaded(spot: readonly [number, number, number] | null, near: readonly [number, number, number] | null): string {
    const p = placeLoaded(this.probe, spot);
    if (p.at) this.setDown(p.at);
    else this.toPost(near ? { x: near[0], y: near[1], z: near[2] } : null);
    this.last = { kind: 'load', how: p.how };
    return p.how;
  }

  /** Out of trouble now: nearest open ground (from ring `from`), else the last safe spot, else the post. */
  rescue(kind: StuckKind): string {
    const pl = this.g.player;
    const { x, y, z } = pl.pos;
    let how: string;
    if (kind === 'nan') {
      this.toPost(null);
      how = 'post';
    } else if (kind === 'bounds' || kind === 'fallen') {
      const s = this.safe.get();
      if (s) this.setDown(s);
      else this.toPost(null);
      how = s ? 'safe' : 'post';
    } else {
      const n = nearestOpen(this.probe, x, y, z, undefined, kind === 'buried' ? 0 : 1);
      const s = n ?? this.safe.get();
      if (s && Math.hypot(s.x - x, s.y - y, s.z - z) > 0.3) {
        this.setDown(s);
        how = n ? 'nearby' : 'safe';
      } else {
        this.toPost({ x, y, z });
        how = 'post';
      }
    }
    this.last = { kind, how };
    return how;
  }

  /** The Unstuck button. */
  press(now = performance.now() / 1000): string {
    const again = now - this.lastPress < UNSTUCK_AGAIN;
    this.lastPress = now;
    const pl = this.g.player;
    let how: string;
    if (again) {
      this.toPost({ x: pl.pos.x, y: pl.pos.y, z: pl.pos.z });
      how = 'post';
    } else {
      const n = nearestOpen(this.probe, pl.pos.x, pl.pos.y, pl.pos.z, undefined, 1);
      if (n) {
        this.setDown(n);
        how = 'nearby';
      } else {
        this.toPost({ x: pl.pos.x, y: pl.pos.y, z: pl.pos.z });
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
    const owned = pl.mode === 'dead' || pl.mode === 'ride' || pl.mode === 'leap' || g.state.dead;
    this.t += dt;
    if (this.t >= EVERY) {
      this.t = 0;
      if (!owned && [pl.pos.x, pl.pos.y, pl.pos.z].every(Number.isFinite)) {
        this.buried = buried(g.physics, pl.pos.x, pl.pos.y, pl.pos.z);
        this.footing = this.hasFooting();
        // the last safe spot: standing still or walking on the world itself, not on a car, not in a leap
        if (pl.grounded && pl.mode === 'move' && !pl.ghost && pl.platformVel.lengthSq() < 1e-4 && !this.buried) this.safe.record(pl.pos.x, pl.pos.y, pl.pos.z);
      }
    }
    const kind = this.watch.feed(
      {
        x: pl.pos.x,
        y: pl.pos.y,
        z: pl.pos.z,
        vx: pl.vel.x,
        vy: pl.vel.y,
        vz: pl.vel.z,
        owned: owned && Number.isFinite(pl.pos.x + pl.pos.y + pl.pos.z),
        grounded: pl.grounded || pl.platformVel.lengthSq() > 1e-4,
        footing: this.footing,
        push: Math.min(1, Math.hypot(input.moveX, input.moveY)),
        buried: this.buried,
      },
      dt,
    );
    if (kind) {
      this.rescue(kind);
      this.buried = false;
      this.footing = true;
    }
  }
}
