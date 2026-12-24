// The end of Black-Powder Ma Hobb. Her last keg is rolled at the drifter's feet
// with the match in it, and stops against his boot; behind her stands everything
// she had left. The press kicks it back. She catches it, and has half a second to
// look at what she is holding. Then all of it goes, one after another away from
// us: barrels and boards come down over the wharf and lie where they fell, the
// back of the deck is a hole with a fire in it, and last of all, her hat.
import * as THREE from 'three';
import { bus } from '../core/events';
import { lights, makeLit } from '../render/lit';
import type { Finish, Stage } from './boss-stage';
import type { Fires } from './fires';
import type { Game } from './game';
import { CAGE, DECK, HOBB_AT, inStrip, ROWS } from './hobb-logic';
import { boardShape, hatShape, kegShape, ruinShape } from './hobb-shapes';
import type { HumanBody } from './mobs/body';
import type { Mob } from './mobs/mob';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Where the two of them stand for the last of it, and the keg between them. */
export const SHE = { x: 84.1, z: 332.3 } as const;
export const HE = { x: 84.1, z: 337.9 } as const;
/** Where her hat comes down, and what she had on her. */
export const HAT = { x: 83.1, z: 336.7 } as const;

/** Seconds after the press: his boot, the keg in her arms, all of it going, the hat seen, and the hat down. */
export const LAST = { kick: 0.3, caught: 1.05, goes: 1.7, falls: 3.2, down: 5, end: 6.6 } as const;

/** One after another, away from the lens: seconds after the first, where from her own feet (m), and how wide. */
export const BANGS = [
  { at: 0, x: 0, y: 0.9, z: 0, r: 8 }, { at: 0.17, x: -1.9, y: 1, z: -0.7, r: 7 }, { at: 0.32, x: 1.9, y: 1.1, z: -1.8, r: 7.5 },
  { at: 0.47, x: -2.3, y: 1.4, z: -3.2, r: 9 }, { at: 0.62, x: 2.4, y: 1.8, z: -4.4, r: 9.5 }, { at: 0.78, x: -1.2, y: 2.4, z: -6, r: 11 },
  { at: 1, x: 0.3, y: 3.6, z: -7.4, r: 15 }, { at: 1.75, x: -3.6, y: 0.9, z: -3, r: 5 }, { at: 2.35, x: 3, y: 0.9, z: -3.8, r: 5 },
] as const;
const BIG = 6;
/**
 * And the fire of it goes up the rock, one ball over the other, higher than the frame of a phone held upright: seconds
 * after the first bang, and where from her own feet (m). (No ball may be drawn wider than a sixth of its way off, so one
 * great one is no bigger than a small one: it is the pile of them that is tall.)
 */
export const CLIMBS = Array.from({ length: 7 }, (_, i) => ({ at: 0.5 + 0.12 * i, x: 0.9 * Math.sin(i * 2.2), y: 2.8 + 1.35 * i, z: -4.6 - 0.25 * i }));

/** What she had left, two abreast and two high, going back from her: x, y, z from her feet. */
const STACK: readonly (readonly [number, number, number])[] = [
  ...Array.from({ length: 12 }, (_, i) => [-1.65 - 0.62 * (i % 2), 0, 1 - 0.78 * Math.floor(i / 2)] as const),
  ...Array.from({ length: 5 }, (_, i) => [-1.95, 0.72, 0.6 - 0.8 * i] as const),
];
const BOARDS = 46;
const PIECES = STACK.length + BOARDS;
const FALLS = 13;
/** What is left of the back of the deck. */
const HOLE = { x0: 80, x1: 88.2, z0: 328, z1: 333.2 } as const;
/** What burns there after: how many flames, how wide (m), how long (s). */
export const BLAZE = { n: 20, wide: 9.4, lasts: 26 } as const;

const rnd = (i: number): number => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;

/** A barrel or a board: from where, when and how fast it goes, how it turns, and when it is down (or never: into the river). */
export interface Piece {
  at: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number; turns: number; down: number; long: number;
}

