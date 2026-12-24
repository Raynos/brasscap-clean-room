// Old Thunder is ridden. Hurt to six tenths he throws a ring of stone teeth up
// round the two of them: something to stand behind, and something for him to
// break his own head on when he comes at the drifter under the ground. Worn
// down further he has to lay his head on the ground to breathe, and the rope
// somebody hung on his horn long ago can be caught. Then the drifter stands on
// his skull and steers him, stone by stone, into his own teeth; and the last of
// it is in the air over his open mouth, with one shot.
//
// Nothing is lost by missing the rope or being thrown: his head comes down again.
import * as THREE from 'three';
import { MeshBuilder, mixCol, shade, type Col } from '../chars/build';
import type { Wyrm } from '../chars/creatures';
import { bus } from '../core/events';
import { Rng } from '../core/noise';
import { input } from '../input';
import { atmo } from '../render/atmosphere';
import { makeLit } from '../render/lit';
import { bedAt, BEDS } from '../world/beds';
import { fracture } from '../world/props/fracture';
import { rock } from '../world/props/nature';
import type { Finish, Intro, Stage } from './boss-stage';
import type { Shot } from './director-logic';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';
import type { CreatureBody } from './mobs/body';
import { RopeLine } from './rope-line';
import { cameUp, rein, RIDE, risen, struck, TEETH, THUNDER_AT, toothAt } from './thunder-logic';

const ID = 'boss_old_thunder';
const SKULL = 11;
/** The stone teeth, and the seconds they take to go back into the ground. */
const SINKS = 2.5;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

interface Tooth {
  x: number;
  y: number;
  z: number;
  turn: number;
  size: number;
  /** Standing whole; or broken down to a stump. */
  up: boolean;
  /** How far out of the ground it is, 0..1. */
  out: number;
  solid: unknown;
}

/** How the teeth differ: a seed, how far they lean over, and the slabs each is made of: place, half width, height, all in its own height. */
const KINDS: { seed: number; lean: number; slabs: [x: number, z: number, r: number, h: number][] }[] = [
  { seed: 11, lean: 0.24, slabs: [[0, -0.02, 0.15, 1], [0.15, 0.05, 0.1, 0.62], [-0.13, 0.07, 0.09, 0.36]] },
  { seed: 29, lean: 0.38, slabs: [[0.02, 0, 0.135, 0.94], [-0.14, 0.01, 0.11, 0.7], [0.12, 0.1, 0.08, 0.27]] },
  { seed: 47, lean: 0.13, slabs: [[-0.04, 0, 0.17, 0.72], [0.14, -0.02, 0.12, 0.52], [0.02, 0.15, 0.09, 0.24]] },
  { seed: 83, lean: 0.3, slabs: [[0.07, -0.02, 0.12, 0.83], [-0.09, 0, 0.13, 0.56], [-0.2, 0.06, 0.07, 0.3], [0.17, 0.08, 0.07, 0.4]] },
];

/** The rock at a height, as the walls round the meadow show it (world/places/crag.ts bandAt), and a little further from the red of the ground. */
function bandAt(y: number, hard: boolean): Col {
  const c = mixCol(BEDS[bedAt(y)]!.c, 0x7a3428, 0.4);
  return hard ? mixCol(c, 0xc58a5c, 0.5) : mixCol(c, 0x5a3440, 0.45);
}

/** A block broken from a bed, its corners clipped and a seam cut into it (props/fracture.ts), set down in `m` where `m` is. */
function broken(m: MeshBuilder, rng: Rng, rx: number, ry: number, rz: number, col: Col): void {
  const one = new MeshBuilder();
  rock(one, rng, rx, ry, rz, col, { style: 'block', sink: 0.16 });
  const cut = fracture(one, rng.int(1, 9999), Math.min(rx, ry) * 1.5, col);
  m.grainPush(2);
  const first = m.count;
  for (let i = 0; i < cut.count; i++) m.vert(cut.pos[i * 3]!, cut.pos[i * 3 + 1]!, cut.pos[i * 3 + 2]!, [cut.col[i * 4]!, cut.col[i * 4 + 1]!, cut.col[i * 4 + 2]!], 0);
  for (let i = 0; i < cut.idx.length; i += 3) m.tri(first + cut.idx[i]!, first + cut.idx[i + 1]!, first + cut.idx[i + 2]!);
  m.grainPop();
}

/**
 * A tooth of the rock under the meadow, a metre tall: slabs of it broken along the joints and standing together, unequal,
 * the land's own beds running through them all on one slant, each slab with its top snapped off askew; it leans in, and
 * stands in the wet dark earth it came up through.
 */
