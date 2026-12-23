// Main Street. Dandy Jim takes the drifter's hat off for the crowd, and there is
// no crowd. The player keeps the reins and the view: while the thumb is still
// the view turns to Jim and stands so that the drifter is not before him, and
// that is all it does. The hat that flies is the one on their head. It lies in
// the street until they come by it, or until it is over.
import * as THREE from 'three';
import { MOODS } from '../../chars/folk/face';
import { B } from '../../chars/skeleton';
import { buildWeapon, type WeaponModel } from '../../chars/weapons';
import type { Shot } from '../../game/director-logic';
import type { Actor } from '../actors';
import { hatTo, loose } from './dollar';
import { feel, handTo, lastWord, pointHeld } from './pose';
import { SceneSet } from './set';

const ease = THREE.MathUtils.smoothstep;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _way = new THREE.Vector3();

/** The arm comes up this long before the shot, and goes down this long after. */
const UP = 1.5;
const DOWN = 2.4;
/** The view keeps to Jim until this long after the shot. */
const WATCH = 5.5;
/** Up, and on along the way of the shot, metres a second; over once on the way, and the brim lies this high. */
const TOSS = { up: 3.3, on: 1.5, turn: 3.2, lies: 0.037 } as const;
/** From the first reach for it to the hand, and on to the head. */
const PICK = { hand: 0.4, on: 0.95 } as const;
const NEAR = 1.4;

export class HatSet extends SceneSet {
  private jim: Actor | null = null;
  private gun!: WeaponModel;
  /** The scene's second when it was fired; -1 before. */
  private shot = -1;
  /** When the hat was reached for; -1 before. */
  private pick = -1;
  private readonly from = new THREE.Vector3();
  private readonly on = new THREE.Vector3();
  private readonly lies = new THREE.Vector3();
  private lands = 0;
  private readonly keep: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  /** Asked of the camera by the same object every frame. */
  private readonly beside: Shot = { rank: 'play', second: this.keep, arm: 3 };

  enter(): void {
    const jim = (this.jim = this.st.cast.get('jim') ?? null);
    this.gun = buildWeapon('revolvers');
    this.gun.mesh.visible = false;
    this.after(() => this.gun.mesh.removeFromParent());
    this.after(() => this.g.cam.director.drop('hat'));
    if (jim) {
      jim.anim.stop('lean');
      this.after(() => jim.anim.play('lean', { exclusive: false }));
      this.after(lastWord(jim, () => this.aim(jim)));
    }
    this.after(lastWord(this.g.player, () => this.hat()));
  }

  override act(event: string): boolean {
    if (event !== 'hat') return false;
    const g = this.g;
    const pl = g.player;
    this.shot = this.t;
    (loose(pl.human) ? pl.human.rig.bones[B.hat]! : pl.human.sockets.head).getWorldPosition(this.from);
    const muzzle = this.gun.mesh.localToWorld(_v.copy(this.gun.tip));
    if (!this.jim) muzzle.copy(pl.pos);
    this.on.copy(this.from).sub(this.jim ? this.jim.root.position : pl.pos).setY(0);
    if (this.on.lengthSq() < 0.01) this.on.set(0, 0, 1);
    this.on.normalize();
    g.sound.cue('shot_revolver', muzzle);
    if (this.jim) g.vfx.muzzle(muzzle, _way.copy(this.from).sub(muzzle).normalize(), 1, true, 'revolvers');
    g.vfx.dust(_w.copy(this.from).setY(this.from.y + 0.12), 1);
    pl.anim.play('flinch');
    // where it comes down: on whatever they stand on, not on a roof or under the boards
    const x = this.from.x + this.on.x * 1.7;
    const z = this.from.z + this.on.z * 1.7;
    const floor = g.physics.groundY(x, pl.pos.y + 0.8, z, 4);
    this.lies.set(x, (Number.isFinite(floor) ? floor : pl.pos.y) + TOSS.lies, z);
    this.lands = (TOSS.up + Math.sqrt(TOSS.up ** 2 + 19.62 * Math.max(0.1, this.from.y - this.lies.y))) / 9.81;
    return true;
  }

