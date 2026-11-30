// The ore railway: one tub on the line from the Hollow down to the Pump
// House. Nothing drives it but the grade. Lean into the curves to keep the
// wheels down (a lifted wheel scrubs speed off in sparks); the brake is there
// for cowards. Like the cages, the tub is a fixed body we teleport, with the
// rider carried by exactly the same amount before they are drawn.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../audio';
import { MeshBuilder, shade, type Col } from '../chars/build';
import { bus } from '../core/events';
import { input } from '../input';
import { CART, cartAccel, cartTip, runoutSpeed } from './carts-logic';
import { GROUPS_PLATFORM, GROUPS_WORLD, RAPIER } from '../physics/physics';
import { lights, type PointLight } from '../render/lit';
import { castsDynamic } from '../render/shadows';
import { galleryPath } from '../world/mines';
import type { Path } from '../world/spline';
import type { Game, System } from './game';
import { rideMaterial } from './rides';

/** Rail top above the gallery floor (the dresser lays them there). */
const RAIL_TOP = 0.185;
/** Boots above the wheels' footing: the tub floor. */
const TUB_FLOOR = 0.47;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const IRON: Col = 0x2f2c2a;
const RUST: Col = 0x6e4534;
const TIM: Col = 0x4a3526;

const _p: [number, number, number] = [0, 0, 0];
const _q: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _t3 = { x: 0, y: 0, z: 0 };
const _quat = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

type CartState = 'idle' | 'boarding' | 'rolling' | 'spent';

export class Carts implements System {
  /** In the tub and moving (or climbing in). */
  riding = false;
  state: CartState = 'idle';
  /** Metres down the line. */
  s: number = CART.top;
  v = 0;
  /** 0..1: how hard a wheel is lifting right now. */
  tip = 0;
  /** Seconds of the last run, and its top speed. */
  lastTime = 0;
  lastTop = 0;
  readonly path: Path;
  readonly node = new THREE.Group();
  private g: Game;
  private tub = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private body: RAPIER.RigidBody;
  private floor: RAPIER.Collider;
  private hull: RAPIER.Collider;
  private lamp: PointLight;
  private loop: LoopHandle | null = null;
  private anchor = { x: 0, y: 0, z: 0 };
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private lean = 0;
  private turn = 0;
  private spin = 0;
  private t = 0;
  private boardT = 0;
  private from = new THREE.Vector3();
  private seat = new THREE.Vector3();
  private boomWas = 4.3;
  private lookIdle = 9;
  private sparkT = 0;
  private joint = 0;
  private braking = false;
  private hinted = false;
  private spentT = 0;
  private wide = 0;
  /** The block comes back once the drifter has stepped clear of it. */
  private hullOff = false;