export function pieces(): Piece[] {
  return Array.from({ length: PIECES }, (_, i): Piece => {
    const keg = STACK[i];
    const from = keg ?? [(rnd(i) - 0.5) * 8, 0.1, 0.4 - rnd(i + 200) * 4.6];
    // (it goes with the bang that is nearest it)
    const bang = BANGS.slice(0, BIG + 1).reduce((a, b) => (Math.hypot(b.x - from[0], b.z - from[2]) < Math.hypot(a.x - from[0], a.z - from[2]) ? b : a));
    const a = Math.atan2(from[0] - bang.x, from[2] - bang.z) + (rnd(i + 90) - 0.5) * 1.6;
    let out = 1.2 + 4.6 * rnd(i + 40);
    const vy = (keg ? 8 : 9.5) + 6 * rnd(i + 60);
    const down = (vy + Math.sqrt(vy * vy + 2 * FALLS * from[1])) / FALLS;
    const p = { at: bang.at + 0.04 * rnd(i + 7), x: SHE.x + from[0], y: from[1], z: SHE.z + from[2] };
    // nothing comes down on him, nor on whoever is in the cage
    let [x, z] = [0, 0];
    for (let n = 0; n < 12; n++, out += 0.7) {
      [x, z] = [p.x + Math.sin(a) * out * down, p.z + Math.cos(a) * out * down];
      if (Math.hypot(x - HE.x, z - HE.z) > 1.5 && Math.hypot(x - HAT.x, z - HAT.z) > 0.9 && Math.hypot(x - CAGE.x, z - CAGE.z) > CAGE.r + 0.7) break;
    }
    const lies = x > DECK.x0 && x < DECK.x1 && z < DECK.z1 && !ROWS.some((r) => inStrip(r, x, z, 0));
    return {
      ...p, vx: Math.sin(a) * out, vy, vz: Math.cos(a) * out,
      yaw: rnd(i + 11) * 6.28, turns: 1 + Math.floor(rnd(i + 23) * 3), down: lies ? down : Infinity, long: 0.7 + 1.1 * rnd(i + 31),
    };
  });
}

/** What the wharf (hobb-wharf.ts) has to say and do about it. */
export interface Wharf {
  ready(): boolean;
  begins(): void;
  /** `done`, or broken off. */
  ends(done: boolean): void;
}

export class HobbLast {
  /** Seconds since it all went up, or 0. */
  since = 0;
  private one: THREE.Mesh | null = null;
  private hat: THREE.Mesh | null = null;
  private hole: THREE.Mesh | null = null;
  private stack: THREE.InstancedMesh | null = null;
  private boards: THREE.InstancedMesh | null = null;
  private readonly all = pieces();
  private lie = false;
  private beat = 0;
  private readonly handL = new THREE.Vector3();
  private readonly handR = new THREE.Vector3();

  constructor(private readonly g: Game, private readonly w: Wharf) {
    g.bossStage.finish(this.finish);
  }

  /** Made with the rest of the wharf, and hidden. */
  build(): void {
    if (this.one) return;
    const add = <T extends THREE.Mesh>(o: T, name: string): T => {
      o.name = name;
      o.visible = false;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      this.g.gfx.scene.add(o);
      return o;
    };
    this.one = add(new THREE.Mesh(kegShape(), makeLit({})), 'her last keg');
    this.hat = add(new THREE.Mesh(hatShape(), makeLit({})), 'her hat');
    this.hole = add(new THREE.Mesh(ruinShape(HOLE), makeLit({})), 'the back of the wharf');
    this.hole.castShadow = false;
    this.hole.position.set((HOLE.x0 + HOLE.x1) / 2, DECK.y + 0.01, (HOLE.z0 + HOLE.z1) / 2);
    this.stack = add(new THREE.InstancedMesh(kegShape(), makeLit({}), STACK.length), 'all she had left');
    this.boards = add(new THREE.InstancedMesh(boardShape(), makeLit({}), BOARDS), 'boards of the wharf');
  }

  /** As it was, with nothing of this to be seen. */
  clear(): void {
    this.since = 0;
    this.lie = false;
    for (const o of [this.one, this.hat, this.hole, this.stack, this.boards]) if (o) o.visible = false;
  }

