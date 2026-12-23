// The hall Crowe fights in, while he fights in it: five timber lamp posts, the
// lamps he puts out, and his furnace showing through the plate as he comes.
// (The rules: crowe-logic.ts.)
import * as THREE from 'three';
import { lodeLight } from '../base/lode';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { lights, makeLit, type PointLight } from '../render/lit';
import { CREAKS, HALL, LAST, OPENED, POSTS, rammed } from './crowe-logic';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';

const TALL = 3.9;
/** Where a post snaps. */
const SNAP = 0.8;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

/** A squared mine timber, wedged at the foot, a cap across it with two braces and a lantern under each end. */
function timber(top: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const wood = 0x7a5230;
  const dark = 0x4a3020;
  const iron = 0x2b2624;
  if (!top) {
    m.box(0, SNAP / 2, 0, 0.42, SNAP, 0.42, wood, 0.1);
    m.box(0, 0.1, 0, 0.8, 0.2, 0.5, dark, 0.1);
    m.box(0, 0.09, 0, 0.5, 0.18, 0.8, dark, 0.1);
    // the break
    for (const [x, z, h] of [[-0.12, 0.1, 0.32], [0.1, 0.12, 0.2], [0.02, -0.1, 0.42], [-0.13, -0.12, 0.16], [0.14, -0.08, 0.26]] as const) m.taper(x, SNAP + h / 2, z, 0.13, h, 0.12, 0.2, 0.2, 0xb98a55);
    return m.geometry();
  }
  // (its foot is at the break)
  const H = TALL - SNAP;
  m.box(0, H / 2, 0, 0.4, H, 0.4, wood, 0.1);
  for (const y of [0.5, H - 0.55]) m.box(0, y, 0, 0.47, 0.13, 0.47, iron, 0.5);
  m.box(0, H + 0.14, 0, 2.1, 0.3, 0.38, dark, 0.1);
  for (const s of [-1, 1]) {
    m.rod([s * 0.16, H - 0.7, 0], [s * 0.8, H + 0.02, 0], 0.075, 0.075, 5, wood, 0.1);
    m.rod([s * 0.92, H, 0], [s * 0.92, H - 0.22, 0], 0.012, 0.012, 4, iron, 0.4);
    m.cyl(s * 0.92, H - 0.27, H - 0.22, 0, 0.12, 0.05, 8, iron, 0.5);
    m.cyl(s * 0.92, H - 0.52, H - 0.27, 0, 0.07, 0.07, 8, 0x2a1c14, 0.4);
    m.cyl(s * 0.92, H - 0.57, H - 0.52, 0, 0.12, 0.12, 8, iron, 0.5);
  }
  return m.geometry();
}

/** He is dead and his survey is in the bags, but the flag that keeps him away comes with the hand-in: a save
 * made in between must not stand him up again beside Sam at the winch. (Without the survey he does come: he carries it.) */
export function ended(q: { stateOf(id: string): string; objectiveIndex(id: string): number }): boolean {
  return q.stateOf('mq12') === 'ready' || q.objectiveIndex('mq12') >= 9;
}

/** The lit glass of its two lanterns, apart: it goes out when the post is down. */
function glass(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const H = TALL - SNAP;
  for (const s of [-1, 1]) m.cyl(s * 0.92, H - 0.52, H - 0.27, 0, 0.085, 0.085, 8, [7, 4.1, 1.5]);
  return m.geometry();
}

interface Post {
  x: number;
  y: number;
  z: number;
  down: boolean;
  /** Seconds since it went, and which way. */
  t: number;
  dir: THREE.Vector3;
  col: ReturnType<Game['physics']['addCylinder']> | null;
  lamp: PointLight | null;
  /** How hard it is shaking, 0 to 1, and when it last creaked. */
  sway: number;
  creak: number;
}

