// Lariat Lou drags a burning log round the drifter at the gallop, and the grass
// goes up behind it: a ring of fire that shuts the two of them in, and burns
// inward. The log is out of a fire of his own; the rope is the one he throws.
// While he rides it he can be shot like any other rider.
//
// The last of it is rope against rope: both loops go out together, and one of
// the two men is on the ground.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Finish, Intro } from './boss-stage';
import { Fires } from './fires';
import type { Game, System } from './game';
import { burnt, CLOSES, inRing, LOU_AT, RING, width } from './lou-logic';
import { RiderBody } from './mobs/body';
import type { Mob } from './mobs/mob';
import { RopeLine } from './rope-line';

const ID = 'elite_lariat_lou';
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _h = new THREE.Vector3();
const _e = new THREE.Euler();

function logShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.push().rotate(Math.PI / 2, 0, 0);
  m.cyl(0, -1.1, 1.1, 0, 0.27, 0.23, 9, 0x2a1a14, 0.05);
  m.cyl(0, -1.13, -1.1, 0, 0.2, 0.26, 9, [2.4, 0.7, 0.12], 0);
  m.cyl(0, 1.1, 1.13, 0, 0.22, 0.17, 9, [2.4, 0.7, 0.12], 0);
  m.rod([0.18, -0.3, 0.1], [0.5, 0.1, 0.2], 0.07, 0.04, 6, 0x33211a);
  m.rod([-0.2, 0.4, -0.05], [-0.46, 0.75, 0.1], 0.06, 0.03, 6, 0x33211a);
  m.pop();
  return m.geometry();
}

type State = 'none' | 'turn' | 'rides' | 'ring' | 'last' | 'dying';

export class LouRing implements System {
  state: State = 'none';
  readonly c = new THREE.Vector3();
  /** Where round the ring he set off, and which way. */
  from = 0;
  way: 1 | -1 = 1;
  t = 0;
  done = false;
  private fires: Fires | null = null;
  private log: THREE.Mesh | null = null;
  private rope: RopeLine | null = null;
  private mine: RopeLine | null = null;
  private burnT = 0;
  private calm = 0;
  private beat = 0;
  private footT = 0;
  private yaw = 0;
  /** Ground height round the ring, so that nothing is asked of the physics each frame. */
  private readonly heights = new Float32Array(RING.tongues);

  constructor(private readonly g: Game) {
    g.bossStage.intro(this.meet);
    g.bossStage.finish(this.finish);
  }

  private foe(): Mob | null {
    return this.g.mobs.list.find((m) => m.def.id === ID && !m.dead) ?? null;
  }
  private ground(x: number, z: number, near = this.c.y): number {
    const y = this.g.physics.groundY(x, near + 3.5, z, 9);
    return Number.isFinite(y) ? y : near;
  }
  private at(u: number, r: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.from + this.way * u;
    const i = Math.floor((((u / (Math.PI * 2)) % 1) + 1) * RING.tongues) % RING.tongues;
    return out.set(this.c.x + Math.sin(a) * r, this.heights[i]!, this.c.z + Math.cos(a) * r);
  }
  private get lit(): number {
    return this.state === 'rides' ? burnt(this.t) : this.state === 'ring' || this.state === 'last' ? Math.PI * 2 : 0;
  }
  private get r(): number {
    return this.state === 'ring' || this.state === 'last' ? width(this.t) : RING.r;
  }

  private roughT = 0;
  private who: Mob | null = null;