  /** Every frame: what flies, what burns. */
  update(dt: number, F: Fires): void {
    if (!this.since) return;
    const g = this.g;
    const t = (this.since += dt);
    if (!this.lie) this.fly(t);
    this.fall(t);
    const k = Math.min(1, t / 0.45) * THREE.MathUtils.clamp((BLAZE.lasts - t) / 6, 0, 1);
    if (k <= 0) return;
    // (for as long as the row is going up it stands higher than the house)
    const high = 1 + 1.1 * (1 - THREE.MathUtils.smoothstep(t, 1.2, 3.4));
    for (let i = 0; i < BLAZE.n; i++) {
      const u = (i + 0.5) / BLAZE.n;
      const v = (i * 0.618034) % 1;
      F.tongue(_a.set(SHE.x + (u - 0.5) * BLAZE.wide, DECK.y, SHE.z - 0.6 - v * 3.4), (1.7 + 1.9 * Math.sin(u * Math.PI)) * (0.8 + 0.2 * Math.sin(i * 4.3)) * k * high, 0.12, 1.2);
    }
    F.reek(g.vfx, _b.set(SHE.x + (((t * 3.1) % 1) - 0.5) * BLAZE.wide, DECK.y + 1.4 * high, SHE.z - 2.4), 3.4, 0.06);
  }

  private fly(t: number): void {
    const { stack, boards, all } = this;
    if (!stack || !boards) return;
    this.lie = t > 0;
    for (let i = 0; i < all.length; i++) {
      const p = all[i]!;
      const keg = i < STACK.length;
      const s = Math.max(0, t - p.at);
      const f = Math.min(s, p.down);
      if (s < p.down && s < 6) this.lie = false;
      const u = Math.min(1, s / Math.min(p.down, 2.4));
      // (whole turns: it comes to lie flat, a barrel on its side)
      _e.set(u * (p.turns * Math.PI * 2 + (keg ? Math.PI / 2 : 0)), p.yaw, 0, 'YXZ');
      _a.set(p.x + p.vx * f, DECK.y + Math.max(p.down < Infinity ? 0 : -14, p.y + p.vy * f - (FALLS / 2) * f * f) + (keg ? 0.29 * u : 0.04), p.z + p.vz * f);
      // (a board is not seen till it is torn out of the deck)
      _s.set(keg ? 1 : p.long, 1, 1).multiplyScalar(keg || s > 0 ? 1 : 0);
      (keg ? stack : boards).setMatrixAt(keg ? i : i - STACK.length, _m.compose(_a, _q.setFromEuler(_e), _s));
    }
    stack.instanceMatrix.needsUpdate = boards.instanceMatrix.needsUpdate = true;
  }

  /** Her hat, rocking down. */
  private fall(t: number): void {
    const h = this.hat!;
    const at = t + LAST.goes;
    h.visible = at >= LAST.falls;
    if (!h.visible) return;
    const u = Math.min(1, (at - LAST.falls) / (LAST.down - LAST.falls));
    const sway = (1 - u) * Math.sin(u * 13);
    h.position.set(HAT.x + sway * 0.8, DECK.y + 0.02 + 7.5 * (1 - u), HAT.z + 0.3 * (1 - u) * Math.cos(u * 9));
    h.rotation.set(0.25 * (1 - u), u * 2.2, -sway * 0.7);
  }

  // ---------------------------------------------------------------- the shots

  private put(m: Mob, at: { x: number; z: number }, to: { x: number; z: number }): void {
    m.put(at.x, DECK.y, at.z, Math.atan2(to.x - at.x, to.z - at.z));
  }
  private stand(to: { x: number; z: number }): void {
    const pl = this.g.player;
    pl.carry(HE.x, DECK.y + 0.02, HE.z, 0);
    pl.yaw = Math.atan2(to.x - HE.x, to.z - HE.z);
  }

