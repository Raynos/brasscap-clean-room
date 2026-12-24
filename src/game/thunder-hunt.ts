// What Old Thunder does inside his ring of stones, before anybody rides him
// (thunder.ts has the ring, the rope, the ride and the end of him):
//
// - he DRAWS: his mouth opens and the whole meadow goes into it, the drifter
//   with it. A stone in between stops the wind; three balls down his throat
//   stop him;
// - he takes the gun: one sweep, and it is out of the drifter's hand and across
//   the ring, and he is under the ground. Bare-handed, with him coming through
//   the grass, the drifter has to get to it, and it is thrown on once more just
//   as they reach it. Then he comes up over them and draws again: and they know
//   what to do about that by now.
import * as THREE from 'three';
import { buildWeapon } from '../chars/weapons';
import { bus } from '../core/events';
import type { Intro, Stage } from './boss-stage';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import { DRAW, gunSpot, HUNT, sheltered, TEETH } from './thunder-logic';

const ID = 'boss_old_thunder';
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** What this needs of the ring it goes on in. */
export interface Ring {
  readonly teeth: readonly { x: number; y: number; z: number; size: number; up: boolean }[];
  /** The top of his skull, in the world. */
  skull(m: Mob, out: THREE.Vector3): THREE.Vector3;
  pose(m: Mob, to: Partial<Record<'bow' | 'ride' | 'rear' | 'gape' | 'fell', number>>, k: number): void;
  breach(at: THREE.Vector3, big: number): void;
  breaks(i: number): void;
}

export class ThunderHunt {
  /** Where a ball goes down him. */
  readonly maw = new THREE.Vector3();
  /** Where the gun lies, and whether it does. */
  readonly gunAt = new THREE.Vector3();
  disarmed = false;
  private readonly from = new THREE.Vector3();
  private gun: THREE.Object3D | null = null;
  private flies = 9;
  private thrown = 0;
  private t = 0;
  private balls = 0;
  private ballAt = -9;
  private deep = false;
  // --- under the grass
  private pass: 'waits' | 'comes' = 'waits';
  private passT = 0;
  private waits: number = HUNT.waits;
  private went = 0;
  private hit = false;
  private readonly dir = new THREE.Vector3();
  private beat = 0;

  constructor(
    private readonly g: Game,
    private readonly ring: Ring,
  ) {}

  private ground(x: number, z: number, near: number): number {
    const y = this.g.physics.groundY(x, near + 4, z, 14);
    return Number.isFinite(y) ? y : near;
  }

  // ------------------------------------------------------------------ he draws

  /** `deep`: with the drifter's gun only just back in their hand; he does not sweep them up before they have raised it. */
  begin(m: Mob, deep: boolean): void {
    const g = this.g;
    this.t = this.balls = 0;
    this.deep = deep;
    m.hush();
    m.held = true;
    bus.emit('sfx', { name: 'growl', pos: { x: m.wpos.x, y: m.wpos.y + 4, z: m.wpos.z }, vol: 1 });
    bus.emit('task', { by: ID, title: 'Old Thunder', text: deep ? 'Now! Shoot down his throat' : 'Get behind a stone, or shoot down his throat' });
    g.combat.gongs.set(this, { pos: this.maw, radius: 1.5, deep: 1.6, struck: () => this.struck() });
  }

  private struck(): void {
    // (one charge of shot is one ball)
    if (this.t < 0.35 || this.g.time - this.ballAt < 0.1) return;
    this.ballAt = this.g.time;
    this.balls++;
    this.g.vfx.burst(this.maw, SPIT);
    bus.emit('sfx', { name: 'hit_heavy', pos: { x: this.maw.x, y: this.maw.y, z: this.maw.z } });
    this.g.cam.shake(0.2);
  }

