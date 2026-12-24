// Black-Powder Ma Hobb sends her own house up under the drifter's boots. Two
// rows of her kegs stand along the wharf from the start, with a match laid to
// each. Hurt by a third she puts her cigar to the first, and the river side of
// the deck goes, keg by keg; by two thirds, to the second, in the open fight,
// with the spark there to be seen for as long as it runs. What has gone burns
// for the rest of it, and nobody can stand there.
// The end of her is hobb-last.ts.
import * as THREE from 'three';
import { bus } from '../core/events';
import { GROUPS_RAIL } from '../physics/physics';
import { makeLit } from '../render/lit';
import type { Intro } from './boss-stage';
import { Fires } from './fires';
import type { Game, System } from './game';
import { CAGE, DECK, goes, HOBB_AT, inStrip, MATCH, offFire, ROWS } from './hobb-logic';
import { BLAZE, FIZZ, HobbLast, SHE } from './hobb-last';
import { kegShape, railShape, RAILS, ruinShape } from './hobb-shapes';
import { HobbTricks } from './hobb-tricks';
import type { Mob } from './mobs/mob';

const ID = 'boss_ma_hobb';
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const KEGS = ROWS[0]!.kegs.length + ROWS[1]!.kegs.length;
type State = 'none' | 'set' | 'last' | 'burnt';

export class HobbWharf implements System {
  state: State = 'none';
  /** Rows that have gone up. */
  gone = 0;
  /** The match that is burning now: seconds since it was lit, or -1; and seconds to its first keg. */
  lit = -1;
  private runs: number = MATCH.runs;
  private blown = 0;
  private burnT = 0;
  private calm = 0;
  private t = 0;
  private beat = 0;
  private kegs: THREE.InstancedMesh | null = null;
  private fires: Fires | null = null;
  private ruins: THREE.Mesh[] = [];
  /** What she does besides (hobb-tricks.ts), and whether she has. */
  readonly tricks: HobbTricks;
  /** And the end of her (hobb-last.ts). */
  readonly last: HobbLast;
  private rolled = false;
  private chained = false;

  constructor(private readonly g: Game) {
    this.tricks = new HobbTricks(g, kegShape);
    this.last = new HobbLast(g, {
      ready: () => this.gone > 1 && this.lit < 0 && this.onDeck && this.chained && this.tricks.now === 'none',
      begins: () => (this.state = 'last'),
      ends: (done) => (this.state = done ? 'burnt' : 'set'),
    });
  }

  private foe(): Mob | null {
    return this.g.mobs.list.find((m) => m.def.id === ID && !m.dead) ?? null;
  }
  private get onDeck(): boolean {
    const p = this.g.player.pos;
    return p.y > DECK.y - 1 && p.y < DECK.y + 4 && p.x > DECK.x0 - 1 && p.x < DECK.x1 + 1 && p.z > DECK.z0 - 1 && p.z < DECK.z1 + 1;
  }

  update(dt: number): void {
    const g = this.g;
    const m = this.foe();
    // (gone alive, a save loaded or her camp put away: whoever comes back has a whole wharf; beaten, it stays burnt till there is another of her)
    if (this.who && m !== this.who && (!this.who.dead || (m && !m.dead)) && this.state !== 'none') this.clear();
    this.who = m ?? this.who;
    const far = Math.hypot(g.player.pos.x - 87, g.player.pos.z - 335) > 90;
    if (this.state === 'none') {
      // (nor for whoever rides by on the train, as everybody does in a new game's first minute: laid then, with its fire
      // and its shaders, the picture stood still for most of a second)
      if (!m || far || (g.train?.riding && !m.aggro)) return;
      this.set();
    }
    this.t += dt;
    if (far && this.state !== 'last') return this.clear();
    // left alone, or he has died of it: she sweeps up and lays it again
    if (m && this.state === 'set' && this.gone + (this.lit >= 0 ? 1 : 0) > 0) {
      this.calm = m.aggro && !g.state.dead ? 0 : this.calm + dt;
      if (this.calm > 5) return this.clear();
    }
    if (!m && this.state === 'set') this.state = 'burnt';
    if (m && this.state === 'set') this.fight(m, dt);
    this.tricks.update(m, dt);
    this.burning(dt, m);
    this.kegsNow();
  }