  readonly finish: Finish = {
    boss: 'boss_ma_hobb', at: HOBB_AT.last, label: 'Kick it', sub: 'Return to sender', sting: 'hobb_finish', kill: LAST.goes, end: LAST.end,
    ready: () => this.w.ready(),
    begin: (m) => {
      this.build();
      this.clear();
      this.w.begins();
      this.beat = 0;
      this.put(m, SHE, HE);
      this.stand(SHE);
      this.g.combat.lend('bare');
      this.one!.visible = this.stack!.visible = this.boards!.visible = true;
      this.fly(0);
      this.lie = false;
      m.body.attack({ kind: 'throw', windup: 0.3, recover: 0.8, fuse: 9, radius: 0, mult: 0 });
    },
    hold: (m, t, _dt, _n, s) => {
      // rolled across to him, and it stops against his boot with the match still in it
      const u = Math.min(1, t / 0.75);
      const k = 1 - (1 - u) ** 2;
      const z = THREE.MathUtils.lerp(SHE.z + 0.8, HE.z - 0.75, k);
      this.keg(SHE.x, DECK.y + 0.29, z, -(z - HE.z) / 0.29);
      this.stand(SHE);
      this.put(m, SHE, HE);
      this.view(s, t, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const past = (at: number) => t >= at && t - dt < at;
      if (t <= 0) g.player.anim.play('keg_kick');
      if (past(LAST.kick)) {
        g.sound.cue('hit_heavy', g.player.pos);
        g.cam.shake(0.5);
        g.hitstop(0.05);
        g.vfx.dust(g.player.pos, 2);
      }
      if (t < LAST.caught) {
        const u = Math.max(0, (t - LAST.kick) / (LAST.caught - LAST.kick));
        this.keg(SHE.x, DECK.y + 0.29 + 4.4 * u * (1 - u) + 0.76 * u, THREE.MathUtils.lerp(HE.z - 0.75, SHE.z + 0.42, u), u * 9);
        return this.view(s, t, false);
      }
      if (t < LAST.goes) {
        // in her arms, and she has time to see what it is
        this.put(m, SHE, HE);
        const k = (t - LAST.caught) / (LAST.goes - LAST.caught);
        if (past(LAST.caught)) g.sound.cue('hit_heavy', m.wpos);
        this.keg(SHE.x, DECK.y + 0.98, SHE.z + 0.4, 9);
        this.holds(m);
        s.look(_a.set(SHE.x + 0.5, DECK.y + 1.78 - 0.05 * k, SHE.z + 2.35 - 0.4 * k), _b.set(SHE.x, DECK.y + 1.5, SHE.z), 40, 50, this.beat !== 1);
        this.beat = 1;
        return;
      }
      if (!this.since) {
        this.since = 0.001;
        this.one!.visible = false;
        this.hole!.visible = true;
        this.letGo(m);
        m.body.root.visible = false;
        // (what she had on her is where her hat comes down, and not in the fire)
        this.put(m, HAT, HE);
        // (and whoever of hers still stood on it does not stand)
        for (const o of g.mobs.list) if (o !== m && !o.dead && o.wpos.distanceTo(m.wpos) < 18) o.thrown(SHE.x, SHE.z, LAST.end - LAST.goes + 1.5);
        s.white(true);
        lights.add(_a.set(SHE.x, DECK.y + 3, SHE.z - 1), 0xff8a2a, 30, { ttl: 4.5, priority: 9, intensity: 3 });
      }
      m.body.root.visible = false;
      BANGS.forEach((b, i) => past(LAST.goes + b.at) && this.bang(b, i));
      CLIMBS.forEach((c, i) => past(LAST.goes + c.at) && this.climbs(c, i));
      this.stand(t > LAST.falls + 0.9 ? HAT : SHE);
      // over his shoulder, all of it going away from us; and down to where the hat comes
      const k = THREE.MathUtils.smoothstep(t, LAST.falls, LAST.down);
      s.look(_a.set(83, DECK.y + 2 - 0.95 * k, 341.3 - 0.5 * k), _b.set(84 + 0.2 * k, DECK.y + 2.9 - 1.9 * k, 330 + 3 * k), 50, 70, this.beat !== 2);
      this.beat = 2;
    },
    over: (m, _s, done) => {
      const g = this.g;
      this.letGo(m);
      if (!done && !m.dead) {
        this.clear();
        m.body.root.visible = true;
      }
      if (this.one) this.one.visible = false;
      g.combat.lend(null);
      g.player.anim.stop('keg_kick');
      g.cam.director.cutTo(g.player.yaw, -0.12);
      this.w.ends(done || m.dead);
    },
  };

  private bang(b: (typeof BANGS)[number], i: number): void {
    const g = this.g;
    const loud = !i || i === BIG;
    const k = b.r / 5;
    _a.set(SHE.x + b.x, DECK.y + b.y, SHE.z + b.z);
    g.vfx.explosion(_a, b.r);
    // (a ball of fire that stays to be seen, and the smoke of it going up the rock)
    BALL.spread = 0.8 * k;
    BALL.speed[1] = 4.5 * k;
    BALL.size[0] = 0.62 * k;
    BALL.size[1] = 1.05 * k;
    g.vfx.burst(_a, BALL);
    COLUMN.size[0] = 0.6 * k;
    COLUMN.size[1] = k;
    COLUMN.spread = k;
    g.vfx.burst(_a, COLUMN);
    bus.emit('sfx', { name: 'explosion', pos: { x: _a.x, y: _a.y, z: _a.z }, vol: loud ? 1 : 0.6 });
    g.cam.shake(loud ? 1 : 0.5);
    if (i) return;
    g.hitstop(0.06);
  }

  private climbs(c: (typeof CLIMBS)[number], i: number): void {
    const v = this.g.vfx;
    _a.set(SHE.x + c.x, DECK.y + c.y, SHE.z + c.z);
    v.burst(_a, TOWER);
    if (i % 2) v.burst(_a, SOOT);
  }

  /** Both arms round it. */
  private holds(m: Mob): void {
    const anim = (m.body as HumanBody).anim;
    anim?.hold?.('L', this.handL.set(SHE.x + 0.3, DECK.y + 0.95, SHE.z + 0.52), 'wrist');
    anim?.hold?.('R', this.handR.set(SHE.x - 0.3, DECK.y + 0.95, SHE.z + 0.52), 'wrist');
  }
  private letGo(m: Mob): void {
    const anim = (m.body as HumanBody).anim;
    anim?.hold?.('L', null);
    anim?.hold?.('R', null);
  }

  /** Low behind him: his boots, the keg, and her at the other end of it. */
  private view(s: Stage, t: number, cut: boolean): void {
    s.look(_a.set(HE.x + 0.95, DECK.y + 0.95 + 0.04 * Math.sin(t), HE.z + 2.9), _b.set(SHE.x - 0.5, DECK.y + 1.15, SHE.z), 42, 58, cut);
  }

  /** The last keg on its side, rolled `turn` radians toward him, its match burning. */
  private keg(x: number, y: number, z: number, turn: number): void {
    const k = this.one!;
    k.position.set(x + 0.36, y, z);
    _e.set(turn, 0, 0, 'XYZ');
    k.quaternion.setFromEuler(_e).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), Math.PI / 2));
    k.updateMatrixWorld();
    this.g.vfx.burst(k.localToWorld(_a.set(0, 0.86, 0)), FIZZ);
  }
}

