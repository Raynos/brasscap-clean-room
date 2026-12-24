// Tinplate Crowe shuts his own valve. The lamps of his hall go out for good,
// the silver in the rock beats like a heart, brighter each time, and when his
// maul comes down on the floor five points of the great mass over his head
// break off it and stand in the floor round the two of them. The rest of the
// fight is by the light of the silver and of him. (The turn: `turn`. Where they
// stand and what counts: crowe-logic.ts. The pipes on his back: crowe-room.ts.)
//
// The last blow is on the boiler. What was in it goes up into the silver, and
// the five of them go one after another as his plates ring down.
import * as THREE from 'three';
import { lodeLight } from '../base/lode';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { lights, makeLit, type PointLight } from '../render/lit';
import { alone } from './boss-alone';
import type { Finish, Intro, Stage } from './boss-stage';
import { BOIL, beat, HALL, HEART, POSTS, rammed, sheltered, SPEARS, STEP } from './crowe-logic';
import { often } from './frames';
import type { Game } from './game';
import type { Mob } from './mobs/mob';

const ID = 'boss_crowe';
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
type V3 = [number, number, number];

/**
 * A point of the Heart, driven into the floor at the origin and one metre tall: a few flat faces, each its own
 * tone, broken off across the top, and burning where it went in.
 */
function spear(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const h = (i: number): number => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const n = 6;
  const T = [-0.04, 0.12, 0.42, 0.78, 1];
  const R = [0.05, 0.085, 0.135, 0.165, 0.13];
  const C: V3[] = [[2.2, 2.9, 4.2], [0.9, 1.25, 2.1], [0.5, 0.62, 1.02], [0.42, 0.47, 0.72], [0.8, 0.95, 1.35]];
  const at = (k: number, i: number): V3 => {
    const a = (i / n) * Math.PI * 2 + 0.3 * T[k]!;
    return [Math.cos(a) * R[k]!, T[k]! + (k === 4 ? 0.16 * (h((i % n) + 3) - 0.6) : 0), Math.sin(a) * R[k]! * 0.86];
  };
  for (let i = 0; i < n; i++) {
    const own = (i % 2 ? 0.5 : 1.25) * (0.8 + 0.4 * h(i + 11));
    for (let k = 0; k < 4; k++) {
      const v = (kk: number, ii: number, f: number): number => {
        const p = at(kk, ii);
        const c = C[kk]!;
        const g = kk === 0 ? 1 : own * f;
        return m.vert(p[0], p[1], p[2], [c[0] * g, c[1] * g, c[2] * g], 0.4);
      };
      m.quadI(v(k, i, 0.9), v(k + 1, i, 0.9), v(k + 1, i + 1, 1.15), v(k, i + 1, 1.15));
    }
    // the break: bright, and not level
    const [p, q] = [at(4, i), at(4, i + 1)];
    m.tri(m.vert(0, 0.93, 0, [1.7, 2.1, 2.8], 0.5), m.vert(q[0], q[1], q[2], [0.9, 1.1, 1.6], 0.5), m.vert(p[0], p[1], p[2], [0.9, 1.1, 1.6], 0.5));
  }
  return m.geometry();
}

/** What it did to the floor: cracks out from where it went in, full of light, a metre or so long. */
function star(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const h = (i: number): number => Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * Math.PI * 2 + h(i) * 0.4;
    let r = 0.1;
    const end = 1.1 + 1.5 * h(i + 30);
    let [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    for (let k = 0; r < end; k++) {
      r += 0.22 + 0.3 * h(i * 7 + k);
      a += (h(i * 13 + k) - 0.5) * 0.5;
      const [nx, nz] = [Math.cos(a) * r, Math.sin(a) * r];
      const l = Math.hypot(nx - x, nz - z) || 1;
      const [px, pz] = [(-(nz - z) / l), (nx - x) / l];
      const w0 = 0.075 * Math.max(0.08, 1 - (r - 0.3) / end);
      const w1 = 0.075 * Math.max(0.05, 1 - r / end);
      const u = Math.min(1, r / end);
      const c: V3 = [2.4 - 2 * u, 3.4 - 2.7 * u, 5.4 - 4 * u];
      m.poly([[x - px * w0, 0.03, z - pz * w0], [x + px * w0, 0.03, z + pz * w0], [nx + px * w1, 0.03, nz + pz * w1], [nx - px * w1, 0.03, nz - pz * w1]], c, 0, undefined, true);
      [x, z] = [nx, nz];
    }
  }
  return m.geometry();
}