export class CroweRoom implements System {
  private posts: Post[] = [];
  private stumps: THREE.InstancedMesh | null = null;
  private tops: THREE.InstancedMesh | null = null;
  private flames: THREE.InstancedMesh | null = null;
  private crowe: Mob | null = null;
  /** 1 lit, 0 out; and the hall's lamps as they burn when they burn. */
  private lit = 1;
  private hall: Map<PointLight, number> | null = null;
  private glow: PointLight | null = null;
  private hot = 0;
  private told: string | null = null;
  private calm = 0;
  /** Has he been told what the posts are for, this fight? */
  private word = false;

  constructor(private readonly g: Game) {
    g.mobs.rams = (m, dx, dz) => m.def.id === 'boss_crowe' && this.ram(m, dx, dz);
    // (after the mission's own: game.ts makes that first)
    const others = g.mobs.barred;
    g.mobs.barred = (d) => !!others?.(d) || (d.camp === 'mother_lode.crowe' && ended(g.rpg.quests));
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    const here = Math.hypot(p.x - HALL.x, p.z - HALL.z) < 46 && Math.abs(p.y - HALL.y) < 16;
    if (!here) {
      if (this.posts.length) this.strike();
      return;
    }
    if (!this.posts.length) this.raise();
    const c = (this.crowe = g.mobs.list.find((m) => m.def.id === 'boss_crowe') ?? null);
    const on = !!c && !c.dead && c.aggro;
    const shut = on && c.mem.vent! > 0;
    // called off, he has his hall put right
    this.calm = on || c?.dead ? 0 : this.calm + dt;
    if (this.calm > 3 && this.posts.some((q) => q.down)) this.mend();
    if (!on) this.word = false;
    else if (shut && !this.word) {
      this.word = true;
      // (12.36: he says it himself, story/heard.ts)
      bus.emit('script', { key: 'crowe:posts' });
    }
    this.dim(shut ? 0 : 1, dt);
    // the last of him: the fire shows through what is left of his plate, and when he has run himself out he stands open
    const last = on && !shut && (c.mem.phase ?? 1) >= 4;
    if (last && c.mem.spent === 1) {
      c.mem.spent = 0;
      c.knockOpen(LAST.spent);
      g.vfx.poof(c.center(_v), [0.9, 0.9, 0.95], 8);
      g.hud.number(c.center(_w).setY(c.wpos.y + c.body.height + 0.35), 'OPEN', 'crit');
    }
    this.furnace((shut && c.mem.shut === 1) || last ? c : null, dt);
    this.tell(last ? (c.openT > 0 ? 'He is spent. Hit him now' : 'He cannot stop. Three runs, and he is spent') : !shut ? null : c.openT > 0 ? 'He is open. Hit him now' : 'Get a lamp post between you and Crowe');
    this.shake(shut ? c : null, dt);
    this.fall(dt);
  }

  /** He has only to stand near one for it to say what it is worth: it groans, and dust comes off the cap. And with the hall dark they are the lights in it. */
  private shake(c: Mob | null, dt: number): void {
    const g = this.g;
    for (const q of this.posts) {
      if (q.lamp) q.lamp.intensity = c ? 1.25 : 1;
      const near = !!c && !q.down && Math.hypot(c.wpos.x - q.x, c.wpos.z - q.z) < CREAKS;
      q.sway += ((near ? 1 : 0) - q.sway) * Math.min(1, dt * 5);
      if (!near) continue;
      if (Math.random() < 0.3) g.vfx.burst(_v.set(q.x + Math.random() - 0.5, q.y + TALL, q.z + Math.random() - 0.5), { n: 2, speed: [0.1, 0.8], life: [0.6, 1.2], size: [0.06, 0.16], color: [0.55, 0.42, 0.3], alpha: 0.6, gravity: 5 });
      if (g.time - q.creak < 1.3) continue;
      q.creak = g.time;
      g.sound.cue('creak', _v.set(q.x, q.y + 2, q.z), 1.2);
    }
  }

