// One camera, two views. Third person: an orbit boom that never clips rock.
// First person: the drifter's eyes, the moment a gun clears leather. The
// change between them is a single smooth push-in, never a cut.
import * as THREE from 'three';
import { noise2 } from '../core/noise';
import { input } from '../input';
import { QUERY_LENS, QUERY_SOLID, type Physics } from '../physics/physics';
import type { Player } from './player';

const _pivot = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _tp = new THREE.Vector3();
const _fp = new THREE.Vector3();
const _back = new THREE.Vector3();
const _look = new THREE.Vector3();
const _arm = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);

/** The lens's sphere: wider than the near plane's corners, so a wall it touches is never cut open. */
const ARM_R = 0.24;
/** Kept between the sphere and what it touched. */
const ARM_SKIN = 0.03;
/** The arm starts in the middle of the drifter's capsule (player.ts: RADIUS + HALF), which is always clear. */
const ARM_FROM = 0.86;
/** A straight arm shorter than this tries craning up over the hat. */
const CRANE_AT = 1.6;
/** The shortest arm a crown of leaves (a lens-only collider) may pull the eye in to, in metres. */
const LENS_MIN = 1.3;
/** Crane angles tried, radians up from the straight arm. */
const CRANES = [0.45, 0.8, 1.15];

/** The arm's direction: straight back from the look (`dir`), raised `a` radians toward the sky on the same heading. */
export function craneArm(out: THREE.Vector3, dir: THREE.Vector3, a: number): THREE.Vector3 {
  const hx = -dir.x;
  const hz = -dir.z;
  const hl = Math.hypot(hx, hz) || 1;
  const el = Math.min(1.35, Math.asin(THREE.MathUtils.clamp(-dir.y, -1, 1)) + a);
  const c = Math.cos(el);
  return out.set((hx / hl) * c, Math.sin(el), (hz / hl) * c);
}

