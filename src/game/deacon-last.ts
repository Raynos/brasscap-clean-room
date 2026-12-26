// The Deacon's two shots, both of them of the Brass Bell (deacon-fall.ts has
// the fight between them):
//
// - the turn: up on the broken wall of his church with his arms wide, and the
//   great bell bursts out of the tower behind him, comes down past his shoulder
//   and goes through the garth and down the well, and he goes in after it;
// - the last of it: at the bottom he has hauled the bell up out of the water by
//   its own chain, and stands under it and tolls it. One shot at the chain, and
//   it comes down over him; and when it goes over on its side, he falls out of it.
//
// And the padres' water, which comes up over the floor all the while they fight:
// there is a ton and a half of bronze in the drain. Between the two shots he
// brings the rest of it down on them: to the chest, and the powder is wet. The
// way out of that is the bell again, rung by hand: three times, wading back to
// it each time, and the floor under it gives.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { input } from '../input';
import { lights, makeLit } from '../render/lit';
import { MISSION, OCULUS, room } from '../world/mission';
import { BELL, lyingBell } from '../world/mission-bell';
import type { Finish, Intro, Stage } from './boss-stage';
import type { Game } from './game';
import type { HumanBody } from './mobs/body';
import type { Mob } from './mobs/mob';

export const DEACON_LAST = 0.05;
/** Where his health stands when he lets the water in; how deep it gets, what each toll takes off that, how many it takes, seconds between two, the share of their pace it takes from whoever wades, the most seconds of it, and how long he waits for somebody who is not in the room to drown. */
export const DROWN = { at: 0.18, deep: 1.15, drops: 0.24, tolls: 3, again: 2.6, heavy: 0.45, most: 25, reach: 3.9, waits: 3 } as const;
/** The turn, by the bell's own clock (deacon-fall.ts FALL): when the lens goes round to the well, and when it is over. */
const TURN = { cut: 3.05, long: 6.2 } as const;
/** The last blow, on the beats of `deacon_finish` (audio/stings.ts): the chain slips, parts, the bell is over him; he beats on it; it goes over. */
export const LAST = { slips: [0.6, 0.79, 0.98, 1.17], parts: 1.34, down: 1.6, knocks: [2.4, 2.75, 3.1], tips: 3.45, over: 4.2, kill: 4.3, end: 7 } as const;
/** How high the bell's lip hangs over the pool's floor, and how far it drops each time the chain slips. */
const HANGS = 3.05;
const SLIP = 0.13;
/** The middle of the bell over its lip: its mesh turns about that. */
const MIDDLE = 0.95;

const TOP = MISSION.top;
const Y = room('cistern').floorY;
const POOL = new THREE.Vector3(OCULUS.x, Y, OCULUS.z);
/** The fallen stretch of the nave's south wall. */
export const WALL = { x: 94.3, z: 223.9 } as const;
/** The lens for his moment up there: low, and along the wall. */
export const WALL_LENS = { x: 89.8, up: 0.5, z: 228 } as const;
/** The drifter for the last of it: on the stones beside the pool; and where he falls out to. */
const HERE = { x: 94.6, z: 246.1 } as const;
const OUT = { x: POOL.x + 3.25, z: POOL.z + 0.6 } as const;

/** The water over the Cistern's floor: how high it comes, and how fast it comes and goes, metres a second. */
export const FLOOD = { most: 0.4, up: 0.008, down: 0.12 } as const;

/** How high the water stands after `dt` more. */
export function flooded(level: number, rising: boolean, dt: number): number {
  return rising ? Math.max(level - FLOOD.down * dt, Math.min(FLOOD.most, level + FLOOD.up * dt)) : Math.max(0, level - FLOOD.down * dt);
}