  private fight(m: Mob, dt: number): void {
    const g = this.g;
    const stage = g.bossStage;
    m.least = Math.ceil(m.maxHp * (this.gone < 1 ? HOBB_AT.first : !this.rolled ? HOBB_AT.rolls : this.gone < 2 ? HOBB_AT.second : !this.chained ? HOBB_AT.chain : 0));
    // (dead, or run off, with it round their ankle: it is off)
    if (this.tricks.now !== 'none' && !stage.active && (g.state.dead || !m.aggro || !this.onDeck)) {
      this.tricks.off();
      m.held = false;
    }
    // (nobody of hers stands in the fire)
    if (this.gone) for (const o of g.mobs.list) {
      if (o.dead || o.camp !== m.camp || o.frame || Math.abs(o.pos.y - DECK.y) > 2) continue;
      const to = offFire(this.gone, o.pos.x, o.pos.z, 0.5);
      o.pos.x = to.x;
      o.pos.z = to.z;
    }
    this.keeps(m, dt);
    if (stage.active) return;
    if (this.lit >= 0) return this.spark(dt);
    if (this.tricks.now !== 'none') return;
    const spent = !g.state.dead && m.aggro && m.hp <= m.least + 0.5;
    // (fought from the bank, it goes up all the same, with nobody on it)
    this.offT = spent && !this.onDeck ? this.offT + dt : 0;
    if (!spent || (!this.onDeck && this.offT < 3)) return;
    const from = this.gone === 1 && !this.rolled ? 'rolls' : this.gone > 1 && !this.chained ? 'chain' : 'row';
    if (from === 'rolls') {
      if (this.onDeck && (m.staggered || m.openT > 0)) return;
      this.rolled = true;
      if (this.onDeck) this.tricks.roll(m);
    } else if (from === 'chain') {
      if (!this.onDeck) this.chained = true;
      else if (g.player.grounded && stage.play(m, this.tricks.shackle)) this.chained = true;
    } else if (!this.onDeck) this.light(MATCH.runs);
    else if (this.gone === 0) stage.play(m, this.turn);
    else if (this.gone === 1) {
      // in the open fight: the spark is the warning
      this.light(MATCH.slow);
      g.sound.cue('fuse_light', m.wpos);
      bus.emit('task', { by: ID, title: 'Ma Hobb', text: 'The front of the wharf is going. Get off it' });
    }
  }

  /** She stays on her own floor, and whoever is under it is told the way back up. */
  private keeps(m: Mob, dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    if (m.aggro && !m.held && Math.abs(m.pos.y - DECK.y) < 1.5) {
      m.pos.x = THREE.MathUtils.clamp(m.pos.x, DECK.x0 + 0.7, DECK.x1 - 0.7);
      m.pos.z = THREE.MathUtils.clamp(m.pos.z, DECK.z0 + 0.7, DECK.z1 - 0.7);
    }
    const under = m.aggro && !g.state.dead && !g.bossStage.active && p.y < DECK.y - 1.6 && Math.hypot(p.x - 87, p.z - 336) < 26;
    this.underT = under ? this.underT + dt : 0;
    const told = this.underT > 1.2;
    if (told === this.told) return;
    this.told = told;
    bus.emit('task', { by: 'hobb-under', title: 'Ma Hobb', text: told ? 'Climb back up: the ladder by the lantern, east along the water' : null });
  }
  private underT = 0;
  private told = false;
  private rail: THREE.Mesh | null = null;

