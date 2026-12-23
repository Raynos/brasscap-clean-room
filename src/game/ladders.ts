// Ladders. Walk up to either end and take hold: the stick climbs, holding
// dodge on the way down lets the rails run through your hands, and jump lets
// go. Like the rides, the climber is carried: a scrap of floor is kept under
// the boots so the drifter's own physics has nothing to argue with.
import * as THREE from 'three';
import { plantOnRungs } from '../chars/rungs';
import { bus } from '../core/events';
import { input } from '../input';
import { GROUPS_PLATFORM, RAPIER } from '../physics/physics';
import { along, CLIMBABLE } from '../world/bank-ladders';
import type { Ladder } from '../world/houses';
import type { Game, System } from './game';
import { CLIMB, slideSpeed } from './ladders-logic';

type Phase = 'off' | 'on' | 'mount' | 'leave';

const _t3 = { x: 0, y: 0, z: 0 };
const _v = new THREE.Vector3();

export class Ladders implements System {
  /** The ladder in hand, if any. */
  on: Ladder | null = null;
  phase: Phase = 'off';
  /** Boots' height on the ladder. */
  y = 0;
  private g: Game;
  private floor: RAPIER.Collider;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private t = 0;
  private v = 0;
  private sliding = false;
  private sway = 0;
  private hinted = false;
  private dustT = 0;
  private rung = 0;
  private camYaw = 0;
  private camT = 0;

