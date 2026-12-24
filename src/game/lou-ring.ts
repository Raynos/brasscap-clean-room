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
import { alone } from './boss-alone';
import type { Finish, Intro } from './boss-stage';
import { fireLens, Fires } from './fires';
import type { Game, System } from './game';
import { burnt, CLOSES, inRing, keeps, LOU, LOU_AT, MORE, PAR, PASS, PULL, RING, STRAY, stood, width } from './lou-logic';
import { RiderBody } from './mobs/body';
import type { Mob } from './mobs/mob';
import { sag } from './lariat-logic';
import { RopeLine } from './rope-line';

const ID = 'elite_lariat_lou';
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _h = new THREE.Vector3();
const _w = new THREE.Vector3();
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

/** His last fall, seconds after the shot; and how far off them he comes to lie, m. */
const THROWN = { off: 0.5, fire: 0.72, lands: 1.4, grey: 2, breath: 2.75, at: 1.9 } as const;
/** His rope: tarred, and dark, not the drifter's new hemp. */
const TARRED = new THREE.Color(0x8a6238);
/** But the one he pulls them with is new, tan with a pale edge, and thick: on a phone nobody saw the dark one. `wide`: the loop round their waist, m. */
const NOOSE = { tan: new THREE.Color(0xb87f3a), pale: new THREE.Color(0xf6dca4), thick: 0.042, wide: 0.29, waist: 1.02 } as const;

type State = 'none' | 'turn' | 'rides' | 'ring' | 'pass' | 'over' | 'pull' | 'last' | 'dying';

