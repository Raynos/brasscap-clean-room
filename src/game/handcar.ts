// Sato's handcar: a deck on four wheels and a walking beam, kept on a set-off
// beside the line at Brasscap Halt. Take it and it goes on the rails; the
// stick pumps, a push timed to the beam finds the rhythm, and it will run the
// whole loop, trestles and tunnel and all. It shares the rails with the
// train, which does not stop for it.
//
// Like the ore tub, the car is a fixed body we place each frame, with the
// rider carried by exactly the same amount before they are drawn. The rules
// of the beam are in handcar-logic.ts.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../audio';
import { MeshBuilder, shade, type Col } from '../chars/build';
import { bus } from '../core/events';
import { input } from '../input';
import { GROUPS_PLATFORM, GROUPS_WORLD, RAPIER } from '../physics/physics';
import { lights, type PointLight } from '../render/lit';
import { castsDynamic } from '../render/shadows';
import { GAUGE } from '../world/rail';
import type { Path } from '../world/spline';
import type { Game, System } from './game';
import { HC, against, ahead, goodStroke, step, stroke, strokeRate } from './handcar-logic';
import { rideMaterial } from './rides';

/** Deck top above the rail. */
const DECK = 0.62;
/** The beam's pivot above the rail, its half length, and how far it rocks. */
const PIVOT = 1.42;
const BEAM = 0.66;
const ROCK = 0.34;
/** Where the rider stands: behind the near handle. */
const STAND = -1.02;
const WHEEL_R = 0.27;

const IRON: Col = 0x2f2c2a;
const TIM: Col = 0x6a4a30;
const RED: Col = 0x8a2a1c;
const BRASS: Col = 0xb08a3a;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _t3 = { x: 0, y: 0, z: 0 };
const _quat = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

type State = 'parked' | 'hop' | 'ride' | 'wreck';

export class Handcar implements System {
  /** On the car (or hopping aboard). */
  riding = false;
  state: State = 'parked';
  /** Metres along the railroad, and which way she points along it. */
  s: number;
  dir: 1 | -1 = -1;
  /** Speed the way she points, m/s. */
  v = 0;
  /** 0..1: how well the rider is keeping the beam's time. */
  heat = 0;
  /** Beam cycles turned (0 = the near handle at the top). */
  phase = 0.5;
  /** Good strokes in a row. */
  streak = 0;
  readonly node = new THREE.Group();
  private g: Game;
  private path: Path;
  private beam = new THREE.Group();
  private glow: THREE.Mesh;
  private wheels: THREE.Object3D[] = [];
  private body: RAPIER.RigidBody;
  private hull: RAPIER.Collider;
  private floor: RAPIER.Collider;
  private lamp: PointLight;
  private loop: LoopHandle | null = null;
  private anchor = { x: 0, y: 0, z: 0 };
  /** The set-off at the Halt. */
  private homeS: number;
  /** Metres out from the centre line now, and where she is being moved to. */
  private lat: number = HC.setOff;
  private latWant: number = HC.setOff;
  private y = 0;
  private yaw = 0;
  private spin = 0;
  private hopT = 0;
  private hopDur = 0.5;
  private from = new THREE.Vector3();
  private seat = new THREE.Vector3();
  private boomWas = 4.3;
  private lookIdle = 9;
  private hullOff = false;
  private hinted = false;
  private warned = false;
  private wreckT = 0;
  private flipArmed = true;
  private backT = 0;
  private trainLen = 0;
  private sparkT = 0;
  private wide = 0;
  private lastBeat = 0;

