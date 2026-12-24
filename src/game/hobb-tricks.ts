// Two more things Ma Hobb does with powder, besides sending her wharf up
// (hobb-wharf.ts):
//
// - she ROLLS it: five kegs, one after another, lit, down her deck at the
//   drifter. One that is shot goes up where it is; one that is met with a blade
//   goes back where it came from. Either way, near her, it knocks her open;
// - she makes a DOG of the drifter: a chain round the ankle and a lit keg on the
//   end of it. It is slow going, she does not stop throwing, and there is one
//   thing on her deck that puts a fuse out.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Intro } from './boss-stage';
import type { Game } from './game';
import { CHAIN, DECK, ROLL, ROLLS_FROM, WALKS } from './hobb-logic';
import type { Mob } from './mobs/mob';

const ID = 'boss_ma_hobb';
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _s = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

interface Keg {
  pos: THREE.Vector3;
  v: THREE.Vector3;
  turn: number;
  far: number;
  live: boolean;
  back: boolean;
  /** It has been on the deck, and so can leave it. */
  on: boolean;
  /** Seconds till it goes off on its mark, or 0: not marked yet; and whose it is. */
  in: number;
  uid: number;
}

/** One link of the chain: long enough to be seen for one from across the deck. */
function linkShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const [w, l] = [0.055, 0.095];
  const at: [number, number, number][] = [[-w, 0, -l], [w, 0, -l], [w, 0, l], [-w, 0, l]];
  at.forEach((a, i) => m.rod(a, at[(i + 1) % 4]!, 0.024, 0.024, 5, i % 2 ? 0x4a4644 : 0x6a6462, 0.6));
  return m.geometry();
}
const LINKS = 16;

/** A rain butt, full: staves, hoops, and the sky in it. */
function buttShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.cyl(0, 0, 0.45, 0, 0.44, 0.52, 14, 0x6a4a30, 0.15);
  m.cyl(0, 0.45, 1, 0, 0.52, 0.47, 14, 0x7a5638, 0.15);
  for (const y of [0.1, 0.45, 0.88]) m.cyl(0, y - 0.03, y + 0.03, 0, 0.525, 0.525, 14, 0x2c2826, 0.5);
  m.cyl(0, 0.94, 0.985, 0, 0.42, 0.42, 14, [0.16, 0.42, 0.5], 0.95);
  // (a white rag on a stick: it is seen over smoke)
  m.rod([0.4, 0.9, 0.1], [0.46, 2.05, 0.12], 0.025, 0.02, 5, 0x5a3e28);
  m.box(0.64, 1.86, 0.12, 0.36, 0.3, 0.02, [0.75, 0.9, 0.95], 0);
  return m.geometry();
}

export class HobbTricks {
  /** What of the two is going on. */
  now: 'none' | 'rolls' | 'chained' = 'none';
  /** Where the water stands. */
  readonly butt = new THREE.Vector3();
  /** Seconds left in the fuse of the keg on the chain. */
  fuse = 0;
  private t = 0;
  private sent = 0;
  private hopT = 0;
  private beat = 0;
  private readonly kegs: Keg[] = [];
  private mesh: THREE.InstancedMesh | null = null;
  private tub: THREE.Mesh | null = null;
  private chain: THREE.InstancedMesh | null = null;
  private readonly stood = new THREE.Vector3();
  private readonly drag = new THREE.Vector3();
  private dragTurn = 0;
  private tick = 0;

  constructor(
    private readonly g: Game,
    private readonly shape: () => THREE.BufferGeometry,
  ) {}

  /** Made while the wharf is laid out, so that nothing has to be made in the fight. */
  build(): void {
    if (this.mesh) return;
    const mat = makeLit({});
    this.mesh = new THREE.InstancedMesh(this.shape(), mat, ROLL.n + 1);
    this.mesh.name = 'hobb rolling kegs';
    this.chain = new THREE.InstancedMesh(linkShape(), mat, LINKS);
    this.chain.name = 'hobb chain';
    this.tub = new THREE.Mesh(buttShape(), makeLit({}));
    this.tub.name = 'hobb rain butt';
    for (const o of [this.mesh, this.chain, this.tub]) {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      o.visible = false;
      this.g.gfx.scene.add(o);
    }
  }