  update(dt: number): void {
    const g = this.g;
    const m = this.foe();
    // (gone alive, a save loaded or his camp put away: what was going on is over, and not for whoever comes back)
    if (this.who && m !== this.who && !this.who.dead) {
      this.done = false;
      if (this.state !== 'none' && this.state !== 'dying') this.out();
    }
    this.who = m;
    if (!m && this.state === 'none') return;
    this.t += dt;
    if (m) {
      if (m.hp >= m.maxHp && this.state === 'none') this.done = false;
      m.least = Math.ceil(m.maxHp * (this.done ? 0 : LOU_AT.ring));
    }
    if (this.state !== 'none' && this.state !== 'dying' && this.state !== 'last') {
      this.calm = m && m.aggro && !g.state.dead ? 0 : this.calm + dt;
      if (this.calm > 4) this.out();
    }
    if (this.state === 'dying' && this.t > 2.5) this.state = 'none';
    if (m && !g.bossStage.active && m.aggro && !g.state.dead) {
      // off his horse with nothing left in him: she is fetched at once, for the last of it is done from the saddle
      const spent = this.done && m.hp <= LOU_AT.last * m.maxHp + 0.5;
      this.footT = m.afoot && (spent || (!this.done && m.hp <= m.least + 0.5)) && !m.staggered ? this.footT + dt : 0;
      if (this.footT > 1.2) {
        if (this.footT - dt <= 1.2) m.whistle();
        if (this.footT > 2.4) m.remount();
      }
      if (this.state === 'none' && !this.done && !m.afoot && !m.busy && !m.staggered && m.hp <= m.least + 0.5 && g.player.grounded) {
        if (this.level()) g.bossStage.play(m, this.turn);
        // (no ground here for a ring: he waits a little for some, and then fights on without)
        else if ((this.roughT += dt) > 4) this.done = true;
      } else if (this.done) this.roughT = 0;
      if (this.state === 'rides') this.rides(m, dt);
    }
    this.flames(dt, m);
  }

  /** Is there room for it here: a ring of ground he can ride? */
  private level(): boolean {
    const p = this.g.player.pos;
    this.c.copy(p);
    let bad = 0;
    for (let i = 0; i < RING.tongues; i++) {
      const a = this.from + this.way * ((i + 0.5) / RING.tongues) * Math.PI * 2;
      const y = this.ground(p.x + Math.sin(a) * RING.r, p.z + Math.cos(a) * RING.r);
      this.heights[i] = y;
      if (Math.abs(y - p.y) > 2.2) bad++;
    }
    // (over a dip or a rock it burns all the same; he takes it at a jump)
    return bad < RING.tongues * 0.35;
  }

  // ---------------------------------------------------------------- the ring

