// Main Street. Dandy Jim takes the drifter's hat off for the crowd, and there is
// no crowd. He stands in the middle of the street, says it, comes on a few steps
// and fires. The player keeps the reins: the lens goes to the drifter's shoulder,
// Jim beyond, and at the first touch of the stick or the view it is theirs again.
// The hat that flies is the one on their head. It lies by their boot until they
// flick it up, or until it is over.
import * as THREE from 'three';
import { MOODS } from '../../chars/folk/face';
import { B } from '../../chars/skeleton';
import { buildWeapon, type WeaponModel } from '../../chars/weapons';
import type { Shot } from '../../game/director-logic';
import type { Actor } from '../actors';
import { hatTo, loose, untie } from './dollar';
import { feel, handTo, lastWord, pointHeld, setPose } from './pose';
import { SceneSet } from './set';

const ease = THREE.MathUtils.smoothstep;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _way = new THREE.Vector3();
const _c = new THREE.Vector3();

/** Where he waits for somebody to come up the street, and where he goes back to (the porch). */
export const WAITS = { x: 231, z: 80 } as const;
const HOME = { x: 235, z: 77.5 } as const;
/** How near he comes, metres. */
const COMES = 5.2;
/** The arm comes up this long before the shot, and goes down this long after. */
const UP = 1.5;
const DOWN = 2.4;
/** The view keeps to Jim until this long after the shot (with the reins taken; else to the end of it). */
const WATCH = 5.5;
/** Up, and to the drifter's right (of the way to Jim) and on, metres; over once on the way, and the brim lies this high. */
const TOSS = { up: 3.1, right: 0.75, on: 0.25, turn: 3.2, lies: 0.037 } as const;
/** Up again, seconds: the boot under the brim, the flick, in the hand, on the head, the hand down. */
const KICK = { foot: 0.2, flick: 0.32, caught: 0.78, on: 1.18, done: 1.45 } as const;
/** Where it is caught, from the drifter's feet (x to the left). */
const CATCH = [-0.24, 1.22, 0.42] as const;
const NEAR = 1.4;
/** Gone further from him than this they are not turned round to him, metres. */
const HEEDS = 13;
/** The lens at the shoulder: back, to the right and up from the drifter; what it looks at: on toward Jim, to the left, up. */
const SHOULDER = { back: 3.6, right: 1.15, up: 1.75, ahead: 3, left: 0.27, at: 0.42 } as const;

export class HatSet extends SceneSet {
  private jim: Actor | null = null;
  private gun!: WeaponModel;
  private pace = 0;
  /** The scene's second when it was fired; -1 before. */
  private shot = -1;
  /** When the boot went under it; -1 before. */
  private pick = -1;
  private far = false;
  private readonly from = new THREE.Vector3();
  private readonly lies = new THREE.Vector3();
  /** Where it sits, in the head's own space. */
  private readonly sits = new THREE.Vector3(0, 0.12, 0);
  private yaw0 = 0;
  private lands = 0;
  private readonly keep: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  /** Asked of the camera by the same object every frame. */
  private readonly beside: Shot = { rank: 'play', second: this.keep, arm: 3 };
  private readonly eye = { x: 0, y: 0, z: 0 };
  private readonly look = { x: 0, y: 0, z: 0 };
  private readonly view: Shot = { rank: 'play', from: this.eye, subject: this.look, fov: 38, fovTall: 48, blend: 0.9, out: 0.6, yields: true, whole: true };
  private offered = false;
  /** The player has the view again. */
  private taken = false;