  constructor(g: Game) {
    this.g = g;
    this.path = g.train.path;
    this.homeS = g.train.haltS - 9;
    this.s = this.homeS;
    const last = g.train.vehicles[g.train.vehicles.length - 1];
    this.trainLen = last ? last.off - last.rear : 60;

    // ---- the car
    const m = new MeshBuilder();
    const half = GAUGE / 2;
    // frame: two sills, two headstocks, axle boxes
    for (const sx of [-1, 1]) m.box(sx * 0.52, 0.44, 0, 0.12, 0.16, 2.5, shade(TIM, 0.7), 0);
    for (const sz of [-1, 1]) m.box(0, 0.44, sz * 1.2, 1.3, 0.16, 0.12, shade(TIM, 0.7), 0);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) m.box(sx * half * 0.9, 0.32, sz * 0.74, 0.1, 0.2, 0.22, IRON, 0.4);
    for (const sz of [-1, 1]) m.rod([-half, WHEEL_R, sz * 0.74], [half, WHEEL_R, sz * 0.74], 0.035, 0.035, 5, IRON, 0.4);
    // deck: planks with gaps, a red toe board fore and aft
    for (let i = 0; i < 6; i++) m.box(-0.625 + i * 0.25, DECK - 0.04, 0, 0.235, 0.08, 2.5, shade(TIM, 0.92 + (i % 3) * 0.07), 0);
    for (const sz of [-1, 1]) m.box(0, DECK + 0.04, sz * 1.22, 1.48, 0.1, 0.07, RED, 0.2);
    // the A-frame the beam rocks on, braced
    for (const sx of [-1, 1]) {
      m.rod([sx * 0.2, DECK, 0.3], [sx * 0.1, PIVOT + 0.04, 0], 0.05, 0.04, 5, RED, 0.25);
      m.rod([sx * 0.2, DECK, -0.3], [sx * 0.1, PIVOT + 0.04, 0], 0.05, 0.04, 5, RED, 0.25);
      m.box(sx * 0.16, DECK + 0.36, 0, 0.04, 0.05, 0.42, IRON, 0.4);
    }
    m.rod([-0.16, PIVOT, 0], [0.16, PIVOT, 0], 0.035, 0.035, 6, IRON, 0.5);
    // the gear case and the big spur wheel under the deck
    m.box(0.3, DECK + 0.14, 0.36, 0.16, 0.28, 0.4, IRON, 0.4);
    m.push().translate(0.3, 0.42, 0.74).rotate(0, 0, Math.PI / 2);
    m.cyl(0, -0.03, 0.03, 0, 0.2, 0.2, 10, 0x4a443e, 0.5);
    m.pop();
    // a brake lever on the right, with a red grip
    m.rod([0.66, 0.4, -0.6], [0.72, 1.32, -0.44], 0.026, 0.02, 5, IRON, 0.35);
    m.blob(0.72, 1.36, -0.44, 0.045, 0.06, 0.045, 5, 3, RED, 0.3);
    // a lantern on a staff at the nose
    m.rod([-0.6, DECK, 1.12], [-0.6, DECK + 0.86, 1.16], 0.022, 0.018, 4, IRON, 0.35);
    m.box(-0.6, DECK + 0.98, 1.16, 0.13, 0.19, 0.13, [6.5, 3.4, 1.0], 0);
    m.box(-0.6, DECK + 1.1, 1.16, 0.18, 0.04, 0.18, IRON, 0.3);
    m.box(-0.6, DECK + 0.87, 1.16, 0.16, 0.03, 0.16, IRON, 0.3);
    // what a section man carries: a spike maul, a tin pail, a coil of wire
    m.rod([0.3, DECK + 0.04, 0.5], [0.62, DECK + 0.07, 1.1], 0.022, 0.022, 5, shade(TIM, 1.2), 0);
    m.box(0.64, DECK + 0.08, 1.12, 0.07, 0.07, 0.2, IRON, 0.4);
    m.cyl(-0.42, DECK, DECK + 0.2, 0.86, 0.1, 0.12, 7, 0x8e9499, 0.5);
    const car = new THREE.Mesh(m.geometry(), rideMaterial());
    car.frustumCulled = false;
    this.node.add(car);