  private rides(m: Mob, dt: number): void {
    const u = (this.t * RING.pace) / RING.r;
    if (m.afoot || m.staggered || this.t > CLOSES + RING.behind) {
      // round, or shot out of the saddle on the way: the log lies where it is, and what burns runs round to it
      m.held = false;
      m.pace = 0;
      this.state = 'ring';
      this.t = 0;
      this.done = true;
      this.rope?.hide();
      bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'Keep off the fire: it burns inward' });
      return;
    }
    this.ride(m, u, dt);
  }

  private ride(m: Mob, u: number, dt: number): void {
    m.held = true;
    m.pace = RING.pace;
    this.at(u, RING.r, _a);
    const a = this.from + this.way * u;
    m.put(_a.x, _a.y, _a.z, a + (this.way * Math.PI) / 2);
    this.g.vfx.dust(_a, 1.2);
    this.drag(m, u - RING.behind, dt);
  }

  private drag(m: Mob, u: number, dt: number): void {
    const g = this.g;
    if (!this.log) {
      this.log = new THREE.Mesh(logShape(), makeLit({}));
      this.log.name = "lou's log";
      this.log.castShadow = true;
      g.gfx.scene.add(this.log);
    }
    this.log.visible = true;
    this.at(u, RING.r, _b);
    const a = this.from + this.way * u;
    this.log.position.copy(_b).setY(_b.y + 0.3 + 0.09 * Math.abs(Math.sin(this.t * 13)));
    this.log.quaternion.setFromEuler(_e.set(0.06 * Math.sin(this.t * 17), a + (this.way * Math.PI) / 2, this.t * 4, 'YXZ'));
    this.line((this.rope ??= new RopeLine(g.gfx.scene, 0.034)), m, _h.copy(this.log.position), 1);
    void dt;
  }

  private line(rope: RopeLine, m: Mob, to: THREE.Vector3, out: number): void {
    if (!(m.body instanceof RiderBody)) return;
    m.body.man.human.sockets.handR.getWorldPosition(_a);
    rope.draw(_a, to, out < 1 ? 0.6 : 0.05, out);
  }

  private flames(dt: number, m: Mob | null): void {
    const g = this.g;
    if (this.state === 'none' || this.state === 'turn') {
      if (this.fires?.mesh.visible) {
        this.fires.begin(dt);
        this.fires.end();
      }
      return;
    }
    const F = (this.fires ??= new Fires(g.gfx.scene, RING.tongues + 4, 'lou ring'));
    F.begin(dt);
    const dying = this.state === 'dying';
    const lit = dying ? Math.PI * 2 : this.lit;
    const r = dying ? this.yaw : this.r;
    for (let i = 0; i < RING.tongues; i++) {
      const u = ((i + 0.5) / RING.tongues) * Math.PI * 2;
      if (u > lit) break;
      const k = Math.min(1, (lit - u) * 2.2 + (this.state === 'rides' ? 0 : 1)) * (dying ? Math.max(0, 1 - this.t / 2.5) : 1);
      this.at(u, r + 0.35 * Math.sin(i * 2.7), _a);
      F.tongue(_a, (1.35 + 0.55 * Math.sin(i * 1.9)) * k, 0.12, 0.6);
    }
    if (this.log?.visible) {
      for (let i = 0; i < 3; i++) F.tongue(this.log.localToWorld(_b.set(0, 0, (i - 1) * 0.8)), 0.9, 0.7, this.log.rotation.y + Math.PI);
      F.reek(g.vfx, this.log.position, 1.2, 0.06);
      if (this.state !== 'rides') this.log.visible = this.state !== 'last' && !dying;
    }
    const u = ((this.t * 5.3) % 1) * lit;
    F.reek(g.vfx, this.at(u, r, _b), 1.4, 0.12);
    F.end();
    // ---- whoever runs into it, on foot or behind it
    if (!m || dying || g.bossStage.active || g.state.dead) return;
    const p = g.player.pos;
    const [dx, dz] = [p.x - this.c.x, p.z - this.c.z];
    const hot = p.y < this.c.y + 2.4 && inRing(dx, dz, r, lit, this.from, this.way);
    this.burnT = hot ? this.burnT - dt : 0.12;
    if (this.burnT > 0) return;
    this.burnT = 0.6;
    g.mobs.hurtPlayer(m, 0.35, { kind: 'blast' });
    // (back in, or on out, whichever way he was over the middle of it)
    const d = Math.hypot(dx, dz) || 1;
    const s = d > r + 0.3 ? 1 : -1;
    g.player.impulse.set((dx / d) * 9 * s, 0, (dz / d) * 9 * s);
  }

  /** It burns itself out. */
  private out(): void {
    this.yaw = this.r;
    this.state = 'dying';
    this.t = this.calm = 0;
    this.rope?.hide();
    this.mine?.hide();
    const m = this.foe();
    if (m && !this.g.bossStage.active) {
      m.held = false;
      m.pace = 0;
    }
    bus.emit('task', { by: ID, text: null });
  }

  // ---------------------------------------------------------------- the shots

  /** The first time: across the front of them at a canter with the loop going round over his hat, and he pulls up to be looked at. */
  private readonly meet: Intro = {
    boss: ID, name: 'Lariat Lou', sub: 'Never thrown, never dropped', long: 3.4, named: 1.2,
    ready: (m) => !m.afoot && !m.staggered && this.g.player.grounded && m.wpos.distanceTo(this.g.player.pos) < 40,
    begin: (m) => {
      const p = this.g.player.pos;
      this.beat = 0;
      this.c.copy(p);
      this.yaw = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      this.g.player.yaw = this.yaw;
      if (m.body instanceof RiderBody) m.body.man.anim.play('lasso_spin', { exclusive: false });
      this.g.sound.cue('whinny', m.wpos);
    },
    frame: (m, t, dt, s) => {
      // (8 m before the drifter, right to left, and slower)
      const [sn, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      const p = this.g.player.pos;
      const k = Math.min(1, t / 2);
      const x = 8.5 * (1 - k) ** 2 + 0.2;
      m.pace = 8.5 * (1 - k);
      const [px, pz] = [p.x + sn * 8 + c * x, p.z + c * 8 - sn * x];
      const y = this.ground(px, pz, p.y);
      m.put(px, y, pz, this.yaw - Math.PI / 2 - 0.55 * k);
      if (k < 1) this.g.vfx.dust(m.wpos, 1.5);
      void dt;
      const e = k * k * (3 - 2 * k);
      s.look(_a.set(p.x + sn * (3.4 + e) - c * 2.2, y + 0.8 + 0.4 * e, p.z + c * (3.4 + e) + sn * 2.2), _b.set(px, y + 1.75, pz), 46, 64, this.beat++ === 0);
    },
    over: (m) => {
      if (m.body instanceof RiderBody) m.body.man.anim.stop('lasso_spin');
      this.g.cam.director.cutTo(this.yaw, -0.1);
    },
  };

  private readonly turn: Intro = {
    boss: ID, name: '', sub: '', long: 3.1, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.state = 'turn';
      this.t = this.calm = this.beat = 0;
      const p = g.player.pos;
      this.from = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      this.way = 1;
      this.level();
      g.player.yaw = this.from;
      // drawn up at the edge of it, side on, the log lying lit behind him
      this.at(0, RING.r, _a);
      m.put(_a.x, _a.y, _a.z, this.from + Math.PI / 2);
      bus.emit('music:hit', { id: 'lou_turn' });
      g.sound.cue('lariat_throw', m.wpos);
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const past = (at: number) => t >= at && t - dt < at;
      const [sn, c] = [Math.sin(this.from), Math.cos(this.from)];
      const p = this.c;
      const went = Math.max(0, t - 1.5);
      const u = (went * RING.pace * Math.min(1, 0.4 + went * 0.6)) / RING.r;
      m.pace = went ? RING.pace : 0;
      this.at(u, RING.r, _a);
      m.put(_a.x, _a.y, _a.z, this.from + u + Math.PI / 2);
      this.drag(m, u - RING.behind, dt);
      // the loop goes back to it, and bites
      if (t < 0.5) this.line(this.rope!, m, _h.copy(this.log!.position), Math.min(1, t / 0.4));
      if (past(0.42)) {
        g.sound.cue('lariat_snap', m.wpos);
        g.cam.shake(0.2);
      }
      if (went) g.vfx.dust(m.wpos, 2);
      const F = (this.fires ??= new Fires(g.gfx.scene, RING.tongues + 4, 'lou ring'));
      F.begin(dt);
      for (let i = 0; i < 3; i++) F.tongue(this.log!.localToWorld(_b.set(0, 0, (i - 1) * 0.8)), 1, went ? 0.7 : 0.1, this.log!.rotation.y + Math.PI);
      const lit = u - RING.behind;
      for (let i = 0; i < RING.tongues; i++) {
        const w = ((i + 0.5) / RING.tongues) * Math.PI * 2;
        if (w > lit) break;
        F.tongue(this.at(w, RING.r, _b), Math.min(1.6, (lit - w) * 3 + 0.3), 0.12, 0.6);
      }
      F.end();
      const was = this.beat;
      if (t < 1.45) {
        this.beat = 1;
        // low by the log, and him in the saddle over it
        this.at(-RING.behind, RING.r - 2.4, _a);
        this.at(-0.12, RING.r, _b);
        s.look(_a.setY(_a.y + 0.7), _b.setY(_b.y + 1.7), 46, 62, was !== 1);
      } else {
        this.beat = 2;
        // low inside the ring, further round: he comes at the lens with the fire running after him, and by
        const a = this.from + u * 0.8;
        this.at(1.2, RING.r - 5, _a);
        this.at(Math.max(0.12, u - 0.05), RING.r, _b);
        s.look(_a.setY(_a.y + 0.75), _b.setY(_b.y + 1.75), 44, 64, was !== 2);
        g.player.yaw = a;
      }
      this.yaw = u;
    },
    over: (m) => {
      // (broken off, and put away already: update)
      if (this.state !== 'turn') return;
      this.state = 'rides';
      // (on from wherever he had got to)
      this.t = (Math.max(this.yaw, 0) * RING.r) / RING.pace;
      m.held = true;
      this.g.cam.director.cutTo(this.g.player.yaw, -0.12);
      bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'He is shutting you in. Shoot him as he comes round' });
    },
  };

  private readonly finish: Finish = {
    boss: ID, at: LOU_AT.last, label: 'Throw', sub: 'Your rope against his', sting: 'lou_finish', kill: 1.4, end: 3.5,
    ready: (m) => this.done && !m.afoot && !m.staggered && this.g.player.grounded && this.state !== 'dying',
    begin: (m) => {
      const g = this.g;
      if (this.state === 'none') this.level();
      this.beat = 0;
      const p = g.player.pos;
      this.yaw = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      this.c.y = p.y;
      this.rope ??= new RopeLine(g.gfx.scene, 0.034);
      this.mine ??= new RopeLine(g.gfx.scene, 0.028);
      g.combat.lend('bare');
      g.player.anim.play('lasso_spin', { exclusive: false });
      if (this.state === 'ring') this.state = 'last';
    },
    hold: (m, t, dt, _n, s) => {
      // round and round him at a canter, the loop over his head
      this.yaw += (dt * 6.5) / 8;
      this.circle(m, 8, 6.5);
      this.behind(s, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const pl = g.player;
      const past = (at: number) => t >= at && t - dt < at;
      if (past(0.02)) g.sound.cue('lariat_throw', pl.pos);
      if (past(0.5)) {
        // both of them bite at once, and it is the man on the ground who is standing still
        g.sound.cue('lariat_snap', m.wpos);
        g.cam.shake(0.6);
        g.hitstop(0.08);
        s.white();
        pl.anim.stop('lasso_spin');
        pl.anim.play('haul');
      }
      if (t < 1.4) {
        const slow = t < 0.5 ? 1 : 0.35;
        this.yaw += (dt * 6.5 * slow) / 8;
        this.circle(m, 8, 6.5 * slow);
        pl.human.sockets.handR.getWorldPosition(_h);
        const out = Math.min(1, t / 0.45);
        // his to me, mine to him
        this.line(this.rope!, m, _b.set(pl.pos.x, pl.pos.y + 1.2, pl.pos.z), out);
        m.center(_b);
        this.mine!.draw(_h, _b, out < 1 ? 0.6 : 0.02, out);
        this.behind(s, false);
      } else {
        const was = this.beat;
        this.beat = 2;
        if (past(1.4)) {
          m.unseat();
          g.vfx.dust(m.wpos, 7);
          g.cam.shake(0.8);
          bus.emit('sfx', { name: 'hit_heavy', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z } });
          pl.anim.stop('haul');
          this.rope!.hide();
        }
        m.center(_b);
        pl.human.sockets.handR.getWorldPosition(_h);
        this.mine!.draw(_h, _b, 0.35);
        // along the ground from beside him, up at the man with the rope
        const [sn, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
        const p = pl.pos;
        s.look(_a.set(p.x + sn * 11 + c * 1.6, m.wpos.y + 0.8, p.z + c * 11 - sn * 1.6), _b.set(p.x + sn * 3, p.y + 1.1, p.z + c * 3), 44, 60, was !== 2);
      }
    },
    over: (_m, _s, done) => {
      const g = this.g;
      this.rope?.hide();
      this.mine?.hide();
      g.combat.lend(null);
      g.player.anim.stop('lasso_spin');
      g.player.anim.stop('haul');
      g.cam.director.cutTo(g.player.yaw, -0.1);
      if (done) this.out();
      else if (this.state === 'last') this.state = 'ring';
    },
  };

  private circle(m: Mob, r: number, pace: number): void {
    const p = this.g.player.pos;
    const [x, z] = [p.x + Math.sin(this.yaw) * r, p.z + Math.cos(this.yaw) * r];
    m.pace = pace;
    m.put(x, this.ground(x, z, p.y), z, this.yaw + Math.PI / 2);
    this.g.player.yaw = this.yaw;
  }

  private behind(s: { look: (f: THREE.Vector3, a: THREE.Vector3, fov: number, tall: number, cut?: boolean) => void }, cut: boolean): void {
    const p = this.g.player.pos;
    const [sn, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    s.look(_a.set(p.x - sn * 3.4 + c * 1.1, p.y + 2.1, p.z - c * 3.4 - sn * 1.1), _b.set(p.x + sn * 7, p.y + 1.5, p.z + c * 7), 52, 72, cut);
  }
}