/** The lee of a spear: three warm chevrons on the floor behind it. */
function lee(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (let i = 0; i < 3; i++) {
    const z = 0.95 + i * 0.75;
    const c: V3 = [2.6 - i * 0.7, 1.5 - i * 0.4, 0.35];
    for (const s of [-1, 1]) m.poly([[0, 0, z], [s * 0.85, 0, z + 0.35], [s * 0.85, 0, z + 0.6], [0, 0, z + 0.25]], c, 0, undefined, true);
  }
  return m.geometry();
}

/** One plate of his armour, bent: it is his shoulders, his breast, his thighs, by its size. */
function plate(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const n = 6;
  const P = (i: number, y: number, r: number): V3 => {
    const a = -0.9 + (1.8 * i) / n;
    return [Math.sin(a) * r, y, Math.cos(a) * r - 0.4];
  };
  for (let i = 0; i < n; i++)
    for (const [y0, y1, r0, r1, c] of [[-0.3, 0.22, 0.36, 0.44, 0x9a8452], [0.22, 0.3, 0.45, 0.46, 0xc9973a]] as const) {
      m.poly([P(i, y0, r0), P(i + 1, y0, r0), P(i + 1, y1, r1), P(i, y1, r1)], c, 0.6);
      m.poly([P(i, y1, r1 - 0.03), P(i + 1, y1, r1 - 0.03), P(i + 1, y0, r0 - 0.03), P(i, y0, r0 - 0.03)], 0x2b2624, 0.2);
    }
  return m.geometry();
}

interface Spear {
  x: number;
  y: number;
  z: number;
  /** Not standing: still up there, or broken. */
  down: boolean;
  /** Seconds till it is in the floor (above nought it is falling); and since it broke, or -1. */
  falls: number;
  tall: number;
  lean: number;
  col: ReturnType<Game['physics']['addCylinder']> | null;
}
interface Plate {
  p: THREE.Vector3;
  v: THREE.Vector3;
  spin: number;
  size: number;
  /** When it leaves him, s after the boiler goes, and when it lands. */
  rang: boolean;
}

/** What the hall does for it (crowe-room.ts). */
export interface Hall {
  /** Every post that still stands goes over, away from the middle. */
  topple(): void;
  /** The mouth of pipe `i` on his back. */
  mouth(i: number, out: THREE.Vector3): THREE.Vector3;
}

export class CroweBoil {
  state: 'none' | 'turn' | 'dark' | 'last' | 'broke' = 'none';
  done = false;
  /** Seconds in this state, and how hot his pipes are, 0 to 1. */
  t = 0;
  heat = 0;
  private wait = 0;
  /** His heart: seconds since he set himself, or -1 (not yet), or Infinity (done); beats gone; the wall of the last one, m out. */
  private heartT = -1;
  private beats = 0;
  private wall = -1;
  /** It has been past the drifter: once a beat. */
  private met = false;
  private cut = 0;
  private key: PointLight | null = null;
  /** The silver's light on the drifter's back edge: they were black against that floor. (One of the lights there are, not one more.) */
  private rim: PointLight | null = null;
  private yaw = 0;
  private who: Mob | null = null;
  private spears: Spear[] = [];
  private plates: Plate[] = [];
  private lamps: PointLight[] = [];
  private stand: THREE.InstancedMesh | null = null;
  private stars: THREE.InstancedMesh | null = null;
  private tin: THREE.InstancedMesh | null = null;
  private lee: THREE.InstancedMesh | null = null;

  constructor(private readonly g: Game, private readonly hall: Hall) {
    g.bossStage.intro(this.meet);
    g.bossStage.finish(this.finish);
  }

  /** The hall is dark, and it is his silver that lights it. */
  get dark(): boolean {
    return this.state === 'turn' || this.state === 'dark' || this.state === 'last';
  }

