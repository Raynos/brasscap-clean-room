// The draw as the body does it: down to the grip, straight up the pouch, over
// through low ready, and the same way home. The keys are the draw test's
// (docs/v3/art/draw-test, version A). It is laid over whatever the body is
// doing, after the animator, so a man can draw as he walks or rides. A long
// gun comes off the back by the same clock.
import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import type { HumanAnim } from '../chars/humanAnim';
import { B, type Humanoid } from '../chars/humanoid';
import { solveLimb } from '../chars/rig';
import { REST } from '../chars/skeleton';
import { slingPose, type WeaponModel } from '../chars/weapons';
import { BACK, backFrame, DRAW, sampleKeys, type Keys } from './hands-logic';

const ease = MathUtils.smoothstep;

// frame, hip height, forward travel, hip yaw, trunk pitch, shoulder yaw, shoulder roll, gaze pitch, off-arm counter-swing
const BODY: Keys = [
  [0, 0.943, 0, 0, 0.015, 0, 0, 0, 0],
  [4, 0.927, -0.024, -0.085, 0.072, -0.19, 0.052, 0.021, 0.11],
  [8, 0.914, -0.014, -0.083, 0.096, -0.24, 0.064, 0.052, 0.23],
  [15, 0.938, 0.013, -0.04, 0.045, -0.1, -0.108, -0.03, 0.56],
  [21, 0.903, 0.058, 0.055, 0.126, 0.123, -0.06, -0.008, 0.87],
  [28, 0.868, 0.11, 0.13, 0.222, 0.245, 0.018, 0.045, 1],
  [33, 0.88, 0.093, 0.108, 0.202, 0.205, 0.006, 0.025, 0.92],
];
// frame, the grip from the shoulder (right, up, forward), muzzle pitch (+ down)
const SWING: Keys = [
  [15, -0.102, -0.226, 0.012, 1.54],
  [18, -0.138, -0.196, 0.141, 1.01],
  [21, -0.11, -0.144, 0.324, 0.41],
  [25, -0.02, 0.005, 0.526, 0.055],
  [28, 0.041, 0.096, 0.603, -0.073],
  [33, 0.049, 0.068, 0.591, 0],
];
/** The same for a long gun, out from behind the right hip and up into both hands. */
const SWING_LONG: Keys = [
  [8, -0.2, -0.42, -0.16, -1.1],
  [15, -0.24, -0.34, 0.08, -0.85],
  [21, -0.12, -0.2, 0.24, -0.4],
  [28, -0.03, -0.05, 0.29, 0.05],
  [33, -0.03, -0.06, 0.28, 0],
];
/** Frames over which it is handed back to the animator at the end. */
export const TAIL = 8;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const _v = new Vector3();
const _g = new Vector3();
const _t = new Vector3();
const _pole = new Vector3();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _turn = new Quaternion();
const _world = new Quaternion();
const _ankL = new Vector3();
const _ankR = new Vector3();
const _footL = new Quaternion();
const _footR = new Quaternion();
const _kneeL = new Vector3(0.23, 0, 1);
const _kneeR = new Vector3(-0.23, 0, 1);

export class BodyDraw {
  /** What it is doing; 'hold' stands at `frame` until told otherwise (a duel drives it). */
  state: 'draw' | 'away' | 'hold' | null = null;
  /** Clock, in 60ths: 0..33 and the tail out, 45..88 home. */
  t = 0;
  rate = 1;
  /** Frame of the draw it stands at. */
  frame = 0;
  gun: WeaponModel | null = null;
  /** Called when the gun is home (the caller takes the model away). */
  private done: (() => void) | null = null;
  private closed: Float32Array | null = null;
  private open = 0;
  private tail = 0;
  private keys: number[] = [];
  private sw: number[] = [];

  constructor(
    private h: Humanoid,
    private anim: HumanAnim,
  ) {
    // the stock hip socket is down inside the pouch: put the frame just over its rim, the bore down the channel
    h.sockets.hip.position.set(-0.126, 0.002, -0.023);
    const f = h.fingersR;
    if (f) this.closed = new Float32Array(h.mesh.geometry.attributes.position!.array.slice(3 * f[0], 3 * f[1]));
    anim.after = (dt) => this.update(dt);
  }

  get busy(): boolean {
    return this.state !== null;
  }

  /** Out with it. `gun` is worn until the hand closes on it. */
  draw(gun: WeaponModel, rate = 1): void {
    this.finish();
    this.gun = gun;
    this.state = 'draw';
    this.t = this.frame = this.tail = 0;
    this.rate = rate;
    this.own();
  }