  enter(): void {
    const jim = (this.jim = this.st.cast.get('jim') ?? null);
    this.gun = buildWeapon('revolvers');
    this.gun.mesh.visible = false;
    this.after(() => this.gun.mesh.removeFromParent());
    this.after(() => this.g.cam.director.drop('hat'));
    if (jim) this.after(lastWord(jim, () => this.aim(jim)));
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
    if (loose(pl.human)) {
      const b = pl.human.rig.bones[B.hat]!;
      b.parent!.worldToLocal(this.sits.copy(this.from));
      this.after(untie(pl.human));
    }
    g.sound.cue('shot_revolver', muzzle);
    if (this.jim) g.vfx.muzzle(muzzle, _way.copy(this.from).sub(muzzle).normalize(), 1, true, 'revolvers');
    pl.anim.play('flinch');
    // where it comes down: on whatever they stand on, not on a roof or under the boards
    this.toJim();
    this.yaw0 = Math.atan2(_way.x, _way.z);
    const x = this.from.x - _way.z * TOSS.right + _way.x * TOSS.on;
    const z = this.from.z + _way.x * TOSS.right + _way.z * TOSS.on;
    const floor = g.physics.groundY(x, pl.pos.y + 0.8, z, 4);
    this.lies.set(x, (Number.isFinite(floor) ? floor : pl.pos.y) + TOSS.lies, z);
    this.lands = (TOSS.up + Math.sqrt(TOSS.up ** 2 + 19.62 * Math.max(0.1, this.from.y - this.lies.y))) / 9.81;
    return true;
  }

  /** The way from the drifter to Jim, flat, one metre long, in `_way`. */
  private toJim(): number {
    const p = this.g.player;
    if (this.jim) _way.copy(this.jim.root.position).sub(p.pos).setY(0);
    else _way.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    const d = _way.length();
    if (d < 0.05) _way.set(0, 0, 1);
    else _way.divideScalar(d);
    return d;
  }

  override update(t: number, dt: number): void {
    const g = this.g;
    const pl = g.player;
    const fires = this.def.events![0]!.t;
    const told = this.def.lines![2]!.t;
    const moving = pl.speed > 0.4;
    if (this.jim) {
      const d = this.toJim();
      this.stroll(this.jim, d, t < fires - UP && d > COMES, t > told + 0.5, dt);
      this.lens(t, d, moving, dt);
    }
    // the last word is said, or they are walking by it, or it is nearly over: up it comes
    if (this.shot >= 0 && this.pick < 0 && t > this.shot + this.lands + 0.5) {
      const near = Math.hypot(pl.pos.x - this.lies.x, pl.pos.z - this.lies.z) < NEAR;
      if ((near && (moving || t > told + 0.4)) || t > this.def.length - KICK.done - 0.1) {
        // (left up the street, it is in the hand already)
        this.far = !near;
        this.pick = near ? t : t - KICK.caught + 0.3;
      }
    }
    if (this.pick >= 0 && !this.far && !moving && pl.mode === 'move' && t < this.pick + KICK.flick) {
      const want = Math.atan2(this.lies.x - pl.pos.x, this.lies.z - pl.pos.z);
      pl.yaw += Math.atan2(Math.sin(want - pl.yaw), Math.cos(want - pl.yaw)) * (1 - Math.exp(-14 * dt));
    }
  }

  /** Jim: on toward the drifter, then standing, then home, and always turned to where he is going or whom he is telling. */
  private stroll(jim: Actor, d: number, come: boolean, home: boolean, dt: number): void {
    const p = jim.root.position;
    let want = Math.atan2(-_way.x, -_way.z);
    let far = d - COMES;
    if (home) {
      want = Math.atan2(HOME.x - p.x, HOME.z - p.z);
      far = Math.hypot(HOME.x - p.x, HOME.z - p.z);
    }
    const off = Math.atan2(Math.sin(want - jim.root.rotation.y), Math.cos(want - jim.root.rotation.y));
    jim.root.rotation.y += off * (1 - Math.exp(-3.5 * dt));
    const pace = (come || home) && far > 0.1 && Math.abs(off) < 1.2 ? Math.min(1.35, far * 1.6) : 0;
    this.pace += (pace - this.pace) * (1 - Math.exp(-6 * dt));
    // (only when he is to stand: at a high frame rate the first step of a stroll is smaller than this)
    if (pace === 0 && this.pace < 0.03) this.pace = 0;
    p.x += Math.sin(jim.root.rotation.y) * this.pace * dt;
    p.z += Math.cos(jim.root.rotation.y) * this.pace * dt;
    // (nobody walks through him: he steps aside, he is not pushed along)
    if (d < 0.85) {
      const aside = Math.min(0.85 - d, 2.6 * dt);
      p.x += _way.z * aside;
      p.z -= _way.x * aside;
    }
    const y = this.g.physics.groundY(p.x, p.y + 0.6, p.z, 3);
    if (Number.isFinite(y)) p.y = y;
    jim.anim.speed = this.pace;
    feel(jim.human, MOODS.wry!, [0, -0.06]);
  }