/** Where the bell's lip is over the pool's floor, `t` seconds after the shot, till it is down. */
export function lip(t: number): number {
  const slipped = LAST.slips.filter((at) => t >= at).length * SLIP;
  const u = THREE.MathUtils.clamp((t - LAST.parts) / (LAST.down - LAST.parts), 0, 1);
  return (HANGS - slipped) * (1 - u * u);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const END = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
lyingBell().multiply(new THREE.Matrix4().makeTranslation(0, MIDDLE, 0)).decompose(END.p, END.q, new THREE.Vector3());

/** How the bell goes over, `u` from 0 (mouth down in the pool) to 1 (as it lies there for good), about its middle, from the pool's floor. */
export function tipping(u: number, p: THREE.Vector3, q: THREE.Quaternion): void {
  const s = Math.sin(Math.PI * u);
  p.set(END.p.x * u - 0.45 * s, MIDDLE + (END.p.y - MIDDLE) * u + 0.42 * s, END.p.z * u);
  q.identity().slerp(END.q, u);
}

function chainShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const iron = 0x4a4038;
  // from the crown's loops, up through the neck of the well
  for (let i = 0; i < 44; i++) {
    const y = i * 0.21;
    m.push().translate(0, y, 0).rotate(0, i % 2 ? Math.PI / 2 : 0, 0);
    for (const s of [-1, 1]) m.box(s * 0.062, 0.12, 0, 0.034, 0.2, 0.04, iron, 0.55);
    for (const k of [0.02, 0.22]) m.box(0, k, 0, 0.12, 0.036, 0.04, iron, 0.55);
    m.pop();
  }
  return m.geometry();
}

/**
 * How it shines. Under the ground whatever shines glows along every face seen nearly edge on (src/base/mat.ts), and still
 * water is all one such face: at 0.9 the whole of it was a white sheet, whatever the lamps did.
 */
export const SHINE = 0.18;

export function waterShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const { c, r } = room('cistern');
  // green where the day comes down on it, near black at the walls (the edge of it is in the rock)
  const [cx, cz] = [POOL.x - c[0], POOL.z - c[2]];
  const N = 40;
  const rings: [number, [number, number, number]][] = [[0, [0.085, 0.21, 0.155]], [0.2, [0.06, 0.16, 0.12]], [0.38, [0.032, 0.09, 0.07]], [0.62, [0.018, 0.055, 0.045]], [1.12, [0.01, 0.03, 0.026]]];
  const at = (k: number, i: number): number => {
    const a = (i / N) * Math.PI * 2;
    const [f, col] = rings[k]!;
    // (its rings are about the pool, its edge is the room's)
    return m.vert(cx * (1 - f) + Math.sin(a) * r[0] * f, 0, cz * (1 - f) + Math.cos(a) * r[2] * f, col, SHINE);
  };
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
    const [p, q, s, t] = [at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1)];
    m.tri(p, q, s).tri(p, s, t);
  }
  return m.geometry();
}

/** What these need of the fight they belong to. */
export interface Falls {
  /** The bell's clock on its way down. */
  readonly t: number;
  /** The bell that moves, about its middle. */
  readonly bell: THREE.Mesh | null;
  /** They stand at the bottom together, and the fight is on. */
  readonly met: boolean;
  /** The drifter is in the room with the pool, not on its stair. */
  readonly inside: boolean;
  /** The bell belongs in the pool as things stand. */
  readonly down: boolean;
  /** The bell is down for good: whoever is met in the nave now is no part of this. */
  readonly past: boolean;
}

/** What is left of a lamp that hangs `high` over the floor, with the water `level` deep: 1 is all of it. */
export function lampOver(high: number, level: number): number {
  const left = Math.max(0, high - level) / high;
  return Math.max(0.03, left * left) * (1 - 0.35 * THREE.MathUtils.smoothstep(level, 0, 0.5));
}

export class DeaconLast {
  private chain: THREE.Mesh | null = null;
  private cord: THREE.Mesh | null = null;
  private water: THREE.Mesh | null = null;
  private level = 0;
  /** The water is over them: 'no', 'comes' (its shot), 'deep', and 'gone' when they have rung it out. */
  drowning: 'no' | 'comes' | 'deep' | 'gone' = 'no';
  private tolls = 0;
  private tollT = 0;
  private deepT = 0;
  private awayT = 0;
  private bare = false;
  private readonly swirl = new THREE.Vector3();
  private beat = 0;
  private pull = 0;
  private wallY = TOP + 1.2;
  private readonly handL = new THREE.Vector3();
  private readonly handR = new THREE.Vector3();