export class LouRing implements System {
  state: State = 'none';
  readonly c = new THREE.Vector3();
  /** Where round the ring he set off, and which way. */
  from = 0;
  way: 1 | -1 = 1;
  t = 0;
  /** How far he has got (lou-logic.ts `LOU`). */
  step: number = LOU.free;
  private fires: Fires | null = null;
  private log: THREE.Mesh | null = null;
  private rope: RopeLine | null = null;
  private noose: RopeLine | null = null;
  /** Which hip his rope comes off, -1 to 1: the one that is on his side in the picture. */
  private hip = 1;
  private burnT = 0;
  private calm = 0;
  private beat = 0;
  /** How far off he goes round for the last of it, m. */
  private off = 8;
  private yaw = 0;
  /** Passes or pulls he has had, what he is at and since when, rolls out of this one, his health when it bit. */
  pulls = 0;
  doing: 'rest' | 'whirl' | 'fly' | 'held' | 'gap' | 'cross' = 'rest';
  private atT = 0;
  /** The way he comes through the fire, from this angle of the world to that point, and how far along it he is, m. */
  private lane = { a: 0, x: 0, z: 0, dx: 0, dz: 0, long: 0, on: 0, hit: false };
  private waitT = 0;
  /** When the fight began, and how many there are this time (lou-logic.ts PAR). */
  private began = 0;
  private many = 1;
  private rolls = 0;
  private rolling = false;
  private hp = 0;
  /** Where round it he is, as an angle of the world, and how wide the fire is now. */
  private round = 0;
  now: number = RING.r;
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
    return this.state === 'rides' ? burnt(this.t) : this.shut ? Math.PI * 2 : 0;
  }
  private get r(): number {
    return this.shut ? this.now : RING.r;
  }
  /** It burns all the way round. */
  private get shut(): boolean {
    return this.state === 'ring' || this.state === 'pass' || this.state === 'over' || this.state === 'pull' || this.state === 'last';
  }

  private roughT = 0;
  private who: Mob | null = null;

  update(dt: number): void {
    const g = this.g;
    const m = this.foe();
    // (gone alive, a save loaded or his camp put away: what was going on is over, and not for whoever comes back)
    if (m && m !== this.who) this.step = LOU.free;
    if (m && (!m.aggro || m !== this.who)) this.began = g.time;
    if (this.who && m !== this.who && !this.who.dead) {
      this.step = LOU.free;
      if (this.state !== 'none' && this.state !== 'dying') this.out();
    }
    this.who = m;
    if (!m && this.state === 'none') return;
    this.t += dt;
    if (m) {
      if (m.hp >= m.maxHp && this.state === 'none') this.step = LOU.free;
      // (what was in the air when the last of it began does not take him before the last shot has)
      const keep = Math.max(keeps(this.step, (this.pulls + 1) / this.many), g.bossStage.active ? LOU_AT.last : 0);
      m.least = Math.ceil(m.maxHp * keep);
    }
    if (this.state !== 'none' && this.state !== 'dying' && this.state !== 'last') {
      this.calm = m && m.aggro && !g.state.dead ? 0 : this.calm + dt;
      if (this.calm > 4) this.out();
    }
    if (this.state === 'dying' && this.t > 2.5) this.state = 'none';
    if (m && !g.bossStage.active && m.aggro && !g.state.dead) {
      // (off his horse or on it: he is in the saddle again under the first cut)
      if (this.state === 'none' && this.step === LOU.free && m.hp <= m.least + 0.5 && g.player.grounded && this.oneLeft(m, dt)) {
        if ((this.roughT -= dt) <= 0) {
          this.roughT = 0.8;
          if (this.level()) {
            this.tries = 0;
            g.bossStage.play(m, this.turn);
          }
          // (no ground here for a ring: he waits a little for some, and then fights on without)
          else if (++this.tries > 5) this.step = LOU.spent;
        }
      }
      if (this.state === 'ring') {
        if (this.step < LOU.spent) this.now = Math.min(this.now, width(this.t));
        const done = m.hp <= m.least + 0.5;
        // (however hard they hit, it shuts on them first: then it runs in, with a roar)
        if (done && this.step === LOU.ring && this.now > RING.least) {
          if (!this.rushed) {
            this.rushed = true;
            g.sound.cue('explosion_far', g.player.pos);
            g.cam.shake(0.35);
          }
          this.now = Math.max(RING.least, this.now - RING.rush * dt);
        } else if (done && g.player.grounded) {
          this.rushed = false;
          if (this.step === LOU.ring) this.out2(m, LOU.pass);
          else if (this.step === LOU.shut) g.bossStage.play(m, this.leap);
        } else this.fetch(m, dt);
      }
      if (this.state === 'pass') this.pass(m, dt);
      if (this.state === 'pull') this.pull(m, dt);
      // (put out before he had his turn at it)
      if (this.state === 'none' && this.step > LOU.free) this.step = LOU.spent;
      if (this.state === 'rides') this.rides(m, dt);
    }
    this.flames(dt, m);
  }

  /** How long he has been out of it, how long nothing has hit him, and he is on his way back in. */
  private strayT = 0;
  private idleT = 0;
  private lastHp = 0;
  private fetching = false;
  /**
   * They are shut in, so he may not ride off: down on the river he could not be seen from in there, and it stood still for a
   * minute and a half. Whenever he strays, or nobody has hit him for long, he comes in over the fire again.
   */
  private fetch(m: Mob, dt: number): void {
    const [dx, dz] = [m.pos.x - this.c.x, m.pos.z - this.c.z];
    const d = Math.hypot(dx, dz);
    const off = d > this.now + STRAY.far || Math.abs(m.pos.y - this.c.y) > STRAY.low;
    this.strayT = off ? this.strayT + dt : Math.max(0, this.strayT - dt * 2);
    this.idleT = m.hp < this.lastHp ? 0 : this.idleT + dt;
    this.lastHp = m.hp;
    if (!this.fetching) {
      if (m.staggered || !(this.strayT > STRAY.wait || (this.idleT > STRAY.idle && d > this.now + 1))) return;
      this.up(m);
      this.round = Math.atan2(dx, dz);
      this.fetching = true;
      this.g.sound.cue('whinny', m.wpos);
    }
    const at = this.now + 2.4;
    this.sit(m, d + Math.max(-dt * 14, Math.min(dt * 14, at - d)), 0, dt);
    m.pace = 12;
    this.g.vfx.dust(m.wpos, 1.2);
    if (Math.abs(d - at) > 0.6) return;
    this.back(m, this.step, 'He is in over the fire again');
  }
  private tries = 0;
  private rushed = false;
  /** The drifter is in the ring, and stays there. */
  private within = false;
  /** Not burnt again for being thrown back, for so long yet, s. */
  private thrownT = 0;
  /** Before he shuts them in there is only him: the hand he called for has been seen to, or has had long enough. */
  private oneLeft(m: Mob, dt: number): boolean {
    const was = this.waitT;
    this.waitT += dt;
    const hand = this.g.mobs.list.some((o) => o !== m && !o.dead && o.mem.hand === 1);
    if (hand && was < 3 && this.waitT >= 3) bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'They rope as two. Put his hand down first' });
    return this.waitT > (hand ? PASS.hands : 3);
  }
  /**
   * Is there room for it here, or within a few steps: a ring of ground he can ride? The one with least in its way
   * (he is met under a cliff). (Over a dip or a rock it burns all the same.)
   */
  private level(): boolean {
    const p = this.g.player.pos;
    let best = Infinity;
    let [bx, by, bz] = [p.x, p.y, p.z];
    // (his own ground first: it is the most open there is along the river, and if they are anywhere near it, it is there: k -1)
    const home = this.who?.home;
    for (let k = home && Math.hypot(home.x - p.x, home.z - p.z) < 60 ? -1 : 0; k < 25 && best > 2; k++) {
      const d = k > 0 ? 8 * Math.ceil(k / 8) : 0;
      const [x, z] = k < 0 ? [home!.x, home!.z] : [p.x + Math.sin(k * 0.785) * d, p.z + Math.cos(k * 0.785) * d];
      const near = k < 0 ? home!.y : p.y;
      const y = d || k < 0 ? this.g.physics.groundY(x, near + 3.5, z, 9) : p.y;
      if (!(Math.abs(y - near) <= 1.6)) continue;
      let bad = d * 0.12;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        // (nothing to stand on, or inside a rock: Infinity)
        const h = Math.abs(this.g.physics.groundY(x + Math.sin(a) * RING.r, y + 3.5, z + Math.cos(a) * RING.r, 9) - y);
        if (h > 2.2) bad += 2;
        else if (h > 1) bad += 0.5;
        // (and room behind that for the lens to stand off at his shoulder: no wall at the edge of it)
        if (i % 2 && this.ground(x + Math.sin(a) * (RING.r + 8), z + Math.cos(a) * (RING.r + 8), y) - y > 2.5) bad += 1.5;
      }
      if (bad < best) [best, bx, by, bz] = [bad, x, y, z];
    }
    this.c.set(bx, by, bz);
    this.lie();
    return best < 15;
  }
  /** The ground as it lies round it. */
  private lie(r: number = RING.r): void {
    for (let i = 0; i < RING.tongues; i++) {
      const a = this.from + this.way * ((i + 0.5) / RING.tongues) * Math.PI * 2;
      const h = this.ground(this.c.x + Math.sin(a) * r, this.c.z + Math.cos(a) * r);
      // (not up on a trestle or the roof of a lean-to: the log flew over them)
      const was = i ? this.heights[i - 1]! : this.c.y;
      this.heights[i] = Math.abs(h - was) > 0.7 ? was + Math.max(-0.12, Math.min(0.12, h - was)) : h;
    }
  }

  /** In the saddle, wherever he was, with his gun out of his hands; and nobody of his between him and the lens. */
  private up(m: Mob): void {
    if (m.afoot) m.remount(true);
    delete m.mem.footAt;
    delete m.mem.called;
    delete m.mem.footRope;
  }
  private alone(m: Mob | null, on: boolean): void {
    alone(this.g, m, on);
    const gun = m?.body instanceof RiderBody ? m.body.man.weapon : null;
    if (gun) gun.mesh.visible = !on;
  }

  // ---------------------------------------------------------------- through the fire

  private more(step: number, n: number): number {
    return this.g.time - this.began < PAR[step]! ? n : 0;
  }

  /** Over the fire and away round the outside of it: they hear him, and see him by bits. */
  private out2(m: Mob, step: number): void {
    this.step = step;
    this.state = 'pass';
    this.pulls = 0;
    this.many = PASS.n[step === LOU.again ? 1 : 0] + this.more(step, MORE.pass);
    this.up(m);
    this.round = Math.atan2(m.wpos.x - this.c.x, m.wpos.z - this.c.z);
    this.lie(this.now);
    this.to('rest');
    this.g.sound.cue('whinny', m.wpos);
    bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'He is coming through the fire. Watch where it sinks' });
  }

  private pass(m: Mob, dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    const quick = this.step === LOU.again ? 1 : 0;
    const L = this.lane;
    this.atT += dt;
    this.now += Math.max(-dt, Math.min(dt * 1.5, 8.6 - this.now));
    const far = this.now + 3.4;
    if (this.doing === 'rest') {
      // (from wherever he is, out to it)
      const at = Math.hypot(m.pos.x - this.c.x, m.pos.z - this.c.z);
      this.sit(m, at + Math.max(-dt * 14, Math.min(dt * 14, far - at)), PASS.round, dt);
      g.vfx.dust(m.wpos, 1.2);
      if (this.atT < PASS.rest[quick] || at < this.now + 2) return;
      this.to('gap');
      g.sound.cue('whinny', m.wpos);
      // (up on his hind legs, dark over the low place in the fire)
      if (m.body instanceof RiderBody) m.body.horse.act('rear', 0.12, 0.8);
      L.a = this.round;
      L.hit = false;
      return;
    }
    if (this.doing === 'gap') {
      const warn = PASS.warn[quick];
      // turned in, and he sits there a breath: through the place where the fire has sunk he can be seen, and shot at
      this.sit(m, far, 0, dt);
      const [x, z] = [m.pos.x, m.pos.z];
      const lock = this.atT - dt < warn * 0.35 && this.atT >= warn * 0.35;
      if (this.atT < warn * 0.35 || lock) {
        const d = Math.hypot(p.x - x, p.z - z) || 1;
        [L.x, L.z, L.dx, L.dz] = [x, z, (p.x - x) / d, (p.z - z) / d];
      }
      m.yaw = Math.atan2(L.dx, L.dz);
      if (lock) {
        // as far as the other side of it, whichever way it lies
        const [ox, oz] = [x - this.c.x, z - this.c.z];
        const b = ox * L.dx + oz * L.dz;
        L.long = -b + Math.sqrt(Math.max(1, b * b - (ox * ox + oz * oz - far * far)));
        for (let k = 1; k <= 5; k++) {
          const [wx, wz] = [x + (L.dx * L.long * k) / 6, z + (L.dz * L.long * k) / 6];
          g.mobs.warn(wx, this.ground(wx, wz) + 0.05, wz, PASS.wide, warn * 0.65 + (L.long * k) / 6 / PASS.speed, null, undefined, m);
        }
      }
      if (Math.random() < dt * 12) g.vfx.dust(m.wpos, 1);
      if (this.atT < warn) return;
      this.to('cross');
      L.on = 0;
      g.sound.cue('snort', m.wpos);
      return;
    }
    // over it, across, and out over the far side
    L.on += PASS.speed * dt;
    const [x, z] = [L.x + L.dx * L.on, L.z + L.dz * L.on];
    const y = this.ground(x, z);
    const over = 1 - (Math.min(Math.abs(L.on - (far - this.now)), Math.abs(L.long - (far - this.now) - L.on)) / 2.8) ** 2;
    m.held = true;
    m.pace = PASS.speed;
    m.put(x, y + Math.max(0, over) * 1.7, z, Math.atan2(L.dx, L.dz));
    if (over < 0) g.vfx.dust(m.wpos, 2);
    if (!L.hit && over < 0.4 && Math.hypot(p.x - x, p.z - z) < PASS.wide && Math.abs(p.y - y) < 2.2) {
      L.hit = true;
      if (g.mobs.hurtPlayer(m, PASS.mult, { kind: 'blast' })) {
        const side = (p.x - x) * L.dz - (p.z - z) * L.dx > 0 ? 1 : -1;
        g.player.impulse.set(L.dz * side * 8, 0, -L.dx * side * 8);
      }
    }
    if (L.on < L.long) return;
    this.round = Math.atan2(x - this.c.x, z - this.c.z);
    this.pulls++;
    this.to('rest');
    if (this.pulls < this.many) return;
    this.pulls = 0;
    this.back(m, quick ? LOU.spent : LOU.shut, quick ? 'He has nothing left. Finish it' : 'Keep off the fire: it burns inward');
  }

  /** In the ring with them again, on his own feet or his horse's. */
  private back(m: Mob, step: number, text: string): void {
    this.step = step;
    this.state = 'ring';
    this.fetching = false;
    this.strayT = this.idleT = 0;
    this.to('rest');
    // (in over the fire, not left out in the dark behind it)
    const r = this.now - 3;
    const [x, z] = [this.c.x + Math.sin(this.round) * r, this.c.z + Math.cos(this.round) * r];
    m.put(x, this.ground(x, z), z, this.round + Math.PI);
    this.g.vfx.dust(m.wpos, 4);
    m.held = false;
    m.pace = 0;
    this.alone(m, false);
    bus.emit('task', { by: ID, title: 'Lariat Lou', text });
  }

  // ---------------------------------------------------------------- the pull

  /** He sits his horse beyond the fire at `round`, side on, going round it at `pace`. */
  private sit(m: Mob, r: number, pace: number, dt: number): void {
    this.round += (pace * dt) / r;
    const [x, z] = [this.c.x + Math.sin(this.round) * r, this.c.z + Math.cos(this.round) * r];
    m.held = true;
    m.pace = Math.abs(pace);
    m.put(x, this.ground(x, z), z, this.round + Math.PI / 2);
  }

  private to(what: LouRing['doing']): void {
    this.doing = what;
    this.atT = 0;
  }

  /** This one is over: he coils it for the next, or that was the last of them. */
  private slack(m: Mob, hurt = false): void {
    const g = this.g;
    this.pulls++;
    g.player.impulse.multiplyScalar(0.2);
    this.unrope();
    g.sound.cue('lariat_snap', g.player.pos);
    if (hurt) g.vfx.dust(m.wpos, 3);
    this.to('rest');
    if (this.pulls < this.many) return;
    // he has lost his rope, and has only the horse to do it with
    this.out2(m, LOU.again);
  }

  private pull(m: Mob, dt: number): void {
    const g = this.g;
    const pl = g.player;
    this.atT += dt;
    // (the fire comes in behind them each time)
    const r = PULL.r[Math.min(this.pulls, PULL.n - 1)]!;
    this.now += Math.max(-dt * 1.5, Math.min(dt * 1.5, r - this.now));
    this.sit(m, this.now + PULL.out, this.doing === 'held' ? 0.6 : PULL.pace, dt);
    if (!(m.body instanceof RiderBody)) return;
    const hand = m.body.man.human.sockets.handR.getWorldPosition(_a);
    _w.set(pl.pos.x, pl.pos.y + NOOSE.waist, pl.pos.z);
    this.toHip(_h, _w, hand, dt);
    this.rope?.hide();
    const rope = (this.noose ??= new RopeLine(g.gfx.scene, NOOSE.thick, NOOSE.tan, NOOSE.pale));
    const roll = pl.mode === 'roll';
    if (this.doing === 'rest') {
      if (this.atT < PULL.rest) return;
      this.to('whirl');
      m.body.man.anim.play('lasso_spin', { exclusive: false });
      g.sound.cue('lariat_throw', m.wpos);
    } else if (this.doing === 'whirl') {
      const a = this.atT * 9;
      m.body.head(_b);
      rope.draw(hand, _b.set(_b.x + Math.sin(a) * 0.5, _b.y + 0.8, _b.z + Math.cos(a) * 0.5), 0.1);
      if (this.atT < PULL.whirl) return;
      this.to('fly');
      g.sound.cue('lariat_throw', m.wpos);
    } else if (this.doing === 'fly') {
      const u = Math.min(1, this.atT / PULL.fly);
      rope.draw(hand, _h, 0.5, u);
      if (u < 1) return;
      m.body.man.anim.stop('lasso_spin');
      if (roll) return this.slack(m);
      this.to('held');
      this.rolls = 0;
      this.rolling = false;
      this.hp = m.hp;
      g.sound.cue('lariat_snap', pl.pos);
      g.cam.shake(0.5);
      bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'He has a rope on you! Roll twice, or shoot him' });
    } else {
      rope.draw(hand, _h, 0.03, 1, NOOSE.wide, _w);
      if (roll && !this.rolling && ++this.rolls >= PULL.rolls) return this.slack(m);
      this.rolling = roll;
      const [dx, dz] = [m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z];
      const d = Math.hypot(dx, dz) || 1;
      // (a roll is a moment's slack)
      const k = roll ? 0 : PULL.pull * Math.min(1, this.atT * 3);
      pl.impulse.x = (dx / d) * k;
      pl.impulse.z = (dz / d) * k;
      if (Math.random() < dt * 9) g.vfx.dust(pl.pos, 0.8);
      const out = Math.hypot(pl.pos.x - this.c.x, pl.pos.z - this.c.z);
      if (m.hp <= this.hp - PULL.hurt * m.maxHp || m.hp <= m.least + 0.5) this.slack(m, true);
      else if (out > this.now - 0.5 || this.atT > PULL.most) {
        // the fire has the rope
        g.vfx.burst(_h, SNAP);
        this.slack(m);
      }
    }
  }

  private unrope(): void {
    this.rope?.hide();
    this.noose?.hide();
  }

  /** Where the rope meets the loop round `waist`: the hip on his side of the picture, or the drifter's own back hides all of it. */
  private toHip(out: THREE.Vector3, waist: THREE.Vector3, hand: THREE.Vector3, dt: number): void {
    const [dx, dz] = [hand.x - waist.x, hand.z - waist.z];
    const d = Math.hypot(dx, dz) || 1;
    const cam = this.g.gfx.camera.position;
    const side = (waist.x - cam.x) * dz - (waist.z - cam.z) * dx >= 0 ? 1 : -1;
    this.hip += Math.max(-dt * 5, Math.min(dt * 5, side - this.hip));
    // (seen from above, (-z, x) is the right hand of whoever looks along (x, z))
    out.set(waist.x - (dz / d) * NOOSE.wide * this.hip, waist.y, waist.z + (dx / d) * NOOSE.wide * this.hip);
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
      this.step = LOU.ring;
      this.now = RING.r;
      this.unrope();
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
    this.line((this.rope ??= new RopeLine(g.gfx.scene, 0.036, TARRED)), m, _h.copy(this.log.position), 1, this.swing());
    void dt;
  }

  /** The rope to the log hangs, and jerks: it is pulled up short at every stride. */
  private swing(): number {
    return 0.75 + 0.35 * Math.sin(this.g.time * 11) + 0.15 * Math.sin(this.g.time * 23);
  }

  private line(rope: RopeLine, m: Mob, to: THREE.Vector3, out: number, slack = 0.05): void {
    if (!(m.body instanceof RiderBody)) return;
    m.body.man.human.sockets.handR.getWorldPosition(_a);
    rope.draw(_a, to, out < 1 ? 0.6 : slack, out);
  }

  /** His rope has caught from the log, and it burns up it toward his hand. */
  private fuse(F: Fires, m: Mob): void {
    if (!(m.body instanceof RiderBody)) return;
    m.body.man.human.sockets.handR.getWorldPosition(_h);
    const long = this.log!.position.distanceTo(_h);
    const slack = this.swing();
    for (let i = 1; i <= 6; i++) {
      const u = i * 0.13;
      _b.lerpVectors(this.log!.position, _h, u).y -= sag(u, long, slack) + 0.05;
      F.tongue(_b, 0.85 - i * 0.09, 0.8, m.yaw + Math.PI);
    }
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
    const F = (this.fires ??= new Fires(g.gfx.scene, RING.tongues + 40, 'lou ring'));
    F.begin(dt);
    const dying = this.state === 'dying';
    const lit = dying ? Math.PI * 2 : this.lit;
    const r = dying ? this.yaw : this.r;
    // It sinks where he is coming through; and before him while he sits beyond it: whoever has a rope on them is to see
    // who has the other end, and have him to shoot at.
    const comes = this.state === 'pass' && this.doing !== 'rest';
    const sits = this.state === 'pull' || this.state === 'over' || this.state === 'last';
    const gap = comes ? this.lane.a : this.state === 'last' && this.atT < THROWN.grey ? this.yaw : this.round;
    // (and for the last of it it stands again as he is thrown through it)
    // (and a little wherever he is behind it: his shoulders and his hat go round over the top of it)
    const wide = comes ? 0.34 : sits ? 0.42 : this.state === 'pass' ? 0.24 : 0;
    const down = this.state === 'over' ? Math.max(0, Math.min(1, (this.atT - 0.95) * 4)) : this.state === 'last' ? (this.atT < 0.6 ? Math.min(1, (0.6 - this.atT) * 6) : Math.max(0, Math.min(1, (this.atT - 1.6) * 5))) : 1;
    const sunk = 1 - down * (comes ? 0.86 : sits ? 0.75 : 0.45);
    // (and at the end of him it goes down all at once)
    const breath = this.state === 'last' ? Math.max(0, Math.min(1, (THROWN.breath + 0.45 - this.atT) / 0.45)) : 1;
    if (this.down && this.atT > THROWN.fire) F.tongue(this.down.body.head(_b), 0.28, 0.1, 0);
    for (let i = 0; i < RING.tongues && breath > 0; i++) {
      const u = ((i + 0.5) / RING.tongues) * Math.PI * 2;
      if (u > lit) break;
      const k = Math.min(1, (lit - u) * 2.2 + (this.state === 'rides' ? 0 : 1)) * breath * (dying ? Math.max(0, 1 - this.t / 2.5) : 1);
      const off = this.from + this.way * u - gap;
      const low = wide ? sunk + (1 - sunk) * Math.max(0, Math.min(1, (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) - wide) * 7)) : 1;
      this.at(u, r + 0.35 * Math.sin(i * 2.7), _a);
      // (within a few steps of the eye it thins, six sheets deep as it stands: it was one orange wall, and he behind it. At its
      // foot it burns on as thick as ever, so that it is seen where it burns)
      const near = THREE.MathUtils.smoothstep(Math.hypot(fireLens.x - _a.x, fireLens.z - _a.z), 1.5, 6) ** 2;
      F.tongue(_a, (2.9 + 0.8 * Math.sin(i * 1.9)) * k * low, 0.12, 0.6, near);
      F.tongue(_a, 1.1 * k * Math.max(low, 0.4), 0.12, 0.6, Math.max(0, 0.6 - near) * 4);
    }
    if (this.log?.visible) {
      for (let i = 0; i < 3; i++) F.tongue(this.log.localToWorld(_b.set(0, 0, (i - 1) * 0.8)), 1.5, 0.7, this.log.rotation.y + Math.PI);
      if (this.state === 'rides' && m) this.fuse(F, m);
      F.reek(g.vfx, this.log.position, 1.2, 0.06);
      if (this.state !== 'rides') this.log.visible = this.state !== 'last' && !dying;
    }
    const u = ((this.t * 5.3) % 1) * lit;
    F.reek(g.vfx, this.at(u, r, _b).setY(_b.y + 1), 3.2, 0.06);
    F.end();
    if (this.shut) this.keepOut(m, r);
    // ---- whoever runs into it, on foot or behind it
    if (!m || dying || g.bossStage.active || g.state.dead) return;
    const p = g.player.pos;
    const [dx, dz] = [p.x - this.c.x, p.z - this.c.z];
    // (once it is shut nobody rolls out through it: whoever was in there is thrown back in. The bot was out in the river while he
    // rode through an empty ring for 40 s)
    const d = Math.hypot(dx, dz) || 1;
    this.thrownT -= dt;
    if (!this.shut || d > r + 5) this.within = this.shut ? false : d < r;
    else if (d < r - 0.5) this.within = true;
    if (this.within && this.shut && d > r + 0.3 && p.y < this.c.y + 3.5) {
      const k = (r - RING.wide - 0.6) / d;
      const [x, z] = [this.c.x + dx * k, this.c.z + dz * k];
      g.player.carry(x, this.ground(x, z) + 0.05, z, 0);
      g.player.impulse.set((-dx / d) * 9, 0, (-dz / d) * 9);
      g.vfx.burst(_b.set(p.x, p.y + 1, p.z), SNAP);
      // (it burns them for that, but no oftener than standing in it would. It threw them out again the same moment, and burnt them
      // both ways: 60 burns, and the bot dead three times)
      if (g.player.iframes <= 0 && this.thrownT <= 0) g.mobs.hurtPlayer(m, 0.2, { kind: 'blast', stood: 9 });
      if (this.thrownT <= 0) this.thrownT = 1.5;
      this.burnT = 0.6;
      return;
    }
    const hot = p.y < this.c.y + 2.4 && inRing(dx, dz, r, lit, this.from, this.way);
    this.burnT = hot ? this.burnT - dt : 0.12;
    if (this.burnT > 0) return;
    this.burnT = 0.6;
    // (shut in with it, somebody driven back by a horse runs into it again and again: it throws them each time, and burns them now and then)
    if (this.state !== 'ring' || this.thrownT <= 0) g.mobs.hurtPlayer(m, this.state === 'pull' ? 0.5 : 0.35, { kind: 'blast', stood: this.shut ? 9 : stood(dx, dz, lit, this.from, this.way) });
    if (this.state === 'ring' && this.thrownT <= 0) this.thrownT = 1.5;
    // (back in, or on out, whichever way he was over the middle of it)
    // (while he pulls it closes over whoever stands at it: in, always)
    const s = d > r + 0.3 && this.state !== 'pull' && this.state !== 'pass' ? 1 : -1;
    g.player.impulse.set((dx / d) * 9 * s, 0, (dz / d) * 9 * s);
  }

  /** It is him and them in there: whoever else has a mind to come in is kept on the other side of the fire. */
  private keepOut(m: Mob | null, r: number): void {
    for (const o of this.g.mobs.list) {
      if (o === m || o.dead || o.held) continue;
      const [dx, dz] = [o.wpos.x - this.c.x, o.wpos.z - this.c.z];
      const d = Math.hypot(dx, dz);
      if (d > r + 1.6 || Math.abs(o.wpos.y - this.c.y) > 3) continue;
      const k = (r + 1.7) / (d || 1);
      const [x, z] = [this.c.x + (d ? dx : 1) * k, this.c.z + dz * k];
      o.put(x, this.ground(x, z), z);
    }
  }

  /** It burns itself out. */
  private out(): void {
    this.yaw = this.r;
    this.state = 'dying';
    this.t = this.calm = 0;
    this.unrope();
    this.pulls = this.waitT = 0;
    this.fetching = false;
    this.strayT = this.idleT = 0;
    this.many = 1;
    this.to('rest');
    const m = this.foe();
    this.alone(m, false);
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
      this.alone(m, true);
      if (m.body instanceof RiderBody) {
        const a = t * 9;
        m.body.man.human.sockets.handR.getWorldPosition(_h);
        m.body.head(_b);
        (this.rope ??= new RopeLine(this.g.gfx.scene, 0.036, TARRED)).draw(_h, _b.set(_b.x + Math.sin(a) * 0.5, _b.y + 0.85, _b.z + Math.cos(a) * 0.5), 0.1);
      }
      const e = k * k * (3 - 2 * k);
      s.look(_a.set(p.x + sn * (3.4 + e) - c * 2.2, y + 0.8 + 0.4 * e, p.z + c * (3.4 + e) + sn * 2.2), _b.set(px, y + 1.75, pz), 46, 64, this.beat++ === 0);
    },
    over: (m) => {
      if (m.body instanceof RiderBody) m.body.man.anim.stop('lasso_spin');
      this.unrope();
      this.alone(m, false);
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
      this.up(m);
      this.pulls = 0;
      this.now = RING.r;
      this.from = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      this.way = 1;
      this.lie();
      // (the middle of it is where there is room: under the cut)
      g.player.carry(this.c.x, this.c.y + 0.02, this.c.z, 0);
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
      const p = this.c;
      const went = Math.max(0, t - 1.5);
      const u = (went * RING.pace * Math.min(1, 0.4 + went * 0.6)) / RING.r;
      this.alone(m, true);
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
      const F = (this.fires ??= new Fires(g.gfx.scene, RING.tongues + 40, 'lou ring'));
      F.begin(dt);
      this.fuse(F, m);
      for (let i = 0; i < 3; i++) F.tongue(this.log!.localToWorld(_b.set(0, 0, (i - 1) * 0.8)), 1.5, went ? 0.7 : 0.1, this.log!.rotation.y + Math.PI);
      const lit = u - RING.behind;
      for (let i = 0; i < RING.tongues; i++) {
        const w = ((i + 0.5) / RING.tongues) * Math.PI * 2;
        if (w > lit) break;
        F.tongue(this.at(w, RING.r, _b), Math.min(2.9 + 0.8 * Math.sin(i * 1.9), (lit - w) * 5 + 0.4), 0.12, 0.6);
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
        const a = this.from + u * 0.8;
        // (over the drifter's shoulder, who turns with him)
        g.player.yaw = a;
        this.at(Math.max(0.12, u - 0.05), RING.r, _b);
        const [ds, dc] = [Math.sin(a), Math.cos(a)];
        s.look(_a.set(p.x - ds * 2.3 - dc * 0.95, p.y + 1.75, p.z - dc * 2.3 + ds * 0.95), _b.setY(_b.y + 1.5), 40, 62, was !== 2);
      }
      this.yaw = u;
    },
    over: (m) => {
      // (broken off, and put away already: update)
      if (this.state !== 'turn') return;
      this.alone(m, false);
      this.state = 'rides';
      // (on from wherever he had got to)
      this.t = (Math.max(this.yaw, 0) * RING.r) / RING.pace;
      m.held = true;
      this.g.cam.director.cutTo(this.g.player.yaw, -0.12);
      bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'He is shutting you in. Shoot him as he comes round' });
    },
  };

  /** Over the fire and out, and it closes in: there is nobody in there with them now, and a loop coming through the smoke. */
  private readonly leap: Intro = {
    boss: ID, name: '', sub: '', long: PULL.turn, named: Infinity,
    begin: (m) => {
      const g = this.g;
      const p = g.player.pos;
      this.up(m);
      this.state = 'over';
      this.beat = this.pulls = 0;
      this.round = Math.atan2(m.wpos.x - this.c.x, m.wpos.z - this.c.z);
      // (he goes out past them, and they turn to look)
      if (Math.hypot(p.x - this.c.x, p.z - this.c.z) > 4) g.player.carry(this.c.x, this.c.y + 0.02, this.c.z, 0);
      g.player.yaw = this.round;
      bus.emit('music:hit', { id: 'lou_turn' });
      g.sound.cue('whinny', m.wpos);
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      this.alone(m, true);
      this.atT = t;
      const past = (at: number) => t >= at && t - dt < at;
      const [sn, c] = [Math.sin(this.round), Math.cos(this.round)];
      const [r0, r1] = [this.now - 6.5, this.now + PULL.out];
      const u = Math.min(1, t / 1.15);
      const r = r0 + (r1 - r0) * u;
      const y = this.ground(this.c.x + sn * r, this.c.z + c * r);
      // up a stride before the fire, down a stride past it
      const h = Math.max(0, 1 - ((r - this.now) / 3.2) ** 2) * 2.4;
      m.pace = u < 1 ? 9 : 0;
      m.put(this.c.x + sn * r, y + h, this.c.z + c * r, u < 1 ? this.round : this.round + Math.min(1, (t - 1.15) * 3) * (Math.PI / 2));
      if (h <= 0 && u < 1) g.vfx.dust(m.wpos, 2);
      if (past(1)) g.cam.shake(0.4);
      const p = this.c;
      // low inside, off his line: him over it against the sky, and then him through the flames, turning
      s.look(_a.set(p.x + sn * (this.now - 6) + c * 3.4, p.y + 0.7, p.z + c * (this.now - 6) - sn * 3.4), _b.set(m.wpos.x, y + 1.5 + h * 0.8, m.wpos.z), 48, 66, this.beat++ === 0);
    },
    over: (m) => {
      if (this.state !== 'over') return;
      this.alone(m, false);
      this.state = 'pull';
      this.step = LOU.pull;
      this.many = PULL.n + this.more(LOU.pull, MORE.pull);
      this.lie(PULL.r[1]);
      this.to('rest');
      this.atT = PULL.rest - 0.6;
      m.held = true;
      this.g.cam.director.cutTo(this.round, -0.1);
      bus.emit('task', { by: ID, title: 'Lariat Lou', text: 'He is over the fire, and there is a loop coming' });
    },
  };

  /**
   * The last of him, by the clock (seconds after the shot): it parts his rope; the end of it comes back at him like a whip and has him out
   * of the saddle; through the standing fire he comes, down at the drifter's boots with his hat alight; his grey stops and
   * looks round; and the fire goes down in one breath. Only then is he counted dead (`kill`).
   */
  private readonly finish: Finish = {
    boss: ID, at: LOU_AT.last, label: 'Shoot', sub: 'Cut his rope', sting: 'lou_finish', kill: 3.5, end: 4.5, skips: true,
    ready: () => this.step === LOU.spent && this.g.player.grounded && this.state !== 'dying',
    begin: (m) => {
      const g = this.g;
      this.up(m);
      this.down = m;
      this.beat = 0;
      const p = g.player.pos;
      this.yaw = Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z);
      if (this.state === 'ring') {
        // (stood in the middle of it, him going round on the other side of the fire)
        this.now = Math.min(this.now, 7.5);
        this.lie(this.now);
        g.player.carry(this.c.x, this.c.y + 0.02, this.c.z, 0);
        this.off = this.now + 2.6;
      } else {
        this.off = 8;
        this.c.copy(p);
      }
      this.noose?.hide();
      this.rope ??= new RopeLine(g.gfx.scene, 0.036, TARRED);
      this.yaw = this.open(this.yaw);
      g.combat.lend('iron');
      this.atT = 0;
      if (this.state === 'ring') this.state = 'last';
      g.sound.cue('lariat_snap', p);
    },
    hold: (m, t, dt, _n, s) => {
      // beyond the fire with his rope on them, his horse leaning back on it a step this way and a step that; and they take aim
      void dt;
      const a = this.yaw;
      this.yaw = a + 0.07 * Math.sin(t * 1.7);
      this.circle(m, this.off + 0.25 * Math.sin(t * 5), 1.2 * Math.abs(Math.cos(t * 1.7)));
      this.yaw = a;
      this.g.player.yaw = a;
      this.alone(m, true);
      this.aims();
      const pl = this.g.player.pos;
      this.line(this.rope!, m, _b.set(pl.x, pl.y + 1.2, pl.z), Math.min(1, 0.2 + t / 0.25), 0.04 + 0.03 * Math.sin(t * 31));
      this.behind(s, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const pl = g.player;
      const p = pl.pos;
      this.atT = t;
      this.alone(m, true);
      const past = (at: number) => t >= at && t - dt < at;
      const [sn, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      if (t < THROWN.off) {
        this.aims();
        this.circle(m, this.off, 0);
        // the end of it, from where it parted, back at him
        const k = Math.min(1, t / 0.32);
        m.center(_c);
        _b.set(p.x, p.y + 1.2, p.z).lerp(_c, 0.3 + 0.7 * k * k);
        _b.y += 1.1 * Math.sin(k * Math.PI);
        if (t <= 0) {
          pl.human.sockets.handR.getWorldPosition(_a);
          g.vfx.tracer(_a.clone(), _b.clone(), 0.05);
          g.vfx.muzzle(_a.clone(), _h.subVectors(_b, _a).normalize().clone(), 1.6);
          pl.anim.fire(1.3);
          g.sound.cue('shot_revolver', _a);
          g.vfx.burst(_b, SNAP);
          g.cam.shake(0.35);
        }
        this.line(this.rope!, m, _b, 1, 1.6 * (1 - k) + 0.2);
        this.behind(s, false);
        return;
      }
      if (m.body instanceof RiderBody && !m.body.afoot) {
        // (skipped to the end of it, he is down there all the same)
        g.sound.cue('lariat_snap', m.wpos);
        g.sound.cue('whinny', m.wpos);
        g.cam.shake(0.6);
        g.hitstop(0.08);
        s.white();
        m.unseat();
        this.rope!.hide();
      }
      m.body.fall?.(0);
      const u = Math.min(1, (t - THROWN.off) / (THROWN.lands - THROWN.off));
      const slid = Math.min(1, Math.max(0, t - THROWN.lands) / 0.3);
      const r = this.off + (THROWN.at + 0.7 - this.off) * u - 0.7 * (1 - (1 - slid) ** 2);
      const [x, z] = [p.x + sn * r, p.z + c * r];
      m.put(x, this.ground(x, z, p.y) + 1.3 * (1 - u) + 6.4 * u * (1 - u), z, this.yaw + Math.PI);
      if (past(THROWN.fire)) {
        g.vfx.explosion(m.center(_b), 1.6);
        g.sound.cue('explosion_far', _b);
      }
      if (t > THROWN.fire && u < 1) g.vfx.burst(m.center(_b), SNAP);
      if (past(THROWN.lands)) {
        g.vfx.dust(m.wpos, 8);
        g.cam.shake(0.9);
        g.hitstop(0.06);
        bus.emit('sfx', { name: 'hit_heavy', pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z } });
      }
      // (she is whistled for, and nobody whistled: she stops, turns, and comes back for him)
      if (past(THROWN.lands)) m.whistle();
      if (past(THROWN.breath)) {
        g.sound.cue('wind_gust', p);
        for (let i = 0; i < 18; i++) g.vfx.dust(this.at((i / 18) * Math.PI * 2, this.now, _b), 3);
      }
      const was = this.beat;
      if (t < THROWN.grey) {
        // from the side of it, low: him out of the saddle, the fire, and through it at their boots
        this.beat = 2;
        const k = (t - THROWN.off) / (THROWN.grey - THROWN.off);
        // (a phone held upright is too narrow to see all of it at once: there the lens goes with him)
        const along = g.gfx.camera.aspect < 1 ? r * 0.92 + 0.2 : 4.6 - 2.6 * k;
        s.look(_a.set(p.x + sn * (2.2 - 0.6 * k) + c * (5.4 - 1.2 * k), p.y + 0.75 + 0.75 * k, p.z + c * (2.2 - 0.6 * k) - sn * (5.4 - 1.2 * k)), _b.set(p.x + sn * along, p.y + 1.7 - 0.9 * k, p.z + c * along), 56, 76, was !== 2);
        return;
      }
      // over him where he lies, to the grey beyond the fire; and it goes down, and there is only her
      this.beat = 3;
      const grey = m.body instanceof RiderBody ? m.body.horse.root.getWorldPosition(_c) : _c.copy(m.wpos);
      if (was !== 3) this.round = Math.atan2(grey.x - this.c.x, grey.z - this.c.z);
      const [gs, gc] = [Math.sin(this.round), Math.cos(this.round)];
      const k = Math.min(1, (t - THROWN.grey) / (4.5 - THROWN.grey));
      s.look(_a.set(p.x - gs * (2.5 + 0.8 * k) + gc * 1.25, p.y + 1.7 + 0.25 * k, p.z - gc * (2.5 + 0.8 * k) - gs * 1.25), _b.set(p.x + gs * 6, p.y + 0.95, p.z + gc * 6), 44, 66, was !== 3);
    },
    over: (m, _s, done) => {
      const g = this.g;
      this.alone(m, false);
      this.unrope();
      g.combat.lend(null);
      g.player.anim.aim = 0;
      g.cam.director.cutTo(this.atT > THROWN.grey ? this.round : g.player.yaw, -0.1);
      this.down = null;
      if (!done) {
        if (this.state === 'last') this.state = 'ring';
        return;
      }
      // (it has burnt down already)
      const down = this.atT > THROWN.breath;
      this.out();
      if (down) this.state = 'none';
    },
  };

  /** Who is having the last of it: his hat burns, and goes on burning when he is dead. */
  private down: Mob | null = null;

  /** The way nearest to `yaw` with nothing between the lens and him: a lean-to stood before him when he had to be shot at. */
  private open(yaw: number): number {
    const p = this.g.player.pos;
    for (let i = 0; i < 25; i++) {
      const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.25;
      const [sn, c] = [Math.sin(a), Math.cos(a)];
      let free = Math.abs(this.ground(p.x + sn * this.off, p.z + c * this.off, p.y) - p.y) < 1.3;
      for (let k = 0; k < 6 && free; k++) {
        const o = (k % 3) * 1.3 - 1.3;
        _a.set(p.x - sn * 3.4 + c * 1.1, p.y + 2.1, p.z - c * 3.4 - sn * 1.1);
        _b.set(p.x + sn * (this.off - 0.6) + c * o, p.y + (k < 3 ? 0.7 : 1.9), p.z + c * (this.off - 0.6) - sn * o);
        free = this.g.physics.lineOfSight(_a, _b);
      }
      if (free) return a;
    }
    return yaw;
  }

  private aims(): void {
    const a = this.g.player.anim;
    a.aim = 1;
    a.aimYaw = 0;
    a.aimPitch = 0.04;
  }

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

const SNAP = { n: 14, speed: [1, 5] as [number, number], cone: 1.4, life: [0.3, 0.8] as [number, number], size: [0.03, 0.08] as [number, number], color: [8, 3.6, 0.9] as [number, number, number], add: true, gravity: 6 };