  private raise(): void {
    const g = this.g;
    if (!this.tops) {
      const mat = makeLit({});
      this.stumps = new THREE.InstancedMesh(timber(false), mat, POSTS.length);
      this.tops = new THREE.InstancedMesh(timber(true), mat, POSTS.length);
      this.flames = new THREE.InstancedMesh(glass(), mat, POSTS.length);
      for (const m of [this.stumps, this.tops, this.flames]) {
        m.name = 'crowe posts';
        m.frustumCulled = false;
        m.castShadow = m !== this.flames;
        g.gfx.scene.add(m);
      }
    }
    this.stumps!.visible = this.tops.visible = this.flames!.visible = true;
    this.posts = POSTS.map(({ x, z }) => ({ x, z, y: g.physics.groundY(x, HALL.y + 2, z, 5), down: true, t: 0, dir: new THREE.Vector3(1, 0, 0), col: null, lamp: null, sway: 0, creak: 0 }));
    this.mend();
  }

  /** Every one of them up again. */
  private mend(): void {
    const g = this.g;
    for (const q of this.posts) {
      if (!q.down) continue;
      q.down = false;
      q.col = g.physics.addCylinder(_v.set(q.x, q.y + TALL / 2, q.z), TALL / 2, 0.26);
      q.lamp = lights.add(_v.set(q.x, q.y + TALL - 0.6, q.z), 0xffa050, 7.5, { flicker: 0.12 });
    }
    this.fall(0);
  }

  /** Nobody is here to see it. */
  private strike(): void {
    for (const q of this.posts) this.off(q);
    this.posts = [];
    this.relight();
    this.furnace(null, 1);
    this.tell(null);
    if (this.stumps) this.stumps.visible = this.tops!.visible = this.flames!.visible = false;
  }

  private off(q: Post): void {
    if (q.col) this.g.physics.world.removeCollider(q.col, false);
    if (q.lamp) lights.remove(q.lamp);
    q.col = null;
    q.lamp = null;
  }

  /** He has run into one: it goes, and he goes down under it. */
  private ram(m: Mob, dx: number, dz: number): boolean {
    const i = rammed(m.pos.x, m.pos.z, dx, dz, m.body.radius, this.posts);
    if (i < 0) return false;
    const g = this.g;
    const q = this.posts[i]!;
    this.off(q);
    q.down = true;
    q.t = 0;
    // (past his shoulder, not through him)
    q.dir.set(dx * 0.8 - dz * 0.6, 0, dz * 0.8 + dx * 0.6);
    _v.set(q.x, q.y + SNAP, q.z);
    g.vfx.burst(_v, { n: 26, speed: [3, 9], dir: _w.set(dx, 0.5, dz).normalize(), cone: 0.9, life: [0.4, 1], size: [0.05, 0.16], color: [0.62, 0.42, 0.24], gravity: 16 });
    g.vfx.burst(_w.copy(_v).setY(q.y + TALL - 0.6), { n: 20, speed: [1, 5], dir: UP, cone: 1.4, life: [0.3, 0.9], size: [0.03, 0.08], color: [8, 3.6, 0.9], add: true, gravity: 9 });
    g.vfx.dust(_v, 4);
    bus.emit('sfx', { name: 'explosion', pos: { x: q.x, y: q.y, z: q.z }, vol: 0.6 });
    bus.emit('sfx', { name: 'hit_heavy' });
    g.cam.shake(0.8);
    g.hitstop(0.08);
    if (m.mem.vent! > 0) {
      m.mem.vent!--;
      m.mem.shut = 0;
      m.knockOpen(m.mem.vent! > 0 ? OPENED.more : OPENED.last);
      g.hud.number(m.center(_w).setY(m.wpos.y + m.body.height + 0.35), 'OPEN', 'crit');
    }
    return true;
  }