  /** After the hall has set its own lamps. `c`: Crowe, if he is here. */
  update(c: Mob | null, dt: number): void {
    const g = this.g;
    if (this.who && c !== this.who && !this.who.dead) this.clear();
    this.who = c;
    if (this.state === 'none' && !c) return;
    this.t += dt;
    const step = c && !c.dead && c.aggro ? (c.mem.phase ?? 1) : 0;
    if (step >= STEP.pipes && !this.done && this.state === 'none' && !g.state.dead) {
      // (his time does not run till it has been seen)
      c!.mem.pipesEnd = Math.max(c!.mem.pipesEnd ?? 0, c!.time + 12);
      if (g.player.grounded) g.bossStage.play(c!, this.turn);
      // (somebody else has the screen: it happens all the same)
      if (this.state === 'none' && (this.wait += dt) > 4) this.drop(c!);
    }
    if (this.state === 'dark') {
      const quick = c ? 1 + 0.9 * (1 - Math.min(1, c.hpFrac / 0.28)) : 1;
      lodeLight.value = this.heartT >= 0 && this.heartT < Infinity ? this.charge() : 0.45 + 1.25 * beat(this.t * quick);
      if (step >= STEP.last && c && !g.bossStage.active && !g.state.dead) this.heart(c, dt);
      this.heat = Math.min(1, this.heat + dt);
      const [p, e] = [g.player.pos, g.gfx.camera.position];
      const d = Math.hypot(p.x - e.x, p.z - e.z) || 1;
      this.rim ??= lights.add(p, 0xa8ccff, 4.2, { priority: 2, intensity: 1.5 });
      this.rim.pos.set(p.x + ((p.x - e.x) / d) * 1.5, p.y + 2.3, p.z + ((p.z - e.z) / d) * 1.5);
    } else if (this.rim) {
      lights.remove(this.rim);
      this.rim = null;
    }
    this.draw(dt);
  }

  /** All of it put away: he is gone, or called off, or nobody is here. */
  clear(): void {
    if (this.who) this.who.mem.silver = this.who.mem.heart = 0;
    for (const s of this.spears) this.off(s);
    this.spears = [];
    this.plates = [];
    for (const l of this.lamps) lights.remove(l);
    this.lamps = [];
    if (this.rim) lights.remove(this.rim);
    this.rim = null;
    this.state = 'none';
    this.done = false;
    this.wait = this.heat = this.t = 0;
    this.heartT = this.wall = -1;
    this.beats = 0;
    if (this.stand) this.stand.visible = this.stars!.visible = this.tin!.visible = this.lee!.visible = false;
  }

  /** Running along (dx, dz) he has met one of them: it goes, and there is nothing left in him to run with. */
  ram(m: Mob, dx: number, dz: number): boolean {
    const i = rammed(m.pos.x, m.pos.z, dx, dz, m.body.radius, this.spears);
    if (i < 0) return false;
    this.shatter(this.spears[i]!, dx, dz);
    if ((m.mem.phase ?? 0) >= STEP.last) m.mem.spent = 1;
    this.g.cam.shake(0.8);
    this.g.hitstop(0.08);
    return true;
  }

  // ---------------------------------------------------------------- his heart

  /** Seconds till it beats next. */
  private get next(): number {
    return HEART.first + this.beats * HEART.every - this.heartT;
  }
  /** Up and up to the next of them, and white with it. */
  private charge(): number {
    const u = Math.max(0, 1 - this.next / 1.9);
    return this.wall >= 0 && this.wall < 6 ? 2.6 : 0.28 + 1.5 * u * u;
  }

