// The hall Crowe fights in, while he fights in it: five timber lamp posts, the
// lamps he puts out, and his furnace showing through the plate as he comes.
// (The rules: crowe-logic.ts.)
import * as THREE from 'three';
import { often } from './frames';
import { lodeLight } from '../base/lode';
import { MeshBuilder } from '../chars/build';
import { B } from '../chars/humanoid';
import { bus } from '../core/events';
import { lights, makeLit, type PointLight } from '../render/lit';
import { BOSS_ON } from './boss-on';
import { CroweBoil } from './crowe-boil';
import { BOIL, CREAKS, HALL, keepsAt, LAST, limps, OPENED, PIPES, POSTS, rammed, STEP } from './crowe-logic';
import { tonicOf } from './data/kit';
import type { Game, System } from './game';
import type { HumanBody } from './mobs/body';
import type { Mob } from './mobs/mob';

const TALL = 3.9;
/** Where a post snaps. */
const SNAP = 0.8;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const _s = new THREE.Vector3();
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

/** One of the pipes on his back: a collar at the plate, and an open mouth that leans away from him. Its foot is at the origin. */
function pipe(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const [brass, iron] = [0x7d5226, 0x2b2624];
  m.rod([0, -0.06, 0], [0, 0.36, 0], 0.033, 0.033, 8, brass, 0.5);
  m.rod([0, 0.35, 0], [0, 0.46, -0.05], 0.033, 0.05, 8, brass, 0.5);
  m.rod([0, 0.1, 0], [0, 0.14, 0], 0.046, 0.046, 8, iron, 0.5);
  m.rod([0, 0.27, 0], [0, 0.3, 0], 0.044, 0.044, 8, iron, 0.5);
  return m.geometry();
}
/** Where each stands against his breast bone, and how tall (an organ's, the middle one highest). The first to go is the last of them. */
const ON_BACK: readonly (readonly [number, number])[] = [[0, 1], [-0.1, 0.9], [0.1, 0.9], [-0.2, 0.74], [0.2, 0.74]];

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
  private pipes: THREE.InstancedMesh | null = null;
  private last: Mob | null = null;
  /** 1 lit, 0 out; and the hall's lamps as they burn when they burn. */
  private lit = 1;
  private hall: Map<PointLight, number> | null = null;
  private glow: PointLight | null = null;
  private hot = 0;
  private told: string | null = null;
  private calm = 0;
  /** Has he been told what the posts are for, this fight? */
  private word = false;
  /** Blows from behind on the pipe that is next to go, and when the last one counted. */
  private struck = 0;
  private struckAt = -9;

  /** His boiler with the valve shut, and what comes of it (boss-on.ts). */
  private readonly boil: CroweBoil | null;

  constructor(private readonly g: Game) {
    this.boil = BOSS_ON.crowe ? new CroweBoil(g, { topple: () => this.topple(), mouth: (i, out) => this.mouth(i, out) }) : null;
    g.mobs.pipeHit = (m, at) => this.pipe(m, at);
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
    const c = g.mobs.list.find((m) => m.def.id === 'boss_crowe') ?? null;
    const on = !!c && !c.dead && c.aggro;
    const shut = on && c.mem.vent! > 0;
    // called off, he has his hall put right
    this.calm = on || c?.dead ? 0 : this.calm + dt;
    const boil = this.boil;
    // (or he is at it again from the beginning before that)
    // (or it is another of him, a save loaded in the middle: he was given no posts to be run into)
    const other = !!c && !!this.last && c !== this.last;
    this.last = c ?? this.last;
    const again = on && boil?.state === 'dark' && (c.mem.phase ?? 1) < STEP.pipes;
    if (again || other || (this.calm > 3 && (this.posts.some((q) => q.down) || (boil && boil.state !== 'none')))) this.mend();
    if (!on) this.word = false;
    else if (shut && !this.word) {
      this.word = true;
      // (12.36: he says it himself, story/heard.ts)
      bus.emit('script', { key: 'crowe:posts' });
    }
    this.dim(shut || boil?.dark ? 0 : 1, dt);
    const step = c?.mem.phase ?? 1;
    if (c?.dead) this.reached = this.falls = 0;
    if (c?.dead) this.lame = null;
    if (on || g.state.dead) this.bottle(step, c);
    const men = on && c.mem.men === 1 ? this.men(c) : 0;
    const pipes = on ? (c.mem.pipes ?? 0) : 0;
    // the last of him: the fire shows through what is left of his plate, and when he has run himself out he stands open
    const last = on && step >= STEP.last;
    if (last) this.rounds(c);
    if (c && !c.dead) c.least = Math.ceil(c.maxHp * keepsAt(step, c.openT <= 0 && (last || shut || men > 0 || pipes > 0 || c.mem.heart === 1), c.mem.round ?? 0, c.mem.rounds ?? LAST.rounds.plain));
    // (what was in the air when the last of it began does not take him before the last blow has)
    if (c && !c.dead && g.bossStage?.active) c.least = Math.max(c.least, Math.ceil(c.maxHp * BOIL.last));
    this.back(c, step < STEP.pipes || boil?.state === 'turn' ? ON_BACK.length : pipes);
    if (pipes > 0) this.jets(pipes, dt);
    this.furnace((shut && c.mem.shut === 1) || last || (c && !c.dead && boil?.dark) ? c : null, dt);
    const open = !!c && c.openT > 0;
    this.tell(
      boil?.toCome && on ? `Get behind the silver: ${boil.toCome} more` : last ? (open ? 'He is spent. Hit him now' : boil?.dark ? 'He cannot stop. Run him into the silver' : 'He cannot stop. Three runs, and he is spent')
      : shut || pipes > 0 ? (open ? 'He is open. Hit him now' : shut ? 'Get a lamp post between you and Crowe' : pipes > 1 ? `His boiler is running over. Get behind him: ${pipes} pipes` : 'One pipe left. Get behind him')
      : men > 0 ? 'He keeps behind his plate. Put his men down first'
      : open && step === STEP.pipes ? 'He is open. Hit him now' : null,
    );
    this.shake(shut ? c : null, dt);
    this.fall(dt);
    boil?.update(c, dt);
  }

  private had = 0;
  private fell = false;
  private reached = 0;
  /** How often they have fallen to him; and what he is still to be brought down to for it. */
  private falls = 0;
  private lame: ReturnType<typeof limps> = null;
  /**
   * Whoever comes to the next part of it hurt, and with nothing left to drink, finds a bottle; and two when they come at him again (one more each time)
   * after he has had them. (The bot with the gear of four levels under fell to him with 9 in the 100 of him to go, and
   * had none for its other tries.)
   */
  private bottle(step: number, c: Mob | null = null): void {
    const st = this.g.state;
    if (st.dead) {
      if (this.had) this.reached = Math.max(this.reached, this.had);
      if (this.had > 0) this.falls++;
      this.fell ||= this.had > 0;
      this.had = 0;
      return;
    }
    // (he may still be on his way back to his place, and is whole again only when he is there: it waits for that)
    const lame = this.lame;
    if (c && lame && c.aggro && c.hp >= c.maxHp * 0.9) {
      this.lame = null;
      c.hp = Math.ceil(c.maxHp * lame.hp);
      c.mem.phase = lame.from;
      // (no more of it for them than there has to be: PAR)
      c.mem.began = this.g.time - 300;
      bus.emit('toast', { text: 'Crowe has not mended his plate since the last time', kind: 'info' });
    }
    if (step === this.had) return;
    this.had = step;
    const again = this.fell;
    this.fell = false;
    if (again) this.lame = limps(this.reached, this.falls);
    if (st.bestTonic() || (!again && (step < STEP.shut || st.save.hp > st.maxHp * 0.6))) return;
    const n = again ? Math.min(4, 1 + this.falls) : 1;
    st.giveItem(tonicOf(st.save.level), n);
    bus.emit('toast', { text: again ? `${['Two', 'Three', 'Four'][n - 2]} bottles, out of Crowe's own stores` : "A bottle rolls out of Crowe's stores", kind: 'loot' });
  }

  /** How many of his are still up: he waits behind them (brains.ts croweMen). */
  private men(c: Mob): number {
    let n = 0;
    for (const m of this.g.mobs.list) if (m !== c && !m.dead && m.camp === c.camp && !m.leaving) n++;
    if (c.mem.menLeft === undefined) this.g.sound.cue('whistle_long', c.center(_v), 0.9);
    c.mem.menLeft = n;
    return Math.max(n, 1);
  }

  /** The last of him goes in rounds: spent, he can be brought so far down, and then he is off again. */
  private rounds(c: Mob): void {
    const g = this.g;
    const mem = c.mem;
    mem.round ??= 0;
    if (mem.spent === 1) {
      mem.spent = 0;
      mem.open = 1;
      c.knockOpen(LAST.spent);
      g.vfx.poof(c.center(_v), [0.9, 0.9, 0.95], 8);
      g.hud.number(c.center(_w).setY(c.wpos.y + c.body.height + 0.35), 'OPEN', 'crit');
      return;
    }
    if (mem.open !== 1) return;
    const more = mem.round < (mem.rounds ?? LAST.rounds.plain) - 1;
    const down = more && c.hp <= c.least;
    if (!down && c.openT > 0) return;
    mem.open = 0;
    if (more) mem.round++;
    if (!down) return;
    // (he has had enough of that: up, in a ring of steam, and at them)
    c.shut();
    c.staggerT = 0.3;
    mem.runAt = c.time + 0.9;
    g.vfx.ring(_v.copy(c.wpos).setY(c.wpos.y + 0.1), 0.5, 3.4, 0.4, [6, 3, 1.2]);
    bus.emit('sfx', { name: 'steam_burst', pos: { x: c.wpos.x, y: c.wpos.y + 1.5, z: c.wpos.z } });
  }

  /** The pipes go with his back; those that have burst are stubs. */
  private back(c: Mob | null, whole: number): void {
    const chest = (c?.body as HumanBody | undefined)?.human?.rig?.bones[B.chest];
    chest?.updateWorldMatrix(true, false);
    for (let i = 0; i < ON_BACK.length; i++) {
      const [x, tall] = ON_BACK[i]!;
      if (!chest) this.pipes!.setMatrixAt(i, NONE);
      else this.pipes!.setMatrixAt(i, _m.compose(_v.set(x, 0.02, -0.235), _q.setFromAxisAngle(_w.set(1, 0, 0), -0.1), _s.set(1, i < whole ? tall : 0.3, 1)).premultiply(chest.matrixWorld));
    }
    this.pipes!.instanceMatrix.needsUpdate = true;
  }

  /** The mouth of one of them, in the world. */
  private mouth(i: number, out: THREE.Vector3): THREE.Vector3 {
    // (the room is dressed in its first frame, and his entrance may be before it: then it is about where they will be)
    if (!this.pipes) {
      const c = this.g.mobs.list.find((m) => m.def.id === 'boss_crowe');
      return c ? out.set(c.wpos.x, c.wpos.y + 2.2, c.wpos.z) : out.set(HALL.x, HALL.y + 2.2, HALL.z);
    }
    this.pipes.getMatrixAt(i, _m);
    return out.set(0, 0.46, -0.05).applyMatrix4(_m);
  }

  /** Those still whole blow white off his back, high enough to be seen over him from in front. */
  private jets(n: number, dt: number): void {
    const v = this.g.vfx;
    for (let i = 0; i < n; i++) {
      if (Math.random() > often(0.28, dt)) continue;
      v.burst(this.mouth(i, _v), { shape: 'steam', n: 1, speed: [5, 8], dir: UP, cone: 0.16, life: [0.45, 0.85], size: [0.16, 0.3], grow: 3.2, color: [0.95, 0.95, 1], alpha: 0.5, drag: 1.6 });
    }
  }

  /** A blow from behind while the boiler runs over: so many, and a pipe goes; the last of them opens him. */
  private pipe(m: Mob, at: THREE.Vector3): void {
    const g = this.g;
    if (m.openT > 0 || m.time - this.struckAt < PIPES.gap) return;
    if (m.time - this.struckAt > 30) this.struck = 0;
    this.struckAt = m.time;
    this.struck++;
    g.sound.cue('knock_iron', at, 0.9);
    if (this.struck < PIPES.blows) return;
    this.struck = 0;
    const mem = m.mem;
    mem.pipes!--;
    const p = this.mouth(Math.min(ON_BACK.length - 1, mem.pipes!), _v);
    g.vfx.burst(p, { n: 16, speed: [3, 9], dir: _w.set(-Math.sin(m.yaw), 0.5, -Math.cos(m.yaw)).normalize(), cone: 0.9, life: [0.5, 1.1], size: [0.18, 0.5], grow: 2.2, color: [0.95, 0.95, 1], alpha: 0.55, drag: 1.6 });
    g.vfx.burst(p, { n: 14, speed: [3, 8], dir: _w, cone: 1, life: [0.3, 0.8], size: [0.03, 0.08], color: [8, 3.6, 0.9], add: true, gravity: 9 });
    bus.emit('sfx', { name: 'steam_burst', pos: { x: p.x, y: p.y, z: p.z } });
    bus.emit('sfx', { name: 'hit_heavy' });
    g.cam.shake(0.45);
    g.hitstop(0.07);
    if (mem.pipes! > 0) {
      m.stun(1.7);
      mem.jerk = m.time + 1.9;
      return;
    }
    mem.shut = mem.turnRate = 0;
    m.knockOpen(PIPES.open);
    g.hud.number(m.center(_w).setY(m.wpos.y + m.body.height + 0.35), 'OPEN', 'crit');
  }

  /** He has only to stand near one for it to say what it is worth: it groans, and dust comes off the cap. And with the hall dark they are the lights in it. */
  private shake(c: Mob | null, dt: number): void {
    const g = this.g;
    for (const q of this.posts) {
      if (q.lamp) q.lamp.intensity = c ? 1.25 : 1;
      const near = !!c && !q.down && Math.hypot(c.wpos.x - q.x, c.wpos.z - q.z) < CREAKS;
      q.sway += ((near ? 1 : 0) - q.sway) * Math.min(1, dt * 5);
      if (!near) continue;
      if (Math.random() < often(0.3, dt)) g.vfx.burst(_v.set(q.x + Math.random() - 0.5, q.y + TALL, q.z + Math.random() - 0.5), { n: 2, speed: [0.1, 0.8], life: [0.6, 1.2], size: [0.06, 0.16], color: [0.55, 0.42, 0.3], alpha: 0.6, gravity: 5 });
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
      this.pipes = new THREE.InstancedMesh(pipe(), mat, ON_BACK.length);
      for (const m of [this.stumps, this.tops, this.flames, this.pipes]) {
        m.name = 'crowe posts';
        m.frustumCulled = false;
        m.castShadow = m !== this.flames;
        g.gfx.scene.add(m);
      }
    }
    this.stumps!.visible = this.tops.visible = this.flames!.visible = this.pipes!.visible = true;
    this.posts = POSTS.map(({ x, z }) => ({ x, z, y: g.physics.groundY(x, HALL.y + 2, z, 5), down: true, t: 0, dir: new THREE.Vector3(1, 0, 0), col: null, lamp: null, sway: 0, creak: 0 }));
    this.mend();
  }

  /** Every one of them up again. */
  private mend(): void {
    const g = this.g;
    this.boil?.clear();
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
    this.boil?.clear();
    for (const q of this.posts) this.off(q);
    this.posts = [];
    this.relight();
    this.furnace(null, 1);
    this.tell(null);
    if (this.stumps) this.stumps.visible = this.tops!.visible = this.flames!.visible = this.pipes!.visible = false;
  }

  private off(q: Post): void {
    if (q.col) this.g.physics.world.removeCollider(q.col, false);
    if (q.lamp) lights.remove(q.lamp);
    q.col = null;
    q.lamp = null;
  }

  /** All that are left go over, outward from the middle. */
  private topple(): void {
    for (const q of this.posts) {
      if (q.down) continue;
      this.off(q);
      q.down = true;
      q.t = 0;
      q.dir.set(q.x - HALL.x, 0, q.z - HALL.z).normalize();
      this.g.vfx.dust(_v.set(q.x, q.y + SNAP, q.z), 3);
    }
  }

  /** He has run into one: it goes, and he goes down under it. */
  private ram(m: Mob, dx: number, dz: number): boolean {
    const i = rammed(m.pos.x, m.pos.z, dx, dz, m.body.radius, this.posts);
    if (i < 0) return this.boil?.ram(m, dx, dz) ?? false;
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
    if (Math.random() < often(0.25 + this.hot * 0.6, dt)) v.burst(_v, { n: coming ? 3 : 1, speed: [0.5, 3], dir: UP, cone: 0.9, life: [0.2, 0.6], size: [0.03, 0.09], color: [8, 3, 0.7], add: true, gravity: -2 });
    if (coming && Math.random() < often(0.6, dt)) v.burst(_v.setY(_v.y + 0.6), { n: 1, speed: [2, 5], dir: UP, cone: 0.4, life: [0.4, 0.9], size: [0.25, 0.5], grow: 2, color: [0.9, 0.9, 0.95], alpha: 0.35, drag: 1.4 });
  }

  private tell(text: string | null): void {
    if (text === this.told) return;
    this.told = text;
    bus.emit('task', { by: 'crowe', title: 'Tinplate Crowe', text });
  }
}