function toothShape(kind: (typeof KINDS)[number]): THREE.BufferGeometry {
  type P = [number, number, number];
  const m = new MeshBuilder();
  const rng = new Rng(kind.seed);
  // the beds, uneven: where each ends, and whether it is hard
  const beds: { to: number; hard: boolean }[] = [];
  for (let y = -0.02, hard = false; y < 1.3; hard = !hard) {
    y += hard ? rng.range(0.03, 0.11) : rng.range(0.09, 0.27);
    beds.push({ to: y, hard });
  }
  const dip = [rng.range(-0.35, 0.35), rng.range(0.1, 0.4)] as const;
  const tri = (p: P, q: P, t: P, col: Col): void => {
    const f = m.count;
    for (const v of [p, q, t]) m.vert(v[0], v[1], v[2], v[1] < 0.08 ? mixCol(col, 0x2e1712, 0.7) : col, 0);
    m.tri(f, f + 1, f + 2);
  };
  m.grainPush(2);
  for (const [cx, cz, r, h] of kind.slabs) {
    const N = rng.int(5, 6);
    const flat = rng.range(0.62, 0.85);
    const yaw = rng.range(-0.5, 0.5);
    const corner = Array.from({ length: N }, (_, k) => ({ a: ((k + rng.range(-0.3, 0.3)) / N) * Math.PI * 2, r: rng.range(0.82, 1.15) }));
    // the break: a plane, steep, falling to one side
    const [bx, bz] = [rng.range(-1.7, 1.7), rng.range(0.4, 1.5)];
    const put = (x: number, y: number, z: number): P => [cx + x, y, cz + z - kind.lean * (0.45 * Math.max(0, y) + 0.55 * Math.max(0, y) ** 2)];
    const ring = (y: number, wide: number, last: boolean): P[] =>
      corner.map((c) => {
        const u = Math.max(0, y) / h;
        const w = r * c.r * wide * (1 - 0.42 * u ** 1.6) * rng.range(0.95, 1.05);
        const [x, z] = [Math.sin(c.a + yaw) * w, Math.cos(c.a + yaw) * w * flat];
        return put(x, last ? h + bx * x + bz * z : y + dip[0] * (cx + x) + dip[1] * (cz + z), z);
      });
    let low = ring(-0.14, 1.04, false);
    let k = 0;
    for (const b of beds) {
      const last = b.to > h - 0.13;
      const col = shade(bandAt(250 + (b.to + 0.05) * TEETH.tall, b.hard), rng.range(0.9, 1.08));
      const top = ring(b.to, b.hard ? 1.04 : 0.97, last);
      for (let c = 0; c < N; c++) {
        const d = (c + 1) % N;
        const tone = 0.88 + 0.2 * Math.abs(Math.sin(c * 2.9 + k * 1.3 + kind.seed));
        tri(low[c]!, low[d]!, top[d]!, shade(col, tone));
        tri(low[c]!, top[d]!, top[c]!, shade(col, tone * 0.95));
      }
      low = top;
      k++;
      if (!last) {
        // (the next bed starts a little in from this one, or a little out over it)
        const next = ring(b.to + 0.004, b.hard ? 0.95 : 1.05, false);
        for (let c = 0; c < N; c++) {
          const d = (c + 1) % N;
          const lip = shade(b.hard ? 0xb98058 : 0x4a2622, 0.95);
          tri(low[c]!, low[d]!, next[d]!, lip);
          tri(low[c]!, next[d]!, next[c]!, lip);
        }
        low = next;
        continue;
      }
      // the fresh break, paler than anything the weather has been at
      const mid: P = [0, 0, 0];
      for (const v of low) for (const a of [0, 1, 2] as const) mid[a] += v[a] / N;
      mid[1] -= 0.012;
      for (let c = 0; c < N; c++) tri(low[c]!, low[(c + 1) % N]!, mid, shade(0xc08a62, 0.9 + 0.16 * (c % 2)));
      break;
    }
  }
  // what it threw up: wet earth, dark, and blocks of its own rock tipped out round the hole
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const out = rng.range(0.2, 0.36);
    const own = i % 4 === 0;
    m.push().translate(Math.sin(a) * out, own ? 0 : -0.012, Math.cos(a) * out).rotate(rng.range(-0.5, 0.5), a, rng.range(-0.5, 0.5));
    if (own) broken(m, rng, rng.range(0.05, 0.08), rng.range(0.05, 0.09), rng.range(0.04, 0.06), bandAt(251 + i, i % 8 === 0));
    else rock(m, rng, rng.range(0.05, 0.1), rng.range(0.035, 0.07), rng.range(0.05, 0.09), i % 3 ? 0x2e1712 : 0x4a271c, { cheap: true });
    m.pop();
  }
  m.grainPop();
  return m.geometry();
}

/** One lump of it, half a metre across, for when it bursts. */
function lumpShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // (about its own middle, which it turns by)
  m.push().translate(0, -0.35, 0);
  broken(m, new Rng(5), 0.5, 0.8, 0.42, bandAt(254, true));
  m.pop();
  return m.geometry();
}
const LUMPS = 22;
interface Lump {
  p: THREE.Vector3;
  v: THREE.Vector3;
  size: number;
  spin: number;
  turn: number;
  t: number;
}

type State = 'none' | 'turn' | 'ring' | 'bow' | 'ride' | 'last' | 'sinking';

export class ThunderRide implements System {
  state: State = 'none';
  /** Stones he has been ridden into. */
  crashes = 0;
  readonly teeth: Tooth[] = [];
  private readonly kinds: THREE.InstancedMesh[] = [];
  private lumps: THREE.InstancedMesh | null = null;
  private readonly chunks: Lump[] = [];
  private rope: RopeLine | null = null;
  private t = 0;
  private bowAt = 0;
  private own = 0;
  private calm = 0;
  private stun = 0;
  private yaw = 0;
  private bank = 0;
  private beat = 0;
  private ropeT = -1;
  private last = false;
  private readonly spot = { x: 0, y: 0, z: 0 };
  private readonly eye = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly horn = new THREE.Vector3();
  private readonly fall = new THREE.Vector3();
  private view: Shot | null = null;
  private dir = 0;

  constructor(private readonly g: Game) {
    g.bossStage.intro(this.intro);
    g.bossStage.finish(this.finish);
    g.rpg.interact.add({
      id: 'thunder:rope', pos: this.spot, radius: 3, label: 'Rope his horn', icon: 'lariat', kind: 'lariat', priority: 5,
      enabled: () => this.state === 'bow' && this.t > 0.5 && this.t < RIDE.bow && this.ropeT < 0 && g.player.grounded && g.player.mode === 'move' && this.off(this.horn) < RIDE.reach,
      use: () => this.catchHim(),
   });
  }

  private foe(): Mob | null {
    return this.g.mobs.list.find((m) => m.def.id === ID && !m.dead) ?? null;
  }
  private off(p: THREE.Vector3): number {
    return p.distanceTo(this.g.player.pos);
  }
  private body(m: Mob): Wyrm {
    return (m.body as CreatureBody).c as Wyrm;
  }
  /** The top of his skull, or the horn the rope hangs on, in the world. */
  private skull(m: Mob, out: THREE.Vector3, horn = false): THREE.Vector3 {
    const b = this.body(m).rig.bones[SKULL]!;
    b.updateWorldMatrix(true, false);
    return b.localToWorld(horn ? out.set(0.287, 0.05, 0.1) : out.set(0, 0.1, -0.33));
  }
  private pose(m: Mob, to: Partial<Record<'bow' | 'ride' | 'rear' | 'gape' | 'fell', number>>, k: number): void {
    const s = this.body(m).canyon!.set;
    for (const key of ['bow', 'ride', 'rear', 'gape', 'fell'] as const) s[key] += ((to[key] ?? 0) - s[key]) * k;
    s.bank = this.bank;
  }