  /** A moment of it. 'choked': they shot him down the throat; 'over': he bit, or ran out of breath. */
  draw(m: Mob, dt: number): 'on' | 'choked' | 'over' {
    const g = this.g;
    const pl = g.player;
    const was = this.t;
    this.t += dt;
    const t = this.t;
    m.held = true;
    const [dx, dz] = [pl.pos.x - m.wpos.x, pl.pos.z - m.wpos.z];
    const off = Math.atan2(Math.sin(Math.atan2(dx, dz) - m.yaw), Math.cos(Math.atan2(dx, dz) - m.yaw));
    m.yaw += THREE.MathUtils.clamp(off, -1.4 * dt, 1.4 * dt);
    const open = THREE.MathUtils.smoothstep(t, 0, 0.7);
    this.ring.pose(m, { gape: 1.05 * open, rear: 0.3 }, Math.min(1, dt * 6));
    this.ring.skull(m, this.maw);
    this.maw.x += Math.sin(m.yaw) * 1.3;
    this.maw.y -= 0.5;
    this.maw.z += Math.cos(m.yaw) * 1.3;
    if (Math.floor(was * 1.6) !== Math.floor(t * 1.6)) g.sound.cue('wind_gust', this.maw, 1.5);
    this.wind(m, t);
    if (this.balls >= DRAW.balls) {
      this.stop();
      g.vfx.explosion(this.maw, 3.5);
      g.vfx.burst(this.maw, SPIT);
      bus.emit('sfx', { name: 'growl', pos: { x: this.maw.x, y: this.maw.y, z: this.maw.z }, vol: 1 });
      g.cam.shake(0.6);
      g.hitstop(0.08);
      return 'choked';
    }
    if (t > DRAW.warns && pl.mode !== 'ride') {
      const d = Math.hypot(this.maw.x - pl.pos.x, this.maw.z - pl.pos.z);
      if (d < DRAW.bites) {
        this.stop();
        g.mobs.hurtPlayer(m, this.deep ? 0.9 : 1.15, { knockback: 11 });
        bus.emit('sfx', { name: 'explosion', pos: { x: this.maw.x, y: this.maw.y, z: this.maw.z }, vol: 0.6 });
        g.cam.shake(0.8);
        return 'over';
      }
      if (!sheltered(pl.pos, this.maw, this.ring.teeth)) {
        // (a push dies away six times a second: this much of it keeps it at the wind's pace)
        const pull = (DRAW.pull * Math.min(1, (t - DRAW.warns) / 0.5) * 6 * dt) / d;
        pl.impulse.x += (this.maw.x - pl.pos.x) * pull;
        pl.impulse.z += (this.maw.z - pl.pos.z) * pull;
        g.cam.shake(0.05);
      }
    }
    if (t < DRAW.long) return 'on';
    this.stop();
    return 'over';
  }

  /** The grass, the dust and the small stones of the meadow, all on their way to him. */
  private wind(m: Mob, t: number): void {
    const k = Math.min(1, t / DRAW.warns);
    const p = this.g.player.pos;
    for (let i = 0; i < 2; i++) {
      const a = m.yaw + (((t * 7.13 + i * 0.5) % 1) - 0.5) * 1.5;
      const d = 9 + 13 * ((t * 3.7 + i * 0.37) % 1);
      _a.set(m.wpos.x + Math.sin(a) * d, p.y + 0.3 + 1.5 * ((t * 5.3 + i * 0.61) % 1), m.wpos.z + Math.cos(a) * d);
      _b.subVectors(this.maw, _a).normalize();
      GUST.speed[0] = 9 + 8 * k;
      GUST.speed[1] = 13 + 13 * k;
      this.g.vfx.burst(_a, GUST);
    }
  }

  private stop(): void {
    this.g.combat.gongs.delete(this);
  }

  // ------------------------------------------------------------------ the gun goes