  /** A rope rail where there is a drop: it holds the drifter, and lets every shot through. */
  private fence(): void {
    const g = this.g;
    this.rail = new THREE.Mesh(railShape(), makeLit({}));
    this.rail.name = 'wharf rail';
    this.rail.position.y = DECK.y;
    this.rail.castShadow = this.rail.receiveShadow = true;
    g.gfx.scene.add(this.rail);
    for (const r of RAILS) {
      _a.set((r.x0 + r.x1) / 2, DECK.y + 1.5, (r.z0 + r.z1) / 2);
      _b.set(Math.abs(r.x1 - r.x0) / 2 + 0.06, 1.5, Math.abs(r.z1 - r.z0) / 2 + 0.06);
      g.physics.addBox(_a, _b, undefined, GROUPS_RAIL);
    }
    // (the cage's door, ajar in the picture: its walls stop every shot, and nobody of hers goes in, so nobody sits this out in there)
    const door = CAGE.x + 0.95;
    g.physics.addBox(_a.set(door, DECK.y + 1.2, CAGE.z), _b.set(0.06, 1.2, 0.95), undefined, GROUPS_RAIL);
    const p = g.player.pos;
    if (Math.abs(p.y - DECK.y) < 2 && Math.abs(p.x - CAGE.x) < 1.4 && Math.abs(p.z - CAGE.z) < 1) g.player.teleport(door + 0.8, DECK.y + 0.02, CAGE.z, Math.PI / 2);
  }

  private offT = 0;
  private who: Mob | null = null;

  private light(runs: number): void {
    this.lit = 0;
    this.runs = runs;
    this.blown = 0;
  }

  /** The spark along the match, and the kegs as it comes to them. */
  private spark(dt: number): void {
    const g = this.g;
    const r = ROWS[this.gone]!;
    this.lit += dt;
    const t = this.lit;
    if (t < this.runs) {
      this.along(r, t / this.runs, _a);
      g.vfx.burst(_a, FIZZ);
    }
    while (this.blown < r.kegs.length && t >= goes(this.blown, this.runs)) {
      const k = r.kegs[this.blown++]!;
      _a.set(k.x, DECK.y + 0.6, k.z);
      g.vfx.explosion(_a, MATCH.blast);
      g.vfx.burst(_a, PLANKS);
      bus.emit('sfx', { name: 'explosion', pos: { x: k.x, y: DECK.y, z: k.z }, vol: 0.75 });
      g.cam.shake(0.4);
    }
    if (this.blown < r.kegs.length || t < goes(r.kegs.length - 1, this.runs) + 0.1) return;
    this.lit = -1;
    this.gone++;
    this.ruin();
    // who was still on it goes with it, off toward what is left
    const p = g.player.pos;
    const m = this.foe();
    if (m && this.onDeck && inStrip(r, p.x, p.z, 0.2) && !g.bossStage.active) {
      // (the match has burnt in plain sight all that while, and the kegs have gone one by one)
      g.mobs.hurtPlayer(m, 1.1, { kind: 'blast', stood: t });
      this.shove(16);
    }
    if (this.gone > 1) bus.emit('task', { by: ID, text: null });
  }

  /** The match runs from where it was lit to the first keg. */
  private along(r: (typeof ROWS)[number], u: number, out: THREE.Vector3): THREE.Vector3 {
    const k = r.kegs[0]!;
    return out.set(THREE.MathUtils.lerp(r.from.x, k.x, u) + 0.35 * Math.sin(u * 9), DECK.y + 0.06, THREE.MathUtils.lerp(r.from.z, k.z, u) + 0.35 * Math.sin(u * 7) * (1 - u));
  }

  private shove(speed: number): void {
    const p = this.g.player.pos;
    const to = offFire(this.gone, p.x, p.z, 1.2);
    const d = Math.hypot(to.x - p.x, to.z - p.z) || 1;
    this.g.player.impulse.set(((to.x - p.x) / d) * speed, 0, ((to.z - p.z) / d) * speed);
  }