  // ---------------------------------------------------------------- frame

  private who: Mob | null = null;

  update(dt: number): void {
    const g = this.g;
    const m = this.foe();
    // (gone alive, a save loaded or his camp put away: the ring is not for whoever comes back)
    if (this.who && m !== this.who && !this.who.dead && this.state !== 'none' && this.state !== 'sinking') {
      if (this.state === 'ride') this.thrown(null, false);
      this.sink();
    }
    this.who = m;
    if (this.state === 'none' && !m) return;
    this.t += dt;
    const on = !!m && m.aggro && !g.state.dead;
    // nobody left to fight it: the stones go back where they came from
    if (this.state !== 'none' && this.state !== 'sinking' && this.state !== 'last' && this.state !== 'turn') {
      this.calm = on ? 0 : this.calm + dt;
      if (this.calm > 0 && this.state === 'ride') this.thrown(m, false);
      if (this.calm > (m ? 6 : 12)) this.sink();
    }
    if (m) this.fight(m, dt, on);
    if (this.state === 'sinking') {
      for (const k of this.teeth) k.out = Math.max(0, k.out - dt / SINKS);
      if (this.t > SINKS) this.gone();
    }
    this.flyRope(m, dt);
    this.stones(dt);
  }

  private fight(m: Mob, dt: number, on: boolean): void {
    const g = this.g;
    const before = this.state === 'none' || this.state === 'sinking' || this.state === 'turn';
    m.least = this.last ? 0 : Math.ceil(m.maxHp * (before ? THUNDER_AT.teeth : this.crashes ? THUNDER_AT.crash[this.crashes - 1]! : THUNDER_AT.bows));
    if (!on || g.bossStage.active) return;
    switch (this.state) {
      case 'none':
        if (m.hp <= m.least + 0.5 && !m.burrowed && !m.busy && this.near()) g.bossStage.play(m, this.turn);
        break;
      case 'ring':
        this.pose(m, {}, Math.min(1, dt * 4));
        this.ownTeeth(m);
        // spent: his head has to come down
        if (m.hp <= Math.ceil(THUNDER_AT.bows * m.maxHp) + 0.5 && g.time >= this.bowAt && !m.burrowed && !m.busy && !m.staggered && this.off(m.wpos) < 34) {
          this.state = 'bow';
          this.t = 0;
          m.hush();
          m.held = true;
          bus.emit('sfx', { name: 'growl', pos: { x: m.wpos.x, y: m.wpos.y + 2, z: m.wpos.z }});
          bus.emit('task', { by: ID, title: 'Old Thunder', text: 'Rope his horn while his head is down' });
          g.vfx.dust(m.wpos, 4);
        }
        break;
      case 'bow': {
        m.held = true;
        this.back(m, dt);
        this.pose(m, { bow: 1 }, Math.min(1, dt * 5));
        this.skull(m, this.horn, true);
        // (the prompt is wherever he stands, when he is near enough)
        const p = g.player.pos;
        this.spot.x = p.x;
        this.spot.y = p.y;
        this.spot.z = p.z;
        if (this.t > RIDE.bow && this.ropeT < 0) {
          m.held = false;
          this.state = 'ring';
          this.bowAt = g.time + RIDE.again;
        }
        break;
      }
      case 'ride':
        this.ride(m, dt);
        break;
      default:
    }
  }

  /** The teeth can only stand where his meadow is. */
  private near(): boolean {
    return Math.hypot(this.g.player.pos.x - TEETH.x, this.g.player.pos.z - TEETH.z) < 40;
  }