  constructor(g: Game) {
    this.g = g;
    this.path = galleryPath('ore_line');

    // ---- the tub
    const m = new MeshBuilder();
    for (const sz of [-1, 1]) m.box(0, 0.2, sz * 0.48, 0.74, 0.06, 0.06, IRON, 0.4);
    m.box(0, 0.36, 0, 0.7, 0.1, 1.5, TIM, 0);
    m.taper(0, 0.41, 0, 0.8, 0.74, 1.34, 1.22, 1.14, RUST, 0.25);
    // plate seams, a riveted band and the lip
    for (const sz of [-1, 1]) m.box(0, 1.15, sz * 0.76, 1.0, 0.07, 0.07, IRON, 0.4);
    for (const sx of [-1, 1]) m.box(sx * 0.49, 1.15, 0, 0.07, 0.07, 1.56, IRON, 0.4);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.rod([sx * 0.4, 0.42, sz * 0.66], [sx * 0.49, 1.15, sz * 0.76], 0.028, 0.028, 4, IRON, 0.4);
    m.box(0, 0.78, 0.71, 0.9, 0.05, 0.03, shade(RUST, 0.7), 0.3);
    m.box(0, 0.78, -0.71, 0.9, 0.05, 0.03, shade(RUST, 0.7), 0.3);
    // couplings fore and aft
    for (const sz of [-1, 1]) {
      m.box(0, 0.36, sz * 0.86, 0.12, 0.08, 0.24, IRON, 0.4);
      m.blob(0, 0.36, sz * 1.0, 0.07, 0.07, 0.07, 5, 3, IRON, 0.4);
    }
    // the brake: a long lever on the right, a shoe on the rear wheel
    m.rod([0.56, 0.3, -0.5], [0.66, 1.42, -0.2], 0.028, 0.022, 5, IRON, 0.35);
    m.blob(0.66, 1.46, -0.2, 0.05, 0.06, 0.05, 5, 3, 0xb53a2a, 0.3);
    m.box(0.4, 0.22, -0.26, 0.08, 0.16, 0.08, IRON, 0.3);
    // a lantern on a staff at the nose
    m.rod([-0.42, 1.1, 0.78], [-0.42, 1.78, 0.86], 0.022, 0.018, 4, IRON, 0.35);
    m.rod([-0.42, 1.78, 0.86], [-0.42, 1.74, 1.02], 0.016, 0.016, 4, IRON, 0.35);
    m.box(-0.42, 1.58, 1.02, 0.13, 0.19, 0.13, [6.5, 3.4, 1.0], 0);
    m.box(-0.42, 1.7, 1.02, 0.18, 0.04, 0.18, IRON, 0.3);
    m.box(-0.42, 1.47, 1.02, 0.16, 0.03, 0.16, IRON, 0.3);
    // a handful of ore nobody shovelled out
    m.blob(0.18, 0.5, 0.42, 0.14, 0.09, 0.16, 5, 2, 0x6a5a52, 0);
    m.blob(-0.2, 0.49, -0.44, 0.12, 0.08, 0.12, 5, 2, 0x9a9aa8, 0.4);
    const hullMesh = new THREE.Mesh(m.geometry(), rideMaterial());
    hullMesh.frustumCulled = false;
    this.tub.add(hullMesh);

    // ---- four wheels that turn
    const w = new MeshBuilder();
    w.push().rotate(0, 0, Math.PI / 2);
    w.cyl(0, -0.035, 0.035, 0, 0.2, 0.2, 10, IRON, 0.5);
    w.cyl(0, -0.05, -0.035, 0, 0.235, 0.235, 10, IRON, 0.5); // the flange
    w.cyl(0, -0.06, 0.06, 0, 0.06, 0.06, 6, 0x5a544e, 0.5);
    w.pop();
    // spokes proud of the face so the turning reads
    w.box(0.04, 0, 0, 0.012, 0.34, 0.05, 0x8a8078, 0.5);
    w.box(0.04, 0, 0, 0.012, 0.05, 0.34, 0x8a8078, 0.5);
    const wheelGeo = w.geometry();
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeo, rideMaterial());
        wheel.position.set(sx * 0.305, 0.2, sz * 0.48);
        wheel.scale.x = sx;
        wheel.frustumCulled = false;
        this.tub.add(wheel);
        this.wheels.push(wheel);
      }
    }
    this.node.add(this.tub);
    this.node.rotation.order = 'YXZ';
    castsDynamic(this.node);
    g.gfx.scene.add(this.node);

    // ---- solids: the tub is a block to walk into; a little floor rides under the boots
    const world = g.physics.world;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -400, 0));
    this.hull = world.createCollider(RAPIER.ColliderDesc.cuboid(0.56, 0.6, 0.82).setTranslation(0, 0.6, 0).setCollisionGroups(GROUPS_WORLD), this.body);
    this.floor = world.createCollider(RAPIER.ColliderDesc.cuboid(0.34, 0.05, 0.52).setTranslation(0, -400, 0).setCollisionGroups(GROUPS_PLATFORM));
    this.floor.setEnabled(false);

    this.lamp = lights.add(new THREE.Vector3(), 0xffa550, 15, { flicker: 0.14, priority: 0.5 });

    g.rpg.interact.add({
      id: 'cart:ore_line',
      pos: this.anchor,
      radius: 2.6,
      label: 'Ride the ore cart',
      icon: 'interact',
      kind: 'ride',
      priority: 0.9,
      enabled: () => this.state === 'idle' && g.player.mode === 'move' && g.player.grounded && !g.state.dead,
      use: () => this.board(),
    });

    this.place();
  }

  /** Length of the run, top to buffer. */
  get end(): number {
    return this.path.length - CART.stopShort;
  }

  /** Climb in and push off. */
  board(): boolean {
    const pl = this.g.player;
    if (this.state !== 'idle' || pl.mode !== 'move' || this.g.state.dead) return false;
    this.state = 'boarding';
    this.riding = true;
    this.boardT = 0;
    this.from.copy(pl.pos);
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.hull.setEnabled(false);
    this.floor.setEnabled(true);
    const cam = this.g.cam;
    this.boomWas = cam.boom;
    cam.boom = 4.3;
    cam.pivotUp = 0.55;
    this.lookIdle = 9;
    this.g.sound.cue('jump', pl.pos);
    return true;
  }

  /** The tub's frame at `s`: where it is, which way it points, how the line bends. */
  private frame(s: number): void {
    const path = this.path;
    path.at(s, _p);
    this.node.position.set(_p[0], _p[1] + RAIL_TOP, _p[2]);
    // heading and grade over the wheelbase
    path.at(s - 0.55, _p);
    path.at(s + 0.55, _q);
    const dx = _q[0] - _p[0];
    const dy = _q[1] - _p[1];
    const dz = _q[2] - _p[2];
    const run = Math.hypot(dx, dz) || 1e-3;
    this.yaw = Math.atan2(dx, dz);
    this.pitch = Math.atan2(-dy, run);
    // how it bends, looked at over a longer chord so the spline's knots do not twitch it
    path.at(s - 2.2, _p);
    path.at(s, _q);
    const y0 = Math.atan2(_q[0] - _p[0], _q[2] - _p[2]);
    path.at(s + 2.2, _p);
    const y1 = Math.atan2(_p[0] - _q[0], _p[2] - _q[2]);
    // yaw falls as the line swings right
    this.turn = -wrapPi(y1 - y0) / 2.2;
  }

  private place(): void {
    this.frame(this.s);
    const n = this.node;
    n.rotation.set(this.pitch, this.yaw, this.roll);
    // a lifted wheel pivots the tub about the other rail
    this.tub.position.set(0, Math.abs(Math.sin(this.roll)) * 0.305, 0);
    n.updateMatrixWorld(true);
    _t3.x = n.position.x;
    _t3.y = n.position.y;
    _t3.z = n.position.z;
    this.body.setTranslation(_t3, false);
    _e.set(this.pitch, this.yaw, 0);
    _quat.setFromEuler(_e);
    this.body.setRotation(_quat, false);
    this.seat.set(0, TUB_FLOOR, -0.08).applyMatrix4(n.matrixWorld);
    this.anchor.x = n.position.x;
    this.anchor.y = n.position.y;
    this.anchor.z = n.position.z;
    this.lamp.pos.set(-0.42, 1.6, 1.02).applyMatrix4(n.matrixWorld);
  }

  /** Put the drifter in the tub: boots on its floor, square to the line. */
  private seatRider(x: number, y: number, z: number): void {
    const pl = this.g.player;
    _t3.x = x;
    _t3.y = y - 0.05;
    _t3.z = z;
    this.floor.setTranslation(_t3);
    pl.carry(x, y, z, 0);
    pl.yaw = this.yaw;
    pl.vel.set(0, 0, 0);
    pl.impulse.set(0, 0, 0);
    pl.lunge = 0;
    pl.platformVel.set(0, 0, 0);
    pl.human.root.position.copy(pl.pos);
    pl.human.root.rotation.y = pl.yaw;
  }

  /** Out of the tub without a hop (death, a fast travel): everything back as it was. */
  private unseat(): void {
    const g = this.g;
    const pl = g.player;
    this.riding = false;
    this.floor.setEnabled(false);
    this.hullOff = true;
    if (pl.mode === 'ride') pl.mode = 'move';
    pl.anim.crouch = 0;
    g.cam.boom = this.boomWas;
    g.cam.pivotUp = 0;
    this.braking = false;
    this.tip = 0;
    this.wide = 0;
  }

  pre(dt: number): void {
    if (!this.riding) return;
    const g = this.g;
    const pl = g.player;
    // dead, or whisked away by the map: let go where we are
    if (g.state.dead || pl.mode === 'dead' || (this.state === 'rolling' && pl.pos.distanceTo(this.seat) > 4)) {
      this.unseat();
      this.state = 'spent';
      this.spentT = 0;
      this.v = 0;
      return;
    }

    if (this.state === 'boarding') {
      // a hop over the lip
      this.boardT = Math.min(1, this.boardT + dt / 0.38);
      const u = this.boardT;
      const k = u * u * (3 - 2 * u);
      const hop = Math.sin(u * Math.PI) * 0.75;
      this.seatRider(this.from.x + (this.seat.x - this.from.x) * k, this.from.y + (this.seat.y - this.from.y) * k + hop, this.from.z + (this.seat.z - this.from.z) * k);
      if (u >= 1) {
        this.state = 'rolling';
        this.v = CART.push;
        this.t = 0;
        this.lastTop = 0;
        this.joint = this.s;
        g.cam.shake(0.18);
        g.sound.cue('coupler_clank', this.node.position);
        bus.emit('ride:started', { kind: 'cart', id: 'ore_cart' });
        if (!this.hinted) {
          this.hinted = true;
          bus.emit('toast', { text: 'Lean into the curves to keep her wheels down. Dodge is the brake.', kind: 'info' });
        }
      }
      return;
    }

    if (this.state !== 'rolling') return;
    this.t += dt;
    // ---- lean and brake
    const want = clamp(input.moveX, -1, 1);
    this.lean += (want - this.lean) * (1 - Math.exp(-dt * 9));
    const left = this.end - this.s;
    const sand = left < CART.runout;
    const braking = input.down('dodge') || input.moveY < -0.6 || sand;
    if (braking && !this.braking && this.v > 5) g.sound.cue('brake_screech', this.node.position);
    this.braking = braking;

    this.tip = sand ? 0 : cartTip(this.v, this.turn, this.lean);
    const sin = Math.sin(this.pitch);
    this.v = Math.max(0, this.v + cartAccel(this.v, sin, braking && !sand, this.tip) * dt);
    if (sand) this.v = Math.min(this.v, runoutSpeed(left));
    // the brake can hold her on the grade; letting go lets her run again
    this.lastTop = Math.max(this.lastTop, this.v);
    this.s = Math.min(this.end, this.s + this.v * dt);

    // ---- how she sits: banked with the lean, heeled outward when a wheel lifts
    const out = -Math.sign(this.turn || 1);
    const roll = -this.lean * 0.09 * clamp(this.v / 8, 0, 1) + out * this.tip * 0.3;
    this.roll += (roll - this.roll) * (1 - Math.exp(-dt * 10));
    this.place();
    this.seatRider(this.seat.x, this.seat.y, this.seat.z);

    if (this.s >= this.end - 1e-3 && this.v < 0.5) this.arrive();
  }

  /** The buffer: a jolt, and the drifter steps out onto the floor. */
  private arrive(): void {
    const g = this.g;
    const pl = g.player;
    this.v = 0;
    this.lastTime = this.t;
    g.cam.shake(0.4);
    g.sound.cue('coupler_clank', this.node.position);
    g.vfx.dust(_v.copy(this.node.position), 2, [0.5, 0.45, 0.42]);
    this.unseat();
    this.state = 'spent';
    this.spentT = 0;
    this.roll = 0;
    this.place();
    // out over the right-hand lip
    const rx = -Math.cos(this.yaw);
    const rz = Math.sin(this.yaw);
    pl.launch(rx * 3.4, 5.2, rz * 3.4, 0.5);
    bus.emit('ride:ended', { kind: 'cart', id: 'ore_cart' });
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const a = pl.anim;
    const n = this.node;

    if (this.state === 'rolling') {
      const sp = this.v;
      // wheels
      this.spin += (sp / 0.2) * dt;
      for (const w of this.wheels) w.rotation.x = this.spin;
      // the rider: knees bent, weight thrown into the curve
      a.crouch = Math.max(a.crouch, 0.34 + 0.12 * this.tip);
      a.bank = clamp(this.lean * 0.34 - this.roll * 0.6, -0.5, 0.5) / 0.87;
      a.speed = 0;
      // ---- sparks: off the braked wheels, and off the rail a lifted wheel leaves
      this.sparkT -= dt;
      if (this.sparkT <= 0 && sp > 2.5 && (this.braking || this.tip > 0.08)) {
        this.sparkT = 0.035;
        _d.set(-Math.sin(this.yaw), 0.35, -Math.cos(this.yaw));
        if (this.braking) {
          for (const sx of [-1, 1]) {
            _v.set(sx * 0.305, 0.02, -0.48).applyMatrix4(n.matrixWorld);
            g.vfx.sparks(_v, _d, 4 + Math.round(sp * 0.5));
          }
        }
        if (this.tip > 0.08) {
          // the wheels still down are on the outside of the curve
          const side = -Math.sign(this.turn || 1);
          for (const sz of [-0.48, 0.48]) {
            _v.set(side * -0.305, 0.02, sz).applyMatrix4(n.matrixWorld);
            g.vfx.sparks(_v, _d, 3 + Math.round(this.tip * 9));
          }
        }
      }
      if (this.tip > 0.25) g.cam.shake(0.05 + 0.12 * this.tip);
      // rail joints
      if (this.s - this.joint > 5.6) {
        this.joint = this.s;
        if (sp > 7) g.cam.shake(0.035 + sp * 0.002);
      }
      // ---- the camera rides behind and looks down the grade
      const cam = g.cam;
      if (Math.abs(input.lookX) + Math.abs(input.lookY) > 1e-5) this.lookIdle = 0;
      else this.lookIdle += dt;
      if (this.lookIdle > 0.8) {
        const k = 1 - Math.exp(-dt * 6);
        cam.yaw = wrapPi(cam.yaw + wrapPi(this.yaw - cam.yaw) * k);
        cam.pitch += (-0.16 - this.pitch * 0.7 - cam.pitch) * (1 - Math.exp(-dt * 3.5));
      }
      const wide = 11 * clamp((sp - 6) / 14, 0, 1);
      this.wide += (wide - this.wide) * (1 - Math.exp(-dt * 3));
      cam.fovPunch = Math.max(cam.fovPunch, this.wide);
    } else if (this.state === 'boarding') {
      a.crouch = Math.max(a.crouch, 0.2);
    }

    if (this.hullOff && !this.riding && Math.hypot(pl.pos.x - n.position.x, pl.pos.z - n.position.z) > 1.7) {
      this.hullOff = false;
      this.hull.setEnabled(true);
    }

    // ---- the rumble
    if (this.v > 0.3) {
      if (!this.loop) this.loop = audio.loop('ore_cart', { pos: n.position });
      this.loop.setPos(n.position);
      this.loop.setPitch(0.55 + this.v * 0.045);
      this.loop.setVol(clamp(0.25 + this.v * 0.05, 0, 1.2));
    } else if (this.loop) {
      this.loop.stop(0.3);
      this.loop = null;
    }

    // ---- a spent tub goes back up the line once nobody is there to see how
    if (this.state === 'spent') {
      this.spentT += dt;
      const far = pl.pos.distanceTo(n.position) > 42;
      if (this.spentT > 1.5 && far) {
        this.s = CART.top;
        this.v = 0;
        this.roll = 0;
        this.state = 'idle';
        this.hullOff = false;
        this.hull.setEnabled(true);
        this.place();
      }
    }
  }
}
