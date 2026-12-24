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
import { MeshBuilder, mixCol } from '../chars/build';
import type { Wyrm } from '../chars/creatures';
import { bus } from '../core/events';
import { Rng } from '../core/noise';
import { input } from '../input';
import { atmo } from '../render/atmosphere';
import { makeLit } from '../render/lit';
import { slopeColour, talusBlock, weather } from '../world/props/talus-block';
import type { Finish, Intro, Stage } from './boss-stage';
import type { Shot } from './director-logic';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';
import type { CreatureBody } from './mobs/body';
import { RopeLine } from './rope-line';
import { ThunderHunt } from './thunder-hunt';
import { cameUp, DRAW, holds, rein, RIDE, risen, struck, TEETH, THUNDER_AT, toothAt } from './thunder-logic';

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
  /** One for each of its big blocks: a stone is wider than any one post, and nothing stands in what is drawn. */
  solid: unknown[] | null;
}

/** How the teeth differ: a seed, how far they lean over, and the slope's blocks each is a cluster of: place (m), half width, height, stood on the one before it. */
const KINDS: { seed: number; lean: number; blocks: [x: number, z: number, r: number, h: number, on?: boolean][] }[] = [
  { seed: 11, lean: 0.17, blocks: [[0, -0.2, 1.5, 5], [0.1, -0.2, 1.15, 3.9, true], [1.7, 0.4, 1.05, 4.6], [-1.5, 0.6, 1, 2.7]] },
  { seed: 29, lean: 0.24, blocks: [[0.2, 0, 1.35, 7.6], [-1.5, 0, 1.2, 3.6], [-1.4, 0, 0.95, 2.4, true], [1.5, 0.8, 0.95, 2.2]] },
  { seed: 47, lean: 0.1, blocks: [[-0.4, 0, 1.7, 5.9], [1.6, -0.2, 1.25, 4.3], [0.2, 1.4, 1, 2.1]] },
  { seed: 83, lean: 0.21, blocks: [[0.8, -0.2, 1.3, 4.2], [0.8, -0.2, 1.05, 3.2, true], [-1, 0, 1.35, 5], [-2.3, 0.6, 0.95, 2.4]] },
];

/**
 * Tooth `i` of the ring, in metres about its foot, turned and sized as it stands: the largest blocks of the slopes' own
 * broken rock (world/props/talus-block.ts) stood up on end together, and more of it thrown out round the hole. It is
 * ground, in the ground's own material, with what the bake would have said of it (world/places/talus.ts `bank` does the
 * same): its walls are said to lie as a slope of broken rock does, and so they are painted as one (base/mat.ts `broken`).
 */