  /** Spent, he drags himself off to where his head comes down in front of the drifter, not on him. */
  private back(m: Mob, dt: number): void {
    if (this.t > 1.3 || this.ropeT >= 0) return;
    const p = this.g.player.pos;
    const [dx, dz] = [m.wpos.x - p.x, m.wpos.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    const go = Math.min(16.5 - d, dt * 11);
    if (go <= 0) return;
    let [x, z] = [m.wpos.x + (dx / d) * go, m.wpos.z + (dz / d) * go];
    // (no further from the middle than he may run)
    const out = Math.hypot(x - TEETH.x, z - TEETH.z);
    if (out > RIDE.edge) {
      // round the edge of it, then, the way that is further from him
      const a = Math.atan2(x - TEETH.x, z - TEETH.z);
      const b = Math.atan2(p.x - TEETH.x, p.z - TEETH.z);
      const on = a + Math.sign(Math.sin(a - b) || 1) * (go / RIDE.edge);
      [x, z] = [TEETH.x + Math.sin(on) * RIDE.edge, TEETH.z + Math.cos(on) * RIDE.edge];
    }
    const y = this.g.physics.groundY(x, m.wpos.y + 3, z, 12);
    m.put(x, Number.isFinite(y) ? y : m.wpos.y, z, Math.atan2(p.x - x, p.z - z));
    this.g.vfx.dust(m.wpos, 3);
  }

  /** Coming under the ground he meets one: it breaks, and he comes up stunned. */
  private ownTeeth(m: Mob): void {
    if (!m.burrowed || m.busy || this.own >= TEETH.own) return;
    const i = this.teeth.findIndex((k) => k.up && Math.hypot(k.x - m.wpos.x, k.z - m.wpos.z) < 3.2);
    if (i < 0) return;
    this.own++;
    this.breaks(i);
    m.burrow(false);
    m.knockOpen(3);
    this.g.mobs.opened(m);
  }

  private breaks(i: number): void {
    const g = this.g;
    const k = this.teeth[i]!;
    k.up = false;
    k.out = 0.2;
    if (k.solid) g.physics.drop(k.solid);
    k.solid = null;
    this.bursts(k, this.state === 'ride' ? 7 : 0);
    _a.set(k.x, k.y + 0.6, k.z);
    this.breach(_a, 2);
    _a.y += TEETH.tall * 0.45;
    g.vfx.burst(_a, COLUMN);
    g.vfx.burst(_a, RUBBLE);
    g.vfx.dust(_a.setY(k.y + 0.1), 6);
    bus.emit('sfx', { name: 'explosion', pos: { x: k.x, y: k.y, z: k.z }, vol: 0.9 });
    g.cam.shake(0.7);
  }

  /** The ground breaks at `at`; `big`: a tooth's worth is 1. */
  private breach(at: THREE.Vector3, big: number): void {
    const { vfx } = this.g;
    vfx.burst(at, COLUMN);
    vfx.burst(at, CLODS);
    if (big > 1) {
      vfx.burst(at, COLUMN);
      vfx.burst(at, RUBBLE);
    }
  }

  // ---------------------------------------------------------------- the teeth

  private plant(): void {
    const g = this.g;
    this.teeth.length = 0;
    for (let i = 0; i < TEETH.n; i++) {
      const at = toothAt(i);
      const y = g.physics.groundY(at.x, 262, at.z, 40);
      this.teeth.push({ ...at, y: Number.isFinite(y) ? y : g.terrain.heightAt(at.x, at.z), up: true, out: 0, solid: null });
    }
    if (!this.kinds.length) {
      const mat = makeLit({ rim: 0.25, grain: true });
      const add = (shape: THREE.BufferGeometry, n: number, name: string) => {
        const o = new THREE.InstancedMesh(shape, mat, n);
        o.name = name;
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        g.gfx.scene.add(o);
        return o;
      };
      for (const k of KINDS) this.kinds.push(add(toothShape(k), TEETH.n / KINDS.length, 'thunder teeth'));
      this.lumps = add(lumpShape(), LUMPS, 'thunder rubble');
      this.lumps.visible = false;
    }
    for (const o of this.kinds) o.visible = true;
  }

  private solidify(): void {
    const g = this.g;
    for (const k of this.teeth) {
      if (!k.up || k.solid) continue;
      const h = (TEETH.tall * k.size) / 2;
      k.solid = g.physics.addCylinder(_a.set(k.x, k.y + h - 0.2, k.z), h, TEETH.thick * k.size);
      // (nobody is left standing inside one)
      const p = g.player.pos;
      const d = Math.hypot(p.x - k.x, p.z - k.z);
      const r = TEETH.thick * k.size + 0.6;
      if (d < r && p.y < k.y + h * 2) {
        const a = Math.atan2(TEETH.x - k.x, TEETH.z - k.z);
        g.player.carry(k.x + Math.sin(a) * r, p.y + 0.1, k.z + Math.cos(a) * r, 0);
      }
    }
  }

  private stones(dt: number): void {
    this.flying(dt);
    if (!this.kinds[0]?.visible) return;
    for (let i = 0; i < this.teeth.length; i++) {
      const k = this.teeth[i]!;
      const s = TEETH.tall * k.size;
      _e.set(0, k.turn, 0);
      this.kinds[i % KINDS.length]!.setMatrixAt(Math.floor(i / KINDS.length), _m.compose(_a.set(k.x, k.y - s * (1 - k.out) * 1.02, k.z), _q.setFromEuler(_e), _s.set(s * 0.95, s, s * 0.95)));
    }
    for (const o of this.kinds) o.instanceMatrix.needsUpdate = true;
  }

  /** The lumps of a burst stone, till they lie still and have sunk away. */
  private flying(dt: number): void {
    const M = this.lumps;
    if (!M?.visible) return;
    let live = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i]!;
      c.t -= dt;
      if (c.t > 0) {
        live++;
        c.v.y -= 19 * dt;
        c.p.addScaledVector(c.v, dt);
        const floor = this.teeth[0]?.y ?? c.p.y;
        if (c.p.y < floor + c.size * 0.25 && c.v.y < 0) {
          c.p.y = floor + c.size * 0.25;
          c.v.set(c.v.x * 0.45, c.v.y < -4 ? -c.v.y * 0.28 : 0, c.v.z * 0.45);
          c.spin *= 0.4;
        }
        c.turn += c.spin * dt;
      }
      _e.set(c.turn, i, c.turn * 0.7);
      M.setMatrixAt(i, _m.compose(c.p, _q.setFromEuler(_e), _s.setScalar(c.size * Math.min(1, Math.max(0, c.t) * 1.6))));
    }
    M.visible = live > 0;
    M.instanceMatrix.needsUpdate = true;
  }

  /** It goes to pieces, and the pieces go on the way he was going. */
  private bursts(k: Tooth, go: number): void {
    const M = this.lumps;
    if (!M) return;
    const top = TEETH.tall * k.size;
    for (let i = 0; i < LUMPS; i++) {
      const c = (this.chunks[i] ??= { p: new THREE.Vector3(), v: new THREE.Vector3(), size: 1, spin: 0, turn: 0, t: 0 });
      const h = (i + 0.5) / LUMPS;
      const a = i * 2.4;
      const w = 1.7 * (1 - h);
      c.p.set(k.x + Math.sin(a) * w, k.y + 0.6 + h * top * 0.9, k.z + Math.cos(a) * w);
      const out = 2.5 + 5 * ((i * 0.618) % 1);
      c.v.set(Math.sin(a) * out + Math.sin(this.yaw) * go * 1.5, 7 + 9 * ((i * 0.37) % 1), Math.cos(a) * out + Math.cos(this.yaw) * go * 1.5);
      c.size = (1.9 - 1.1 * h) * (0.75 + 0.5 * ((i * 0.77) % 1));
      c.spin = 3 + ((i * 1.7) % 6);
      c.t = 2.2 + 0.8 * ((i * 0.43) % 1);
    }
    M.visible = true;
  }

  private sink(): void {
    for (const k of this.teeth) {
      if (k.solid) this.g.physics.drop(k.solid);
      k.solid = null;
    }
    this.state = 'sinking';
    this.t = this.calm = 0;
    bus.emit('task', { by: ID, text: null });
    const m = this.foe();
    if (m) m.held = false;
  }

  private gone(): void {
    this.state = 'none';
    this.crashes = this.own = 0;
    this.last = false;
    this.teeth.length = 0;
    for (const o of this.kinds) o.visible = false;
    if (this.lumps) this.lumps.visible = false;
  }

  // ---------------------------------------------------------------- the rope, and the ride

  private catchHim(): void {
    const g = this.g;
    if (this.state !== 'bow' || this.ropeT >= 0) return;
    this.ropeT = 0;
    this.rope ??= new RopeLine(g.gfx.scene, 0.05);
    g.player.anim.play('lasso_spin', { speed: 3, exclusive: false });
    g.player.yaw = Math.atan2(this.horn.x - g.player.pos.x, this.horn.z - g.player.pos.z);
    g.sound.cue('lariat_throw', g.player.pos);
  }

  private flyRope(m: Mob | null, dt: number): void {
    if (this.ropeT < 0) return;
    const g = this.g;
    const pl = g.player;
    if (!m || g.state.dead) {
      this.ropeT = -1;
      this.rope?.hide();
      return;
    }
    this.ropeT += dt;
    this.skull(m, this.horn, true);
    pl.human.sockets.handR.getWorldPosition(this.hand);
    if (this.state === 'bow') {
      const [thrown, over] = [0.28, 0.95];
      this.rope!.draw(this.hand, this.horn, this.ropeT < thrown ? 0.6 : 0.04, Math.min(1, this.ropeT / thrown));
      if (this.ropeT < thrown) return;
      if (pl.mode !== 'ride') {
        // off his feet and up it
        g.sound.cue('lariat_snap', pl.pos);
        g.cam.shake(0.3);
        pl.mode = 'ride';
        pl.anim.stop('lasso_spin');
        pl.anim.play('haul');
        g.combat.lend('bare');
        this.fall.copy(pl.pos);
      }
      const u = Math.min(1, (this.ropeT - thrown) / (over - thrown));
      this.skull(m, _a);
      _b.lerpVectors(this.fall, _a, u * u * (3 - 2 * u));
      _b.y += Math.sin(u * Math.PI) * 2.6;
      pl.carry(_b.x, _b.y, _b.z, 0);
      pl.vel.set(0, 0, 0);
      pl.iframes = Math.max(pl.iframes, 0.3);
      if (u >= 1) this.mount(m);
      return;
    }
    if (this.state !== 'ride') {
      this.ropeT = -1;
      this.rope!.hide();
      return;
    }
    this.rope!.draw(this.hand, this.horn, 0.02);
  }

  private mount(m: Mob): void {
    const g = this.g;
    this.state = 'ride';
    this.t = this.stun = this.bank = 0;
    this.yaw = m.yaw;
    this.view = null;
    g.player.anim.stop('haul');
    g.player.anim.play('rodeo');
    g.cam.shake(0.5);
    g.vfx.dust(m.wpos, 6);
    bus.emit('sfx', { name: 'growl', pos: { x: m.wpos.x, y: m.wpos.y + 3, z: m.wpos.z }, vol: 1 });
    bus.emit('task', { by: ID, title: 'Old Thunder', text: 'Steer him into the stones' });
  }

  private ride(m: Mob, dt: number): void {
    const g = this.g;
    const pl = g.player;
    m.held = true;
    const real = Math.min(0.05, g.realDt);
    if (this.stun > 0) {
      this.stun -= real;
      this.pose(m, { bow: 0.55, ride: 0.45 }, Math.min(1, dt * 9));
      if (this.stun <= 0 && this.crashes >= THUNDER_AT.crash.length) return this.toLast(m);
    } else {
      const was = this.yaw;
      this.yaw = rein({ x: m.wpos.x, z: m.wpos.z, yaw: this.yaw, stick: input.moveX, dt, teeth: this.teeth.filter(standing) });
      const turned = Math.atan2(Math.sin(this.yaw - was), Math.cos(this.yaw - was)) / Math.max(1e-3, dt);
      this.bank += (THREE.MathUtils.clamp(turned / RIDE.turn, -1, 1) - this.bank) * Math.min(1, dt * 6);
      const go = RIDE.speed * Math.min(1, 0.35 + this.t * 0.8);
      const x = m.wpos.x + Math.sin(this.yaw) * go * dt;
      const z = m.wpos.z + Math.cos(this.yaw) * go * dt;
      const y = g.physics.groundY(x, m.wpos.y + 3, z, 12);
      m.put(x, Number.isFinite(y) ? y : m.wpos.y, z, this.yaw);
      this.pose(m, { ride: 1 }, Math.min(1, dt * 7));
      g.vfx.dust(_c.copy(m.wpos), 1.6);
      const i = this.meets(m);
      if (i >= 0) this.crash(m, i);
      else if (this.t > RIDE.long) return this.thrown(m, true);
    }
    // the drifter, wherever the skull is
    this.skull(m, _a);
    pl.mode = 'ride';
    pl.carry(_a.x, _a.y, _a.z, 0);
    pl.yaw = this.yaw;
    pl.vel.set(0, 0, 0);
    pl.iframes = Math.max(pl.iframes, 0.4);
    this.follow(m, real);
  }

  /** The stone he has come to: with his head, that is well out before him, or his neck. */
  private meets(m: Mob): number {
    this.skull(m, _c);
    const i = struck(_c.x, _c.z, this.teeth);
    return i >= 0 ? i : struck(m.wpos.x, m.wpos.z, this.teeth);
  }

  private crash(m: Mob, i: number): void {
    const g = this.g;
    this.breaks(i);
    const to = THUNDER_AT.crash[this.crashes]!;
    this.crashes++;
    m.least = Math.ceil(to * m.maxHp);
    _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    g.mobs.damage(m, Math.max(1, m.hp - m.least), { dir: _c, kind: 'blast', flat: true, crit: true, pierceArmor: 1 });
    g.hitstop(0.12);
    g.cam.fovPunch += 0.08;
    this.stun = RIDE.stun;
    this.t = 0.4;
    g.bossStage.white();
  }

  /** From behind and over him, his horns and the ground he is going to in front. */
  private follow(m: Mob, real: number): void {
    const p = this.g.player.pos;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    _b.set(p.x - s * 8.2, Math.max(p.y + 3.1, m.wpos.y + 5.5), p.z - c * 8.2);
    _c.set(p.x + s * 7, p.y - 0.6, p.z + c * 7);
    const k = this.view ? 1 - Math.exp(-real * 7) : 1;
    this.eye.lerp(_b, k);
    this.at.lerp(_c, k);
    this.view ??= { rank: 'boss', from: this.eye, subject: this.at, fixed: true, whole: true, fov: 62, fovTall: 78, blend: 0.3, out: 0.4 };
    this.g.cam.director.ask('thunder', this.view);
  }

  private offHim(): void {
    const g = this.g;
    g.cam.director.drop('thunder');
    this.view = null;
    g.player.anim.stop('rodeo');
    g.player.anim.stop('haul');
    g.combat.lend(null);
    this.ropeT = -1;
    this.rope?.hide();
  }

  /** Bucked off. He has to breathe again before long. */
  private thrown(m: Mob | null, hard: boolean): void {
    const g = this.g;
    const pl = g.player;
    this.offHim();
    this.state = 'ring';
    this.t = 0;
    this.bowAt = g.time + RIDE.again;
    if (m) m.held = false;
    if (g.state.dead) return;
    pl.mode = 'move';
    g.cam.director.cutTo(this.yaw, -0.2);
    if (hard) pl.launch(Math.cos(this.yaw) * 7, 7, -Math.sin(this.yaw) * 7, 2.2);
    pl.iframes = Math.max(pl.iframes, 1.5);
  }

  private toLast(m: Mob): void {
    this.offHim();
    this.state = 'last';
    this.dir = this.yaw;
    m.held = false;
  }

  // ---------------------------------------------------------------- the shots

  private lens(s: Stage, m: Mob, from: readonly [number, number, number], at: readonly [number, number, number], fov: number, tall: number, cut: boolean): void {
    const [sn, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const w = (v: readonly [number, number, number], out: THREE.Vector3) => out.set(m.wpos.x + v[0] * c + v[2] * sn, m.wpos.y + v[1], m.wpos.z - v[0] * sn + v[2] * c);
    s.look(w(from, _a), w(at, _b), fov, tall, cut);
    // (never under the ground)
    const y = this.g.physics.groundY(_a.x, _a.y + 4, _a.z, 12);
    if (Number.isFinite(y) && _a.y < y + 0.5) s.look(_a.setY(y + 0.5), _b, fov, tall, false);
  }

  /** He comes at the drifter under the ground, and up in front of him: and the rope is seen on the horn. */
  private readonly intro: Intro = {
    boss: ID, name: 'Old Thunder', sub: 'Elder of the wyrms', long: 5.2, named: 2.9,
    ready: () => this.near() && this.g.player.grounded,
    begin: (m) => {
      const p = this.g.player.pos;
      this.dir = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      this.beat = 0;
      if (!m.burrowed) m.burrow(true);
      this.g.player.yaw = this.dir;
      this.fall.copy(p);
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const [sn, c] = [Math.sin(this.dir), Math.cos(this.dir)];
      const p = this.fall;
      const up = 1.7;
      const past = (at: number) => t >= at && t - dt < at;
      const d = t < up ? 34 - 25 * (t / up) ** 1.4 : 9;
      const [x, z] = [p.x + sn * d, p.z + c * d];
      const y = g.physics.groundY(x, p.y + 6, z, 30);
      m.put(x, Number.isFinite(y) ? y : p.y, z, this.dir + Math.PI);
      if (t < up) {
        if (Math.floor(t * 9) !== Math.floor((t - dt) * 9)) this.breach(_c.copy(m.wpos).setY(m.wpos.y + 0.3), 1);
        g.cam.shake(0.06 + t * 0.05);
      }
      if (past(0.02)) bus.emit('sfx', { name: 'wyrm_stones', pos: { x, y: p.y, z } });
      if (past(up)) {
        m.burrow(false);
        this.breach(_c.copy(m.wpos).setY(m.wpos.y + 0.5), 2);
        bus.emit('sfx', { name: 'explosion', pos: { x, y: p.y, z }});
        g.cam.shake(0.9);
      }
      const was = this.beat;
      if (t < 2.9) {
        this.beat = 1;
        // low, over the drifter's shoulder, and up with him
        const k = THREE.MathUtils.smoothstep(t, up, 2.6);
        s.look(_a.set(p.x - sn * 4.2 + c * 1.5, p.y + 1.5, p.z - c * 4.2 - sn * 1.5), _b.set(p.x + sn * 9, p.y + 1.2 + 6.2 * k, p.z + c * 9), 52, 74, was !== 1);
      } else {
        this.beat = 2;
        this.skull(m, this.horn, true);
        const k = (t - 2.9) / 2.3;
        const r = 5.4 - k * 0.6;
        s.look(_a.set(this.horn.x - sn * r - c * 2.6, this.horn.y - 0.6, this.horn.z - c * r + sn * 2.6), _b.copy(this.horn).setY(this.horn.y - 0.7), 40, 54, was !== 2);
      }
    },
    over: (m) => {
      if (m.burrowed) m.burrow(false);
      this.g.cam.director.cutTo(this.dir, -0.1);
    },
  };

  private readonly turn: Intro = {
    boss: ID, name: '', sub: '', long: 4.4, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.state = 'turn';
      this.crashes = this.own = 0;
      this.last = false;
      this.beat = 0;
      this.plant();
      // the two of them, inside of it, he with the sun behind him
      this.from = this.gate();
      this.dir = this.from + Math.PI;
      const put = (d: number) => {
        const [x, z] = [TEETH.x + Math.sin(this.dir) * d, TEETH.z + Math.cos(this.dir) * d];
        const y = g.physics.groundY(x, 262, z, 40);
        return _a.set(x, Number.isFinite(y) ? y : g.terrain.heightAt(x, z), z);
      };
      put(0.5);
      m.put(_a.x, _a.y, _a.z, this.dir + Math.PI);
      put(-8);
      g.player.carry(_a.x, _a.y + 0.03, _a.z, 0);
      g.player.yaw = this.dir;
      m.body.attack({ kind: 'aoe', anim: 'slam', windup: 0.9, recover: 0.6, radius: 1, mult: 0, at: 'self' });
      bus.emit('music:hit', { id: 'thunder_turn' });
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const past = (at: number) => t >= at && t - dt < at;
      if (past(0.9)) {
        g.vfx.dust(m.wpos, 8);
        g.cam.shake(0.8);
        bus.emit('sfx', { name: 'explosion', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z }});
      }
      this.teeth.forEach((k, i) => {
        k.out = risen(i, t);
        if (!past(cameUp(i))) return;
        _c.set(k.x, k.y + 0.3, k.z);
        this.breach(_c, 1);
        g.cam.shake(0.35);
        bus.emit('sfx', { name: 'explosion', pos: { x: k.x, y: k.y, z: k.z }, vol: 0.45 });
     });
      if (past(3)) m.body.attack({ kind: 'charge', windup: 0.5, recover: 0.6, speed: 0, seconds: 0, width: 0, mult: 0 });
      const was = this.beat;
      if (t < 1.35) {
        this.beat = 1;
        // at the drifter's back, and him coming down on the ground
        this.lens(s, m, [1.9, 1.5, 13 - t * 0.5], [-0.2, 3.7, 0], 56, 76, was !== 1);
      } else {
        this.beat = 3;
        this.pose(m, { rear: 0.4, gape: 1 }, Math.min(1, dt * 7));
        // in between two of them, and the whole ring of it comes up round the two
        const k = Math.min(1, (t - 1.35) / 3);
        const a = this.from;
        const far = 29 - k * 2.5;
        // (an upright picture is too narrow for both of the near ones: it stands off to the side, and has one of them, whole)
        const side = g.gfx.camera.aspect < 1 ? 4.2 : 0;
        const [x, z] = [TEETH.x + Math.sin(a) * far + Math.cos(a) * side, TEETH.z + Math.cos(a) * far - Math.sin(a) * side];
        const y = g.physics.groundY(x, 270, z, 60);
        const floor = this.teeth[0]?.y ?? m.wpos.y;
        s.look(_a.set(x, Math.max(floor, Number.isFinite(y) ? y : floor) + 1.9 + k * 0.6, z), _b.set(TEETH.x, floor + 6.2, TEETH.z), 48, 64, was !== 3);
      }
    },
    over: (m) => {
      // (broken off, and put away already: update)
      if (this.state !== 'turn') return;
      const g = this.g;
      this.pose(m, {}, 1);
      for (const k of this.teeth) k.out = 1;
      this.solidify();
      this.state = 'ring';
      this.t = this.calm = 0;
      g.cam.director.cutTo(this.dir, -0.12);
      bus.emit('task', { by: ID, title: 'Old Thunder', text: 'Keep a stone between you and him' });
    },
  };

  /** Thrown off his skull at last, straight up, over his open mouth. */
  private readonly finish: Finish = {
    boss: ID, at: THUNDER_AT.last, label: 'Shoot', sub: 'Down his throat', sting: 'thunder_finish', kill: 2.6, end: 5.5,
    ready: () => this.state === 'last',
    begin: (m) => {
      const g = this.g;
      this.last = true;
      this.beat = 0;
      // laid out so that he falls across the open of the ring, toward the lens
      const yaw = this.openWay();
      const [x, z] = [TEETH.x - Math.sin(yaw) * 9, TEETH.z - Math.cos(yaw) * 9];
      const y = g.physics.groundY(x, 262, z, 40);
      m.put(x, Number.isFinite(y) ? y : m.wpos.y, z, yaw);
      this.bank = 0;
      g.combat.lend('iron');
      g.player.anim.play('plunge_aim');
      g.vfx.dust(m.wpos, 6);
    },
    hold: (m, t, dt, _n, s) => {
      this.pose(m, { rear: 1, gape: 1.05 }, t <= 0 ? 1 : Math.min(1, dt * 6));
      this.skull(m, _c);
      // (he hangs there as long as it takes)
      const h = 3.9 + 0.2 * Math.sin(t * 1.1);
      this.float(m, h);
      this.down(m, s, t, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const pl = g.player;
      const past = (at: number) => t >= at && t - dt < at;
      if (past(0.02) || (t === 0 && this.beat === 0)) {
        this.beat = 1;
        this.skull(m, _c);
        pl.human.sockets.handR.getWorldPosition(this.hand);
        _b.subVectors(_c, this.hand).normalize();
        g.vfx.muzzle(this.hand, _b, 1.6);
        g.vfx.tracer(this.hand, _c, 0.07);
        bus.emit('sfx', { name: 'shot_revolver' });
        pl.anim.fire(1);
      }
      if (past(0.15)) {
        this.skull(m, _c);
        _c.x += Math.sin(m.yaw) * 1.4;
        _c.y += 1;
        _c.z += Math.cos(m.yaw) * 1.4;
        g.vfx.explosion(_c, 4.5);
        s.white();
        g.cam.shake(0.7);
        bus.emit('sfx', { name: 'growl', pos: { x: _c.x, y: _c.y, z: _c.z }, vol: 1 });
      }
      const over = THREE.MathUtils.clamp((t - 0.9) / 1.7, 0, 1);
      const S = this.body(m).canyon!.set;
      S.fell = over ** 2.6;
      S.rear = 1;
      S.gape = 1.05 - 0.6 * Math.min(1, t);
      S.ride = S.bow = 0;
      const [sn, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
      // where he comes down: beside where the head will lie, his back to it
      const [lx, lz] = [m.wpos.x + sn * 13.5 + c * 4.6, m.wpos.z + c * 13.5 - sn * 4.6];
      if (t < 1.1) {
        this.float(m, 3.9 - t * 0.3);
        this.fall.copy(pl.pos);
        this.down(m, s, t, false);
        return;
      }
      const ly = g.physics.groundY(lx, m.wpos.y + 5, lz, 14);
      const y = Number.isFinite(ly) ? ly : m.wpos.y;
      const u = Math.min(1, (t - 1.1) / 1.75);
      pl.carry(THREE.MathUtils.lerp(this.fall.x, lx, u), THREE.MathUtils.lerp(this.fall.y, y + 0.02, u * u), THREE.MathUtils.lerp(this.fall.z, lz, u), 0);
      pl.yaw = m.yaw;
      if (past(2.6)) {
        for (let i = 2; i <= 14; i += 3) g.vfx.dust(_c.set(m.wpos.x + sn * i, m.wpos.y + 0.2, m.wpos.z + c * i), 7);
        g.vfx.explosion(_c.set(m.wpos.x + sn * 12, m.wpos.y + 0.3, m.wpos.z + c * 12), 5);
        bus.emit('sfx', { name: 'explosion', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z }});
        g.cam.shake(1);
      }
      if (past(2.85)) {
        pl.anim.stop('plunge_aim');
        pl.anim.play('land_hero');
        g.vfx.dust(pl.pos, 3);
      }
      // low on the grass, looking back at both of them
      const k = Math.min(1, (t - 1.1) / 4);
      this.lens(s, m, [7.6 - k * 0.5, 1.15 + k * 0.25, 20.5 - k * 0.7], [1.5, 3.4 - 1.6 * THREE.MathUtils.smoothstep(t, 1.5, 2.7), 10.5], 50, 68, this.beat !== 2);
      this.beat = 2;
    },
    over: (m, _s, done) => {
      const g = this.g;
      const pl = g.player;
      g.combat.lend(null);
      pl.anim.stop('plunge_aim');
      pl.anim.stop('land_hero');
      g.cam.director.cutTo(m.yaw + Math.PI, -0.12);
      if (done || this.state !== 'last') return this.sink();
      this.last = false;
      this.crashes = 2;
      this.state = 'ring';
      this.bowAt = g.time + 2;
      const S = this.body(m).canyon!.set;
      S.fell = S.rear = S.gape = 0;
      const y = g.physics.groundY(pl.pos.x, pl.pos.y + 1, pl.pos.z, 40);
      if (Number.isFinite(y)) pl.carry(pl.pos.x, y + 0.03, pl.pos.z, 0);
    },
  };

  /** The drifter in the air over his skull, `h` metres above it. */
  private float(m: Mob, h: number): void {
    const pl = this.g.player;
    this.skull(m, _c);
    const [sn, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    pl.carry(_c.x + sn * 0.7, _c.y + h, _c.z + c * 0.7, 0);
    pl.yaw = m.yaw + Math.PI;
    pl.vel.set(0, 0, 0);
  }

  /** Between which two teeth the ring is looked into, radians: toward the sun, so that all of it stands dark against the light, and with nothing in the way. */
  private gate(): number {
    const sun = atmo.uSunDir.value;
    const from = Math.atan2(-sun.x, -sun.z);
    const floor = this.teeth[0]?.y ?? this.g.player.pos.y;
    let best = from;
    let most = -Infinity;
    for (let i = 0; i < TEETH.n; i++) {
      const [p, q] = [toothAt(i), toothAt((i + 1) % TEETH.n)];
      const a = Math.atan2((p.x + q.x) / 2 - TEETH.x, (p.z + q.z) / 2 - TEETH.z);
      _a.set(TEETH.x + Math.sin(a) * 28, floor + 2.6, TEETH.z + Math.cos(a) * 28);
      const y = this.g.physics.groundY(_a.x, 270, _a.z, 60);
      const clear = Math.abs((Number.isFinite(y) ? y : floor) - floor) < 2 && this.g.physics.lineOfSight(_a, _b.set(TEETH.x, floor + 4, TEETH.z));
      const score = Math.cos(a - from) + (clear ? 1.2 : 0);
      if (score > most) [most, best] = [score, a];
    }
    return best;
  }
  private from = 0;

  /** From over the drifter's shoulder, down: he hangs in the top of the picture, the mouth is open under his boots, and the land lies beyond it. */
  private down(m: Mob, s: Stage, t: number, cut: boolean): void {
    void m;
    const p = this.g.player.pos;
    // (the sun at our backs: he, the mouth and the country over them are all in the light)
    const sun = atmo.uSunDir.value;
    const a = Math.atan2(sun.x, sun.z) + 0.16 * Math.sin(t * 0.5);
    const [ox, oz] = [Math.sin(a), Math.cos(a)];
    // (29 degrees down: the horizon is in the top of it, on a phone too)
    s.look(_a.set(p.x + ox * 6.6, p.y + 3.3, p.z + oz * 6.6), _b.set(p.x - ox * 3.4, p.y + 3.3 - 5.5, p.z - oz * 3.4), 74, 84, cut);
  }

  /** The way across the ring with the most broken stones in it. */
  private openWay(): number {
    let best = this.dir;
    let most = -1;
    for (const k of this.teeth) {
      const a = Math.atan2(k.x - TEETH.x, k.z - TEETH.z);
      const open = k.up ? 0 : 1;
      const score = open * 2 + Math.cos(a - this.dir) * 0.5;
      if (score > most) {
        most = score;
        best = a;
      }
    }
    return best;
  }
}

const standing = (k: Tooth): boolean => k.up;
/** What comes up when the ground is broken from below: a column of its own dust, in the light, and clods. */
const COLUMN = { shape: 'smoke' as const, n: 8, speed: [3, 10] as [number, number], dir: UP, cone: 0.5, life: [1, 2] as [number, number], size: [0.8, 1.6] as [number, number], grow: 2.3, color: [0.95, 0.56, 0.36] as [number, number, number], drag: 1.9, up: 2, gravity: 0.6, spread: 0.7 };
const CLODS = { shape: 'soil' as const, n: 15, speed: [6, 14] as [number, number], dir: UP, cone: 0.75, life: [0.8, 1.6] as [number, number], size: [0.16, 0.5] as [number, number], color: [0.42, 0.18, 0.12] as [number, number, number], gravity: 17, spread: 0.8 };
const RUBBLE = { n: 16, speed: [4, 11] as [number, number], dir: UP, cone: 1.1, life: [0.7, 1.5] as [number, number], size: [0.12, 0.42] as [number, number], grow: 0.9, color: [0.5, 0.22, 0.15] as [number, number, number], vary: 0.3, gravity: 16, spread: 0.8 };