  /** How long each strip has been burning, s. */
  private readonly alight = [0, 0];
  private burning(dt: number, m: Mob | null): void {
    const g = this.g;
    if (!this.gone) return;
    const F = (this.fires ??= new Fires(g.gfx.scene, 52 + BLAZE.n, 'wharf fire'));
    F.begin(dt);
    for (let k = 0; k < this.gone; k++) {
      const r = ROWS[k]!;
      this.alight[k]! += dt;
      const n = k ? 22 : 30;
      for (let i = 0; i < n; i++) {
        const u = (i * 0.618034) % 1;
        const v = (i + 0.5) / n;
        const x = k ? r.x0 + 0.4 + v * (r.x1 - r.x0 - 0.8) : r.x0 + 0.35 + u * (r.x1 - r.x0 - 0.7);
        const z = k ? r.z0 + 0.35 + u * (r.z1 - r.z0 - 0.7) : r.z0 + 0.4 + v * (r.z1 - r.z0 - 0.8);
        // (low along the edge that is stood at, so that the river side can be seen over it)
        const edge = k ? (z - r.z0) / 3 : (x - r.x0) / 4.4;
        F.tongue(_a.set(x, DECK.y, z), 0.6 + 1.5 * Math.min(1, edge) * (0.7 + 0.3 * Math.sin(i * 5.1)), 0.18, 1.2);
      }
      F.reek(g.vfx, _b.set(r.x0 + ((this.t * 3.7) % 1) * (r.x1 - r.x0), DECK.y + 0.4, r.z0 + ((this.t * 2.3) % 1) * (r.z1 - r.z0)), 1.8, 0.12);
    }
    this.last.update(dt, F);
    F.end();
    if (!m || g.bossStage.active || g.state.dead || !this.onDeck) return;
    const p = g.player.pos;
    const at = p.y < DECK.y + 0.7 ? ROWS.findIndex((r, k) => k < this.gone && inStrip(r, p.x, p.z, -0.35)) : -1;
    // (a second to see where they stand and step off, before the first of it hurts)
    this.burnT = at >= 0 ? this.burnT - dt : 1;
    if (this.burnT > 0) return;
    this.burnT = 0.6;
    g.mobs.hurtPlayer(m, 0.35, { kind: 'blast', stood: this.alight[at] });
    this.shove(9);
  }

  // ---------------------------------------------------------------- what stands there

  private set(): void {
    const g = this.g;
    this.state = 'set';
    this.gone = this.blown = this.calm = 0;
    this.alight.fill(0);
    this.lit = -1;
    if (!this.kegs) {
      this.kegs = new THREE.InstancedMesh(kegShape(), makeLit({}), KEGS);
      this.kegs.name = 'hobb kegs';
      this.kegs.castShadow = this.kegs.receiveShadow = true;
      this.kegs.frustumCulled = false;
      g.gfx.scene.add(this.kegs);
      ROWS.forEach((r, k) => {
        const ruin = new THREE.Mesh(ruinShape(r), makeLit({}));
        ruin.name = `wharf ruin ${k}`;
        ruin.position.set((r.x0 + r.x1) / 2, DECK.y, (r.z0 + r.z1) / 2);
        ruin.receiveShadow = true;
        this.ruins.push(ruin);
        g.gfx.scene.add(ruin);
     });
    }
    if (!this.rail) this.fence();
    this.rolled = this.chained = false;
    this.tricks.build();
    this.last.build();
    this.last.clear();
    this.kegs.visible = true;
    this.ruin();
    if (this.asked < 1) this.again(this.asked);
  }

  private ruin(): void {
    this.ruins.forEach((r, k) => (r.visible = k < this.gone));
  }

  private asked = 1;

  /** Somebody back for another try, with her at `share` of herself: what had gone by then has gone. */
  again(share: number): void {
    // (she may be met before the wharf is laid, by whoever comes at her from far off: then it is laid that way)
    this.asked = this.state === 'none' ? share : 1;
    if (this.state !== 'set' || this.gone || share > HOBB_AT.rolls) return;
    this.gone = share > HOBB_AT.second ? 1 : 2;
    this.alight.fill(9);
    this.rolled = true;
    this.ruin();
  }

  private kegsNow(): void {
    // (the scene of her chair has a row of its own along here)
    if (!this.kegs) return;
    this.kegs.visible = this.g.story?.director?.scene?.id !== 'hobb';
    let i = 0;
    for (let k = 0; k < ROWS.length; k++) {
      const kegs = ROWS[k]!.kegs;
      for (let n = 0; n < kegs.length; n++) {
        const q = kegs[n]!;
        const stands = k > this.gone || (k === this.gone && (this.lit < 0 || n >= this.blown));
        const shake = k === this.gone && this.lit >= 0 ? 0.05 * Math.sin(this.t * 60 + n) : 0;
        _e.set(shake, n * 2.4, 0);
        this.kegs!.setMatrixAt(i++, _m.compose(_a.set(q.x, DECK.y, q.z), _q.setFromEuler(_e), _s.setScalar(stands ? 1 : 0)));
      }
    }
    this.kegs.instanceMatrix.needsUpdate = true;
  }