  /** The view: at the drifter's shoulder until they want it; then only turned to Jim, by a thumb that is still. */
  private lens(t: number, d: number, moving: boolean, dt: number): void {
    const cam = this.g.cam.director;
    const pl = this.g.player;
    const p = this.jim!.root.position;
    if (moving || pl.mode !== 'move' || d < 2.5 || (this.offered && cam.asked('hat') !== this.view)) this.taken = true;
    if (!this.taken) {
      const S = SHOULDER;
      this.eye.x = pl.pos.x - _way.x * S.back - _way.z * S.right;
      this.eye.y = pl.pos.y + S.up;
      this.eye.z = pl.pos.z - _way.z * S.back + _way.x * S.right;
      this.look.x = pl.pos.x + _way.x * S.ahead + _way.z * S.left;
      this.look.y = pl.pos.y + S.at;
      this.look.z = pl.pos.z + _way.z * S.ahead - _way.x * S.left;
      this.offered = true;
      if (t > this.def.length - 0.7) cam.drop('hat');
      else cam.ask('hat', this.view);
    } else if (!moving && d < HEEDS && (this.shot < 0 || t < this.shot + WATCH) && pl.mode === 'move') {
      // (never while they walk: the way they walk is the way the view looks, and turned to him they went round him in a ring)
      this.keep.x = p.x;
      this.keep.y = p.y;
      this.keep.z = p.z;
      cam.ask('hat', this.beside);
    } else return cam.drop('hat');
    cam.follow('play', Math.atan2(_way.x, _way.z), 2.4, dt, { pitch: -0.05, pitchRate: 1.5, after: 0.35 });
  }

  /** The drifter, after the animator: their own hat, wherever it is. */
  private hat(): void {
    const pl = this.g.player;
    const h = pl.human;
    if (this.shot < 0) return;
    const own = loose(h);
    const world = this.g.gfx.scene;
    if (this.pick >= 0) {
      const u = this.t - this.pick;
      if (u >= KICK.done) return;
      if (pl.speed <= 0.4 && !this.far) {
        const flick = ease(u, KICK.foot, KICK.flick + 0.04);
        setPose(h, { thighR: [-0.34 - 0.5 * flick, 0, 0], shinR: [0.4 - 0.34 * flick, 0, 0], chest: [0.12, 0, 0] }, ease(u, 0.03, KICK.foot) * (1 - ease(u, 0.46, 0.76)));
      }
      h.root.updateWorldMatrix(true, false);
      h.root.localToWorld(_c.set(...CATCH));
      const face = h.root.rotation.y;
      const arm = ease(u, KICK.flick - 0.06, KICK.caught - 0.1) * (1 - ease(u, KICK.on + 0.05, KICK.done));
      const head = h.rig.bones[B.hat]!.parent!;
      head.updateWorldMatrix(true, false);
      if (u < KICK.caught) {
        const k = this.far ? 1 : ease(u, KICK.flick - 0.05, KICK.caught);
        _v.lerpVectors(this.lies, _c, k);
        _v.y += 0.05 * ease(u, 0.08, KICK.foot) * (1 - k) + 1.5 * k * (1 - k);
        if (own) hatTo(h, world, [_v.x, _v.y, _v.z], [Math.PI * 2 * k, face, 0]);
        _v.copy(_c);
      } else {
        const k = ease(u, KICK.caught, KICK.on);
        head.localToWorld(_w.copy(this.sits));
        _v.lerpVectors(_c, _w, k);
        _v.y += 0.3 * k * (1 - k);
        if (own && u < KICK.on) hatTo(h, world, [_v.x, _v.y, _v.z], [-0.5 * Math.sin(Math.PI * k), face, 0]);
      }
      // the hand has the brim, on its own side
      _v.x += -Math.cos(face) * 0.17 + Math.sin(face) * 0.06;
      _v.z += Math.sin(face) * 0.17 + Math.cos(face) * 0.06;
      return handTo(h, 'R', _v, _w.set(-0.8, -0.6, -0.1), arm);
    }
    if (!own) return;
    const s = this.t - this.shot;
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
    return this.yaw0 + TOSS.turn * air;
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