  /** Home with it. */
  away(gun: WeaponModel, done: () => void, rate = 1): void {
    this.finish();
    this.gun = gun;
    this.done = done;
    this.state = 'away';
    this.t = BACK.from;
    this.frame = DRAW.end;
    this.tail = 0;
    this.rate = rate;
    this.own();
  }

  /** Stand at a frame of the draw (a duellist's hand hovering, twitching, drawing at his own speed); past the last it is handed back. */
  at(gun: WeaponModel, frame: number): void {
    if (this.state !== 'hold' || this.gun !== gun) {
      this.finish();
      this.gun = gun;
      this.state = 'hold';
    }
    this.frame = MathUtils.clamp(frame, 0, DRAW.end);
    this.tail = MathUtils.clamp((frame - DRAW.end) / TAIL, 0, 1);
    this.own();
  }

  /** Over with, now: the gun where it was going. */
  finish(): void {
    if (!this.state) return;
    const done = this.done;
    const s = this.state;
    this.state = this.done = null;
    this.gun?.mesh.scale.setScalar(1);
    if (s !== 'away' && this.gun) this.give(this.h.sockets.handR);
    this.gun = null;
    this.fingers(0);
    done?.();
  }

  private give(owner: Object3D): void {
    const m = this.gun!.mesh;
    if (m.parent === owner) return;
    owner.add(m);
    if (owner === this.h.sockets.back) slingPose(this.gun!);
    else {
      m.position.set(0, 0, 0);
      m.quaternion.identity();
    }
  }

  private own(): void {
    const out = this.state === 'away' ? this.t < BACK.seat : this.frame >= DRAW.grip;
    const worn = this.gun!.cls === 'revolvers' ? this.h.sockets.hip : this.h.sockets.back;
    this.give(out ? this.h.sockets.handR : worn);
  }

  /** Open the four right fingers, 0 closed on a grip to 1. */
  private fingers(open: number): void {
    if (open === this.open || !this.closed) return;
    this.open = open;
    const [lo, hi] = this.h.fingersR!;
    const p = this.h.mesh.geometry.attributes.position!;
    const x = this.h.rig.rest[B.armR]!.x - 0.027;
    const y = REST.wristY - 0.09;
    for (let i = lo; i < hi; i++) {
      const j = 3 * (i - lo);
      const dx = this.closed[j]! - x;
      const dy = this.closed[j + 1]! - y;
      const a = -open * (0.25 + 0.96 * ease(dx, 0.008, 0.062));
      const c = Math.cos(a);
      const s = Math.sin(a);
      p.setXY(i, x + c * dx - s * dy, y + s * dx + c * dy);
    }
    p.needsUpdate = true;
  }

  private update(dt: number): void {
    if (!this.state) return;
    if (this.state !== 'hold') {
      this.t += dt * 60 * this.rate;
      if (this.state === 'draw') {
        this.frame = Math.min(DRAW.end, this.t);
        this.tail = MathUtils.clamp((this.t - DRAW.end) / TAIL, 0, 1);
        if (this.tail >= 1) return this.finish();
      } else {
        if (this.t >= BACK.end) return this.finish();
        this.frame = backFrame(this.t);
      }
    }
    this.own();
    this.pose();
    this.fingers(1 - ease(this.frame, 5, 8));
    // (the barrel is a hand longer than the pouch: down in it, where nobody sees, it is drawn short)
    if (this.gun!.cls === 'revolvers') this.gun!.mesh.scale.z = 0.78 + 0.22 * ease(this.frame, 9, 14);
    // iron on the hip is this gun, not the one modelled into the holster
    if (this.gun!.cls === 'revolvers') this.h.rig.bones[B.gunR]!.scale.setScalar(0.001);
    this.h.root.updateMatrixWorld(true);
  }

  /** Lean a bone `at` of the way to a pose of its own. */
  private turn(i: number, x: number, y: number, z: number, at: number): void {
    _turn.setFromAxisAngle(X, x);
    _turn.multiply(_q2.setFromAxisAngle(Y, y));
    _turn.multiply(_q2.setFromAxisAngle(Z, z));
    this.h.rig.bones[i]!.quaternion.slerp(_turn, at);
  }

  private pose(): void {
    const h = this.h;
    const f = this.frame;
    const b = h.rig.bones;
    const sc = h.root.scale.x;
    const long = this.gun!.cls !== 'revolvers';
    const w = ease(f, 0, 7) * (1 - ease(this.tail, 0, 1));
    if (w <= 0) return;
    const key = sampleKeys(BODY, f, this.keys);
    const height = key[0]!;
    const twist = key[2]!;
    const lean = key[3]!;
    const yaw = key[4]!;
    const roll = key[5]!;
    const counter = key[7]!;
    const root = h.root;
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_world);