  constructor(
    private readonly g: Game,
    private readonly f: Falls,
  ) {
    g.bossStage?.finish(this.finish);
    g.rpg?.interact.add({
      id: 'deacon_bell', pos: { x: POOL.x, y: Y + 1, z: POOL.z }, radius: DROWN.reach, label: 'Ring the bell', icon: 'interact', kind: 'quest', priority: 6,
      enabled: () => this.drowning === 'deep' && this.tollT <= 0,
      use: () => this.toll(),
    });
  }

  /** Made while the bell is still on its way down, so that nothing has to be made at the bottom. */
  build(): void {
    if (this.chain) return;
    const mat = makeLit({});
    const add = (shape: THREE.BufferGeometry, name: string): THREE.Mesh => {
      const o = new THREE.Mesh(shape, mat);
      o.name = name;
      o.visible = false;
      o.frustumCulled = false;
      this.g.gfx.scene.add(o);
      return o;
    };
    this.chain = add(chainShape(), "the bell's chain");
    this.chain.castShadow = true;
    const cord = new MeshBuilder();
    cord.rod([0, 0, 0], [0, -1, 0], 0.024, 0.024, 6, 0x7a6546);
    this.cord = add(cord.geometry(), 'the bell rope');
    this.water = add(waterShape(), "the padres' water");
    this.water.receiveShadow = true;
  }

  /** Every frame, whatever goes on: the water comes up while the two of them are down there, and runs off after. */
  flood(dt: number): void {
    const rising = this.f.met;
    if (!rising && this.level <= 0) return;
    if (this.drowning === 'comes' || this.drowning === 'deep') {
      const to = DROWN.deep - this.tolls * DROWN.drops;
      this.level += THREE.MathUtils.clamp(to - this.level, -0.5 * dt, 0.42 * dt);
    } else this.level = flooded(this.level, rising, dt);
    const w = this.water;
    if (!w) return;
    w.visible = this.level > 0;
    const { c } = room('cistern');
    this.dim(this.level);
    w.position.set(c[0], Y - 0.02 + this.level + 0.008 * Math.sin(this.g.time * 1.3), c[2]);
  }
  /**
   * A lamp lights what is near it four times as much at half the way, and the water comes up to within a hand of the low
   * ones: it burned white under them. Each is turned down by as much as the water has come nearer, and all of them a third
   * more, so that the place goes dark round the two of them.
   */
  private dim(level: number): void {
    const step = Math.round(level * 24) / 24;
    if (step === this.dark) return;
    if (this.dark === 0) this.drowned = lights.lights.filter((l) => l.ttl === Infinity && Math.hypot(l.pos.x - POOL.x, l.pos.z - POOL.z) < 11 && l.pos.y > Y && l.pos.y < Y + 5).map((l) => ({ l, was: l.intensity }));
    this.dark = step;
    for (const { l, was } of this.drowned) l.intensity = was * lampOver(l.pos.y - Y, step);
    lights.turned++;
  }
  private dark = 0;
  private drowned: { l: (typeof lights.lights)[number]; was: number }[] = [];

  get depth(): number {
    return this.level;
  }

  // ------------------------------------------------------------------ and all of the water

