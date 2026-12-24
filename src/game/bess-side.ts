// Boiler Bess knocks the drifter off her tender. He gets both hands to the edge
// of it, and there he hangs, over the ballast going by, and the maul comes down
// where his hands are. Along the edge out from under it, twice, and the second
// time it is stuck fast in the boards: up, while she pulls at it.
//
// It comes once, between the rope over the gap (bess-cut.ts, which runs this) and
// the last blow. Killed at it, or off the train some other way, it is all put
// back, and it can come again.
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { SIDE } from './bess-logic';
import type { Intro } from './boss-stage';
import type { Shot } from './director-logic';
import type { Game } from './game';
import type { Mob, MobFrame } from './mobs/mob';

const TENDER = 1;
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class BessSide {
  /** 'no', 'knocked' (its shot), 'hangs', 'stuck' (her maul is, and he can climb), 'up' (climbing), 'did'. */
  state: 'no' | 'knocked' | 'hangs' | 'stuck' | 'up' | 'did' = 'no';
  /** Where along the edge his hands are, and where the next blow comes down, in the tender's own metres. */
  hands = 0;
  mark = 0;
  private t = 0;
  private blowT = 0;
  private blows = 0;
  private missed = 0;
  private lost = 0;
  private struck = false;
  private lent = false;
  private readonly eye = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly spot = { x: 0, y: 0, z: 0 };
  private view: Shot | null = null;

  constructor(private readonly g: Game, private readonly frame: (car: number) => MobFrame) {
    g.rpg.interact.add({
      id: 'bess:up', pos: this.spot, radius: 4, label: 'Climb up', icon: 'interact', kind: 'quest', priority: 9,
      enabled: () => this.state === 'stuck',
      use: () => this.climb(),
    });
  }

  /** He is over the side, or on his way there or back. */
  get busy(): boolean {
    return this.state !== 'no' && this.state !== 'did';
  }

  /** Every frame that he and she have the tender to themselves. `m`: Bess, alive and at him, or null. */
  update(dt: number, m: Mob | null): void {
    const g = this.g;
    if (this.state === 'did') return;
    if (!m || g.state.dead) {
      if (this.busy) this.off('no');
      return;
    }
    if (this.state === 'no') {
      m.least = Math.ceil(m.maxHp * SIDE.at);
      if (m.hp > m.least + 0.5) return;
      const on = g.train.riding === g.train.vehicles[TENDER] && g.player.grounded;
      // (from anywhere else she cannot get at him, and will not wait for it for ever)
      this.lost = on ? 0 : this.lost + dt;
      if (this.lost > SIDE.waits) return this.off('did');
      if (on && !g.bossStage.active) g.bossStage.play(m, this.knock);
      return;
    }
    if (this.state === 'knocked') return;
    m.held = true;
    m.least = Math.ceil(m.maxHp * SIDE.at);
    this.t += dt;
    if (this.state === 'up') return this.rises(dt, m);
    this.along(dt);
    this.hang();
    this.look(dt);
    if (this.state === 'stuck') {
      if (Math.floor(this.t * 5) !== Math.floor((this.t - dt) * 5)) g.vfx.sparks(this.world(SIDE.x, SIDE.y + 0.1, this.mark, _a), UP, 2);
      if (input.pressed('jump') || input.pressed('interact')) return this.climb();
      if (this.t > SIDE.stuck) {
        // she has it out: once more
        this.state = 'hangs';
        this.missed = SIDE.dodges - 1;
        this.blows = SIDE.most - 1;
        this.next();
      }
      return;
    }
    this.maul(dt, m);
  }

  private world(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const tr = this.g.train;
    return tr.toWorld(tr.vehicles[TENDER]!, _v.set(x, y, z), out);
  }

  /** Hand over hand: right on the stick is right in the picture. */
  private along(dt: number): void {
    const x = input.moveX;
    if (Math.abs(x) < 0.2) return;
    this.hands = THREE.MathUtils.clamp(this.hands - x * SIDE.shimmy * dt, -SIDE.end, SIDE.end - 0.6);
  }

  private hang(): void {
    const g = this.g;
    const pl = g.player;
    const v = g.train.vehicles[TENDER]!;
    const sway = 0.05 * Math.sin(g.time * 3.1);
    this.world(SIDE.x + sway, SIDE.y - SIDE.reach, this.hands, _a);
    if (pl.mode !== 'ride') pl.mode = 'ride';
    pl.carry(_a.x, _a.y, _a.z, 0);
    pl.yaw = v.yaw - Math.PI / 2;
    pl.vel.set(0, 0, 0);
    pl.impulse.set(0, 0, 0);
    g.train.riding = v;
    if (!pl.anim.isPlaying('hang')) pl.anim.play('hang', { exclusive: false });
    this.spot.x = _a.x;
    this.spot.y = _a.y;
    this.spot.z = _a.z;
  }

  /** From out over the ballast, looking up at the two of them. */
  private look(dt: number): void {
    const k = Math.min(1, dt * 4);
    this.seen += (this.hands - this.seen) * k;
    this.world(SIDE.x + 4.4, 1.35, this.seen - 0.9, this.eye);
    this.world(0.4, 2.75, this.seen, this.at);
    this.view ??= { rank: 'boss', from: this.eye, subject: this.at, fixed: true, whole: true, fov: 56, fovTall: 74, blend: 0.2, out: 0.35 };
    this.g.cam.director.ask('bess-side', this.view);
  }
  private seen = 0;

  private next(): void {
    this.blowT = -SIDE.between;
    this.struck = true;
  }

  /** She walks along over him, stops, and it goes up: from then on it comes down there and nowhere else. */
  private maul(dt: number, m: Mob): void {
    const g = this.g;
    const was = this.blowT;
    this.blowT += dt;
    if (this.blowT < 0) {
      const to = this.hands - this.mark;
      this.mark += THREE.MathUtils.clamp(to, -SIDE.walks * dt, SIDE.walks * dt);
      m.put(SIDE.stands, this.frame(TENDER).y, this.mark, Math.PI / 2);
      return;
    }
    if (was < 0) {
      this.struck = false;
      m.body.attack({ kind: 'aoe', anim: 'slam', windup: SIDE.warns, recover: 0.5, radius: 1, mult: 0, at: 'self' });
      g.sound.cue('knock_iron', m.wpos);
    }
    m.put(SIDE.stands, this.frame(TENDER).y, this.mark, Math.PI / 2);
    if (this.blowT < SIDE.warns) {
      if (Math.floor(this.blowT * 6) !== Math.floor(was * 6)) g.vfx.ring(this.world(SIDE.x, SIDE.y + 0.06, this.mark, _a), 0.9, 0.35, 0.22, [6, 1.6, 0.4]);
      return;
    }
    if (this.struck) {
      if (this.blowT > SIDE.warns + 0.4) this.next();
      return;
    }
    this.struck = true;
    this.blows++;
    this.world(SIDE.x, SIDE.y, this.mark, _a);
    g.vfx.sparks(_a, UP, 12);
    g.vfx.burst(_a, SPLINTERS);
    g.sound.cue('knock_iron', _a);
    g.cam.shake(0.5);
    if (Math.abs(this.hands - this.mark) < SIDE.wide) {
      // on his fingers: one hand is off, and back on
      this.hands = THREE.MathUtils.clamp(this.hands + (this.hands >= this.mark ? 0.5 : -0.5), -SIDE.end, SIDE.end - 0.6);
      g.player.iframes = 0;
      g.mobs.hurtPlayer(m, SIDE.hurts, { kind: 'blast' });
      // (and killed by it he is not asked to climb)
      if (g.state.dead) return;
    } else this.missed++;
    if (this.missed < SIDE.dodges && this.blows < SIDE.most) return;
    this.state = 'stuck';
    this.t = 0;
    g.hitstop(0.06);
    bus.emit('sfx', { name: 'hit_heavy', pos: { x: _a.x, y: _a.y, z: _a.z } });
    bus.emit('task', { by: 'boss_bess', title: 'Boiler Bess', text: 'Her maul is stuck. Climb up' });
  }

  private climb(): void {
    if (this.state !== 'stuck') return;
    this.state = 'up';
    this.t = 0;
    this.g.player.anim.stop('hang');
    this.g.player.anim.play('vault');
  }

  private rises(dt: number, m: Mob): void {
    const g = this.g;
    const pl = g.player;
    const u = Math.min(1, this.t / SIDE.climbs);
    const z = this.hands;
    this.world(SIDE.x + (0.55 - SIDE.x) * THREE.MathUtils.smoothstep(u, 0.45, 1), SIDE.y - SIDE.reach + (SIDE.reach + 0.05) * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5), z, _a);
    pl.carry(_a.x, _a.y, _a.z, 0);
    pl.vel.set(0, 0, 0);
    g.train.riding = g.train.vehicles[TENDER]!;
    this.look(dt);
    if (u < 1) return;
    this.off('did');
    pl.grounded = true;
    m.knockOpen(SIDE.open);
    g.mobs.opened(m);
    pl.yaw = Math.atan2(m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z);
    g.cam.director.cutTo(pl.yaw, -0.15);
    bus.emit('task', { by: 'boss_bess', title: 'Boiler Bess', text: 'Take the engine from her' });
  }

  /** Whatever it was at, it is over, and he and she have themselves back. */
  off(to: 'no' | 'did'): void {
    const g = this.g;
    const was = this.busy;
    this.state = to;
    this.t = this.lost = this.blows = this.missed = 0;
    if (!was) return;
    this.view = null;
    g.cam.director.drop('bess-side');
    const pl = g.player;
    pl.anim.stop('hang');
    pl.iframes = Math.max(pl.iframes, 0.6);
    if (pl.mode === 'ride' && !g.bossStage.active && !g.horse?.mounted) pl.mode = g.state.dead ? 'dead' : 'move';
    if (this.lent) g.combat.lend(null);
    this.lent = false;
    for (const m of g.mobs.list) if (m.def.id === 'boss_bess' && !m.dead && !g.bossStage.active) m.held = false;
  }

  // ---------------------------------------------------------------- over he goes

  private readonly knock: Intro = {
    boss: 'boss_bess', name: '', sub: '', long: 2.5, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.state = 'knocked';
      this.blows = this.missed = 0;
      this.hands = this.mark = this.seen = -0.3;
      m.board(this.frame(TENDER), -0.75, -0.3, Math.PI / 2);
      this.world(0.75, SIDE.y + 0.05, -0.3, _a);
      g.player.carry(_a.x, _a.y, _a.z, 0);
      g.player.yaw = g.train.vehicles[TENDER]!.yaw - Math.PI / 2;
      m.body.attack({ kind: 'aoe', anim: 'slam', windup: 0.6, recover: 0.8, radius: 1, mult: 0, at: 'self' });
      g.combat.lend('bare');
      this.lent = true;
      bus.emit('music:hit', { id: 'bess_turn' });
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const pl = g.player;
      const past = (at: number) => t >= at && t - dt < at;
      const tender = g.train.vehicles[TENDER]!;
      g.train.riding = tender;
      if (past(0.6)) {
        g.sound.cue('knock_iron', m.wpos);
        bus.emit('sfx', { name: 'hit_heavy', pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z } });
        pl.anim.play('stagger_back');
        g.hitstop(0.08);
        g.cam.shake(0.8);
        s.white();
      }
      // back over the edge of it, down past it, and both hands to it
      const f = Math.min(1, Math.max(0, t - 0.6) / 0.75);
      const x = 0.75 + (SIDE.x + 0.55 * Math.sin(Math.PI * f) - 0.75) * Math.min(1, f * 1.6);
      const y = f <= 0 ? SIDE.y + 0.05 : SIDE.y + 0.05 + 1.1 * Math.sin(Math.PI * Math.min(1, f * 1.3)) * (1 - f) - (SIDE.reach + 0.05) * f * f;
      this.world(x, y, -0.3, _a);
      pl.carry(_a.x, _a.y, _a.z, 0);
      pl.yaw = tender.yaw - Math.PI / 2;
      if (past(1.3)) {
        pl.anim.stop('stagger_back');
        pl.anim.play('hang', { exclusive: false });
        g.sound.cue('lariat_snap', pl.pos);
        g.cam.shake(0.5);
      }
      if (t > 1.5) m.put(THREE.MathUtils.lerp(-0.75, SIDE.stands, Math.min(1, (t - 1.5) / 0.7)), this.frame(TENDER).y, -0.3, Math.PI / 2);
      const u = Math.min(1, t / 2.4);
      this.world(SIDE.x + 4.9 - 0.5 * u, 1.5 - 0.15 * u, -2.6 + 1.4 * u, _b);
      s.look(_b, this.world(0.4, 3 - 0.25 * u, -0.3, _a), 56, 74, t <= 0);
    },
    over: (m) => {
      if (this.state !== 'knocked') return;
      this.g.player.anim.stop('stagger_back');
      this.state = 'hangs';
      this.t = 0;
      m.held = true;
      this.next();
      bus.emit('task', { by: 'boss_bess', title: 'Boiler Bess', text: 'Move along the edge, out from under her maul' });
    },
  };
}

const SPLINTERS = { n: 7, speed: [2, 6] as [number, number], dir: UP, cone: 1, life: [0.4, 0.9] as [number, number], size: [0.06, 0.2] as [number, number], grow: 0.9, color: [0.5, 0.3, 0.16] as [number, number, number], gravity: 14, spread: 0.2 };
