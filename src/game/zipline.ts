// The wire rides: the old telegraph wire down to the Pruitt place and the
// Longrope's carrying cable over the canyon. Take the bar at the top, kick
// off, and the grade does the rest; the spring at the far frame brings you
// in at a run. Jump lets go early, where there is ground to land on.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../audio';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { input } from '../input';
import { GROUPS_PLATFORM, RAPIER } from '../physics/physics';
import { castsDynamic } from '../render/shadows';
import { LONGROPE, PRUITT_LINE } from '../world/places/crossings';
import type { Game, System } from './game';
import { rideMaterial } from './rides';
import { ZIP, wireGrade, wireLength, wirePoint, zipSpeed, type Wire } from './zipline-logic';

export interface ZipDef extends Wire {
  id: string;
  name: string;
}

export const ZIPS: ZipDef[] = [
  { id: 'pruitt_wire', name: 'The Old Wire', ...PRUITT_LINE },
  { id: 'longrope', name: 'The Longrope', ...LONGROPE },
];

type Phase = 'idle' | 'climb' | 'mount' | 'ride';

const IRON = 0x2c2a2a;
const WOOD = 0x7a5230;
const _p: [number, number, number] = [0, 0, 0];
const _q: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _t3 = { x: 0, y: 0, z: 0 };

/** The trolley: two sheaves in an iron cheek, a hanger, a bar worn bright by hands. Origin on the cable, +z down the wire. */
function trolley(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (const z of [-0.16, 0.16]) {
    m.push().translate(0, 0.07, z).rotate(0, 0, Math.PI / 2);
    m.cyl(0, -0.03, 0.03, 0, 0.085, 0.085, 10, IRON, 0.5);
    m.pop();
  }
  for (const x of [-0.045, 0.045]) m.box(x, 0.02, 0, 0.012, 0.2, 0.5, IRON, 0.4);
  m.box(0, -0.1, 0, 0.1, 0.05, 0.12, IRON, 0.4);
  m.rod([0, -0.1, 0], [0, -ZIP.bar + 0.03, 0], 0.018, 0.018, 5, IRON, 0.4);
  // the bar, across the wire, leather-wrapped at the grips
  m.rod([-0.34, -ZIP.bar, 0], [0.34, -ZIP.bar, 0], 0.024, 0.024, 6, WOOD, 0);
  for (const x of [-0.22, 0.22]) m.rod([x - 0.07, -ZIP.bar, 0], [x + 0.07, -ZIP.bar, 0], 0.03, 0.03, 6, 0x3a2a1e, 0);
  return m.geometry();
}

class Zip {
  readonly len: number;
  readonly node = new THREE.Group();
  /** Metres down the wire. */
  s: number;
  v = 0;
  /** Where to stand to take the bar: under the top end, on whatever is built there. */
  readonly stand = { x: 0, y: 0, z: 0 };
  private found = false;
  floorY = 0;
  /** The bar is out of reach from the floor: up the pegs first. */
  climb = false;
  /** The trolley hauls itself back up after a ride. */
  back = 0;

  constructor(
    readonly def: ZipDef,
    geo: THREE.BufferGeometry,
    private g: Game,
  ) {
    this.len = wireLength(def);
    this.s = ZIP.on;
    this.node.add(new THREE.Mesh(geo, rideMaterial()));
    castsDynamic(this.node);
    g.gfx.scene.add(this.node);
    this.stand.x = def.top[0];
    this.stand.y = def.top[1] - ZIP.hang + 0.9;
    this.stand.z = def.top[2];
    this.place();
  }

  /** Find the deck under the top end (once the world is solid there). */
  locate(): void {
    if (this.found) return;
    const d = this.def;
    const h = this.heading();
    // five looks down round the top end; the middle one of them is the floor (a pole top or a rail is the odd one out)
    const hits: number[] = [];
    for (const [f, r] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const) {
      const x = d.top[0] + Math.sin(h) * f + Math.cos(h) * r;
      const z = d.top[2] + Math.cos(h) * f - Math.sin(h) * r;
      const gy = this.g.physics.groundY(x, d.top[1] - 0.6, z, 14);
      if (gy !== -Infinity) hits.push(gy);
    }
    if (hits.length < 3) return;
    hits.sort((a, b) => a - b);
    this.found = true;
    this.floorY = hits[Math.floor(hits.length / 2)]!;
    this.stand.y = this.floorY + 0.9;
    // the top end is up a pole: it is climbed first
    this.climb = d.top[1] - ZIP.hang - this.floorY > 1;
  }

  heading(): number {
    return Math.atan2(this.def.bottom[0] - this.def.top[0], this.def.bottom[2] - this.def.top[2]);
  }