  /** The last of him begins with it: he sets himself in the middle, and there is nowhere to stand but behind his own silver. */
  private heart(c: Mob, dt: number): void {
    const g = this.g;
    if (this.heartT === Infinity) {
      // (it beats once in a fight: he does not stand and wait for another)
      c.mem.heart = 0;
      return;
    }
    if (this.heartT < 0) {
      this.heartT = 0;
      g.sound.cue('steam_shut', c.wpos);
    }
    const was = this.next;
    this.heartT += dt;
    const p = g.player.pos;
    if (this.beats < HEART.n) {
      if (was > 1.5 && this.next <= 1.5) g.sound.cue('steam_shut', c.wpos);
      for (const at of [0.9, 0.45]) if (was > at && this.next <= at) bus.emit('sfx', { name: 'heartbeat' });
      this.blast(Math.min(1, Math.max(0.15, 1.2 - this.next)), dt);
      if (this.next <= 0) {
        this.beats++;
        this.wall = 0.6;
        this.met = false;
        c.body.attack({ kind: 'aoe', anim: 'slam', windup: 0.01, recover: 0.8, radius: 0, mult: 0, at: 'self' });
        _v.copy(c.wpos).setY(c.wpos.y + 0.12);
        g.vfx.ring(_v, 0.6, HEART.far, HEART.far / HEART.speed, [2.4, 3.6, 7]);
        g.vfx.ring(_v.setY(_v.y + 1), 0.6, HEART.far, HEART.far / HEART.speed, [1.2, 2, 4.4]);
        g.cam.shake(0.7);
        bus.emit('sfx', { name: 'explosion', pos: { x: c.wpos.x, y: c.wpos.y, z: c.wpos.z }, vol: 0.55 });
      }
    }
    if (this.wall >= 0) {
      const d = Math.hypot(p.x - c.wpos.x, p.z - c.wpos.z);
      const from = this.wall;
      this.wall += HEART.speed * dt;
      if (!this.met && d >= from && d < this.wall && Math.abs(p.y - c.wpos.y) < 4) {
        this.met = true;
        const i = sheltered(c.wpos.x, c.wpos.z, p.x, p.z, this.spears);
        if (i >= 0) {
          // (it takes that one, and what is left of it goes past them on both sides)
          const s = this.spears[i]!;
          this.shatter(s, (s.x - c.wpos.x) / d, (s.z - c.wpos.z) / d);
          g.cam.shake(0.5);
        } else g.mobs.hurtPlayer(c, HEART.mult, { kind: 'blast', knockback: 9 });
      }
      if (this.wall > HEART.far) this.wall = -1;
    }
    this.marks(c);
    if (this.beats < HEART.n || this.wall >= 0) return;
    this.heartT = Infinity;
    this.lee!.visible = false;
    c.mem.heart = c.mem.shut = 0;
    c.mem.spent = 1;
  }

  /** How many beats are to come, or 0 (what to tell the drifter: crowe-room.ts). */
  get toCome(): number {
    return this.heartT >= 0 && this.heartT < Infinity ? HEART.n - this.beats || 1 : 0;
  }
  /** The spears, and which are gone. */
  get shelter(): readonly { x: number; z: number; down: boolean }[] {
    return this.spears;
  }