export const FIZZ = { n: 2, speed: [0.6, 2.6] as [number, number], dir: UP, cone: 1.2, life: [0.15, 0.4] as [number, number], size: [0.02, 0.05] as [number, number], color: [7, 4.2, 1.2] as [number, number, number], gravity: 5 };
const BALL = { shape: 'fire' as const, n: 5, spread: 1, speed: [1.5, 6] as [number, number], dir: UP, cone: 1.2, life: [0.7, 1.3] as [number, number], size: [1, 2] as [number, number], grow: 1.7, color: [1, 1, 1] as [number, number, number], drag: 3, up: 1.8 };
const COLUMN = { shape: 'smoke' as const, n: 3, spread: 1, speed: [2, 5] as [number, number], dir: UP, cone: 0.7, life: [3, 4.6] as [number, number], size: [1, 2] as [number, number], grow: 2.4, color: [0.2, 0.13, 0.12] as [number, number, number], drag: 1.3, up: 3.4, gravity: -0.8 };
const TOWER = { shape: 'fire' as const, n: 3, spread: 1.5, speed: [0.6, 2.4] as [number, number], dir: UP, cone: 1.1, life: [0.9, 1.5] as [number, number], size: [1.5, 2.2] as [number, number], grow: 1.6, color: [1, 1, 1] as [number, number, number], drag: 1.6, up: 2.6 };
const SOOT = { shape: 'smoke' as const, n: 3, spread: 1.8, speed: [1, 3] as [number, number], dir: UP, cone: 0.7, life: [2.6, 3.8] as [number, number], size: [1.4, 2.2] as [number, number], grow: 2, color: [0.14, 0.09, 0.09] as [number, number, number], drag: 1.2, up: 3, gravity: -0.6 };