  place(): void {
    const t = this.s / this.len;
    wirePoint(this.def, t, _p);
    this.node.position.set(_p[0], _p[1], _p[2]);
    wirePoint(this.def, Math.min(1, t + 0.01), _q);
    // nose down with the wire
    this.node.rotation.set(Math.atan2(_p[1] - _q[1], Math.hypot(_q[0] - _p[0], _q[2] - _p[2])), this.heading(), 0, 'YXZ');
  }
}

export class Ziplines implements System {
  readonly lines: Zip[] = [];
  /** The wire being ridden, if any. */
  on: Zip | null = null;
  phase: Phase = 'idle';
  private g: Game;
  private floor: RAPIER.Collider;
  private t = 0;
  private from = new THREE.Vector3();
  private swing = 0;
  private swingV = 0;
  private loop: LoopHandle | null = null;
  private sparkT = 0;
  private hinted = false;
  private camT = 0;
  private climbY = 0;
  private rung = 0;

  constructor(g: Game) {
    this.g = g;
    this.floor = g.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.05, 0.3).setTranslation(0, -440, 0).setCollisionGroups(GROUPS_PLATFORM));
    this.floor.setEnabled(false);
    const geo = trolley();
    for (const def of ZIPS) {
      const z = new Zip(def, geo, g);
      this.lines.push(z);
      g.rpg.interact.add({
        id: `zip:${def.id}`,
        pos: z.stand,
        radius: 3.2,
        label: 'Ride the wire',
        icon: 'interact',
        kind: 'ride',
        priority: 0.85,
        enabled: () => this.phase === 'idle' && z.back <= 0 && g.player.mode === 'move' && g.player.grounded && !g.state.dead,
        use: () => this.take(z),
      });
    }
  }

  /** Take the bar. */
  take(z: Zip): void {
    const pl = this.g.player;
    if (this.phase !== 'idle' || pl.mode !== 'move') return;
    this.on = z;
    this.phase = z.climb ? 'climb' : 'mount';
    this.t = 0;
    this.climbY = pl.pos.y;
    z.s = ZIP.on;
    z.v = 0;
    this.swing = 0;
    this.swingV = 0;
    this.from.copy(pl.pos);
    pl.mode = 'ride';
    pl.vel.set(0, 0, 0);
    this.floor.setEnabled(true);
    this.camT = 1.2;
    this.g.sound.cue('creak', pl.pos);
    bus.emit('ride:started', { kind: 'zipline', id: z.def.id });
    if (!this.hinted) {
      this.hinted = true;
      bus.emit('toast', { text: 'Hold on. Jump lets go, where there is ground under you.', kind: 'info' });
    }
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

  /** Let go: at the far frame, on a jump, or because something else took the rider. */
  private release(launch: boolean, done: boolean): void {
    const z = this.on;
    const pl = this.g.player;
    this.floor.setEnabled(false);
    this.on = null;
    this.phase = 'idle';
    pl.anim.stop('hang');
    pl.anim.stop('climb');
    pl.human.root.rotation.x = 0;
    pl.human.root.rotation.order = 'XYZ';
    if (this.loop) {
      this.loop.stop(0.25);
      this.loop = null;
    }
    if (!z) return;
    if (pl.mode === 'ride') pl.mode = 'move';
    if (launch) {
      const h = z.heading();
      const sp = Math.min(z.v, 8.5);
      pl.launch(Math.sin(h) * sp, 2.2, Math.cos(h) * sp, 0.45);
    }
    z.back = 2.5;
    z.v = 0;
    bus.emit('ride:ended', { kind: done ? 'zipline' : 'zipline_bail', id: z.def.id });
  }

  pre(dt: number): void {
    const g = this.g;
    const pl = g.player;
    const z = this.on;
    if (!z) return;
    if (g.state.dead || pl.mode !== 'ride') {
      this.release(false, false);
      return;
    }
    const h = z.heading();
    if (this.camT > 0) {
      // look down the wire to start with; after that the view is the rider's
      this.camT -= dt;
      const cam = g.cam;
      // from off the rider's quarter, so the cable is beside the lens and not through it
      const want = h + 0.42;
      const dy = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
      cam.yaw += dy * Math.min(1, dt * 5);
      cam.pitch += (-0.16 - cam.pitch) * Math.min(1, dt * 3);
    }

    if (this.phase === 'climb') {
      // up the pegs on the wire's side of the pole, to where the bar hangs
      const top = z.def.top[1] - ZIP.hang;
      this.t = Math.min(1, this.t + dt / 0.3);
      this.climbY = Math.min(top, this.climbY + 3.6 * dt * this.t);
      const px = z.def.top[0] + Math.sin(h) * 0.42;
      const pz = z.def.top[2] + Math.cos(h) * 0.42;
      const e = this.t * this.t * (3 - 2 * this.t);
      this.put(this.from.x + (px - this.from.x) * e, this.climbY, this.from.z + (pz - this.from.z) * e, h + Math.PI);
      if (this.climbY >= top) {
        this.phase = 'mount';
        this.t = 0;
        this.from.copy(pl.pos);
        pl.anim.stop('climb');
      }
      return;
    }

    if (this.phase === 'mount') {
      // up onto the bar, and a kick off the deck
      this.t += dt / 0.36;
      const u = Math.min(1, this.t);
      const e = u * u * (3 - 2 * u);
      wirePoint(z.def, z.s / z.len, _p);
      _v.set(_p[0], _p[1] - ZIP.hang, _p[2]);
      _d.lerpVectors(this.from, _v, e);
      _d.y += Math.sin(u * Math.PI) * 0.25;
      this.put(_d.x, _d.y, _d.z, h);
      if (u >= 1) {
        this.phase = 'ride';
        z.v = ZIP.push;
        this.swingV = -1.6;
        g.cam.shake(0.12);
        g.sound.cue('jump', pl.pos);
      }
      return;
    }

    // ---- down the wire
    const end = z.len - ZIP.off;
    const before = z.v;
    z.v = zipSpeed(z.v, wireGrade(z.def, z.s / z.len), end - z.s, dt);
    z.s += z.v * dt;
    // the body swings back as she picks up, forward as the spring takes her
    const acc = (z.v - before) / Math.max(1e-4, dt);
    this.swingV += (-acc * 0.03 - this.swing * 9 - this.swingV * 2.2) * dt;
    this.swing = Math.max(-0.6, Math.min(0.6, this.swing + this.swingV * dt));

    wirePoint(z.def, Math.min(1, z.s / z.len), _p);
    const by = _p[1] - ZIP.hang;
    // a pendulum off the bar: boots trail behind and lift
    const L = ZIP.hang - ZIP.bar;
    this.put(_p[0] - Math.sin(h) * Math.sin(this.swing) * L, by + (1 - Math.cos(this.swing)) * L, _p[2] - Math.cos(h) * Math.sin(this.swing) * L, h);

    if (z.s >= end) {
      g.cam.shake(0.2);
      g.sound.cue('coupler_clank', pl.pos, 0.6);
      this.release(true, true);
      return;
    }
    if (input.pressed('jump') && z.s > ZIP.on + 2) {
      const gy = g.physics.groundY(pl.pos.x, pl.pos.y + 0.3, pl.pos.z, ZIP.letGo + 1);
      if (gy !== -Infinity && pl.pos.y - gy <= ZIP.letGo) this.release(true, false);
      else bus.emit('toast', { text: 'A long way down. Hold on.', kind: 'warn' });
    }
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;
    for (const z of this.lines) {
      if (Math.hypot(pl.pos.x - z.def.top[0], pl.pos.z - z.def.top[2]) < 40) z.locate();
      if (z !== this.on && z.back > 0) {
        // the counterweight walks the trolley back up to the deck
        z.back -= dt;
        if (z.back <= 0) {
          z.back = 0;
          z.s = Math.max(ZIP.on, z.s - 60 * dt);
          if (z.s > ZIP.on) z.back = 1e-3;
        }
      }
      z.place();
    }
    const z = this.on;
    if (!z) return;
    const a = pl.anim;
    a.speed = 0;
    a.grounded = true;
    if (this.phase === 'climb') {
      if (!a.isPlaying('climb')) a.play('climb');
      a.scrub('climb', ((this.climbY / 1.24) % 1 + 1) % 1);
      const rung = Math.floor(this.climbY / 0.5);
      if (rung !== this.rung) g.sound.cue('ladder', pl.pos, 0.6);
      this.rung = rung;
      return;
    }
    if (!a.isPlaying('hang')) a.play('hang');
    pl.human.root.rotation.order = 'YXZ';
    pl.human.root.rotation.x = this.phase === 'ride' ? this.swing : 0;
    if (this.phase !== 'ride') return;

    // the sheaves sing; faster, higher
    z.node.getWorldPosition(_v);
    if (!this.loop) this.loop = audio.loop('zipline', { pos: _v });
    this.loop.setPos(_v);
    this.loop.setPitch(0.6 + z.v * 0.045);
    this.loop.setVol(Math.min(1.2, 0.3 + z.v * 0.05));
    // speed in the eye
    g.cam.fovPunch = Math.max(g.cam.fovPunch, Math.max(0, z.v - 7) * 0.75);
    this.sparkT -= dt;
    if (z.v > 11 && this.sparkT <= 0) {
      this.sparkT = 0.09;
      const h = z.heading();
      g.vfx.sparks(_v, _d.set(-Math.sin(h), 0.25, -Math.cos(h)), 2);
    }
  }
}