    // ---- the trunk, over his own; the weight shifts, over feet that stay put, only if he stands
    const a = this.anim;
    const stands = a.speed < 0.3 && a.grounded && a.seated < 0.01;
    if (stands) {
      b[B.footL]!.getWorldPosition(_ankL);
      b[B.footR]!.getWorldPosition(_ankR);
      b[B.footL]!.getWorldQuaternion(_footL);
      b[B.footR]!.getWorldQuaternion(_footR);
      const p = b[B.hips]!.position;
      p.set(p.x + 0.032 * counter * w, p.y + (height - 0.943) * w, p.z + key[1]! * w * (long ? 0.4 : 1));
      this.turn(B.hips, 0, twist, 0, w);
    }
    const tw = stands ? w : w * 0.6;
    this.turn(B.spine, 0.45 * lean, 0.4 * yaw, 0, tw);
    this.turn(B.chest, 0.55 * lean, 0.6 * yaw, roll, tw);
    this.turn(B.head, key[6]! - lean, -(stands ? twist : 0) - yaw, -roll, tw);
    if (!long && a.reins < 0.5) {
      this.turn(B.armL, 0.13 + 0.55 * counter, 0, 0.19 + 0.25 * counter, w);
      this.turn(B.foreL, -0.33 - 0.67 * counter, 0, 0, w);
    }
    root.updateMatrixWorld(true);
    if (stands) {
      // he stands on nearly straight legs: sink until both boots are in reach of where they are planted
      const leg = (b[B.shinL]!.position.length() + b[B.footL]!.position.length() - 0.003) * sc;
      for (let i = 0; i < 2; i++) {
        const l = b[B.thighL]!.getWorldPosition(_t).distanceTo(_ankL);
        const r = b[B.thighR]!.getWorldPosition(_t).distanceTo(_ankR);
        const over = Math.max(l, r) - leg;
        if (over <= 0) break;
        b[B.hips]!.position.y -= (over * 1.05) / sc;
        root.updateMatrixWorld(true);
      }
      solveLimb(b[B.hips]!, b[B.thighL]!, b[B.shinL]!, b[B.footL]!, _ankL, _kneeL, _footL, 1);
      solveLimb(b[B.hips]!, b[B.thighR]!, b[B.shinR]!, b[B.footR]!, _ankR, _kneeR, _footR, 1);
      root.updateMatrixWorld(true);
    }

    // ---- the gun arm: where the grip has to be, and so the wrist
    const hand = h.sockets.handR;
    const free = ease(f, long ? DRAW.grip : DRAW.clear, 19);
    if (long) {
      // the grip as it hangs on his back
      const m = this.gun!.mesh;
      const back = h.sockets.back;
      slingPose(this.gun!);
      back.localToWorld(_g.copy(m.position));
      back.getWorldQuaternion(_q).multiply(m.quaternion);
      if (m.parent !== back) {
        m.position.set(0, 0, 0);
        m.quaternion.identity();
      }
    } else {
      h.sockets.hip.localToWorld(_g.set(0, 0, -0.251 * ease(f, DRAW.grip, DRAW.clear)));
      h.sockets.hip.getWorldQuaternion(_q);
    }
    const s = sampleKeys(long ? SWING_LONG : SWING, f, this.sw);
    b[B.armR]!.getWorldPosition(_t);
    _v.set(s[0]!, s[1]!, s[2]!).multiplyScalar(sc).applyQuaternion(_world).add(_t);
    _g.lerp(_v, free);
    _q.slerp(_q2.setFromAxisAngle(X, s[3]!).premultiply(_world), free);
    // back the hand's socket out of the grip
    _q.multiply(_q2.copy(hand.quaternion).invert());
    _g.sub(_v.copy(hand.position).multiplyScalar(sc).applyQuaternion(_q));
    if (long) {
      // it hangs a hand's breadth further round than an arm can reach: a shrug of the sling brings it to meet the hand
      const arm = (b[B.foreR]!.position.length() + b[B.handR]!.position.length() - 0.004) * sc;
      b[B.armR]!.getWorldPosition(_t);
      const short = _v.subVectors(_g, _t).length() - arm;
      if (short > 0) {
        _v.setLength(-short);
        _g.add(_v);
        const m = this.gun!.mesh;
        const back = h.sockets.back;
        if (m.parent === back) m.position.add(_v.multiplyScalar(ease(f, 1, DRAW.grip) / sc).applyQuaternion(back.getWorldQuaternion(_q2).invert()));
      }
    }
    const lead = ease(f, DRAW.clear, 25);
    _pole.set(-0.4, MathUtils.lerp(-0.1, -0.92, lead), MathUtils.lerp(-1, -0.14, lead));
    solveLimb(b[B.chest]!, b[B.armR]!, b[B.foreR]!, b[B.handR]!, _g, _pole, _q, w);
  }
}
