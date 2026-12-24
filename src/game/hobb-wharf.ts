// Black-Powder Ma Hobb sends her own house up under the drifter's boots. Two
// rows of her kegs stand along the wharf from the start, with a match laid to
// each. Hurt by a third she puts her cigar to the first, and the river side of
// the deck goes, keg by keg; by two thirds, to the second, in the open fight,
// with the spark there to be seen for as long as it runs. What has gone burns
// for the rest of it, and nobody can stand there.
//
// Her last keg is rolled at the drifter's feet. He gives it back.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Finish, Intro, Stage } from './boss-stage';
import { Fires } from './fires';
import type { Game, System } from './game';
import { DECK, goes, HOBB_AT, inStrip, MATCH, offFire, ROWS } from './hobb-logic';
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
/** Where the two of them stand for the last of it, and the keg between them. */
const SHE = { x: 84.1, z: 332.3 } as const;
const HE = { x: 84.1, z: 337.9 } as const;

function kegShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.cyl(0, 0, 0.2, 0, 0.25, 0.29, 12, 0x7a4a2a, 0.2);
  m.cyl(0, 0.2, 0.52, 0, 0.29, 0.29, 12, 0x8a5631, 0.2);
  m.cyl(0, 0.52, 0.72, 0, 0.29, 0.25, 12, 0x7a4a2a, 0.2);
  for (const y of [0.05, 0.2, 0.52, 0.67]) m.cyl(0, y - 0.025, y + 0.025, 0, y < 0.1 || y > 0.6 ? 0.27 : 0.3, y < 0.1 || y > 0.6 ? 0.27 : 0.3, 12, 0x2a2624, 0.5);
  // (her mark on it, red, so that nobody takes it for a barrel of nails)
  m.box(0, 0.36, 0.285, 0.26, 0.2, 0.04, 0xa8281c, 0.1);
  m.box(0, 0.36, -0.285, 0.26, 0.2, 0.04, 0xa8281c, 0.1);
  m.cyl(0, 0.7, 0.72, 0, 0.24, 0.24, 12, 0x5a3a24, 0.1);
  m.rod([0, 0.7, 0], [0.05, 0.84, 0.03], 0.016, 0.014, 5, 0xd8c8a0, 0);
  return m.geometry();
}

/** What is left of a strip: a black hole with the burnt ends of planks across it. */
function ruinShape(k: number): THREE.BufferGeometry {
  const r = ROWS[k]!;
  const m = new MeshBuilder();
  const [w, d] = [r.x1 - r.x0, r.z1 - r.z0];
  m.box(0, 0.012, 0, w - 0.1, 0.024, d - 0.1, 0x070404, 0);
  const h = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const n = Math.round(d / 0.42);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + (i + 0.5) * (d / n);
    // (the planks run across the deck: stubs from both sides, some still whole, all of them charcoal)
    const left = w * (0.12 + 0.34 * h(i));
    const right = w * (0.08 + 0.3 * h(i + 50));
    for (const [x, len, s] of [[-w / 2 + left / 2, left, 1], [w / 2 - right / 2, right, -1]] as const) {
      m.push().translate(x, 0.05, z).rotate(0.12 * (h(i + 9) - 0.5), 0.1 * (h(i + 20) - 0.5), -s * 0.1 * h(i + 33));
      m.box(0, 0, 0, len, 0.07, (d / n) * 0.72, h(i + 70) > 0.6 ? 0x3a241c : 0x1c1412, 0.05);
      m.pop();
    }
  }
  return m.geometry();
}

type State = 'none' | 'set' | 'last' | 'burnt';