export function toothShape(i: number): THREE.BufferGeometry {
  const kind = KINDS[i % KINDS.length]!;
  const { turn, size } = toothAt(i);
  const m = new MeshBuilder();
  const rng = new Rng(kind.seed + i * 101);
  /** Where each block's triangles end, its tone, and how much of the sky it sees. */
  const parts: { end: number; tone: number; open: number }[] = [];
  const block = (style: 'block' | 'boulder', r: number, high: number, main: boolean, open: number): void => {
    talusBlock(m, rng.int(1, 999999), style, r, high, r * rng.range(0.66, 0.91), 0x808080, main);
    parts.push({ end: m.idx.length, tone: rng.range(0.25, 0.75), open });
  };
  m.push().rotate(0, turn, 0).scale(size, size, size);
  m.push().rotate(-kind.lean, 0, 0);
  let top = 0;
  for (const [x, z, r, h, on] of kind.blocks) {
    const y = on ? top - 0.25 : -1.2;
    const high = h + (on ? 0 : 1.2);
    m.push().translate(x, y, z).rotate(rng.range(-0.05, 0.05), rng.range(-0.5, 0.5), rng.range(-0.07, 0.07));
    block('block', r, high, true, 0.9);
    m.pop();
    top = y + high;
  }
  m.pop();
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const out = rng.range(1.9, 3.3);
    const r = k % 4 ? rng.range(0.25, 0.5) : rng.range(0.6, 0.9);
    m.push().translate(Math.sin(a) * out, -0.1, Math.cos(a) * out).rotate(rng.range(-0.36, 0.36), rng.range(-3, 3), rng.range(-0.38, 0.38));
    // (up out of the wet earth: dark with it, more or less)
    block(k % 3 ? 'boulder' : 'block', r, r * rng.range(0.64, 0.94), false, k % 3 ? 0.35 : 0.7);
    m.pop();
  }
  m.pop();
  const n = m.idx.length;
  const pos = new Float32Array(n * 3);
  const att = new Uint8Array(n * 4);
  const sn = new Int8Array(n * 4);
  const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let part = 0;
  for (let t = 0; t < n; t += 3) {
    while (t >= parts[part]!.end) part++;
    const { tone, open } = parts[part]!;
    A.fromArray(m.pos, m.idx[t]! * 3);
    B.fromArray(m.pos, m.idx[t + 1]! * 3);
    C.fromArray(m.pos, m.idx[t + 2]! * 3);
    [A, B, C].forEach((v, k) => v.toArray(pos, (t + k) * 3));
    const face = B.sub(A).cross(C.sub(A)).normalize();
    // (a top holds the dust, as the slabs of a slope do)
    if (face.y < 0.72) face.setY(0).normalize().multiplyScalar(0.9).setY(0.43);
    for (let k = t; k < t + 3; k++) {
      att.set([Math.round(open * 255), 70, 0, Math.round(tone * 255)], k * 4);
      sn.set([Math.round(face.x * 127), Math.round(face.y * 127), Math.round(face.z * 127), 14], k * 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('att', new THREE.BufferAttribute(att, 4, true));
  g.setAttribute('sn', new THREE.BufferAttribute(sn, 4, true));
  g.setIndex(Array.from({ length: n }, (_, k) => k));
  g.computeBoundingSphere();
  return g;
}

/** One lump of it, a metre across, for when it bursts. */
function lumpShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.grainPush(2);
  // (about its own middle, which it turns by)
  m.push().translate(0, -0.25, 0);
  talusBlock(m, 1886, 'block', 0.5, 0.8, 0.42, weather(slopeColour(261), new Rng(5), true), true);
  m.pop();
  m.grainPop();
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

type State = 'none' | 'turn' | 'ring' | 'draw' | 'lost' | 'bow' | 'ride' | 'last' | 'sinking';

export class ThunderRide implements System {
  state: State = 'none';
  /** Stones he has been ridden into. */
  crashes = 0;
  readonly teeth: Tooth[] = [];
  /** What he does in the ring before he can be ridden: how often he has drawn, whether he has had the gun, and whether that has been paid back. */
  readonly hunt: ThunderHunt;
  private draws = 0;
  private hadGun = false;
  private paid = false;
  private fails = 0;
  private readonly stands: THREE.Mesh[] = [];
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
    const self = this;
    this.hunt = new ThunderHunt(g, {
      get teeth() { return self.teeth; },
      skull: (m, out) => this.skull(m, out),
      pose: (m, to, k) => this.pose(m, to, k),
      breach: (at, big) => this.breach(at, big),
      breaks: (i) => this.breaks(i),
    });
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
  /** Seconds a fall off him is soft, at the most. */
  private soft = 0;

  update(dt: number): void {
    const g = this.g;
    const m = this.foe();
    // (gone alive, a save loaded or his camp put away: the ring is not for whoever comes back)
    if (this.who && m !== this.who && !this.who.dead && this.state !== 'none' && this.state !== 'sinking') {
      if (this.state === 'ride') this.thrown(null, false);
      this.sink();
    }
    this.who = m;
    // (off his head it is ten metres down: that is no blow anybody could have answered, so it costs nothing)
    if (this.soft > 0) {
      this.soft -= dt;
      g.player.iframes = Math.max(g.player.iframes, 0.4);
      if (g.player.grounded && g.player.mode === 'move' && this.soft < 5.5) this.soft = 0;
    }
    if (this.state === 'none' && !m) return;
    this.t += dt;
    const on = !!m && m.aggro && !g.state.dead;
    // nobody left to fight it: the stones go back where they came from
    if (this.state !== 'none' && this.state !== 'sinking' && this.state !== 'last' && this.state !== 'turn') {
      this.calm = on ? 0 : this.calm + dt;
      if (this.calm > 0 && this.state === 'ride') this.thrown(m, false);
      if ((this.state === 'draw' || this.state === 'lost') && (this.calm > 0 || !this.near(52))) this.lets(m);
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
    m.least = this.last ? 0 : Math.ceil(m.maxHp * (before ? THUNDER_AT.teeth : this.crashes ? THUNDER_AT.crash[this.crashes - 1]! : (THUNDER_AT.draws[this.draws] ?? THUNDER_AT.bows)));
    if (!on || g.bossStage.active) return;
    switch (this.state) {
      case 'none':
        if (m.hp <= m.least + 0.5 && !m.burrowed && !m.busy && this.near()) g.bossStage.play(m, this.turn);
        break;
      case 'ring':
        this.pose(m, {}, Math.min(1, dt * 4));
        this.ownTeeth(m);
        // spent: his head has to come down
        if (m.hp <= m.least + 0.5 && g.time >= this.bowAt && !m.burrowed && !m.busy && !m.staggered && this.off(m.wpos) < 34) {
          if (this.draws < THUNDER_AT.draws.length || (this.hadGun && !this.paid)) {
            this.state = 'draw';
            this.hunt.begin(m, this.hadGun);
          } else if (!this.hadGun) {
            if (this.near(20) && g.player.grounded && g.bossStage.play(m, this.hunt.knock)) this.state = 'lost';
          } else this.lower(m);
        }
        break;
      case 'draw': {
        const how = this.hunt.draw(m, dt);
        if (how === 'on') break;
        m.held = false;
        this.state = 'ring';
        this.bowAt = g.time + DRAW.again;
        bus.emit('task', { by: ID, title: 'Old Thunder', text: 'Keep a stone between you and him' });
        if (this.hadGun) {
          // (and if they miss him twice, he is as spent as they are)
          this.paid = how === 'choked' || ++this.fails >= 2;
          this.bowAt = g.time + 3;
          if (how === 'choked') return this.lower(m);
        } else {
          this.draws++;
          if (how === 'choked') {
            m.knockOpen(3.5);
            g.mobs.opened(m);
          }
        }
        break;
      }
      case 'lost':
        if (!this.hunt.lost(m, dt)) break;
        // up over them, with all of his mouth
        this.hadGun = true;
        this.rises(m);
        this.state = 'draw';
        this.hunt.begin(m, true);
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
  private near(most = 40): boolean {
    return Math.hypot(this.g.player.pos.x - TEETH.x, this.g.player.pos.z - TEETH.z) < most;
  }

  /** Spent: his head comes down where a rope can reach it. */
  private lower(m: Mob): void {
    this.state = 'bow';
    this.t = 0;
    m.hush();
    m.held = true;
    bus.emit('sfx', { name: 'growl', pos: { x: m.wpos.x, y: m.wpos.y + 2, z: m.wpos.z }});
    bus.emit('task', { by: ID, title: 'Old Thunder', text: 'Rope his horn while his head is down' });
    this.g.vfx.dust(m.wpos, 4);
  }

  /** Out of the ground in front of whoever has just got their gun back: over the ring from them, with room to shoot. */
  private rises(m: Mob): void {
    const g = this.g;
    const p = g.player.pos;
    const a = Math.atan2(TEETH.x - p.x, TEETH.z - p.z);
    const [x, z] = [p.x + Math.sin(a) * 15, p.z + Math.cos(a) * 15];
    const y = g.physics.groundY(x, p.y + 4, z, 14);
    m.put(x, Number.isFinite(y) ? y : p.y, z, a + Math.PI);
    m.hush();
    m.burrow(false);
    this.breach(_c.copy(m.wpos).setY(m.wpos.y + 0.5), 2);
    bus.emit('sfx', { name: 'explosion', pos: { x, y: m.wpos.y, z } });
    g.cam.shake(0.9);
  }

  /** Whoever he had is dead or gone: the gun is theirs again, and he goes about as he did. */
  private lets(m: Mob | null): void {
    this.hunt.off();
    this.state = 'ring';
    this.bowAt = this.g.time + DRAW.again;
    if (!m) return;
    m.held = false;
    this.pose(m, {}, 1);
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
    this.unsolid(k);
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
    while (this.stands.length < TEETH.n) this.make();
    for (const o of this.stands) o.visible = true;
  }

  private unsolid(k: Tooth): void {
    for (const s of k.solid ?? []) this.g.physics.drop(s);
    k.solid = null;
  }

  private solidify(): void {
    const g = this.g;
    for (const k of this.teeth) {
      if (!k.up || k.solid) continue;
      const h = (TEETH.tall * k.size) / 2;
      const [s, c] = [Math.sin(k.turn) * k.size, Math.cos(k.turn) * k.size];
      let wide: number = TEETH.thick * k.size;
      k.solid = [];
      const kind = KINDS[this.teeth.indexOf(k) % KINDS.length]!;
      for (const [x, z0, r, high, on] of kind.blocks) {
        if (on) continue;
        // (they lean: where it is at the height of a man)
        const z = z0 - 1.9 * Math.sin(kind.lean);
        const half = Math.max(1.4, (high * k.size) / 2);
        k.solid.push(g.physics.addCylinder(_a.set(k.x + x * c + z * s, k.y + half - 0.2, k.z - x * s + z * c), half, r * 1.06 * k.size));
        wide = Math.max(wide, (Math.hypot(x, z) + r) * k.size);
      }
      // (nobody is left standing inside one)
      const p = g.player.pos;
      const d = Math.hypot(p.x - k.x, p.z - k.z);
      const r = wide + 0.5;
      if (d < r && p.y < k.y + h * 2) {
        const a = Math.atan2(TEETH.x - k.x, TEETH.z - k.z);
        g.player.carry(k.x + Math.sin(a) * r, p.y + 0.1, k.z + Math.cos(a) * r, 0);
      }
    }
  }

  /** One more of them, out of sight: one a frame from when he is met, so that no frame has to make them all. */
  private make(): void {
    const g = this.g;
    if (!this.lumps) {
      this.lumps = new THREE.InstancedMesh(lumpShape(), makeLit({ rim: 0.25, grain: true }), LUMPS);
      this.lumps.name = 'thunder rubble';
      this.lumps.frustumCulled = false;
      this.lumps.castShadow = this.lumps.receiveShadow = true;
      this.lumps.visible = false;
      g.gfx.scene.add(this.lumps);
    }
    const o = new THREE.Mesh(toothShape(this.stands.length), g.terrain.material ?? makeLit({}));
    o.name = 'thunder tooth';
    o.castShadow = o.receiveShadow = true;
    o.visible = false;
    this.stands.push(o);
    g.gfx.scene.add(o);
  }

  private stones(dt: number): void {
    if (this.stands.length < TEETH.n) this.make();
    this.flying(dt);
    if (!this.stands[0]?.visible) return;
    for (let i = 0; i < this.teeth.length; i++) {
      const k = this.teeth[i]!;
      this.stands[i]!.position.set(k.x, k.y - TEETH.tall * k.size * (1 - k.out) * 1.05, k.z);
    }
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
    this.hunt.off();
    for (const k of this.teeth) {
      this.unsolid(k);
    }
    this.state = 'sinking';
    this.t = this.calm = 0;
    bus.emit('task', { by: ID, text: null });
    const m = this.foe();
    if (m) m.held = false;
  }

  private gone(): void {
    this.state = 'none';
    this.crashes = this.own = this.draws = this.fails = 0;
    this.last = this.hadGun = this.paid = false;
    this.teeth.length = 0;
    for (const o of this.stands) o.visible = false;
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
      this.yaw = rein({ x: m.wpos.x, z: m.wpos.z, yaw: this.yaw, stick: input.moveX * holds(this.t), dt, teeth: this.teeth.filter(standing) });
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
    pl.grounded = false;
    this.soft = 6;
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
      this.crashes = this.own = this.draws = this.fails = 0;
      this.last = this.hadGun = this.paid = false;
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
        s.look(_a.set(x, Math.max(floor, Number.isFinite(y) ? y : floor) + 1.9 + k * 0.6, z), _b.set(TEETH.x, floor + 7.8, TEETH.z), 55, 71, was !== 3);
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
    // (28 degrees down: the horizon is in the top of it, on a phone too, and the mouth is over the button)
    s.look(_a.set(p.x + ox * 8, p.y + 2.2, p.z + oz * 8), _b.set(p.x - ox * 3.4, p.y + 2.2 - 6.06, p.z - oz * 3.4), 74, 84, cut);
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