  private fall(dt: number): void {
    if (!this.tops) return;
    this.posts.forEach((q, i) => {
      _m.makeTranslation(q.x, q.y, q.z);
      this.stumps!.setMatrixAt(i, _m);
      if (q.down) q.t += dt;
      // over in three quarters of a second, a bounce, and it lies there
      const u = Math.min(1, q.t / 0.75);
      const a = q.down ? (Math.PI / 2 + 0.16) * u * u - (u >= 1 ? 0.12 * Math.exp(-(q.t - 0.75) * 5) * Math.abs(Math.sin((q.t - 0.75) * 9)) : 0) : 0;
      _q.setFromAxisAngle(_w.set(q.dir.z, 0, -q.dir.x), a + (q.down ? 0 : q.sway * 0.03 * Math.sin(this.g.time * 23 + i)));
      this.tops!.setMatrixAt(i, _m.compose(_v.set(q.x, q.y + SNAP, q.z), _q, ONE));
      // (out as it lands)
      this.flames!.setMatrixAt(i, q.down && u >= 1 ? NONE : _m);
    });
    for (let i = this.posts.length; i < POSTS.length; i++) {
      this.stumps!.setMatrixAt(i, NONE);
      this.tops.setMatrixAt(i, NONE);
      this.flames!.setMatrixAt(i, NONE);
    }
    this.stumps!.instanceMatrix.needsUpdate = this.tops.instanceMatrix.needsUpdate = this.flames!.instanceMatrix.needsUpdate = true;
  }

  /** Every lamp in the hall down to a coal, and the silver with them. */
  private dim(to: number, dt: number): void {
    if (to === 1 && this.lit === 1) return;
    if (!this.hall) {
      this.hall = new Map();
      for (const l of lights.lights) if (l.ttl === Infinity && l !== this.glow && !this.posts.some((q) => q.lamp === l) && Math.hypot(l.pos.x - HALL.x, l.pos.z - HALL.z) < HALL.r && l.pos.y > -4 && l.pos.y < 40) this.hall.set(l, l.intensity);
    }
    this.lit = to < this.lit ? Math.max(to, this.lit - dt * 1.6) : Math.min(to, this.lit + dt * 0.8);
    const k = 0.1 + 0.9 * this.lit;
    for (const [l, was] of this.hall) l.intensity = was * k;
    lodeLight.value = 0.18 + 0.82 * this.lit;
    if (this.lit === 1) this.relight();
  }

  private relight(): void {
    for (const [l, was] of this.hall ?? []) l.intensity = was;
    this.hall = null;
    this.lit = 1;
    lodeLight.value = 1;
  }

  /** The fire in him: a glow while he hunts, and a blaze for the second before he runs. */
  private furnace(c: Mob | null, dt: number): void {
    const coming = !!c && c.landsIn() !== Infinity;
    this.hot += ((c ? (coming ? 1 : 0.35) : 0) - this.hot) * Math.min(1, dt * 9);
    if (!c) {
      if (this.glow) lights.remove(this.glow);
      this.glow = null;
      return;
    }
    c.center(_v);
    _v.x += Math.sin(c.yaw) * 0.55;
    _v.z += Math.cos(c.yaw) * 0.55;
    this.glow ??= lights.add(_v, 0xff6a22, 9, { priority: 2 });
    this.glow.pos.copy(_v);
    this.glow.intensity = 0.4 + 2.6 * this.hot;
    const v = this.g.vfx;
    if (Math.random() < 0.25 + this.hot * 0.6) v.burst(_v, { n: coming ? 3 : 1, speed: [0.5, 3], dir: UP, cone: 0.9, life: [0.2, 0.6], size: [0.03, 0.09], color: [8, 3, 0.7], add: true, gravity: -2 });
    if (coming && Math.random() < 0.6) v.burst(_v.setY(_v.y + 0.6), { n: 1, speed: [2, 5], dir: UP, cone: 0.4, life: [0.4, 0.9], size: [0.25, 0.5], grow: 2, color: [0.9, 0.9, 0.95], alpha: 0.35, drag: 1.4 });
  }

  private tell(text: string | null): void {
    if (text === this.told) return;
    this.told = text;
    bus.emit('task', { by: 'crowe', title: 'Tinplate Crowe', text });
  }
}