  // ------------------------------------------------------------------ the kegs she rolls

  roll(m: Mob): void {
    this.build();
    this.now = 'rolls';
    this.t = this.sent = 0;
    m.hush();
    // on her own boards, and with the length of them between her and the drifter
    const p = this.g.player.pos;
    const near = Math.hypot(p.x - m.wpos.x, p.z - m.wpos.z) < 6;
    const w = m.wpos;
    this.hopT = 0;
    if (near || w.x < DECK.x0 + 0.6 || w.x > 91 || w.z < DECK.z0 + 0.6 || w.z > DECK.z1 - 0.6) {
      let far = -1;
      for (const s of ROLLS_FROM) {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d <= far) continue;
        far = d;
        this.stood.set(s.x, DECK.y, s.z);
      }
      this.hopT = 0.75;
      m.held = false;
      m.go([{ to: this.stood.clone(), s: this.hopT, up: 1.5 }]);
    }
    this.g.sound.cue('fuse_light', m.wpos);
    bus.emit('task', { by: ID, title: 'Ma Hobb', text: 'Shoot the kegs while they are near her' });
  }

  private send(m: Mob): void {
    const p = this.g.player.pos;
    const d = Math.hypot(p.x - m.wpos.x, p.z - m.wpos.z) || 1;
    // (a little to one side of them and the other: standing still, two of the five go by)
    const wide = [0, 0.16, -0.14, 0, 0.1][this.sent % 5]!;
    const a = Math.atan2(p.x - m.wpos.x, p.z - m.wpos.z) + wide * Math.min(1, 9 / d);
    const k: Keg = (this.kegs[this.sent] ??= { pos: new THREE.Vector3(), v: new THREE.Vector3(), turn: 0, far: 0, in: 0, uid: 0, live: false, back: false, on: false });
    k.pos.set(m.wpos.x + Math.sin(a) * 1.1, DECK.y + 0.29, m.wpos.z + Math.cos(a) * 1.1);
    k.v.set(Math.sin(a) * ROLL.speed, 0, Math.cos(a) * ROLL.speed);
    k.turn = k.far = 0;
    k.live = true;
    k.back = k.on = false;
    k.in = 0;
    k.uid = m.uid;
    this.g.mobs.coming.add(k);
    this.g.combat.gongs.set(k, { pos: k.pos, radius: 0.62, deep: 0.6, struck: () => this.struck(k) });
    this.sent++;
  }

  private struck(k: Keg): void {
    if (!k.live || k.back) return;
    const p = this.g.player.pos;
    k.in = 0;
    // at arm's length it is a boot or a blade: back where it came from
    if (Math.hypot(k.pos.x - p.x, k.pos.z - p.z) < ROLL.kick) {
      k.back = true;
      k.v.multiplyScalar(-1.7);
      k.far = 0;
      if (k.v.lengthSq() < 9) k.v.set(p.x - k.pos.x, 0, p.z - k.pos.z).setLength(ROLL.speed * -1.7);
      this.g.sound.cue('knock_iron', k.pos);
      this.g.cam.shake(0.25);
      return;
    }
    this.blows(k);
  }

  private blows(k: Keg): void {
    const g = this.g;
    k.live = false;
    g.mobs.coming.delete(k);
    g.combat.gongs.delete(k);
    g.vfx.explosion(_a.copy(k.pos).setY(k.pos.y + 0.4), ROLL.blast);
    bus.emit('sfx', { name: 'explosion', pos: { x: k.pos.x, y: k.pos.y, z: k.pos.z }, vol: 0.85 });
    g.cam.shake(0.45);
    const m = g.mobs.list.find((o) => o.def.id === ID && !o.dead);
    if (!m) return;
    const p = g.player.pos;
    // (one sent back is hers: no mark is laid for it, and it does not hurt whoever sent it)
    if (!k.back && !g.bossStage.active && Math.hypot(p.x - k.pos.x, p.z - k.pos.z) < ROLL.blast) g.mobs.hurtPlayer(m, 1.2, { kind: 'blast', knockback: 7 });
    if (Math.hypot(m.wpos.x - k.pos.x, m.wpos.z - k.pos.z) < ROLL.blast + 0.8) this.opens(m);
  }

  /** Seconds till it is past `lo` or `hi` along one way. */
  private leaves(at: number, v: number, lo: number, hi: number): number {
    return v > 0 ? (hi - at) / v : v < 0 ? (lo - at) / v : Infinity;
  }

  /**
   * It goes off on its own mark, and the mark is there a full second before: where it will pass them, once it is that
   * near; or where it is, if they have come to it. (Seven of 23 blows in a won fight were kegs nobody had been shown.)
   */
  private marks(k: Keg, p: THREE.Vector3, m: Mob | null): void {
    const [dx, dz] = [p.x - k.pos.x, p.z - k.pos.z];
    const v = Math.hypot(k.v.x, k.v.z) || 1;
    const on = (dx * k.v.x + dz * k.v.z) / v;
    const wide = Math.abs(dx * k.v.z - dz * k.v.x) / v;
    if (Math.hypot(dx, dz) < ROLL.near) {
      k.v.set(0, 0, 0);
      k.in = ROLL.mark;
    } else if (on > 0 && on <= v * ROLL.mark && wide < ROLL.near) {
      k.v.multiplyScalar(on / (v * ROLL.mark));
      k.in = ROLL.mark;
    } else {
      // going by: it goes up where the boards end (or its match does), and that place has its mark as well
      const ends = Math.min(this.leaves(k.pos.x, k.v.x, DECK.x0, DECK.x1), this.leaves(k.pos.z, k.v.z, DECK.z0, DECK.z1), (ROLL.far - k.far) / v);
      if (!k.on || ends > ROLL.mark) return;
      k.v.multiplyScalar(Math.max(0, ends) / ROLL.mark);
      k.in = ROLL.mark;
    }
    this.g.mobs.warn(k.pos.x + k.v.x * k.in, DECK.y, k.pos.z + k.v.z * k.in, ROLL.blast, k.in, null, undefined, m);
  }

  private opens(m: Mob): void {
    if (m.openT > 1) return;
    m.held = false;
    m.knockOpen(ROLL.open);
    this.g.mobs.opened(m);
    // (she has none left to hand)
    this.sent = ROLL.n;
  }

  private rolls(m: Mob | null, dt: number): void {
    const g = this.g;
    this.t += dt;
    if (m && this.sent < ROLL.n && this.t > this.hopT + 0.1) {
      m.held = true;
      m.yaw = Math.atan2(g.player.pos.x - m.wpos.x, g.player.pos.z - m.wpos.z);
      const next = ROLL.warns + this.sent * ROLL.every;
      if (this.t >= next - 0.45 && this.t - dt < next - 0.45) m.body.attack({ kind: 'throw', windup: 0.45, recover: 0.4, fuse: 9, radius: 0, mult: 0 });
      if (this.t >= next) this.send(m);
      if (this.sent >= ROLL.n) m.held = false;
    }
    let live = 0;
    for (const k of this.kegs) {
      if (!k.live) continue;
      live++;
      const go = k.v.length() * dt;
      k.pos.addScaledVector(k.v, dt);
      k.far += go;
      k.turn += go / 0.29;
      if ((this.tick + live) % 3 === 0) g.vfx.burst(_a.copy(k.pos).setY(k.pos.y + 0.35), FIZZ);
      const p = g.player.pos;
      if (!k.back && !k.in) this.marks(k, p, m);
      const near = !k.back && k.in > 0 && (k.in -= dt) <= 0;
      const home = k.back && m && Math.hypot(m.wpos.x - k.pos.x, m.wpos.z - k.pos.z) < 1.8;
      const inside = k.pos.x > DECK.x0 && k.pos.x < DECK.x1 && k.pos.z > DECK.z0 && k.pos.z < DECK.z1;
      const off = k.on && !inside;
      k.on ||= inside;
      if (near || home || off || k.far > ROLL.far) this.blows(k);
    }
    if (this.sent >= ROLL.n && !live) this.end(m);
  }

  // ------------------------------------------------------------------ the chain

  /** The way across that begins nearest to them: they stand at one end of it, the water at the other. */
  private fetch(): { x: number; z: number } {
    const p = this.g.player.pos;
    const d = (w: (typeof WALKS)[number]): number => Math.hypot(w.from.x - p.x, w.from.z - p.z);
    const way = d(WALKS[0]!) <= d(WALKS[1]!) ? WALKS[0]! : WALKS[1]!;
    this.butt.set(way.to.x, DECK.y, way.to.z);
    this.tub!.position.copy(this.butt);
    this.tub!.visible = true;
    return way.from;
  }

  readonly shackle: Intro = {
    boss: ID, name: '', sub: '', long: 3.2, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.build();
      this.beat = 0;
      const to = this.fetch();
      const p = g.player.pos;
      g.player.carry(to.x, DECK.y + 0.02, to.z, 0);
      g.player.yaw = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      // (she was running from them, and threw it over her back)
      m.put(m.pos.x, m.pos.y, m.pos.z, Math.atan2(p.x - m.wpos.x, p.z - m.wpos.z));
      this.now = 'chained';
      this.fuse = CHAIN.fuse;
      const [s, c] = [Math.sin(g.player.yaw), Math.cos(g.player.yaw)];
      this.drag.set(g.player.pos.x + s * 0.9 + c * 1.1, DECK.y + 0.29, g.player.pos.z + c * 0.9 - s * 1.1);
      m.body.attack({ kind: 'throw', windup: 0.35, recover: 0.6, fuse: 9, radius: 0, mult: 0 });
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const pl = g.player;
      const past = (at: number): boolean => t >= at && t - dt < at;
      const [sn, c] = [Math.sin(pl.yaw), Math.cos(pl.yaw)];
      // it comes out of her hand and thumps down by his boot
      const u = Math.min(1, Math.max(0, (t - 0.3) / 0.6));
      _b.lerpVectors(_a.copy(m.wpos).setY(m.wpos.y + 1.4), this.drag, u);
      _b.y += 2.2 * 4 * u * (1 - u) * 0.6;
      this.draws(t < 0.3 ? null : _b, t * 7 * (1 - u), t > 0.95);
      if (past(0.9)) {
        pl.anim.play('stagger_back');
        g.vfx.dust(this.drag, 3);
        g.cam.shake(0.5);
        s.white();
        g.sound.cue('knock_iron', this.drag, 1.4);
      }
      if (past(1.15)) g.sound.cue('fuse_light', this.drag);
      if (t > 1.1) g.vfx.burst(_a.copy(this.drag).setY(this.drag.y + 0.4), FIZZ);
      const was = this.beat;
      if (t < 1.9) {
        this.beat = 1;
        // his boots, the chain and the keg, and her past them
        s.look(_a.set(pl.pos.x - sn * 1.7 + c * 2.1, DECK.y + 0.7, pl.pos.z - c * 1.7 - sn * 2.1), _b.set(pl.pos.x + sn * 2.6 + c * 0.2, DECK.y + 0.95, pl.pos.z + c * 2.6 - sn * 0.2), 52, 70, was !== 1);
      } else {
        this.beat = 2;
        // and the one thing on this deck that puts it out
        _b.subVectors(this.butt, pl.pos).setY(0).normalize();
        _a.set(pl.pos.x - _b.x * 2.6 + _b.z * 0.9, DECK.y + 2.1, pl.pos.z - _b.z * 2.6 - _b.x * 0.9);
        s.look(_a, _b.copy(this.butt).setY(DECK.y + 0.8), 50, 62, was !== 2);
      }
    },
    over: () => {
      const g = this.g;
      if (this.now !== 'chained') return;
      g.player.anim.stop('stagger_back');
      g.cam.director.cutTo(Math.atan2(this.butt.x - g.player.pos.x, this.butt.z - g.player.pos.z), -0.12);
      bus.emit('task', { by: ID, title: 'Ma Hobb', text: 'The rain butt! Drag it there and drown the fuse' });
    },
  };

  private chained(m: Mob | null, dt: number): void {
    const g = this.g;
    const pl = g.player;
    this.fuse -= dt;
    // it comes after them on the end of its chain
    const [dx, dz] = [pl.pos.x - this.drag.x, pl.pos.z - this.drag.z];
    const d = Math.hypot(dx, dz);
    if (d > CHAIN.long) {
      const go = d - CHAIN.long;
      this.drag.x += (dx / d) * go;
      this.drag.z += (dz / d) * go;
      this.dragTurn += go / 0.29;
      if (this.tick % 12 === 0) g.vfx.dust(_a.copy(this.drag).setY(DECK.y + 0.05), 0.5);
    }
    // (a push dies away six times a second: this much of it takes that share off their pace)
    if (pl.mode === 'move' && pl.grounded) {
      pl.impulse.x -= pl.vel.x * CHAIN.heavy * 6 * dt;
      pl.impulse.z -= pl.vel.z * CHAIN.heavy * 6 * dt;
    }
    this.draws(this.drag, this.dragTurn, true);
    if (this.tick % 2 === 0) g.vfx.burst(_a.copy(this.drag).setY(this.drag.y + 0.4), FIZZ);
    const beat = this.fuse < 4 ? 4 : 2;
    if (Math.floor(this.fuse * beat) !== Math.floor((this.fuse + dt) * beat)) bus.emit('sfx', { name: 'hammer_cock', vol: 0.5 });
    if (Math.floor(this.fuse * 1.1) !== Math.floor((this.fuse + dt) * 1.1)) g.vfx.ring(_a.copy(this.butt).setY(DECK.y + 1.1), 0.4, 1.5, 0.7, [0.8, 2.2, 2.8]);
    const wet = Math.min(Math.hypot(this.drag.x - this.butt.x, this.drag.z - this.butt.z), Math.hypot(pl.pos.x - this.butt.x, pl.pos.z - this.butt.z));
    if (wet < CHAIN.wet) {
      _a.copy(this.butt).setY(DECK.y + 1.1);
      g.vfx.poof(_a, [0.92, 0.96, 1], 2.4);
      g.vfx.burst(_a, SPLASH);
      bus.emit('sfx', { name: 'steam_burst', pos: { x: _a.x, y: _a.y, z: _a.z } });
      bus.emit('sfx', { name: 'splash', pos: { x: _a.x, y: _a.y, z: _a.z } });
      g.cam.shake(0.3);
      bus.emit('task', { by: ID, title: 'Ma Hobb', text: 'It is out. She has nothing left but what is in her hands' });
      return this.end(m);
    }
    if (this.fuse > 0) return;
    g.vfx.explosion(_a.copy(this.drag).setY(DECK.y + 0.6), 4);
    bus.emit('sfx', { name: 'explosion', pos: { x: this.drag.x, y: DECK.y, z: this.drag.z } });
    g.cam.shake(0.9);
    // (dragged to her own feet, it is hers as well)
    if (m && Math.hypot(m.wpos.x - this.drag.x, m.wpos.z - this.drag.z) < 4) this.opens(m);
    if (m) g.mobs.hurtPlayer(m, 1.5, { kind: 'blast', knockback: 9, stood: CHAIN.fuse });
    this.end(m);
  }

  // ------------------------------------------------------------------ both

  /** The keg on the chain, and the chain. */
  private draws(at: THREE.Vector3 | null, turn: number, linked: boolean): void {
    this.set(ROLL.n, at, 0.5, turn);
    this.mesh!.visible = true;
    this.mesh!.instanceMatrix.needsUpdate = true;
    this.chain!.visible = linked;
    if (!linked) return;
    const p = this.g.player.pos;
    // link by link, every other one on its edge, down on to the boards between the two and up again
    const [dx, dz] = [this.drag.x - p.x, this.drag.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    const slack = Math.max(0, 1 - d / CHAIN.long);
    const yaw2 = Math.atan2(dx, dz);
    for (let i = 0; i < LINKS; i++) {
      const u = (i + 0.5) / LINKS;
      const side = slack * 0.5 * Math.sin(u * Math.PI * 2);
      _b.set(p.x + dx * u + (dz / d) * side, p.y + 0.16 - 0.12 * Math.sin(Math.min(1, u * 2) * Math.PI * 0.5) + 0.1 * u * u, p.z + dz * u - (dx / d) * side);
      _q.setFromAxisAngle(UP, yaw2).multiply(_r.setFromAxisAngle(_s.set(0, 0, 1), i % 2 ? Math.PI / 2 : 0.2));
      this.chain!.setMatrixAt(i, _m.compose(_b, _q, ONE));
    }
    this.chain!.instanceMatrix.needsUpdate = true;
  }

  private set(i: number, at: THREE.Vector3 | null, yaw: number, turn: number): void {
    if (!at) return void this.mesh!.setMatrixAt(i, _m.makeScale(0, 0, 0));
    // on its side, rolling the way it goes: its middle is a third of a metre up it
    _q.setFromAxisAngle(UP, yaw).multiply(_r.setFromAxisAngle(X, turn)).multiply(_r.setFromAxisAngle(_s.set(0, 0, 1), Math.PI / 2));
    _s.set(0, -0.36, 0).applyQuaternion(_q).add(at);
    this.mesh!.setMatrixAt(i, _m.compose(_s, _q, ONE));
  }

  /** Every frame, while there is a wharf. */
  update(m: Mob | null, dt: number): void {
    this.tick++;
    if (this.now === 'none') return;
    if (this.now === 'chained') {
      if (!this.g.bossStage.active) this.chained(m, dt);
      return;
    }
    this.rolls(m, dt);
    if (!this.mesh || this.now !== 'rolls') return;
    for (let i = 0; i < ROLL.n; i++) {
      const k = this.kegs[i];
      this.set(i, k?.live ? k.pos : null, k ? Math.atan2(k.v.x, k.v.z) : 0, k?.turn ?? 0);
    }
    this.set(ROLL.n, null, 0, 0);
    this.mesh.visible = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private end(m: Mob | null): void {
    if (this.now === 'rolls') bus.emit('task', { by: ID, text: null });
    this.off();
    if (m) m.held = false;
  }

  /** All of it put away. The water stays where it stands till the wharf is laid out again. */
  off(tub = false): void {
    this.now = 'none';
    for (const k of this.kegs) {
      k.live = false;
      this.g.combat.gongs.delete(k);
      this.g.mobs.coming.delete(k);
    }
    if (this.mesh) this.mesh.visible = false;
    if (this.chain) this.chain.visible = false;
    if (tub && this.tub) this.tub.visible = false;
  }
}

const ONE = new THREE.Vector3(1, 1, 1);
const FIZZ = { n: 1, speed: [0.6, 2.6] as [number, number], dir: UP, cone: 1.2, life: [0.15, 0.4] as [number, number], size: [0.03, 0.07] as [number, number], color: [7, 4.2, 1.2] as [number, number, number], add: true, gravity: 5 };
const SPLASH = { n: 22, speed: [2, 6] as [number, number], dir: UP, cone: 0.9, life: [0.4, 1] as [number, number], size: [0.05, 0.16] as [number, number], color: [0.6, 0.85, 0.95] as [number, number, number], gravity: 13 };