  /**
   * Every frame once they have met: he has gone as low as he will before it, and then it is over them till the bell has
   * rung it out, or they have climbed out of it. It comes once. (It was forgotten when they went up the stair, and one step
   * back down brought all of it again: carried to the pool, the gun gone, and he not to be hurt, for as long as they tried.)
   */
  drown(m: Mob, dt: number, inside: boolean): void {
    const g = this.g;
    if (this.drowning === 'gone') return;
    if (this.drowning === 'no') {
      m.least = Math.ceil(m.maxHp * DROWN.at);
      const low = m.hp <= m.least + 0.5;
      // (fought on the stair, there is nobody in the room to drown: then it is any other fight)
      this.awayT = low && !inside ? this.awayT + dt : 0;
      if (this.awayT > DROWN.waits) {
        this.drowning = 'gone';
        m.least = 0;
      } else if (low && inside && !m.busy && g.player.grounded && !g.bossStage?.active) g.bossStage?.play(m, this.comes);
      return;
    }
    if (this.drowning !== 'deep') return;
    if (!inside && g.player.grounded) {
      this.dry('gone');
      m.least = 0;
      if (g.combat.armed && g.combat.stance !== 'gun') g.combat.setStance('gun');
      this.say('You are out of the water, and your powder is dry. Finish him');
      return;
    }
    m.least = Math.ceil(m.maxHp * DROWN.at);
    this.deepT += dt;
    this.tollT -= dt;
    const pl = g.player;
    // (a push dies away six times a second: this much of it takes that share off their pace)
    if (pl.mode === 'move' && pl.grounded) {
      const k = DROWN.heavy * 6 * dt * Math.min(1, this.level / 0.6);
      pl.impulse.x += (this.swirl.x - pl.vel.x) * k;
      pl.impulse.z += (this.swirl.z - pl.vel.z) * k;
    }
    this.swirl.multiplyScalar(Math.exp(-dt * 1.8));
    // (with nothing in hand, whoever is by the bell and strikes, strikes the bell)
    if (input.pressed('attack') && Math.hypot(pl.pos.x - POOL.x, pl.pos.z - POOL.z) < DROWN.reach) this.toll();
    if (Math.floor(this.deepT * 1.2) !== Math.floor((this.deepT - dt) * 1.2) && this.tollT <= 0) g.vfx.ring(_a.copy(POOL).setY(Y + 1.6), 0.5, 2, 0.8, [3, 1.9, 0.6]);
    if (this.tolls >= DROWN.tolls || this.deepT > DROWN.most) this.drained(m);
  }

  private toll(): void {
    const g = this.g;
    if (this.drowning !== 'deep' || this.tollT > 0) return;
    const pl = g.player;
    this.tolls++;
    this.tollT = DROWN.again;
    pl.yaw = Math.atan2(POOL.x - pl.pos.x, POOL.z - pl.pos.z);
    pl.anim.play('slash_1');
    g.sound.cue('bell_toll', POOL, 1.8);
    this.wave(0.8);
    g.vfx.ring(_a.copy(POOL).setY(Y + 1.4), 0.6, 6, 1, [3, 1.9, 0.6]);
    g.cam.shake(0.5);
    // it goes round with what is running out, and takes them along
    const [dx, dz] = [pl.pos.x - POOL.x, pl.pos.z - POOL.z];
    const d = Math.hypot(dx, dz) || 1;
    if (this.tolls < DROWN.tolls) this.swirl.set((dx * 0.8 - dz) / d, 0, (dz * 0.8 + dx) / d).multiplyScalar(9);
    const m = g.mobs.list.find((o) => o.def.id === 'boss_deacon' && !o.dead);
    if (m) m.knockOpen(1.6);
    if (this.tolls < DROWN.tolls) this.say(`It gives! Ring it again: ${DROWN.tolls - this.tolls}`);
  }

  private say(text: string): void {
    bus.emit('task', { by: 'deacon-fall', title: 'The Deacon', text });
  }

  private drained(m: Mob): void {
    const g = this.g;
    this.dry('gone');
    m.least = 0;
    g.sound.cue('bell_crash', POOL, 1.2);
    g.cam.shake(0.7);
    this.wave(1.4);
    m.knockOpen(4);
    g.mobs.opened(m);
    if (g.combat.armed && g.combat.stance !== 'gun') g.combat.setStance('gun');
  }

  /** The gun is dry again; `to`: whether it can come again. */
  dry(to: 'no' | 'gone'): void {
    this.drowning = to;
    this.tolls = 0;
    this.awayT = 0;
    this.swirl.set(0, 0, 0);
    if (!this.bare) return;
    this.bare = false;
    this.g.combat.lend(null);
  }