  private clear(): void {
    this.state = 'none';
    this.gone = 0;
    this.lit = -1;
    this.ruin();
    if (this.kegs) this.kegs.visible = false;
    this.last.clear();
    this.tricks.off(true);
    this.underT = 0;
    if (this.told) bus.emit('task', { by: 'hobb-under', text: null });
    this.told = false;
    if (this.fires) {
      this.fires.begin(0);
      this.fires.end();
    }
    bus.emit('task', { by: ID, text: null });
  }

  // ---------------------------------------------------------------- the shots

  private put(m: Mob, at: { x: number; z: number }, to: { x: number; z: number }): void {
    m.put(at.x, DECK.y, at.z, Math.atan2(to.x - at.x, to.z - at.z));
  }
  private stand(at: { x: number; z: number }, to: { x: number; z: number }): void {
    const pl = this.g.player;
    pl.carry(at.x, DECK.y + 0.02, at.z, 0);
    pl.yaw = Math.atan2(to.x - at.x, to.z - at.z);
  }

  /** From where she lit it toward the lens. */
  private readonly away = Math.atan2(85.4 - 89.2, 329.6 - 330.6);

  private readonly turn: Intro = {
    boss: ID, name: '', sub: '', long: 4.4, named: Infinity,
    begin: (m) => {
      const r = ROWS[0]!;
      this.beat = 0;
      this.put(m, { x: 89.2, z: 330.6 }, r.from);
      this.stand({ x: 89.4, z: 336.6 }, { x: 94, z: 333 });
      this.light(MATCH.runs);
      m.body.attack({ kind: 'throw', windup: 0.5, recover: 0.5, fuse: 9, radius: 0, mult: 0 });
      this.g.sound.cue('fuse_light', m.wpos);
      bus.emit('music:hit', { id: 'hobb_turn' });
    },
    frame: (m, t, dt, s) => {
      if (this.lit >= 0) this.spark(dt);
      const was = this.beat;
      if (t < 1.42) {
        this.beat = 1;
        // down on the planks, with the spark, going away from us at the kegs
        this.along(ROWS[0]!, Math.min(1, t / MATCH.runs), _b);
        s.look(_a.set(_b.x - 2.6, DECK.y + 0.75, _b.z - 1.3), _b.setY(DECK.y + 0.35), 46, 60, was !== 1);
      } else {
        this.beat = 2;
        const k = (t - 1.42) / 3;
        // she has turned her back on it, and the side of her own house goes up behind her
        s.look(_a.set(85 - k * 0.25, DECK.y + 0.95 + k * 0.25, 329.1 - k * 0.1), _b.set(93.6, DECK.y + 2.5, 334), 50, 70, was !== 2);
        m.yaw += Math.atan2(Math.sin(this.away - m.yaw), Math.cos(this.away - m.yaw)) * Math.min(1, dt * 7);
        if (t > 2.4 && t - dt <= 2.4) m.body.stagger(0);
      }
    },
    over: () => {
      // (broken off, and put away already: update)
      if (this.state !== 'set') return;
      // (skipped: it has gone all the same)
      while (this.lit >= 0) this.spark(0.2);
      this.g.cam.director.cutTo(Math.atan2(SHE.x - this.g.player.pos.x, SHE.z - this.g.player.pos.z), -0.15);
      bus.emit('task', { by: ID, title: 'Ma Hobb', text: 'Mind the kegs: she has another row laid' });
    },
  };

}

const PLANKS = { n: 9, speed: [5, 13] as [number, number], dir: UP, cone: 0.8, life: [0.8, 1.7] as [number, number], size: [0.1, 0.34] as [number, number], grow: 0.9, color: [0.34, 0.2, 0.12] as [number, number, number], vary: 0.4, gravity: 15, spread: 0.8 };