/** The end of her: seconds after the kick, where from her own feet (m), and how wide. */
const BANGS = [
  { at: 1.7, x: 0, y: 0.9, z: 0, r: 7 }, { at: 1.86, x: -1.6, y: 1.2, z: -1.6, r: 6 }, { at: 2.02, x: 1.7, y: 1.6, z: -1.8, r: 6.5 },
  { at: 2.2, x: -2.6, y: 2.3, z: -2.6, r: 7.5 }, { at: 2.36, x: 2.4, y: 2.8, z: -2.4, r: 8 }, { at: 2.62, x: 0, y: 3.4, z: -2.6, r: 12 },
] as const;
/** And when the lens leaves it and goes round to him. */
const SEES = 3.9;
/** What burns there after: how many flames, how wide (m), how long (s). */
const BLAZE = { n: 18, wide: 9, lasts: 24 } as const;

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
  private one: THREE.Mesh | null = null;
  /** What she does besides (hobb-tricks.ts), and whether she has. */
  readonly tricks: HobbTricks;
  private rolled = false;
  private chained = false;

  constructor(private readonly g: Game) {
    this.tricks = new HobbTricks(g, kegShape);
    g.bossStage.finish(this.finish);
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
    // (gone alive, a save loaded or her camp put away: whoever comes back has a whole wharf)
    if (this.who && m !== this.who && !this.who.dead && this.state !== 'none') this.clear();
    this.who = m ?? this.who;
    const far = Math.hypot(g.player.pos.x - 87, g.player.pos.z - 335) > 90;
    if (this.state === 'none') {
      if (!m || far) return;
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
      g.mobs.hurtPlayer(m, 1.1, { kind: 'blast' });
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

  /** Seconds since everything she had stacked went up, or 0. */
  private blast = 0;

  private burning(dt: number, m: Mob | null): void {
    const g = this.g;
    if (!this.gone) return;
    const F = (this.fires ??= new Fires(g.gfx.scene, 52 + BLAZE.n, 'wharf fire'));
    F.begin(dt);
    for (let k = 0; k < this.gone; k++) {
      const r = ROWS[k]!;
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
    if (this.blast > 0) {
      // what she had stacked goes on burning behind where she stood
      this.blast += dt;
      const k = Math.min(1, this.blast / 0.5) * THREE.MathUtils.clamp((BLAZE.lasts - this.blast) / 6, 0, 1);
      for (let i = 0; i < BLAZE.n; i++) {
        const u = (i + 0.5) / BLAZE.n;
        const v = (i * 0.618034) % 1;
        F.tongue(_a.set(SHE.x + (u - 0.5) * BLAZE.wide, DECK.y, SHE.z - 1.5 - v * 2), (1.9 + 1.9 * Math.sin(u * Math.PI)) * (0.8 + 0.2 * Math.sin(i * 4.3)) * k, 0.12, 1.2);
      }
      if (k > 0.3) F.reek(g.vfx, _b.set(SHE.x + (((this.t * 3.1) % 1) - 0.5) * BLAZE.wide, DECK.y + 1, SHE.z - 2.4), 3.2, 0.07);
    }
    F.end();
    if (!m || g.bossStage.active || g.state.dead || !this.onDeck) return;
    const p = g.player.pos;
    const inIt = ROWS.some((r, k) => k < this.gone && inStrip(r, p.x, p.z, -0.35)) && p.y < DECK.y + 0.7;
    this.burnT = inIt ? this.burnT - dt : 0.25;
    if (this.burnT > 0) return;
    this.burnT = 0.6;
    g.mobs.hurtPlayer(m, 0.35, { kind: 'blast' });
    this.shove(9);
  }

  // ---------------------------------------------------------------- what stands there

  private set(): void {
    const g = this.g;
    this.state = 'set';
    this.gone = this.blown = this.calm = this.blast = 0;
    this.lit = -1;
    if (!this.kegs) {
      this.kegs = new THREE.InstancedMesh(kegShape(), makeLit({}), KEGS);
      this.kegs.name = 'hobb kegs';
      this.kegs.castShadow = this.kegs.receiveShadow = true;
      this.kegs.frustumCulled = false;
      g.gfx.scene.add(this.kegs);
      ROWS.forEach((r, k) => {
        const ruin = new THREE.Mesh(ruinShape(k), makeLit({}));
        ruin.name = `wharf ruin ${k}`;
        ruin.position.set((r.x0 + r.x1) / 2, DECK.y, (r.z0 + r.z1) / 2);
        ruin.receiveShadow = true;
        this.ruins.push(ruin);
        g.gfx.scene.add(ruin);
     });
    }
    this.rolled = this.chained = false;
    this.tricks.build();
    this.kegs.visible = true;
    this.ruin();
  }

  private ruin(): void {
    this.ruins.forEach((r, k) => (r.visible = k < this.gone));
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
    if (this.one) this.one.visible = false;
    this.tricks.off(true);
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

  private readonly finish: Finish = {
    boss: ID, at: HOBB_AT.last, label: 'Kick it', sub: 'Return to sender', sting: 'hobb_finish', kill: 1.7, end: 6,
    ready: () => this.gone > 1 && this.lit < 0 && this.onDeck && this.chained && this.tricks.now === 'none',
    begin: (m) => {
      const g = this.g;
      this.state = 'last';
      this.beat = 0;
      this.put(m, SHE, HE);
      this.stand(HE, SHE);
      g.combat.lend('bare');
      if (!this.one) {
        this.one = new THREE.Mesh(kegShape(), makeLit({}));
        this.one.name = 'her last keg';
        this.one.castShadow = true;
        g.gfx.scene.add(this.one);
      }
      this.one.visible = true;
      m.body.attack({ kind: 'throw', windup: 0.3, recover: 0.8, fuse: 9, radius: 0, mult: 0 });
    },
    hold: (_m, t, _dt, _n, s) => {
      // rolled across to him, and it stops against his boot with the match still in it
      const u = Math.min(1, t / 0.75);
      const k = 1 - (1 - u) ** 2;
      const z = THREE.MathUtils.lerp(SHE.z + 0.8, HE.z - 0.75, k);
      this.keg(SHE.x, DECK.y + 0.29, z, -(z - HE.z) / 0.29);
      this.g.vfx.burst(this.one!.localToWorld(_a.set(0, 0.86, 0)), FIZZ);
      this.stand(HE, SHE);
      this.view(s, t, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const past = (at: number) => t >= at && t - dt < at;
      if (t <= 0) g.player.anim.play('keg_kick');
      if (past(0.3)) {
        g.sound.cue('hit_heavy', g.player.pos);
        g.cam.shake(0.5);
        g.hitstop(0.05);
        g.vfx.dust(g.player.pos, 2);
      }
      if (t < 1.7) {
        const u = Math.max(0, (t - 0.3) / 1.4);
        const z = THREE.MathUtils.lerp(HE.z - 0.75, SHE.z + 0.45, u);
        this.keg(SHE.x, DECK.y + 0.29 + 5.2 * u * (1 - u) + 0.8 * u, z, u * 9);
        g.vfx.burst(this.one!.localToWorld(_a.set(0, 0.86, 0)), FIZZ);
        this.view(s, t, false);
        // she has time to see what it is
        if (past(1)) m.body.stagger(0);
        return;
      }
      this.one!.visible = false;
      if (!this.blast) this.blast = 0.001;
      // hers, and then everything she had stacked behind her: along the back of the deck, higher each time, and the last over all of it
      for (const [i, b] of BANGS.entries()) {
        if (!past(b.at)) continue;
        _a.set(SHE.x + b.x, DECK.y + b.y, SHE.z + b.z);
        g.vfx.explosion(_a, b.r);
        if (i % 2 === 0) g.vfx.burst(_a, PLANKS);
        bus.emit('sfx', { name: 'explosion', pos: { x: _a.x, y: _a.y, z: _a.z }, vol: i && i < BANGS.length - 1 ? 0.6 : 1 });
        g.cam.shake(i && i < BANGS.length - 1 ? 0.5 : 1);
        if (!i || i === BANGS.length - 1) s.white();
      }
      // up over the smoke, and down on her own boards
      const u = t - 1.7;
      if (u < 0.95) m.pos.y = DECK.y + Math.max(0, 9.4 * u - 10 * u * u);
      // (from where he kicked it, till the last of them has gone up: him dark against it)
      if (t < SEES) return this.view(s, t, false);
      const was = this.beat;
      this.beat = 3;
      // from behind her end: him walking out of it, his back to nothing, the river side burning
      const k = Math.min(1, (t - SEES) / 3);
      s.look(_a.set(80.9 + k * 0.5, DECK.y + 1.5, 331.6 + k * 0.4), _b.set(HE.x + 1.2, DECK.y + 1.35, HE.z), 46, 62, was !== 3);
    },
    over: (m, _s, done) => {
      const g = this.g;
      if (this.one) this.one.visible = false;
      g.combat.lend(null);
      g.player.anim.stop('keg_kick');
      g.cam.director.cutTo(g.player.yaw, -0.12);
      this.state = done || m.dead ? 'burnt' : 'set';
    },
  };

  /** Low behind him: his boots, the keg, and her at the other end of it. */
  private view(s: Stage, t: number, cut: boolean): void {
    s.look(_a.set(HE.x + 1.25, DECK.y + 0.95 + 0.04 * Math.sin(t), HE.z + 2.9), _b.set(SHE.x - 0.1, DECK.y + 1.15, SHE.z), 42, 58, cut);
  }

  /** The last keg on its side, rolled `turn` radians toward him. */
  private keg(x: number, y: number, z: number, turn: number): void {
    const k = this.one!;
    k.position.set(x + 0.36, y, z);
    _e.set(turn, 0, 0);
    k.quaternion.setFromEuler(_e).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), Math.PI / 2));
    k.updateMatrixWorld();
  }
}

const FIZZ = { n: 2, speed: [0.6, 2.6] as [number, number], dir: UP, cone: 1.2, life: [0.15, 0.4] as [number, number], size: [0.02, 0.05] as [number, number], color: [7, 4.2, 1.2] as [number, number, number], gravity: 5 };
const PLANKS = { n: 9, speed: [5, 13] as [number, number], dir: UP, cone: 0.8, life: [0.8, 1.7] as [number, number], size: [0.1, 0.34] as [number, number], grow: 0.9, color: [0.34, 0.2, 0.12] as [number, number, number], vary: 0.4, gravity: 15, spread: 0.8 };