  /** In the lee of each that still stands, away from him, the floor says so. */
  private marks(c: Mob): void {
    const L = this.lee!;
    const on = this.beats < HEART.n && this.next < HEART.every - 0.7;
    L.visible = on;
    if (!on) return;
    const k = Math.min(1, (HEART.every - 0.7 - this.next) * 4);
    this.spears.forEach((s, i) => {
      if (s.down) return L.setMatrixAt(i, NONE);
      _q.setFromAxisAngle(UP, Math.atan2(s.x - c.wpos.x, s.z - c.wpos.z));
      L.setMatrixAt(i, _m.compose(_v.set(s.x, s.y + 0.05, s.z), _q, _s.set(1, 1, k)));
    });
    L.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the spears

  private hang(): void {
    const g = this.g;
    if (!this.stand) {
      const mat = makeLit({});
      this.stand = new THREE.InstancedMesh(spear(), mat, SPEARS.length);
      this.stars = new THREE.InstancedMesh(star(), mat, SPEARS.length);
      this.tin = new THREE.InstancedMesh(plate(), mat, BOIL.bells.length);
      this.lee = new THREE.InstancedMesh(lee(), mat, SPEARS.length);
      for (const m of [this.stand, this.stars, this.tin, this.lee]) {
        m.name = 'crowe silver';
        m.frustumCulled = false;
        m.castShadow = m === this.stand || m === this.tin;
        g.gfx.scene.add(m);
      }
    }
    this.stand.visible = this.stars!.visible = true;
    this.tin!.visible = this.lee!.visible = false;
    this.spears = SPEARS.map((s) => ({ x: s.x, z: s.z, y: g.physics.groundY(s.x, HALL.y + 2, s.z, 5), down: true, falls: Infinity, tall: s.tall, lean: s.lean, col: null }));
  }

  /** One of them is in the floor. */
  private lands(s: Spear, i: number): void {
    const g = this.g;
    s.down = false;
    s.falls = 0;
    s.col = g.physics.addCylinder(_v.set(s.x, s.y + s.tall / 2, s.z), s.tall / 2, 0.4);
    _v.set(s.x, s.y + 0.2, s.z);
    g.vfx.dust(_v, 5);
    g.vfx.burst(_v, CHIPS);
    g.vfx.ring(_v, 0.3, 2.6, 0.35, [1.6, 2.6, 5]);
    g.cam.shake(0.5);
    bus.emit('sfx', { name: 'rockfall', pos: { x: s.x, y: s.y, z: s.z }, vol: 0.8 });
    bus.emit('sfx', { name: 'glass_break', pos: { x: s.x, y: s.y, z: s.z }, vol: 0.7 });
    if (i % 2 === 0) this.lamps.push(lights.add(_v.set(s.x, s.y + 1, s.z), 0x86b4ff, 7, { flicker: 0.05, intensity: 1.2 }));
  }

  private shatter(s: Spear, dx = 0, dz = 0): void {
    if (s.down) return;
    const g = this.g;
    this.off(s);
    s.down = true;
    s.falls = Infinity;
    for (const f of [0.25, 0.6, 0.9]) {
      _v.set(s.x, s.y + s.tall * f, s.z);
      g.vfx.burst(_v, { ...CHIPS, dir: _b.set(dx, 0.7, dz).normalize() });
    }
    bus.emit('sfx', { name: 'glass_break', pos: { x: s.x, y: s.y + 1, z: s.z } });
  }

  private off(s: Spear): void {
    if (s.col) this.g.physics.world.removeCollider(s.col, false);
    s.col = null;
  }

  private draw(dt: number): void {
    if (!this.stand?.visible) return;
    const g = this.g;
    this.spears.forEach((s, i) => {
      if (s.down && s.falls < Infinity && (s.falls -= dt) <= 0) this.lands(s, i);
      const up = s.falls > 0 && s.falls < Infinity;
      if (s.down && !up) this.stand!.setMatrixAt(i, NONE);
      else {
        // (it comes straight down, and faster)
        const u = up ? 1 - Math.max(0, 1 - s.falls / BOIL.fall) ** 2 : 0;
        _q.setFromEuler(_e.set(s.lean, i * 2.1, s.lean * 0.6));
        this.stand!.setMatrixAt(i, _m.compose(_v.set(s.x, s.y + (up && s.falls > BOIL.fall ? 99 : u * 12), s.z), _q, _s.set(s.tall, s.tall, s.tall)));
      }
      this.stars!.setMatrixAt(i, s.falls === 0 || (s.down && !up && this.state !== 'none' && s.falls === Infinity && this.done) ? _m.makeRotationY(i * 1.3).setPosition(s.x, s.y, s.z) : NONE);
    });
    this.stand.instanceMatrix.needsUpdate = this.stars!.instanceMatrix.needsUpdate = true;
    const k = 0.5 + 0.8 * Math.min(2, lodeLight.value);
    for (const l of this.lamps) l.intensity = k;
    if (!this.tin!.visible) return;
    for (let i = 0; i < this.plates.length; i++) {
      const p = this.plates[i]!;
      p.v.y -= 12 * dt;
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < HALL.y + 0.12) {
        p.p.y = HALL.y + 0.12;
        if (p.v.y < -1.5) g.vfx.dust(p.p, 0.8);
        p.v.set(p.v.x * 0.35, Math.abs(p.v.y) > 2 ? Math.abs(p.v.y) * 0.3 : 0, p.v.z * 0.35);
        p.spin *= 0.3;
      }
      const flat = p.p.y <= HALL.y + 0.13 && !p.v.y ? 1 : 0;
      this.tin!.setMatrixAt(i, _m.compose(p.p, _q.setFromEuler(_e.set(flat ? -Math.PI / 2 : p.spin * this.t, i * 1.7, flat ? 0 : p.spin * 0.6 * this.t)), _s.setScalar(p.size)));
    }
    this.tin!.instanceMatrix.needsUpdate = true;
  }

  /** It happens with nobody looking: they come down where they come down, each with its ring first. */
  private drop(m: Mob): void {
    this.hall.topple();
    this.hang();
    this.spears.forEach((s, i) => {
      s.falls = 1.2 + i * 0.3;
      m.hazard({ kind: 'rockfall', x: s.x, z: s.z, radius: 1.2, delay: s.falls, mult: 0.8 });
    });
    this.begin();
  }

  /** The dark half of the fight begins. */
  private begin(): void {
    this.state = 'dark';
    this.done = true;
    this.t = 0;
    if (this.who) this.who.mem.silver = 1;
  }

  // ---------------------------------------------------------------- the shots