  constructor(g: Game) {
    this.g = g;
    this.floor = g.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.05, 0.3).setTranslation(0, -400, 0).setCollisionGroups(GROUPS_PLATFORM));
    this.floor.setEnabled(false);
    for (const l of CLIMBABLE) {
      for (const end of ['bottom', 'top'] as const) {
        const p = l[end];
        g.rpg.interact.add({
          id: `ladder:${l.id}:${end}`,
          pos: { x: p[0], y: p[1] + 0.9, z: p[2] },
          radius: 1.5,
          label: end === 'bottom' ? 'Climb up' : 'Climb down',
          icon: end === 'bottom' ? 'climb' : 'interact',
          kind: 'ride',
          priority: 0.85,
          enabled: () => this.phase === 'off' && g.player.mode === 'move' && g.player.grounded && !g.state.dead && Math.abs(g.player.pos.y - p[1]) < 1.4,
          use: () => this.take(l, end === 'top'),
        });
      }
    }
  }

  /** Take hold of a ladder from one of its ends. */
  take(l: Ladder, atTop: boolean): void {
    const pl = this.g.player;
    if (this.phase !== 'off' || pl.mode !== 'move') return;
    this.on = l;
    this.phase = 'mount';
    this.t = 0;
    this.v = 0;
    this.sliding = false;
    this.y = atTop ? l.y1 - 0.25 : l.y0 + 0.2;
    this.from.copy(pl.pos);
    const [x, z] = along(l, this.y);
    this.to.set(x, this.y, z);
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.floor.setEnabled(true);
    // look at the climber from behind and a little to one side, out over the drop
    this.camYaw = l.yaw + 0.45;
    this.camT = 0.6;
    this.g.sound.cue('ladder', pl.pos);
    if (!this.hinted) {
      this.hinted = true;
      bus.emit('toast', { text: 'Stick to climb. Hold dodge to slide down. Jump lets go.', kind: 'info' });
    }
  }

  private spot(l: Ladder): [number, number, number] {
    const [x, z] = along(l, this.y);
    return [x, this.y, z];
  }

  /** Let go where you are (a jump, a death, a fast travel). */
  release(hop: boolean): void {
    const l = this.on;
    const pl = this.g.player;
    this.floor.setEnabled(false);
    this.on = null;
    this.phase = 'off';
    pl.anim.stop('climb');
    if (pl.mode === 'ride') pl.mode = 'move';
    if (hop && l) pl.launch(-Math.sin(l.yaw) * 3.2, 2.4, -Math.cos(l.yaw) * 3.2, 0.3);
  }

  private put(x: number, y: number, z: number, yaw: number): void {
    const pl = this.g.player;
    _t3.x = x;
    _t3.y = y - 0.05;
    _t3.z = z;
    this.floor.setTranslation(_t3);
    pl.carry(x, y, z, 0);
    pl.yaw = yaw;
    pl.vel.set(0, 0, 0);
    pl.impulse.set(0, 0, 0);
    pl.lunge = 0;
    pl.platformVel.set(0, 0, 0);
    pl.human.root.position.copy(pl.pos);
    pl.human.root.rotation.y = pl.yaw;
  }

  pre(dt: number): void {
    const l = this.on;
    if (!l) return;
    const g = this.g;
    const pl = g.player;
    if (g.state.dead || pl.mode !== 'ride') {
      this.release(false);
      return;
    }

    if (this.camT > 0) {
      this.camT -= dt;
      g.cam.director.follow('ride', this.camYaw, 6, dt, { pitch: -0.12, pitchRate: 4, after: 0.2 });
    }

    if (this.phase === 'mount' || this.phase === 'leave') {
      this.t += dt / CLIMB.mount;
      const u = Math.min(1, this.t);
      const e = u * u * (3 - 2 * u);
      _v.lerpVectors(this.from, this.to, e);
      // a little lift through the middle, so stepping off a ladder top clears the edge
      _v.y += Math.sin(u * Math.PI) * (this.phase === 'leave' ? 0.16 : 0.05);
      this.put(_v.x, _v.y, _v.z, l.yaw);
      if (u >= 1) {
        if (this.phase === 'mount') this.phase = 'on';
        else this.release(false);
      }
      return;
    }

    // ---- on the rungs
    const wantSlide = input.down('dodge');
    let vy = 0;
    const wasSliding = this.sliding;
    if (wantSlide && this.y > l.y0 + 0.02) {
      this.v = slideSpeed(this.v, this.y - l.y0, dt);
      vy = -this.v;
      if (!this.sliding) g.sound.cue('creak', pl.pos);
      this.sliding = true;
    } else {
      if (this.sliding && this.v > 4) {
        // caught the rails again
        g.cam.shake(0.1);
      }
      this.sliding = false;
      this.v = 0;
      const my = Math.abs(input.moveY) > 0.25 ? input.moveY : 0;
      vy = my > 0 ? my * CLIMB.up : my * CLIMB.down;
    }
    this.y += vy * dt;

    if (input.pressed('jump')) {
      this.put(...this.spot(l), l.yaw);
      this.release(true);
      return;
    }

    if (this.y <= l.y0 + 0.02) {
      this.y = l.y0;
      if (wasSliding) {
        g.cam.shake(0.22);
        g.vfx.dust(_v.set(l.bottom[0], l.y0 + 0.05, l.bottom[2]), 1.6);
        g.sound.cue('land', pl.pos);
      }
      this.leave(l.bottom);
      return;
    }
    if (this.y >= l.y1 - 0.2 && vy > 0) {
      this.leave(l.top);
      return;
    }

    // a rope ladder swings with the climber on it
    let sx = 0;
    if (l.rope) {
      this.sway += dt * (1.3 + Math.abs(vy) * 0.25);
      const mid = Math.sin(((this.y - l.y0) / (l.y1 - l.y0)) * Math.PI);
      sx = Math.sin(this.sway) * 0.16 * mid;
    }
    const [x, , z] = this.spot(l);
    this.put(x - Math.cos(l.yaw) * sx, this.y, z + Math.sin(l.yaw) * sx, l.yaw);

    // hands smoking on the rails
    if (this.sliding) {
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = 0.07;
        g.vfx.dust(_v.set(x + Math.sin(l.yaw) * 0.3, this.y + 1.5, z + Math.cos(l.yaw) * 0.3), 0.25);
      }
    }
  }

  private leave(to: readonly [number, number, number]): void {
    this.phase = 'leave';
    this.t = 0;
    this.from.copy(this.g.player.pos);
    this.to.set(to[0], to[1], to[2]);
    this.sliding = false;
  }

  /** The ladder as the hands find it: on a leaning one, the piece before him. */
  private upright(l: Ladder): Ladder {
    const [x, z] = along(l, this.y);
    return x === l.x && z === l.z ? l : { ...l, x, z };
  }

  update(_dt: number): void {
    const l = this.on;
    plantOnRungs(this.g.player.human, this.phase === 'on' && l ? this.upright(l) : null, this.y, this.sliding);
    if (!l) return;
    const pl = this.g.player;
    const a = pl.anim;
    a.speed = 0;
    a.grounded = true;
    // hand over hand, by how far the boots have gone; frozen mid-reach when sliding
    const u = this.sliding ? 0.25 : (((this.y - l.y0) / (CLIMB.rung * 2)) % 1 + 1) % 1;
    if (!a.isPlaying('climb')) a.play('climb');
    a.scrub('climb', u);
    // a hand on every rung
    const rung = Math.floor((this.y - l.y0) / CLIMB.rung);
    if (rung !== this.rung && !this.sliding) this.g.sound.cue('ladder', pl.pos, 0.6);
    this.rung = rung;
    a.crouch = this.sliding ? 0.3 : 0;
  }
}