export class CameraRig {
  /** Heading: forward = (sin yaw, ., cos yaw). Turning right lowers yaw. */
  yaw = 0;
  /** + looks up. */
  pitch = -0.1;
  /** 0 = third person, 1 = first person (eased). */
  fp = 0;
  fpTarget = 0;
  /** 0..1 aim-down-sights zoom (eased). */
  ads = 0;
  adsTarget = 0;
  /** FOV multiplier at full ADS (per weapon). */
  adsZoom = 0.78;
  /** Boom length, metres. */
  boom = 4.3;
  /** Extra height of the look-at point (driving the locomotive looks over the cab roof). */
  pivotUp = 0;
  /** The fight camera's own share of the boom and the lift, on top of whoever owns the two above. */
  boomAdd = 0;
  pivotAdd = 0;
  private pivotUpNow = 0;
  private curBoom = 4.3;
  /** How far the arm is craned up over the hat (radians, eased): a wall close behind. */
  crane = 0;
  /** How far behind the drifter the camera actually is right now (walls shorten it). */
  get boomNow(): number {
    return this.curBoom;
  }
  /**
   * The yaw nearest `yaw` from which there is room behind someone standing at
   * this spot: an arrival (a ride in, a waking at a post) must not open with the
   * camera pressed into a fence or a neighbour and the drifter out of the picture.
   * (Ask once the place's colliders are in: a frame or two after arriving.)
   */
  /** Settle an arrival: the camera where there is room, and the drifter's back to it if that is far off the way they faced. */
  arrive(player: { pos: THREE.Vector3; yaw: number }, yaw: number, avoid?: { x: number; z: number }): void {
    const a = this.clearYaw(player.pos.x, player.pos.y, player.pos.z, yaw, avoid);
    this.yaw = a;
    if (Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))) > 1) player.yaw = a;
  }

  clearYaw(x: number, y: number, z: number, yaw: number, avoid?: { x: number; z: number }): number {
    let best = yaw;
    let room = -1;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
      const a = yaw + off;
      _tp.set(x, y + 1.7, z);
      _back.set(-Math.sin(a), 0.12, -Math.cos(a)).normalize();
      let free = this.physics.sphereCast(_tp, _back, 0.24, 4.8, QUERY_SOLID, true);
      // (and nothing at the hip between them: a hitching rail across the bottom of the picture)
      _tp.set(x, y + 0.95, z);
      _back.set(-Math.sin(a), 0, -Math.cos(a));
      if (this.physics.sphereCast(_tp, _back, 0.12, 3, QUERY_SOLID, true) < 2.9) free = Math.min(free, 3);
      if (avoid) {
        // (nor the post they arrived at, which has no collider: how near the line back to the camera passes it)
        const ax = avoid.x - x;
        const az = avoid.z - z;
        const along = Math.max(0, Math.min(4.6, ax * _back.x + az * _back.z));
        if (Math.hypot(ax - _back.x * along, az - _back.z * along) < 1.1) free = Math.min(free, 3.4);
      }
      // (and something to see past them: not a rock face at arm's length)
      _tp.set(x, y + 1.9, z);
      _back.set(Math.sin(a), 0.05, Math.cos(a)).normalize();
      const ahead = this.physics.sphereCast(_tp, _back, 0.3, 14, QUERY_SOLID, true);
      if (free >= 4.2 && ahead >= 6) return a;
      const score = Math.min(free, 4.2) * 2 + ahead * 0.5;
      if (score > room) {
        room = score;
        best = a;
      }
    }
    return best;
  }

  /** 0..1, decays; shakes the view by trauma squared. */
  trauma = 0;
  /** Recoil: offsets that spring back to zero. */
  kickPitch = 0;
  kickYaw = 0;
  private kickPV = 0;
  private kickYV = 0;
  /** FOV punch (degrees), decays. */
  fovPunch = 0;
  /** Vertical dip from landings (metres), springs back. */
  dip = 0;
  private dipV = 0;
  /** Scripted override: while set, the rig looks from `from` at `at`. */
  /** A scripted shot. It ends on a cut, unless it asks to be eased out of (`out`, a rate like `blend`). */
  cine: { from: THREE.Vector3; at: THREE.Vector3; fov: number; blend: number; out?: number } | null = null;
  private cineLast: CameraRig['cine'] = null;
  private cineW = 0;
  private time = 0;
  private eyeY = 1.66;
  readonly forward = new THREE.Vector3(0, 0, 1);

  constructor(
    private camera: THREE.PerspectiveCamera,
    private physics: Physics,
  ) {}

  /** Vertical FOV that keeps both portrait phones and wide desktops comfortable. */
  baseFov(): number {
    const a = this.camera.aspect;
    const t = THREE.MathUtils.clamp((a - 0.6) / (1.7 - 0.6), 0, 1);
    return THREE.MathUtils.lerp(76, 56, t);
  }

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Gun kick: pitch up and a little sideways, in radians. */
  kick(pitch: number, yaw = 0): void {
    this.kickPV += pitch * 38;
    this.kickYV += yaw * 38;
  }

  land(impact: number): void {
    this.dipV -= Math.min(4.2, impact * 0.2);
    if (impact > 9) this.shake(Math.min(0.5, (impact - 9) * 0.03));
  }

  /** Read the look input. Call before the player moves so the stick is relative to this frame's heading. */
  look(dt: number): void {
    const sens = 1 - this.ads * 0.42;
    this.yaw -= input.lookX * sens;
    this.pitch += input.lookY * sens;
    const lim = this.fp > 0.5 ? 1.48 : 1.25;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -lim, this.fp > 0.5 ? 1.48 : 1.1);
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    else if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
    void dt;
  }

  /** Place the camera. Call after the player and platforms have moved. */
  update(dt: number, player: Player): void {
    this.time += dt;
    const cam = this.camera;
    // eases
    const kf = 1 - Math.exp(-dt * 9);
    this.fp += (this.fpTarget - this.fp) * kf;
    if (Math.abs(this.fpTarget - this.fp) < 0.002) this.fp = this.fpTarget;
    this.ads += (this.adsTarget - this.ads) * (1 - Math.exp(-dt * 14));
    // springs
    this.kickPV += (-this.kickPitch * 170 - this.kickPV * 19) * dt;
    this.kickPitch += this.kickPV * dt;
    this.kickYV += (-this.kickYaw * 170 - this.kickYV * 19) * dt;
    this.kickYaw += this.kickYV * dt;
    this.dipV += (-this.dip * 120 - this.dipV * 15) * dt;
    this.dip += this.dipV * dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.fovPunch *= Math.exp(-dt * 7);

    const yaw = this.yaw + this.kickYaw;
    const pitch = THREE.MathUtils.clamp(this.pitch + this.kickPitch, -1.5, 1.5);
    const cp = Math.cos(pitch);
    _dir.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    _right.set(-Math.cos(yaw), 0, Math.sin(yaw));
    this.forward.copy(_dir);

    const h = player.human.root.scale.y;
    const portrait = cam.aspect < 1;
    // ---- third person boom: a spring arm. Every leg from the drifter's chest to the lens is
    // swept with the lens's own sphere, so the eye is never inside or behind anything solid.
    const shoulder = portrait ? 0.2 : 0.42;
    this.pivotUpNow += (this.pivotUp + this.pivotAdd - this.pivotUpNow) * (1 - Math.exp(-dt * 4));
    const head = 1.5 * h + this.dip * 0.5;
    // up from the middle of the capsule (always clear) to the head: a beam or a low roof stops it
    _arm.set(player.pos.x, player.pos.y + ARM_FROM, player.pos.z);
    const rise = Math.max(0, head - ARM_FROM);
    const upFree = rise > 0 ? this.physics.sphereCast(_arm, _UP, ARM_R, rise, QUERY_SOLID, true) : 0;
    // (a lifted look point, as over the locomotive's cab, is placed, not swept)
    _pivot.set(player.pos.x, player.pos.y + ARM_FROM + Math.min(rise, Math.max(0, upFree - ARM_SKIN)) + this.pivotUpNow, player.pos.z);
    // looking down pulls the pivot back so the body doesn't fill a tall screen
    const want = (this.boom + this.boomAdd) * (portrait ? 1.08 : 1) * (1 + Math.max(0, pitch) * 0.25);
    // over the shoulder, then a hand up: each only as far as there is room
    const side = this.physics.sphereCast(_pivot, _right, ARM_R, shoulder, QUERY_SOLID, true);
    _tp.copy(_pivot).addScaledVector(_right, Math.max(0, Math.min(shoulder, side - ARM_SKIN)));
    const lift = this.physics.sphereCast(_tp, _UP, ARM_R, 0.22, QUERY_SOLID, true);
    _tp.y += Math.max(0, Math.min(0.22, lift - ARM_SKIN));
    // the arm back. Shut in by a wall, it cranes up over the hat rather than into it.
    _back.copy(_dir).multiplyScalar(-1);
    const straight = this.physics.sphereCast(_tp, _back, ARM_R, want, QUERY_SOLID, true);
    let craneWant = 0;
    if (straight < CRANE_AT) {
      let best = Math.min(straight, want);
      for (const a of CRANES) {
        craneArm(_back, _dir, a);
        const f = Math.min(want, this.physics.sphereCast(_tp, _back, ARM_R, want, QUERY_SOLID, true));
        // a steeper arm must buy real room to be worth the climb
        if (f > best + 0.35) {
          best = f;
          craneWant = a;
        }
      }
    }
    this.crane += (craneWant - this.crane) * (1 - Math.exp(-dt * (craneWant > this.crane ? 6 : 2.5)));
    if (this.crane < 0.002) this.crane = 0;
    craneArm(_back, _dir, this.crane);
    let free = Math.max(0, this.physics.sphereCast(_tp, _back, ARM_R, want, QUERY_SOLID, true) - ARM_SKIN);
    // leaves (a juniper's crown) hold the eye off too, but never nearer than LENS_MIN: with a
    // crown at his back the eye waits in its outer sprays, not in his head nor behind the whole tree
    const leaf = this.physics.sphereCast(_tp, _back, ARM_R, free + ARM_SKIN, QUERY_LENS, true) - ARM_SKIN;
    if (leaf < free) free = Math.max(leaf, Math.min(LENS_MIN, free));
    const target = Math.min(want, free);
    // pull in quickly, ease back out slowly; never past what the sweep found clear
    if (target < this.curBoom) this.curBoom += (target - this.curBoom) * (1 - Math.exp(-dt * 18));
    else this.curBoom += (target - this.curBoom) * (1 - Math.exp(-dt * 3.5));
    if (this.curBoom > free) this.curBoom = free;
    _tp.addScaledVector(_back, this.curBoom);

    // ---- first person eyes
    this.eyeY += ((player.mode === 'roll' ? 1.0 : 1.66) - this.eyeY) * (1 - Math.exp(-dt * 12));
    _fp.set(player.pos.x, player.pos.y + this.eyeY * h + this.dip, player.pos.z);
    _fp.x += Math.sin(player.yaw) * 0.06;
    _fp.z += Math.cos(player.yaw) * 0.06;

    const e = this.fp * this.fp * (3 - 2 * this.fp);
    cam.position.lerpVectors(_tp, _fp, e);

    // ---- shake
    const s = this.trauma * this.trauma;
    let sy = 0;
    let sp = 0;
    let sr = 0;
    if (s > 0.0001) {
      const t = this.time * 31;
      sy = (noise2(t, 1.3) - 0.5) * 0.09 * s;
      sp = (noise2(t, 7.7) - 0.5) * 0.07 * s;
      sr = (noise2(t, 13.1) - 0.5) * 0.08 * s;
    }
    const y2 = yaw + sy;
    // a craned arm looks down a little, to keep the drifter in the picture below it
    const p2 = pitch + sp - this.crane * 0.4 * (1 - e);
    const c2 = Math.cos(p2);
    _look.set(cam.position.x + Math.sin(y2) * c2, cam.position.y + Math.sin(p2), cam.position.z + Math.cos(y2) * c2);
    cam.up.set(0, 1, 0);
    cam.lookAt(_look);
    if (sr !== 0) cam.rotateZ(sr);

    // ---- lens
    let fov = this.baseFov() * THREE.MathUtils.lerp(1, 1.04, e);
    fov *= THREE.MathUtils.lerp(1, this.adsZoom, this.ads);
    fov += this.fovPunch;
    const sprintWide = player.speed > 6.4 && player.grounded ? 3.5 : 0;
    this.sprintFov += (sprintWide - this.sprintFov) * (1 - Math.exp(-dt * 4));
    fov += this.sprintFov * (1 - e);

    // ---- scripted shots (boss intros, the train's first pass)
    const live = this.cine;
    if (live) this.cineLast = live;
    // a shot that asked to be eased out of is still the shot while its weight runs down
    const c = live ?? (this.cineLast?.out && this.cineW > 0.004 ? this.cineLast : null);
    this.cineW += ((live ? 1 : 0) - this.cineW) * (1 - Math.exp(-dt * (live ? live.blend : (c?.out ?? 3))));
    if (c && this.cineW > 0.001) {
      const w = this.cineW * this.cineW * (3 - 2 * this.cineW);
      _tp.copy(cam.position);
      const q0 = cam.quaternion.clone();
      cam.position.copy(c.from);
      cam.lookAt(c.at);
      const q1 = cam.quaternion.clone();
      cam.position.lerpVectors(_tp, c.from, w);
      cam.quaternion.slerpQuaternions(q0, q1, w);
      fov = THREE.MathUtils.lerp(fov, c.fov, w);
    }

    const near = e > 0.5 ? 0.04 : 0.12;
    if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== near) {
      cam.fov = fov;
      cam.near = near;
      cam.updateProjectionMatrix();
    }
  }
  private sprintFov = 0;
}