    // ---- the walking beam: a timber on a pivot, a cross handle at each end
    const b = new MeshBuilder();
    b.box(0, 0, 0, 0.1, 0.12, BEAM * 2 + 0.16, shade(TIM, 1.1), 0);
    b.box(0, 0, 0, 0.14, 0.16, 0.2, IRON, 0.4);
    for (const sz of [-1, 1]) {
      b.rod([-0.46, 0.02, sz * BEAM], [0.46, 0.02, sz * BEAM], 0.03, 0.03, 6, shade(TIM, 1.3), 0.1);
      b.box(0, 0, sz * BEAM, 0.16, 0.14, 0.08, IRON, 0.4);
    }
    // the rod down to the crank
    b.rod([0.3, -0.04, 0.34], [0.3, -0.62, 0.36], 0.022, 0.022, 4, IRON, 0.45);
    const beamMesh = new THREE.Mesh(b.geometry(), rideMaterial());
    beamMesh.frustumCulled = false;
    this.beam.add(beamMesh);
    // brass caps on the near handle that catch the light on the beat
    const gl = new MeshBuilder();
    for (const sx of [-1, 1]) gl.blob(sx * 0.47, 0.02, -BEAM, 0.05, 0.05, 0.05, 6, 3, [7, 4.6, 1.4], 0);
    this.glow = new THREE.Mesh(gl.geometry(), rideMaterial());
    this.glow.frustumCulled = false;
    this.glow.visible = false;
    this.beam.add(this.glow);
    const caps = new MeshBuilder();
    for (const sx of [-1, 1]) caps.blob(sx * 0.47, 0.02, -BEAM, 0.042, 0.042, 0.042, 6, 3, BRASS, 0.6);
    const capMesh = new THREE.Mesh(caps.geometry(), rideMaterial());
    capMesh.frustumCulled = false;
    this.beam.add(capMesh);
    this.beam.position.set(0, PIVOT, 0);
    this.node.add(this.beam);