  /** The two of them on the line between two of the spears: he in the middle, the drifter `r` off. */
  private face(m: Mob, r: number, back = false): void {
    const pl = this.g.player;
    let best = POSTS[0]!;
    for (const p of POSTS) if (Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z) < Math.hypot(best.x - pl.pos.x, best.z - pl.pos.z)) best = p;
    this.yaw = Math.atan2(best.x - HALL.x, best.z - HALL.z);
    const y = this.g.physics.groundY(HALL.x, HALL.y + 2, HALL.z, 5);
    m.put(HALL.x, y, HALL.z, back ? this.yaw + Math.PI : this.yaw);
    const [x, z] = [HALL.x + Math.sin(this.yaw) * r, HALL.z + Math.cos(this.yaw) * r];
    pl.carry(x, this.g.physics.groundY(x, HALL.y + 2, z, 5) + 0.02, z, 0);
    pl.yaw = this.yaw + Math.PI;
  }

  /** A place `f` m toward the drifter from Crowe, `s` m to the side, `y` over the floor. */
  private from(f: number, s: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const [sn, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return out.set(HALL.x + sn * f + c * s, HALL.y + y, HALL.z + c * f - sn * s);
  }

  /** White off every pipe, `k` of the way to all there is. */
  private blast(k: number, dt: number): void {
    for (let i = 0; i < 5; i++) {
      if (Math.random() > often(0.35 + 0.5 * k, dt)) continue;
      STEAM.speed[0] = 5 + 7 * k;
      STEAM.speed[1] = 8 + 9 * k;
      this.g.vfx.burst(this.hall.mouth(i, _v), STEAM);
    }
  }

  /** The first time he turns on them: up from his boots, the plate, the pipes, and the visor last. */
  private readonly meet: Intro = {
    boss: ID, name: 'Tinplate Crowe', sub: 'Nobody has dented him yet', long: 3.6, named: 1.3,
    begin: (m) => {
      this.cut = 0;
      const p = this.g.player.pos;
      this.yaw = Math.atan2(p.x - m.wpos.x, p.z - m.wpos.z);
      m.yaw = this.yaw;
      // (somebody holds a lamp to him: he is black iron in a dark hall)
      this.key ??= lights.add(_v.set(m.wpos.x + Math.sin(this.yaw - 0.7) * 3.4, m.wpos.y + 3.2, m.wpos.z + Math.cos(this.yaw - 0.7) * 3.4), 0xffc890, 8, { priority: 3, intensity: 2.2 });
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const past = (at: number): boolean => t >= at && t - dt < at;
      const h = m.body.height;
      alone(g, m, true);
      const k = Math.min(1, t / 1.9);
      const e = k * k * (3 - 2 * k);
      const [sn, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      const at = (f: number, r: number, y: number, out: THREE.Vector3): THREE.Vector3 => out.set(m.wpos.x + sn * f + c * r, m.wpos.y + y, m.wpos.z + c * f - sn * r);
      s.look(at(3.6 + 0.9 * e, -1.2 + 0.4 * e, 0.45 + 0.75 * e, _a), at(0, 0.1, h * (0.25 + 0.4 * e), _b), 44, 62, this.cut++ === 0);
      if (past(1.25)) {
        g.sound.cue('steam_burst', m.wpos);
        g.cam.shake(0.25);
      }
      if (t > 1.25 && t < 2.1) this.blast(0.5, dt);
    },
    over: (m) => {
      alone(this.g, m, false);
      if (this.key) lights.remove(this.key);
      this.key = null;
      this.g.cam.director.cutTo(this.yaw + Math.PI, -0.08);
    },
  };

  private readonly turn: Intro = {
    boss: ID, name: '', sub: '', long: BOIL.turn, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.clear();
      this.state = 'turn';
      this.who = m;
      this.cut = 0;
      this.face(m, BOIL.stands);
      this.hall.topple();
      this.hang();
      bus.emit('music:hit', { id: 'crowe_turn' });
      g.sound.cue('steam_shut', m.wpos);
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const past = (at: number): boolean => t >= at && t - dt < at;
      alone(g, m, true);
      const tall = m.body.height;
      this.heat = Math.min(1, t / 2.2);
      // two beats of it, on the music's, and then his maul on the floor
      const k = t < BOIL.beats[0] ? 0.1 : t < BOIL.beats[1] ? 0.1 + 1.3 * beat(t - BOIL.beats[0]) : t < BOIL.maul ? 0.12 + 2 * beat(t - BOIL.beats[1]) : 0.6 + 3 * Math.exp(-(t - BOIL.maul) * 1.4);
      lodeLight.value = k;
      if (past(BOIL.maul - 0.52)) m.body.attack({ kind: 'aoe', anim: 'slam', windup: 0.52, recover: 1.6, radius: 4, mult: 0, at: 'self' });
      if (past(BOIL.maul)) {
        g.vfx.ring(_v.copy(m.wpos).setY(m.wpos.y + 0.1), 0.6, 9, 0.5, [1.6, 2.8, 6]);
        g.vfx.dust(m.wpos, 6);
        g.cam.shake(0.9);
        bus.emit('sfx', { name: 'explosion', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z }, vol: 0.7 });
        this.spears.forEach((q, i) => { q.falls = BOIL.fall + 0.12 + i * 0.17; });
      }
      if (t > 0.5) this.blast(Math.min(1, t / 3), dt);
      this.shoot(t, tall, s);
    },
    over: () => {
      alone(this.g, this.who, false);
      // (broken off, and put away already: update)
      if (this.state !== 'turn') return;
      // (tapped away before they had all come down: they are down)
      this.spears.forEach((s, i) => { if (s.down) this.lands(s, i); });
      this.begin();
      const w = this.who!;
      w.mem.pipesEnd = w.time + BOIL.pipes;
      w.mem.fanAt = w.time + 1.2;
      w.mem.shoveAt = w.time + 4;
      this.g.cam.director.cutTo(this.g.player.yaw, -0.08);
    },
  };

  private shoot(t: number, tall: number, s: Stage): void {
    const was = this.cut;
    if (t < 1.15) {
      // behind him, close: the five pipes, and the glow coming up them
      this.cut = 1;
      s.look(this.from(-2.6, 0.9, tall * 0.86, _a), this.from(0, 0, tall * 0.74, _b), 40, 56, was !== 1);
    } else if (t < BOIL.maul + 0.1) {
      // over the drifter's shoulder: him in the dark, lit from under and by the walls
      this.cut = 2;
      const k = t - 1.15;
      s.look(this.from(BOIL.stands + 2.3, 1.25, 1.25, _a), this.from(0, 0, 2.4 + 0.3 * k, _b), 46, 64, was !== 2);
    } else {
      // from the floor, looking up at him with the silver coming down round him
      this.cut = 3;
      const k = Math.min(1, (t - BOIL.maul) / 2);
      s.look(this.from(5 + k * 0.6, -2, 0.45 + 0.25 * k, _a), this.from(0, 0.4, 3.1, _b), 58, 76, was !== 3);
    }
  }

  private readonly finish: Finish = {
    boss: ID, at: BOIL.last, label: 'Break it', sub: 'His boiler, with the valve shut', sting: 'crowe_finish', kill: 3.1, end: 5.2,
    ready: () => this.done && this.g.player.grounded,
    begin: (m) => {
      this.state = 'last';
      this.t = 0;
      this.cut = 0;
      this.face(m, 1.75, true);
      this.g.combat.setStance('melee', true);
      m.body.daze?.(true);
    },
    hold: (m, t, dt, _n, s) => {
      alone(this.g, m, true);
      lodeLight.value = 0.3 + 1.1 * beat(t);
      this.blast(0.25, dt);
      const was = this.cut;
      this.cut = 1;
      s.look(this.from(4.1, 1.35, 1.75, _a), this.from(0, 0, 1.75, _b), 46, 62, was !== 1);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const pl = g.player;
      alone(g, m, true);
      const past = (at: number): boolean => t >= at && t - dt < at;
      const was = this.cut;
      if (t <= 0) pl.anim.play('heavy_1', { speed: 2.4, fadeIn: 0 });
      if (past(0.16)) {
        g.sound.cue('knock_iron', m.wpos);
        g.sound.cue('hit_heavy', m.wpos);
        g.vfx.burst(m.center(_v), SPARKS);
        g.cam.shake(0.5);
        g.hitstop(0.07);
      }
      if (t < 1) {
        // the whole of it up into the silver
        this.blast(1, dt);
        lodeLight.value = 0.3 + 2.4 * t * t;
      }
      if (past(1)) {
        s.white();
        g.cam.shake(1);
        m.center(_v);
        g.vfx.explosion(_v, 5);
        g.vfx.burst(_v, CLOUD);
        bus.emit('sfx', { name: 'explosion', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z } });
        bus.emit('sfx', { name: 'steam_burst', pos: { x: m.wpos.x, y: m.wpos.y + 2, z: m.wpos.z } });
        m.body.daze?.(false);
        m.body.stagger(0);
        this.fly(m);
        // (thrown back off him)
        this.back(5.2);
      }
      // his plates ring down, and the silver goes with them
      BOIL.bells.forEach((at, i) => { if (past(at)) this.shatter(this.spears[i]!); });
      // (till the last plate is down: then it is the hall's own again)
      if (t >= 1 && this.state === 'last') lodeLight.value = Math.max(0.12, 3.6 * Math.exp(-(t - 1) * 1.5));
      if (past(BOIL.bells.at(-1)! + 0.2)) this.state = 'broke';
      const tall = g.gfx.camera.aspect < 1;
      if (t < 1) {
        this.cut = 2;
        // (from the side: the blow first, both of them whole; then up after it, and he stays in the picture)
        const up = THREE.MathUtils.smoothstep(t, 0.3, 1);
        s.look(this.from(1.2, -6.8, 0.7, _a), this.from(tall ? 0.35 : 0.9, 0, 1.7 + 1.1 * up, _b), 54, 74, was !== 2);
      } else {
        this.cut = 3;
        const k = Math.min(1, (t - 1) / 4);
        // a quarter round from the two of them: him going down, and whoever did it stood off
        this.from(1.7, 0, 1.55 - 0.25 * k, _b);
        if (tall) {
          // (a phone held upright is too narrow for the two of them: there the lens goes down with him. He fell out of the side of it)
          m.body.head(_b).lerp(m.wpos, 0.5);
          _b.y += 0.45;
        }
        s.look(this.from(0.6 + k * 0.9, -6 + k * 0.7, 0.8 + 0.35 * k, _a), _b, 50, 72, was !== 3);
      }
    },
    over: (m, _s, done) => {
      m.body.daze?.(false);
      alone(this.g, m, false);
      this.g.cam.director.cutTo(this.g.player.yaw, -0.1);
      if (!done && !m.dead) this.state = 'dark';
      else {
        for (const s of this.spears) this.shatter(s);
        this.state = 'broke';
      }
    },
  };

  /** The drifter `r` from him, on the line they are on. */
  private back(r: number): void {
    this.from(r, 0, 0, _a);
    this.g.player.carry(_a.x, this.g.physics.groundY(_a.x, HALL.y + 2, _a.z, 5) + 0.02, _a.z, 0);
  }

  private fly(m: Mob): void {
    this.tin!.visible = true;
    this.plates = BOIL.bells.map((at, i) => {
      const a = i * 2.4 + 0.6;
      const up = 5.2 + 6 * (at - 1.2);
      return { p: m.center(new THREE.Vector3()), v: new THREE.Vector3(Math.sin(a) * 3.2, up, Math.cos(a) * 3.2), spin: 6 + i, size: 0.9 + 0.25 * (i % 3), rang: false };
    });
  }
}

const CHIPS = { n: 16, speed: [3, 9] as [number, number], dir: UP, cone: 1.1, life: [0.4, 1] as [number, number], size: [0.04, 0.15] as [number, number], color: [1.5, 2.2, 3.8] as V3, gravity: 14, spread: 0.3 };
const SPARKS = { n: 22, speed: [3, 9] as [number, number], dir: UP, cone: 1.3, life: [0.3, 0.8] as [number, number], size: [0.03, 0.08] as [number, number], color: [8, 3.6, 0.9] as V3, add: true, gravity: 9 };
const STEAM = { shape: 'steam' as const, n: 1, speed: [5, 8] as [number, number], dir: UP, cone: 0.12, life: [0.6, 1.1] as [number, number], size: [0.2, 0.36] as [number, number], grow: 3.6, color: [1.25, 1.35, 1.7] as V3, alpha: 0.5, drag: 1.1 };
const CLOUD = { shape: 'steam' as const, n: 26, speed: [2, 9] as [number, number], dir: UP, cone: 1.4, life: [0.9, 2] as [number, number], size: [0.5, 1] as [number, number], grow: 3, color: [0.9, 0.93, 1] as V3, alpha: 0.6, drag: 1.8 };