  /** He pulls the last stone out of the wall, and it all comes at once. */
  private readonly comes: Intro = {
    boss: 'boss_deacon', name: '', sub: '', long: 3.4, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.drowning = 'comes';
      this.tolls = this.deepT = this.tollT = 0;
      m.put(POOL.x - 1.2, Y + 0.6, POOL.z + 2.15, Math.atan2(4, 1.6));
      g.player.carry(HERE.x + 0.6, Y + 0.02, HERE.z + 0.7, 0);
      g.player.yaw = Math.atan2(m.wpos.x - g.player.pos.x, m.wpos.z - g.player.pos.z);
      g.sound.cue('bell_shaft', POOL, 1.4);
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const past = (at: number): boolean => t >= at && t - dt < at;
      // up on the stones of the pool, his arms wide to it, and it comes down the well and out of the walls
      m.put(POOL.x - 1.2, Y + 0.6, POOL.z + 2.15, m.yaw);
      this.arms(m, 0.75, 1.95);
      if (Math.floor(t * 14) !== Math.floor((t - dt) * 14) && t > 0.4) {
        for (let i = 0; i < 3; i++) {
          const a = t * 9 + i * 2.1;
          _b.set(POOL.x + Math.sin(a) * 1.1, OCULUS.y0 + 0.2, POOL.z + Math.cos(a) * 1.1);
          g.vfx.burst(_b, FALLS);
          _b.y = Y + this.level;
          g.vfx.burst(_b, SPLASH);
        }
        g.cam.shake(0.14);
      }
      if (past(0.5) || past(1.5) || past(2.4)) bus.emit('sfx', { name: 'splash', pos: { x: POOL.x, y: Y + 1, z: POOL.z }, vol: 1 });
      if (past(2.2)) {
        this.bare = true;
        g.combat.lend('bare');
      }
      // low over the floor, and the lens has to go up with it
      const k = Math.min(1, t / 3.2);
      s.look(_a.set(96.4 - 0.6 * k, Y + 0.75 + this.level * 0.75, 247.6 - 0.4 * k), _b.set(POOL.x - 0.4, Y + 1.9, POOL.z + 1.1), 58, 76, t <= 0);
    },
    over: (m) => {
      this.letGo(m);
      if (this.drowning !== 'comes') return;
      const g = this.g;
      this.drowning = 'deep';
      this.level = Math.max(this.level, DROWN.deep * 0.8);
      if (!this.bare) {
        this.bare = true;
        g.combat.lend('bare');
      }
      m.put(POOL.x - 3.6, Y, POOL.z + 2.4, m.yaw);
      m.mem.cd = m.time + 1.5;
      g.cam.director.cutTo(Math.atan2(POOL.x - g.player.pos.x, POOL.z - g.player.pos.z), -0.12);
      this.say(`Your powder is wet. Wade to the bell and ring it, ${DROWN.tolls} times. Or climb out by the stair`);
    },
  };

  // ------------------------------------------------------------------ the turn

  /** His arms wide, to all of it. */
  private arms(m: Mob, wide: number, high: number): void {
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    this.handL.set(m.wpos.x + c * wide + s * 0.1, m.wpos.y + high, m.wpos.z - s * wide + c * 0.1);
    this.handR.set(m.wpos.x - c * wide + s * 0.1, m.wpos.y + high, m.wpos.z + s * wide + c * 0.1);
    const anim = (m.body as HumanBody).anim;
    anim?.hold?.('L', this.handL, 'wrist');
    anim?.hold?.('R', this.handR, 'wrist');
  }
  private letGo(m: Mob): void {
    const anim = (m.body as HumanBody).anim;
    anim?.hold?.('L', null);
    anim?.hold?.('R', null);
  }

  readonly turn: Intro = {
    boss: 'boss_deacon', name: '', sub: '', long: TURN.long, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.beat = 0;
      const y = g.physics.groundY(WALL.x, TOP + 3.2, WALL.z, 4);
      this.wallY = Number.isFinite(y) ? y : TOP;
      // up on the wall, and there till it has gone by him; then after it
      m.held = false;
      m.put(WALL.x, TOP + 0.05, WALL.z - 1.7, Math.PI);
      const wall = new THREE.Vector3(WALL.x, this.wallY, WALL.z);
      m.go([
        { to: wall, s: 0.4, up: 0.5 },
        { to: wall.clone(), s: 2.55, up: 0 },
        { to: new THREE.Vector3(94.5, TOP, 226.4), s: 0.45, up: 0.5 },
        { to: new THREE.Vector3(93.6, TOP, 240.8), s: 1.85, up: 0 },
        { to: new THREE.Vector3(OCULUS.x, TOP - 1, OCULUS.z + 0.2), s: 0.7, up: 1.7 },
        { to: new THREE.Vector3(OCULUS.x, TOP - 9, OCULUS.z + 0.4), s: 0.8, up: 0 },
      ]);
    },
    frame: (m, _t, _dt, s) => {
      const t = this.f.t;
      const bell = this.f.bell!.position;
      if (t < TURN.cut) {
        // from the grass under the wall: him against the sky, and it comes out of the tower over his shoulder
        // (low, and along the wall: he, the tower and what falls out of it are one behind the other, and it rolls at the lens)
        _a.set(WALL_LENS.x, TOP + WALL_LENS.up, WALL_LENS.z);
        if (t > 0.35) m.yaw = Math.atan2(_a.x - m.wpos.x, _a.z - m.wpos.z) + 0.35;
        const up = THREE.MathUtils.smoothstep(t, 0.4, 0.8);
        if (t > 0.35 && t < 2.8) this.arms(m, 0.42 + 0.34 * up, 1.25 + 0.72 * up);
        else this.letGo(m);
        _b.set(m.wpos.x, m.wpos.y + 1.5, m.wpos.z).lerp(bell, 0.3 + 0.22 * THREE.MathUtils.smoothstep(t, 1.7, 2.8));
        s.look(_a, _b, 60, 76, this.beat !== 1);
        this.beat = 1;
        return;
      }
      this.letGo(m);
      // and from behind the well: it comes at the lens, and the ground takes it
      const k = THREE.MathUtils.clamp((t - TURN.cut) / 3, 0, 1);
      _a.set(94.3 - 0.4 * k, TOP + 1.25 + 0.5 * k, 247.3);
      _b.copy(t < 4.6 ? bell : m.wpos).lerp(POOL, 0.55).setY(TOP + 0.9);
      s.look(_a, _b, 56, 72, this.beat !== 2);
      this.beat = 2;
    },
    over: (m) => {
      this.letGo(m);
      const p = this.g.player.pos;
      this.g.cam.director.cutTo(Math.atan2(WALL.x - p.x, WALL.z + 4 - p.z), -0.1);
    },
  };

  // ------------------------------------------------------------------ the last of it

  /** The bell on its chain, its lip `y` over the pool's floor, swung by `sway`. */
  private hang(y: number, sway: number, cord: boolean): void {
    const bell = this.f.bell!;
    bell.visible = true;
    bell.position.set(POOL.x, Y + y + MIDDLE, POOL.z);
    bell.quaternion.setFromEuler(_e.set(0, 0, sway));
    bell.updateMatrixWorld();
    const c = this.chain!;
    c.visible = true;
    c.position.set(0, 1.12, 0).applyMatrix4(bell.matrixWorld);
    this.cord!.visible = cord;
    if (cord) {
      bell.localToWorld(this.cord!.position.set(0, 0.1, 0));
      _b.subVectors(this.handR, this.cord!.position);
      this.cord!.scale.set(1, _b.length() + 0.25, 1);
      this.cord!.quaternion.setFromUnitVectors(_a.set(0, -1, 0), _b.normalize());
    }
  }

  private stand(): void {
    const pl = this.g.player;
    pl.carry(HERE.x, Y + 0.02, HERE.z, 0);
    pl.yaw = Math.atan2(POOL.x - HERE.x, POOL.z - HERE.z);
  }

  /** From the stones behind the drifter: the bell in the light of its own hole, and him under it. */
  private view(s: Stage, close: number, cut: boolean): void {
    _a.set(97.3 - close * 0.75, Y + 1.3 - close * 0.2, 246.7 - close * 0.35);
    _b.set(POOL.x + close * 1.2, Y + 2.35 - close * 1.25, POOL.z + close * 0.3);
    s.look(_a, _b, 60, 78, cut);
  }

  private wave(big: number): void {
    const g = this.g;
    _a.copy(POOL).setY(Y + Math.max(0.4, this.level) + 0.05);
    for (const out of [1, 1.7]) g.vfx.ring(_a, 0.8, 3.2 * out * big, 0.8, [0.5, 1, 0.85]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      _b.set(_a.x + Math.sin(a) * 1.3, _a.y, _a.z + Math.cos(a) * 1.3);
      g.vfx.burst(_b, SPLASH);
    }
    bus.emit('sfx', { name: 'splash', pos: { x: _a.x, y: _a.y, z: _a.z }, vol: 1 });
  }

  private readonly finish: Finish = {
    boss: 'boss_deacon', at: DEACON_LAST, label: 'Shoot', sub: 'The chain', sting: 'deacon_finish', kill: LAST.kill, end: LAST.end,
    when: () => !this.f.past,
    // (it is under the bell or not at all: on the stair any ball will do for him, and soon)
    ready: () => this.f.met && this.f.inside && this.drowning === 'gone',
    unfit: 2,
    begin: (m) => {
      const g = this.g;
      this.build();
      this.beat = 0;
      this.pull = 0;
      g.world.dresser.hinges.show(BELL, false);
      m.put(POOL.x, Y + 0.05, POOL.z, Math.atan2(97.3 - POOL.x, 246.7 - POOL.z));
      this.stand();
      g.combat.lend('iron');
      this.wave(1);
    },
    hold: (m, t, dt, _n, s) => {
      const g = this.g;
      this.stand();
      this.aims();
      // he hauls, and it tolls: it is a call, and nobody is left to come
      if ((this.pull -= dt) <= 0) {
        this.pull = 2.6;
        g.sound.cue('bell_toll', this.f.bell!.position, 0.9);
        g.vfx.ring(this.f.bell!.position, 0.8, 3, 0.7, [3, 1.9, 0.6]);
        g.cam.shake(0.12);
      }
      const u = 1 - this.pull / 2.6;
      const h = m.body.height;
      const down = 0.2 * Math.sin(Math.min(1, u * 2.2) * Math.PI);
      this.handR.set(POOL.x + 0.06, m.wpos.y + h * 1.13 - down, POOL.z + 0.16);
      this.handL.set(POOL.x - 0.05, m.wpos.y + h * 1.0 - down, POOL.z + 0.18);
      const anim = (m.body as HumanBody).anim;
      anim?.hold?.('R', this.handR);
      anim?.hold?.('L', this.handL);
      const risen = 1 - (1 - Math.min(1, t / 0.8)) ** 2;
      this.hang(HANGS - 0.9 * (1 - risen), 0.075 * Math.sin(t * 2.4), true);
      // the water it lay in runs off it
      const a = t * 7;
      g.vfx.burst(_a.set(POOL.x + Math.sin(a) * 1.03, Y + HANGS, POOL.z + Math.cos(a) * 1.03), DRIP);
      this.view(s, 0, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const bell = this.f.bell!;
      const past = (at: number): boolean => t >= at && t - dt < at;
      if (t < 1.4) this.stand();
      if (t < LAST.down) this.aims();
      if (t <= 0) {
        const pl = g.player;
        _b.copy(this.chain!.position).setY(Y + 5.4);
        pl.human.sockets.handR.getWorldPosition(_a);
        g.vfx.tracer(_a.clone(), _b.clone(), 0.07);
        g.vfx.muzzle(_a.clone(), _b.clone().sub(_a).normalize(), 1.6);
        pl.anim.fire(1);
        bus.emit('sfx', { name: 'shot_revolver' });
        g.vfx.burst(_b, SPARKS);
        g.sound.cue('knock_iron', _b, 1.2);
      }
      if (t < LAST.down) {
        for (const at of LAST.slips) if (past(at)) {
          g.vfx.burst(_b.copy(POOL).setY(Y + 5.2), SPARKS);
          g.sound.cue('knock_iron', _b, 0.9);
          g.cam.shake(0.18);
        }
        // he feels it give, and looks up
        if (t >= LAST.parts) this.letGo(m);
        const up = this.chain!.position.y;
        this.hang(lip(t), 0.05 * Math.sin(t * 9) * (t < LAST.parts ? 1 : 0), t < LAST.parts);
        // (parted, the chain stays up there)
        if (t >= LAST.parts) this.chain!.position.y = Math.max(up, this.chain!.position.y);
        this.view(s, 0, false);
        return;
      }
      if (past(LAST.down)) {
        m.body.root.visible = false;
        this.wave(1.2);
        g.vfx.burst(_a.copy(POOL).setY(Y + 0.6), { ...SPLASH, n: 26, speed: [4, 9] });
        g.sound.cue('bell_crash', POOL, 1.6);
        g.cam.shake(1);
        g.hitstop(0.06);
        s.white();
      }
      // he beats on it from inside
      let rock = 0;
      for (const at of LAST.knocks) {
        if (past(at)) {
          g.sound.cue('knock_iron', POOL, 1.1);
          g.cam.shake(0.2);
        }
        if (t >= at) rock += 0.05 * Math.exp(-(t - at) * 6) * Math.sin((t - at) * 28);
      }
      const u = THREE.MathUtils.clamp((t - LAST.tips) / (LAST.over - LAST.tips), 0, 1);
      if (u < 1) {
        tipping(u * u, bell.position, bell.quaternion);
        bell.position.add(POOL);
        if (u <= 0) bell.quaternion.multiply(_q.setFromAxisAngle(_a.set(0, 0, 1), rock));
      }
      // out of the mouth of it, over the stones, and down
      const out = THREE.MathUtils.clamp((t - 3.95) / 0.5, 0, 1);
      if (out > 0 && t < LAST.kill + 0.2) {
        if (!m.body.root.visible) {
          m.body.root.visible = true;
          m.body.stagger(0);
        }
        const v = THREE.MathUtils.lerp(0.9, OUT.x - POOL.x, out);
        m.pos.set(POOL.x + v, Y + 0.02 + 0.25 * (1 - out) + 3 * out * (1 - out), THREE.MathUtils.lerp(POOL.z + 0.2, OUT.z, out));
      }
      if (past(LAST.over)) {
        bell.visible = false;
        g.world.dresser.hinges.show(BELL, true);
        this.wave(1.6);
        g.sound.cue('bell_toll', POOL, 2);
        g.vfx.ring(_a.copy(POOL).setY(Y + 0.9), 0.6, 6, 1.1, [3, 1.9, 0.6]);
        g.cam.shake(0.7);
      }
      this.view(s, THREE.MathUtils.smoothstep(t, LAST.down, LAST.tips), false);
    },
    over: (m, _s, done) => {
      const g = this.g;
      this.letGo(m);
      m.body.root.visible = true;
      for (const o of [this.chain, this.cord, this.f.bell]) if (o) o.visible = false;
      // (a save loaded in the middle of it: it hangs in its tower again)
      g.world.dresser.hinges.show(BELL, this.f.down);
      g.combat.lend(null);
      g.player.anim.aim = 0;
      g.cam.director.cutTo(g.player.yaw, -0.1);
      if (!done && !m.dead) m.put(97.3, Y, POOL.z, -Math.PI / 2);
    },
  };

  /** His iron on the chain, over the bell. */
  private aims(): void {
    const a = this.g.player.anim;
    a.aim = 1;
    a.aimYaw = 0;
    a.aimPitch = 0.85;
  }
}

const SPLASH = { n: 7, speed: [2.5, 6.5] as [number, number], dir: UP, cone: 0.7, life: [0.45, 1] as [number, number], size: [0.06, 0.22] as [number, number], color: [0.55, 0.8, 0.72] as [number, number, number], gravity: 13, spread: 0.3 };
const FALLS = { n: 5, speed: [4, 7] as [number, number], dir: new THREE.Vector3(0, -1, 0), cone: 0.12, life: [0.5, 0.8] as [number, number], size: [0.14, 0.42] as [number, number], color: [0.55, 0.8, 0.74] as [number, number, number], gravity: 12, spread: 0.3 };
const DRIP = { n: 1, speed: [0, 0.4] as [number, number], dir: UP, cone: 1, life: [0.4, 0.7] as [number, number], size: [0.02, 0.05] as [number, number], color: [0.6, 0.85, 0.78] as [number, number, number], gravity: 12 };
const SPARKS = { n: 14, speed: [2, 8] as [number, number], dir: UP, cone: 2.4, life: [0.2, 0.6] as [number, number], size: [0.03, 0.08] as [number, number], color: [7, 3.6, 0.9] as [number, number, number], add: true, gravity: 12 };