  override update(t: number, dt: number): void {
    const g = this.g;
    const pl = g.player;
    const jim = this.jim;
    if (jim) {
      // he turns to whoever he is talking to
      const p = jim.root.position;
      const want = Math.atan2(pl.pos.x - p.x, pl.pos.z - p.z);
      const off = Math.atan2(Math.sin(want - jim.root.rotation.y), Math.cos(want - jim.root.rotation.y));
      jim.root.rotation.y += off * (1 - Math.exp(-3.5 * dt));
      feel(jim.human, MOODS.wry!, [0, -0.06]);
      const watch = this.shot < 0 || t < this.shot + WATCH;
      if (watch && pl.mode === 'move') {
        this.keep.x = p.x;
        this.keep.y = p.y;
        this.keep.z = p.z;
        g.cam.director.ask('hat', this.beside);
        const still = pl.speed < 0.4;
        g.cam.director.follow('play', want + Math.PI, still ? 2.4 : 1.1, dt, { pitch: -0.05, pitchRate: 1.5, after: 0.35 });
      } else g.cam.director.drop('hat');
    }
    // they are by it, or it is nearly over: up it comes
    if (this.shot >= 0 && this.pick < 0 && t > this.shot + this.lands + 0.5) {
      const near = Math.hypot(pl.pos.x - this.lies.x, pl.pos.z - this.lies.z) < NEAR;
      if (near || t > this.def.length - 1.3) {
        this.pick = t;
        pl.anim.play('interact');
      }
    }
  }

  /** The drifter, after the animator: their own hat, wherever it is. */
  private hat(): void {
    const h = this.g.player.human;
    if (this.shot < 0 || !loose(h)) return;
    const world = this.g.gfx.scene;
    const s = this.t - this.shot;
    if (this.pick >= 0) {
      const u = this.t - this.pick;
      if (u >= PICK.on) return;
      const hand = h.sockets.handR;
      hand.getWorldPosition(_v);
      if (u < PICK.hand) {
        // (left out of sight up the street, it is in the hand already)
        const k = this.lies.distanceTo(_v) > 2.6 ? 1 : ease(u, 0.12, PICK.hand);
        _v.lerp(this.lies, 1 - k);
        return hatTo(h, world, [_v.x, _v.y, _v.z], [0, this.yawAt(this.lands), 0]);
      }
      h.sockets.head.getWorldPosition(_w).y += 0.12;
      _v.lerp(_w, ease(u, PICK.hand, PICK.on));
      return hatTo(h, world, [_v.x, _v.y, _v.z], [0, h.root.rotation.y, 0]);
    }
    const air = Math.min(s, this.lands);
    const after = s - air;
    const u = air / this.lands;
    // over once, down on the brim, and a hop
    const tilt = Math.PI * 2 * u + 0.35 * Math.sin(Math.min(1, after / 0.26) * Math.PI);
    const y = Math.max(this.lies.y + 0.2 * Math.abs(Math.sin(tilt)), this.from.y + TOSS.up * air - 4.905 * air * air) + Math.max(0, after * (0.9 - 4.905 * after));
    _v.lerpVectors(this.from, this.lies, u).setY(y);
    hatTo(h, world, [_v.x, _v.y, _v.z], [tilt, this.yawAt(air), 0]);
  }

  private yawAt(air: number): number {
    return Math.atan2(this.on.x, this.on.z) + TOSS.turn * air;
  }

  /** Jim, after the animator: the arm up without hurry, the shot, and down again. */
  private aim(jim: Actor): void {
    const h = jim.human;
    const at = this.def.events![0]!.t;
    const s = this.t - at;
    const up = ease(s, -UP, -UP * 0.45) * (1 - ease(s, DOWN - 0.8, DOWN));
    const gun = this.gun.mesh;
    if (gun.parent !== h.sockets.handR) h.sockets.handR.add(gun);
    gun.visible = up > 0.04;
    if (up <= 0) return;
    const pl = this.g.player;
    const kick = s > 0 ? Math.exp(-s * 7) : 0;
    jim.root.localToWorld(_w.set(-0.2, 1.42, 0.05));
    _way.copy(this.shot < 0 ? pl.pos : this.from);
    if (this.shot < 0) _way.y += 1.85;
    _way.sub(_w).normalize();
    _v.copy(_w).addScaledVector(_way, 0.56 - 0.07 * kick);
    _v.y += 0.12 * kick;
    handTo(h, 'R', _v, _w.set(-0.7, -0.7, 0), up);
    _way.y += 0.55 * kick - 0.9 * (1 - up);
    pointHeld(this.gun, _way);
  }
}