  /** One sweep of him, and where it comes down. */
  readonly knock: Intro = {
    boss: ID, name: '', sub: '', long: 3.3, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.beat = 0;
      this.thrown = 0;
      const pl = g.player;
      // (in the open, with room for both of them)
      const out = Math.hypot(pl.pos.x - TEETH.x, pl.pos.z - TEETH.z);
      const k = Math.min(1, 8 / Math.max(0.1, out));
      const [x, z] = [TEETH.x + (pl.pos.x - TEETH.x) * k, TEETH.z + (pl.pos.z - TEETH.z) * k];
      pl.carry(x, this.ground(x, z, pl.pos.y) + 0.03, z, 0);
      const yaw = out > 1 ? Math.atan2(TEETH.x - x, TEETH.z - z) : Math.atan2(m.wpos.x - x, m.wpos.z - z);
      pl.yaw = yaw;
      const [mx, mz] = [x + Math.sin(yaw) * 9.5, z + Math.cos(yaw) * 9.5];
      m.put(mx, this.ground(mx, mz, m.wpos.y), mz, yaw + Math.PI);
      const at = gunSpot(x, z, this.ring.teeth, 0);
      this.gunAt.set(at.x, this.ground(at.x, at.z, pl.pos.y), at.z);
      bus.emit('sfx', { name: 'growl', pos: { x: mx, y: m.wpos.y + 4, z: mz }, vol: 1 });
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const pl = g.player;
      const past = (at: number): boolean => t >= at && t - dt < at;
      this.ring.pose(m, t < 0.55 ? { rear: 1, gape: 0.7 } : { bow: 1, gape: 0.4 }, Math.min(1, dt * (t < 0.55 ? 7 : 16)));
      if (past(0.72)) {
        this.disarm();
        this.toss(pl.pos);
        pl.anim.play('stagger_back');
        g.vfx.dust(pl.pos, 5);
        g.cam.shake(0.9);
        g.hitstop(0.05);
        s.white();
        bus.emit('sfx', { name: 'hit_heavy', pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z }, vol: 1 });
      }
      this.fly(dt);
      const was = this.beat;
      const [sn, c] = [Math.sin(pl.yaw), Math.cos(pl.yaw)];
      if (t < 1.25) {
        this.beat = 1;
        s.look(_a.set(pl.pos.x - sn * 3.6 + c * 2.1, pl.pos.y + 1.1, pl.pos.z - c * 3.6 - sn * 2.1), _b.set(pl.pos.x + sn * 5, pl.pos.y + 3.1, pl.pos.z + c * 5), 58, 78, was !== 1);
        return;
      }
      this.beat = 2;
      if (past(2.05)) {
        m.burrow(true);
        this.ring.breach(_c.copy(m.wpos).setY(m.wpos.y + 0.4), 2);
        g.cam.shake(0.6);
        bus.emit('sfx', { name: 'wyrm_stones', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z } });
      }
      // down in the grass beside it: how far off the two of them are, and him going under
      _c.subVectors(this.gunAt, m.wpos).setY(0).normalize();
      _a.copy(this.gunAt).addScaledVector(_c, 2.1);
      _a.set(_a.x + _c.z * 0.55, this.ground(_a.x, _a.z, this.gunAt.y) + 0.62, _a.z - _c.x * 0.55);
      s.look(_a, _b.set(m.wpos.x, m.wpos.y + 2.4, m.wpos.z), 50, 66, was !== 2);
    },
    over: (m, s) => this.hunted(m, s),
  };

  private hunted(m: Mob, _s: Stage): void {
    const g = this.g;
    if (!g.mobs.list.includes(m) || m.dead || g.state.dead) return;
    if (!this.disarmed) {
      this.disarm();
      this.toss(g.player.pos);
    }
    this.flies = 9;
    this.lie();
    this.ring.pose(m, {}, 1);
    m.hush();
    if (!m.burrowed) m.burrow(true);
    this.t = 0;
    this.pass = 'waits';
    this.passT = 0;
    this.waits = HUNT.first;
    g.player.anim.stop('stagger_back');
    g.cam.director.cutTo(Math.atan2(this.gunAt.x - g.player.pos.x, this.gunAt.z - g.player.pos.z), -0.12);
    bus.emit('task', { by: ID, title: 'Old Thunder', text: 'Your gun is over there. Run for it' });
  }

  private disarm(): void {
    if (this.disarmed) return;
    this.disarmed = true;
    this.g.combat.lend('bare');
  }

  private toss(from: THREE.Vector3): void {
    this.from.copy(from).setY(from.y + 1.4);
    this.flies = 0;
    if (!this.gun) {
      this.gun = new THREE.Group();
      const w = buildWeapon('revolvers').mesh;
      // (as big as it has to be to be seen from across a ring of stones)
      w.scale.setScalar(1.7);
      this.gun.add(w);
      this.gun.name = "the drifter's gun";
      this.g.gfx.scene.add(this.gun);
    }
    this.gun.visible = true;
  }

  private fly(dt: number): void {
    const o = this.gun;
    if (!o?.visible || this.flies >= 1) return;
    this.flies = Math.min(1, this.flies + dt / 1);
    const u = this.flies;
    o.position.lerpVectors(this.from, this.gunAt, u);
    o.position.y += 5.5 * 4 * u * (1 - u) * 0.8;
    o.rotation.set(u * 17, u * 5, 0);
    if (u >= 1) {
      this.lie();
      this.g.vfx.dust(this.gunAt, 2);
      this.g.sound.cue('knock_iron', this.gunAt, 0.7);
    }
  }

  /** Muzzle down in the grass, its grip up. */
  private lie(): void {
    const o = this.gun!;
    o.position.copy(this.gunAt).setY(this.gunAt.y + 0.42);
    o.rotation.set(1.15, 0.6, 0.2);
  }

  /** Bare-handed. True when it is back in their hand. */
  lost(m: Mob, dt: number): boolean {
    const g = this.g;
    const p = g.player.pos;
    this.t += dt;
    this.fly(dt);
    m.held = true;
    // it winks at them across the grass
    if (this.flies >= 1 && Math.floor(this.t * 1.25) !== Math.floor((this.t - dt) * 1.25)) {
      g.vfx.ring(_a.copy(this.gunAt).setY(this.gunAt.y + 0.15), 0.3, 1.7, 0.7, [4, 2.6, 0.8]);
      g.vfx.burst(_a.setY(this.gunAt.y + 0.7), GLINT);
    }
    const d = Math.hypot(this.gunAt.x - p.x, this.gunAt.z - p.z);
    // almost: and he throws it on
    if (!this.thrown && d < HUNT.snatch && this.flies >= 1) {
      this.thrown = 1;
      this.ring.breach(_a.copy(this.gunAt).setY(this.gunAt.y + 0.3), 2);
      bus.emit('sfx', { name: 'explosion', pos: { x: this.gunAt.x, y: this.gunAt.y, z: this.gunAt.z }, vol: 0.8 });
      g.cam.shake(0.7);
      _c.copy(this.gunAt);
      const at = gunSpot(p.x, p.z, this.ring.teeth, 1);
      this.gunAt.set(at.x, this.ground(at.x, at.z, p.y), at.z);
      this.toss(_c);
      m.put(_c.x, _c.y, _c.z);
      this.wait(HUNT.waits + 0.5);
      bus.emit('task', { by: ID, title: 'Old Thunder', text: 'He has thrown it further. After it!' });
    } else if (d < HUNT.takes && this.flies >= 1 && g.player.mode !== 'dead') {
      this.arm();
      g.combat.setStance('gun');
      bus.emit('sfx', { name: 'hammer_cock' });
      g.vfx.ring(_a.copy(p).setY(p.y + 0.15), 0.3, 2.4, 0.5, [4, 2.6, 0.8]);
      return true;
    } else if (this.t > HUNT.most) {
      // (nobody is left looking for it: he turns it up at their feet)
      this.t = 0;
      _c.copy(this.gunAt);
      const a = g.player.yaw;
      this.gunAt.set(p.x + Math.sin(a) * 3, p.y, p.z + Math.cos(a) * 3);
      this.gunAt.y = this.ground(this.gunAt.x, this.gunAt.z, p.y);
      this.toss(_c);
    }
    this.under(m, dt);
    return false;
  }

  private wait(s: number): void {
    this.pass = 'waits';
    this.passT = 0;
    this.waits = s;
  }

  /** Through the grass at them, and past, and round again. */
  private under(m: Mob, dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    this.passT += dt;
    if (!m.burrowed) m.burrow(true);
    const tick = Math.floor(this.passT * 9) !== Math.floor((this.passT - dt) * 9);
    if (this.pass === 'waits') {
      // where he is the ground boils, and the line he will take shows in the grass before he takes it
      const left = this.waits - this.passT;
      if (left < HUNT.warns) {
        if (this.passT - dt < this.waits - HUNT.warns) {
          this.dir.set(p.x - m.wpos.x, 0, p.z - m.wpos.z).normalize();
          bus.emit('sfx', { name: 'wyrm_stones', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z } });
          g.vfx.ring(_a.copy(m.wpos).setY(m.wpos.y + 0.2), 0.6, 4, 0.9, [3.2, 1.3, 0.4]);
        }
        if (tick) {
          this.ring.breach(_a.copy(m.wpos).setY(m.wpos.y + 0.2), 1);
          const u = 1 - left / HUNT.warns;
          _b.copy(m.wpos).addScaledVector(this.dir, 3 + u * 20);
          g.vfx.dust(_b.setY(this.ground(_b.x, _b.z, p.y) + 0.1), 1.4);
          g.cam.shake(0.05);
        }
      }
      if (left > 0) return;
      this.pass = 'comes';
      this.passT = this.went = 0;
      this.hit = false;
      return;
    }
    const go = HUNT.speed * dt;
    this.went += go;
    const [x, z] = [m.wpos.x + this.dir.x * go, m.wpos.z + this.dir.z * go];
    m.put(x, this.ground(x, z, m.wpos.y), z, Math.atan2(this.dir.x, this.dir.z));
    if (tick) this.ring.breach(_a.copy(m.wpos).setY(m.wpos.y + 0.3), 1);
    g.cam.shake(0.06);
    if (!this.hit && Math.hypot(p.x - x, p.z - z) < HUNT.wide && Math.abs(p.y - m.wpos.y) < 2.5) {
      this.hit = g.mobs.hurtPlayer(m, 0.75, { knockback: 9 });
      if (this.hit) this.ring.breach(_a.copy(p).setY(p.y + 0.2), 2);
    }
    // a stone in his way: it goes, while there are enough left to ride him into, and he lies there and shakes his head
    const i = this.ring.teeth.findIndex((k) => k.up && Math.hypot(k.x - x, k.z - z) < 3);
    if (i >= 0) {
      if (this.ring.teeth.filter((k) => k.up).length > HUNT.leaves) this.ring.breaks(i);
      return this.wait(HUNT.dazed);
    }
    if (this.went > 30 || (this.went > 6 && Math.hypot(x - TEETH.x, z - TEETH.z) > 18)) this.wait(HUNT.waits);
  }

  /** It is back in their hand, however that came about. */
  private arm(): void {
    if (this.gun) this.gun.visible = false;
    if (!this.disarmed) return;
    this.disarmed = false;
    this.g.combat.lend(null);
  }

  /** All of it put away: he is dead, or they are, or a save was loaded. */
  off(): void {
    this.stop();
    this.arm();
    this.flies = 9;
  }
}

const SPIT = { n: 18, speed: [3, 10] as [number, number], dir: UP, cone: 2, life: [0.3, 0.8] as [number, number], size: [0.08, 0.26] as [number, number], color: [5, 1.5, 0.4] as [number, number, number], add: true, gravity: 12 };
const GUST = { n: 2, speed: [9, 13] as [number, number], dir: _b, cone: 0.12, life: [0.35, 0.8] as [number, number], size: [0.07, 0.3] as [number, number], color: [0.9, 0.68, 0.46] as [number, number, number], gravity: 0, spread: 0.8 };
const GLINT = { n: 5, speed: [0.6, 2.4] as [number, number], dir: UP, cone: 0.5, life: [0.4, 0.8] as [number, number], size: [0.05, 0.12] as [number, number], color: [7, 5, 2] as [number, number, number], add: true, gravity: 1 };