    // ---- four spoked wheels that turn
    const w = new MeshBuilder();
    w.push().rotate(0, 0, Math.PI / 2);
    w.cyl(0, -0.03, 0.03, 0, WHEEL_R, WHEEL_R, 10, IRON, 0.5);
    w.cyl(0, -0.045, -0.03, 0, WHEEL_R + 0.035, WHEEL_R + 0.035, 10, IRON, 0.5);
    w.pop();
    w.box(0.035, 0, 0, 0.012, WHEEL_R * 1.7, 0.05, 0x8a8078, 0.5);
    w.box(0.035, 0, 0, 0.012, 0.05, WHEEL_R * 1.7, 0x8a8078, 0.5);
    const wheelGeo = w.geometry();
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeo, rideMaterial());
        wheel.position.set(sx * half, WHEEL_R, sz * 0.74);
        wheel.scale.x = sx;
        wheel.frustumCulled = false;
        this.node.add(wheel);
        this.wheels.push(wheel);
      }
    }
    this.node.rotation.order = 'YXZ';
    castsDynamic(this.node);
    g.gfx.scene.add(this.node);

    // ---- the set-off: two short rails on timbers beside the line, a tool box, a lamp
    this.frame(this.homeS);
    const so = new MeshBuilder();
    for (let i = -2; i <= 2; i++) so.box(0, 0.05, i * 0.78, 2.1, 0.1, 0.2, 0x3b2a20, 0);
    for (const sx of [-1, 1]) so.box(sx * half, 0.13, 0, 0.07, 0.07, 3.7, 0x4a4541, 0.5);
    for (const sx of [-1, 1]) so.box(sx * half, 0.2, 1.9, 0.16, 0.22, 0.12, 0x3b2a20, 0);
    // planks from the set-off across to the line, to run her over on
    for (const sz of [-0.74, 0.74]) so.box(-HC.setOff / 2, 0.06, sz, HC.setOff - 0.5, 0.06, 0.26, shade(TIM, 0.8), 0);
    so.box(1.5, 0.3, -1.1, 0.6, 0.5, 1.0, shade(RED, 0.8), 0.1);
    so.box(1.5, 0.57, -1.1, 0.66, 0.05, 1.06, IRON, 0.3);
    so.rod([1.5, 0, 1.2], [1.5, 2.2, 1.2], 0.05, 0.04, 5, 0x3b2a20, 0);
    so.rod([1.5, 2.15, 1.2], [1.1, 2.15, 1.2], 0.02, 0.02, 4, IRON, 0.3);
    so.box(1.1, 1.98, 1.2, 0.14, 0.2, 0.14, [6.5, 3.4, 1.0], 0);
    so.box(1.1, 2.1, 1.2, 0.2, 0.04, 0.2, IRON, 0.3);
    const setOff = new THREE.Mesh(so.geometry(), rideMaterial());
    const ground = g.terrain.heightAt(this.sideX(HC.setOff), this.sideZ(HC.setOff));
    setOff.position.set(this.sideX(HC.setOff), ground, this.sideZ(HC.setOff));
    setOff.rotation.y = this.yaw;
    setOff.updateMatrixWorld(true);
    castsDynamic(setOff);
    g.gfx.scene.add(setOff);
    const sl = lights.add(new THREE.Vector3(1.1, 1.9, 1.2).applyMatrix4(setOff.matrixWorld), 0xffa550, 12, { flicker: 0.12, priority: 0.3 });
    void sl;

    // ---- solids: a block to walk into when she stands; a little floor under the rider's boots
    const world = g.physics.world;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -400, 0));
    this.hull = world.createCollider(RAPIER.ColliderDesc.cuboid(0.75, 0.36, 1.25).setTranslation(0, 0.36, 0).setCollisionGroups(GROUPS_WORLD), this.body);
    this.floor = world.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 0.05, 0.4).setTranslation(0, -400, 0).setCollisionGroups(GROUPS_PLATFORM));
    this.floor.setEnabled(false);
    this.lamp = lights.add(new THREE.Vector3(), 0xffa550, 13, { flicker: 0.14, priority: 0.5 });

    g.rpg.interact.add({
      id: 'handcar:take',
      pos: this.anchor,
      radius: 2.9,
      label: 'Take the handcar',
      icon: 'interact',
      kind: 'ride',
      priority: 0.9,
      enabled: () => this.state === 'parked' && g.player.mode === 'move' && g.player.grounded && !g.state.dead,
      use: () => void this.take(),
    });

    this.y = this.restY();
    this.place();
  }

  // ------------------------------------------------------------------ where she is

  /** The line's frame at `s`: fills _p (the rail), and this.yaw for the way she points. */
  private frame(s: number): void {
    const L = this.path.length;
    const w = ((s % L) + L) % L;
    this.path.at(w, _p);
    this.path.tangent(w, _t);
    this.yaw = Math.atan2(_t[0], _t[2]);
  }

  /** A point `lat` metres to the right of the line (after frame()). */
  private sideX(lat: number): number {
    return _p[0] + Math.cos(this.yaw) * lat;
  }
  private sideZ(lat: number): number {
    return _p[2] - Math.sin(this.yaw) * lat;
  }

  /** Is there ground to lift her off onto beside the rails here? */
  private canSetOff(): boolean {
    this.frame(this.s);
    const h = this.g.terrain.heightAt(this.sideX(HC.setOff), this.sideZ(HC.setOff));
    return Math.abs(h - _p[1]) < 1.3;
  }

  /** Height she rests at where she is now: on the rail, or on the ground beside it. */
  private restY(): number {
    this.frame(this.s);
    if (Math.abs(this.lat) < 0.5) return _p[1];
    return this.g.terrain.heightAt(this.sideX(this.lat), this.sideZ(this.lat)) + 0.17;
  }

  private place(): void {
    this.frame(this.s);
    const n = this.node;
    n.position.set(this.sideX(this.lat), this.y, this.sideZ(this.lat));
    n.rotation.set(0, this.yaw + (this.dir < 0 ? Math.PI : 0), 0);
    n.updateMatrixWorld(true);
    _t3.x = n.position.x;
    _t3.y = n.position.y;
    _t3.z = n.position.z;
    this.body.setTranslation(_t3, false);
    _e.set(0, n.rotation.y, 0);
    _quat.setFromEuler(_e);
    this.body.setRotation(_quat, false);
    this.seat.set(0, DECK, STAND).applyMatrix4(n.matrixWorld);
    this.anchor.x = n.position.x;
    this.anchor.y = n.position.y;
    this.anchor.z = n.position.z;
    this.lamp.pos.set(-0.6, DECK + 1.0, 1.16).applyMatrix4(n.matrixWorld);
  }

  /** Is the train standing on, or about to be on, this stretch? */
  private trainNear(s: number, margin: number): boolean {
    const tr = this.g.train;
    const L = this.path.length;
    const front = ahead(tr.s, s, L);
    return front < margin || L - front < this.trainLen + margin;
  }

  // ------------------------------------------------------------------ on and off

  /**
   * Put her on the rails and get on. `atHalt`: wheel her out to the Halt's
   * start mark first, wherever she was left (Sato's timed run).
   */
  take(atHalt = false): boolean {
    const g = this.g;
    const pl = g.player;
    if (this.riding || this.state === 'hop' || this.state === 'wreck' || pl.mode !== 'move' || g.state.dead) return false;
    const s = atHalt ? g.train.haltS - 6 : this.s;
    if (this.trainNear(s, 12)) {
      bus.emit('toast', { text: 'The train is on the line. Wait for it to clear.', kind: 'warn' });
      return false;
    }
    if (atHalt) {
      this.s = s;
      this.dir = -1;
      this.lat = HC.setOff;
      this.y = this.restY();
      this.place();
    } else if (Math.abs(this.s - this.homeS) < 1) this.dir = -1;
    this.state = 'hop';
    this.riding = true;
    this.hopT = 0;
    this.latWant = 0;
    this.v = 0;
    this.heat = 0;
    this.streak = 0;
    this.phase = 0.5;
    this.from.copy(pl.pos);
    this.hopDur = clamp(0.42 + pl.pos.distanceTo(this.seat) * 0.035, 0.45, 0.8);
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.hull.setEnabled(false);
    this.floor.setEnabled(true);
    const cam = g.cam;
    this.boomWas = cam.boom;
    cam.boom = 5.8;
    cam.pivotUp = 0.45;
    this.lookIdle = 9;
    this.warned = false;
    this.flipArmed = false;
    g.sound.cue('jump', pl.pos);
    return true;
  }

  private seatRider(x: number, y: number, z: number): void {
    const pl = this.g.player;
    _t3.x = x;
    _t3.y = y - 0.05;
    _t3.z = z;
    this.floor.setTranslation(_t3);
    pl.carry(x, y, z, 0);
    pl.yaw = this.node.rotation.y;
    pl.vel.set(0, 0, 0);
    pl.impulse.set(0, 0, 0);
    pl.lunge = 0;
    pl.platformVel.set(0, 0, 0);
    pl.human.root.position.copy(pl.pos);
    pl.human.root.rotation.y = pl.yaw;
  }

  /** Off the car with everything put back; the caller says where the drifter goes. */
  private unseat(): void {
    const g = this.g;
    const pl = g.player;
    this.riding = false;
    this.floor.setEnabled(false);
    this.hullOff = true;
    if (pl.mode === 'ride') pl.mode = 'move';
    pl.anim.stop('pump');
    g.cam.boom = this.boomWas;
    g.cam.pivotUp = 0;
    this.glow.visible = false;
    this.heat = 0;
    this.streak = 0;
  }

  /** Step off (slow: she is lifted off the rails after you) or leap clear (fast: she rolls on). */
  private getOff(): void {
    const g = this.g;
    const pl = g.player;
    const slow = this.v <= HC.stepOff;
    const yaw = this.node.rotation.y;
    // the drifter goes off to the left of the line (the platform side at the Halt), the car to the right
    const side = this.dir > 0 ? -1 : 1;
    const lx = Math.cos(yaw) * side;
    const lz = -Math.sin(yaw) * side;
    this.unseat();
    this.state = 'parked';
    pl.launch(lx * 3.4 + Math.sin(yaw) * this.v * 0.8, slow ? 4.6 : 5.6, lz * 3.4 + Math.cos(yaw) * this.v * 0.8, slow ? 0.42 : 0.6);
    if (slow && this.canSetOff()) {
      this.v = 0;
      this.latWant = HC.setOff;
    }
    g.sound.cue('jump', pl.pos);
    bus.emit('ride:ended', { kind: 'handcar', id: 'handcar' });
  }

  /** The train has her. */
  private wreck(): void {
    const g = this.g;
    const pl = g.player;
    const n = this.node;
    const tr = g.train;
    this.frame(this.s);
    const wasRiding = this.riding;
    if (wasRiding) {
      this.unseat();
      const lx = Math.cos(this.yaw);
      const lz = -Math.sin(this.yaw);
      pl.launch(lx * 7 + Math.sin(this.yaw) * tr.speed * 0.5, 7.5, lz * 7 + Math.cos(this.yaw) * tr.speed * 0.5, 0.9);
      g.state.damage(Math.round(g.state.maxHp * 0.3), 'train');
      g.hitstop(0.12);
      bus.emit('ride:ended', { kind: 'handcar_wreck', id: 'handcar' });
    }
    this.state = 'wreck';
    this.wreckT = 0;
    this.v = 0;
    n.visible = false;
    this.hull.setEnabled(false);
    this.hullOff = false;
    this.lamp.pos.set(0, -400, 0);
    _v.copy(n.position).setY(n.position.y + 0.7);
    _d.set(Math.sin(this.yaw), 0.7, Math.cos(this.yaw));
    g.vfx.burst(_v, { n: 22, speed: [4, 13], dir: _d, cone: 0.9, life: [0.5, 1.1], size: [0.1, 0.24], color: [0.42, 0.28, 0.17], gravity: 14, drag: 0.6 });
    g.vfx.sparks(_v, _d, 26);
    g.vfx.dust(_v, 3);
    if (pl.pos.distanceTo(n.position) < 60) {
      g.cam.shake(wasRiding ? 0.9 : 0.35);
      g.sound.cue('coupler_clank', n.position, 1.3);
      g.sound.cue('impact_wood', n.position, 1.2);
      bus.emit('toast', { text: wasRiding ? 'The train does not stop for handcars.' : 'That was the handcar.', kind: 'warn' });
    }
  }

  /** Back on her set-off at the Halt. */
  private home(): void {
    this.s = this.homeS;
    this.dir = -1;
    this.v = 0;
    this.lat = HC.setOff;
    this.latWant = HC.setOff;
    this.state = 'parked';
    this.node.visible = true;
    this.hullOff = false;
    this.hull.setEnabled(true);
    this.y = this.restY();
    this.place();
  }

  // ------------------------------------------------------------------ the frame

  pre(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const L = this.path.length;
    const tr = g.train;

    if (this.state === 'wreck') return;

    // dead, or whisked away by the map: let go where we are
    if (this.riding && (g.state.dead || pl.mode === 'dead' || (this.state === 'ride' && pl.pos.distanceTo(this.seat) > 4))) {
      this.unseat();
      this.state = 'parked';
    }

    if (this.state === 'hop') {
      this.hopT = Math.min(1, this.hopT + dt / this.hopDur);
      const u = this.hopT;
      const k = u * u * (3 - 2 * u);
      this.lat += (0 - this.lat) * Math.min(1, dt * 9);
      if (u >= 0.999) this.lat = 0;
      this.frame(this.s);
      this.y = _p[1] + Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.22 * (this.lat > 0.05 ? 1 : 0);
      this.place();
      const hop = Math.sin(u * Math.PI) * (0.7 + this.from.distanceTo(this.seat) * 0.08);
      this.seatRider(this.from.x + (this.seat.x - this.from.x) * k, this.from.y + (this.seat.y - this.from.y) * k + hop, this.from.z + (this.seat.z - this.from.z) * k);
      if (u >= 1) {
        this.state = 'ride';
        this.y = _p[1];
        g.cam.shake(0.12);
        g.sound.cue('coupler_clank', this.node.position, 0.5);
        bus.emit('ride:started', { kind: 'handcar', id: 'handcar' });
        if (!this.hinted) {
          this.hinted = true;
          bus.emit('toast', { text: 'Push forward to pump. Strike as your handle tops out to find the rhythm. Pull back to brake, jump to get off.', kind: 'info' });
        }
      }
      return;
    }

    const onRails = Math.abs(this.lat) < 0.6;

    // ---- the rider at the bar
    let pumping = false;
    let braking = false;
    if (this.state === 'ride') {
      const run = g.extras?.activities.run;
      const held = !!run && run.def.id === 'act_handcar' && run.phase === 'count';
      if (g.combat.stance === 'gun') g.combat.setStance('melee');
      pumping = !held && input.moveY > 0.25;
      braking = held || input.moveY < -0.35 || input.down('dodge');
      if (Math.abs(input.moveY) < 0.2) this.flipArmed = true;
      // stopped, and hauling back on the bar: turn her round
      if (!held && input.moveY < -0.35 && this.v < 0.25 && this.flipArmed) {
        this.backT += dt;
        if (this.backT > 0.3) {
          this.backT = 0;
          this.flipArmed = false;
          this.dir = this.dir > 0 ? -1 : 1;
          this.v = 0;
          this.phase = 0.5;
          g.sound.cue('creak', this.node.position);
          this.lookIdle = 9;
        }
      } else this.backT = 0;
      if (!held && input.pressed('attack')) {
        const r = stroke(this.v, this.heat, this.phase);
        this.v = r.v;
        this.heat = r.heat;
        if (r.good) {
          this.streak++;
          g.sound.cue('pick_clink', this.node.position, 0.5 + Math.min(0.5, this.streak * 0.06));
          g.cam.fovPunch = Math.max(g.cam.fovPunch, 1.5 + this.heat * 2.5);
          if (this.streak === 4) bus.emit('toast', { text: 'In rhythm', kind: 'info' });
        } else {
          if (this.streak >= 4) bus.emit('toast', { text: 'Rhythm lost', kind: 'warn' });
          this.streak = 0;
          g.sound.cue('block_clang', this.node.position, 0.35);
          g.cam.shake(0.1);
        }
      }
      if (!held && input.pressed('jump')) {
        this.getOff();
        return;
      }
    }

    // ---- rolling
    this.heat = Math.max(0, this.heat - HC.cool * dt);
    if (onRails) {
      if (this.v > 0.02 || pumping) this.phase += strokeRate(this.v) * dt;
      this.v = step(this.v, this.heat, this.phase, pumping, braking, dt);
      this.s = (((this.s + this.v * this.dir * dt) % L) + L) % L;

      // ---- the train
      const where = against(this.s, tr.s, this.trainLen, L);
      if (where !== 'clear') {
        const along = this.v * this.dir;
        if (where === 'head') {
          if (tr.speed - along > HC.smash) {
            this.wreck();
            return;
          }
          // nudged along ahead of the pilot
          this.s = (((tr.s + HC.clear) % L) + L) % L;
          this.v = this.dir > 0 ? Math.max(this.v, tr.speed) : 0;
        } else {
          // up against the last car
          const hard = along - tr.speed > 2;
          this.s = (((tr.s - this.trainLen - HC.clear) % L) + L) % L;
          this.v = this.dir > 0 ? Math.min(this.v, tr.speed) : this.v;
          if (hard) {
            g.cam.shake(0.3);
            g.sound.cue('coupler_clank', this.node.position);
          }
        }
      }
      if (this.state === 'ride') {
        // the train coming for her: one warning, in time to do something about it
        const gap = ahead(tr.s, this.s, L);
        const closing = tr.speed - this.v * this.dir;
        if (!this.warned && gap < 130 && closing > 1 && gap / closing < 9) {
          this.warned = true;
          bus.emit('toast', { text: 'Train on the line! Brake and jump clear.', kind: 'warn' });
          g.sound.cue('whistle', this.node.position, 0.9);
        } else if (this.warned && gap > 200) this.warned = false;
      }
    }

    // ---- lifted off the rails, or back onto them
    if (this.lat !== this.latWant) {
      const d = this.latWant - this.lat;
      const stepLat = Math.sign(d) * Math.min(Math.abs(d), dt * 7);
      this.lat += stepLat;
    }
    const rest = this.restY();
    const moving = Math.abs(this.lat - this.latWant) > 0.02;
    this.y += (rest + (moving ? 0.22 : 0) - this.y) * Math.min(1, dt * 14);
    this.place();
    if (this.state === 'ride') this.seatRider(this.seat.x, this.seat.y, this.seat.z);
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const n = this.node;

    if (this.state === 'wreck') {
      this.wreckT += dt;
      if (this.wreckT > 4) this.home();
      return;
    }

    // ---- the beam and the wheels
    const th = Math.cos(this.phase * Math.PI * 2) * ROCK;
    this.beam.rotation.x = th;
    this.spin += (this.v / WHEEL_R) * dt;
    for (const w of this.wheels) w.rotation.x = this.spin;

    if (this.state === 'ride' || this.state === 'hop') {
      const a = pl.anim;
      a.speed = 0;
      if (this.state === 'ride') {
        if (!a.isPlaying('pump')) a.play('pump', { exclusive: false });
        // the clip's arms are up at its half-way mark; the near handle is up at phase 0
        const u = this.phase + 0.5;
        a.scrub('pump', u - Math.floor(u));
        // the beat: the caps flare while a stroke would be a good one
        const good = goodStroke(this.phase) && this.v > 0.3;
        this.glow.visible = good;
        const beat = Math.floor(this.phase + HC.window);
        if (beat !== this.lastBeat) {
          this.lastBeat = beat;
          if (this.v > 0.3) g.sound.cue('creak', n.position, 0.35);
        }
      }

      // ---- sparks off the braked wheels
      const braking = this.state === 'ride' && (input.moveY < -0.35 || input.down('dodge')) && this.v > 2;
      this.sparkT -= dt;
      if (braking && this.sparkT <= 0) {
        this.sparkT = 0.04;
        _d.set(Math.sin(n.rotation.y), 0.35, Math.cos(n.rotation.y));
        for (const sx of [-1, 1]) {
          _v.set((sx * GAUGE) / 2, 0.02, 0.74).applyMatrix4(n.matrixWorld);
          g.vfx.sparks(_v, _d, 3 + Math.round(this.v * 0.5));
        }
      }

      // ---- the camera rides behind and looks down the line
      const cam = g.cam;
      if (Math.abs(input.lookX) + Math.abs(input.lookY) > 1e-5) this.lookIdle = 0;
      else this.lookIdle += dt;
      if (this.lookIdle > 0.8) {
        const k = 1 - Math.exp(-dt * 4);
        // a little off her quarter, so the beam and the line ahead both show past the rider
        cam.yaw = wrapPi(cam.yaw + wrapPi(n.rotation.y + 0.36 - cam.yaw) * k);
        cam.pitch += (-0.2 - cam.pitch) * (1 - Math.exp(-dt * 3));
      }
      const wide = 9 * clamp((this.v - 6) / 6, 0, 1);
      this.wide += (wide - this.wide) * (1 - Math.exp(-dt * 3));
      cam.fovPunch = Math.max(cam.fovPunch, this.wide);
    }

    if (this.hullOff && !this.riding && Math.hypot(pl.pos.x - n.position.x, pl.pos.z - n.position.z) > 2.1) {
      this.hullOff = false;
      this.hull.setEnabled(true);
    }

    // ---- wheels on iron
    if (this.v > 0.3) {
      if (!this.loop) this.loop = audio.loop('handcar', { pos: n.position });
      this.loop.setPos(n.position);
      this.loop.setPitch(0.6 + this.v * 0.06);
      this.loop.setVol(clamp(0.3 + this.v * 0.07, 0, 1.2));
    } else if (this.loop) {
      this.loop.stop(0.3);
      this.loop = null;
    }

    // ---- left out on the line: she finds her way back to the Halt once nobody is there to see how
    if (this.state === 'parked' && !this.riding && this.v < 0.1 && Math.abs(this.s - this.homeS) > 1 && pl.pos.distanceTo(n.position) > 70) this.home();
  }
}
