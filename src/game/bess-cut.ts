// Boiler Bess tears the train in two. Hurt enough on the red boxcar she goes
// back over the drifter's head to her tender and brings the maul down on the
// coupling, and the half he is standing on is left behind: a gap that opens
// under his boots, breathes, and never quite shuts; a fire that comes up the
// roof at his back; and the cars behind it burning through and dropping away
// down the line, two by two. A rope over the gap wins it back, or a running
// leap when it is narrow, or the mare alongside. Off the train altogether it is
// quest 8's own way back: the train comes round again, whole, and she is as
// hurt as she was.
//
// The last blow is the same trick, played on her: the drifter on the footplate
// pulls the pin of her tender.
//
// It runs under the train's own fight (trainfight.ts). The cars are moved by
// one number each, how far behind its place a car has fallen (Vehicle.lag).
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import type { Finish, Intro, Stage } from './boss-stage';
import { BESS_AT, CUT, DAYLIGHT, draw, DROPS, fireAt, FIRE, gapAt, leapable } from './bess-logic';
import { Fires } from './fires';
import type { Game } from './game';
import type { Mob, MobFrame } from './mobs/mob';
import { RopeLine } from './rope-line';

const [LOCO, TENDER, BOX] = [0, 1, 2];
const BACK = Math.PI;
const ROOF = 4.07;
/** Where the drifter is for the last of it: the back edge of the engine's footplate. */
const PLATE = [0.1, 1.58, -3.02] as const;
/** Where the coupling is in the tender's own metres, behind it and before it. */
const HITCH = { back: -3.45, front: 3.45, y: 1 } as const;
/** Seconds of the turn: the maul on the iron, the pin gone, and the whole of it. */
const TURN = { clank: 0.4, breaks: 1, look: 1.3, long: 3.9 } as const;
/** And of the last: the pin out, the look back, her boiler. */
const LAST = { pin: 0.5, look: 1.15, bursts: 3, end: 6.5 } as const;
/** Seconds without her in the fight, or without him, before the train is put together again. */
const CALM = 2.5;
/** Off it, he may go after her from this near (m), for this long; she can keep no more than this speed up (m/s) and look behind her. */
const CHASE = 170;
const CHASE_FOR = 25;
const CHASED = 8.5;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _v = new THREE.Vector3();
const _hand = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const _s = new THREE.Sphere();
const _fr = new THREE.Frustum();
const _pm = new THREE.Matrix4();

type State = 'whole' | 'turn' | 'apart' | 'won' | 'last' | 'home';

/** The coupling pin: a rod as long as a forearm with a ring to pull it by. */
function pinShape(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.cyl(0, -0.34, 0.06, 0, 0.045, 0.05, 8, 0x8b8a88, 0.7);
  m.cyl(0, 0.06, 0.1, 0, 0.09, 0.09, 8, 0x6b5a48, 0.5);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    m.rod([Math.cos(a) * 0.1, 0.2 + Math.sin(a) * 0.1, 0], [Math.cos(b) * 0.1, 0.2 + Math.sin(b) * 0.1, 0], 0.022, 0.022, 5, 0xd29a3c, 0.6);
  }
  return m.geometry();
}

export class BessCut {
  state: State = 'whole';
  /** Seconds since the drifter had his feet back. */
  t = 0;
  /** She has done it, and been caught: once in a fight. */
  done = false;
  private calm = 0;
  private dropped = 0;
  private burnT = 0;
  private fires: Fires | null = null;
  private rope: RopeLine | null = null;
  private pin: THREE.Mesh | null = null;
  /** The rope across: seconds since it was thrown, or -1; and the seconds he is on it. */
  private zip = -1;
  private zipFor = 1;
  private away = false;
  private boomed = false;
  private readonly spot = { x: 0, y: 0, z: 0 };
  private readonly smokeAt = new THREE.Vector3();

  constructor(private readonly g: Game, private readonly frame: (car: number) => MobFrame, private readonly aboard: () => boolean) {
    g.bossStage?.finish(this.finish);
    g.rpg.interact.add({
      id: 'bess:rope', pos: this.spot, radius: 3, label: 'Rope her tender', icon: 'lariat', kind: 'lariat', priority: 4,
      enabled: () => this.ropable,
      use: () => this.throwRope(),
    });
  }

  /** Metres between the halves now. */
  get gap(): number {
    const v = this.g.train.vehicles;
    return v[BOX]!.lag - v[TENDER]!.lag;
  }

  /** Is she kept from the red boxcar's roof (torn off from it, or done with it)? */
  get hers(): boolean {
    return this.done || this.state !== 'whole';
  }

  /** The way across is a jump just now, for the phone's one jump and dodge button. */
  get leapNow(): boolean {
    return this.state === 'apart' && leapable(this.gap) && this.onRoof(2.6) !== null;
  }

  private get ropable(): boolean {
    return this.state === 'apart' && this.zip < 0 && this.t > CUT.ropeAfter && this.gap <= CUT.rope && this.g.player.grounded && this.onRoof(CUT.edge) !== null;
  }

  /** How far along the roof he stands, if he does, and within `edge` metres of its front end. */
  private onRoof(edge = Infinity): number | null {
    const { train, player } = this.g;
    const v = train.vehicles[BOX]!;
    if (train.riding !== v) return null;
    train.toLocal(v, player.pos, _v);
    return _v.z > 4.95 - edge ? _v.z : null;
  }

  // ---------------------------------------------------------------- frame

  /** `b`: Bess, alive and aboard, or null. `on`: is he aboard. `shield`: her guards come first. */
  update(dt: number, b: Mob | null, on: boolean, shield: boolean): void {
    const g = this.g;
    const tr = g.train;
    if (tr.scripted && this.state !== 'whole') return this.mend();
    if (b && b.hp >= b.maxHp && this.state === 'whole') this.done = false;
    if (b && g.bossStage) {
      const at = this.state === 'whole' && !this.done ? BESS_AT.tears : this.state === 'turn' || this.state === 'apart' ? BESS_AT.apart : 0;
      b.least = Math.ceil(at * b.maxHp);
    }
    // nobody left to fight over it
    if (this.state === 'apart' || this.state === 'won') {
      this.calm = !b || !b.aggro || g.state.dead || tr.driving ? this.calm + dt : 0;
      // (thrown off and after her: she is not whole again before he has had his try at it)
      const after = !!b && !g.state.dead && !tr.riding && this.behind(tr.vehicles[TENDER]!.pos) < CHASE;
      if (this.calm > (after ? CHASE_FOR : CALM)) this.goHome();
    }
    switch (this.state) {
      case 'whole':
        if (b && !shield && !this.done && b.aggro && on && !g.state.dead && !tr.driving && (b.mem.phase ?? 1) >= 2 && b.hp <= b.least) {
          this.t += dt;
          if (this.t > DAYLIGHT || this.open()) g.bossStage?.play(b, this.turn);
        } else this.t = 0;
        break;
      case 'apart':
        this.apart(dt, b);
        break;
      case 'won':
        this.t += dt;
        for (let i = BOX; i < tr.vehicles.length; i++) tr.setLag(i, draw(tr.vehicles[i]!.lag, CUT.far, CUT.drop * Math.min(1, 0.3 + this.t * 0.4), dt), dt);
        if (!this.boomed && this.t > 1.5) {
          this.boomed = true;
          this.boom(BOX, 0, 5);
        }
        break;
      case 'home':
        this.home(dt);
        break;
      default:
    }
    this.fly(dt);
    this.burn(dt, b);
  }

  /** Is the train under the sky here, and for as long as it takes to see it? */
  private open(): boolean {
    const { train, world } = this.g;
    for (const on of [10, 0, -20, 40, 75]) if (world.rail.kindAt(train.s + on) === 'tunnel') return false;
    return true;
  }

  private apart(dt: number, b: Mob | null): void {
    const g = this.g;
    const tr = g.train;
    this.t += dt;
    const { t } = this;
    tr.setLag(BOX, draw(tr.vehicles[BOX]!.lag, gapAt(t), 9, dt), dt);
    const lag = tr.vehicles[BOX]!.lag;
    DROPS.forEach((d, k) => {
      const gone = t - d.at;
      if (gone > 0 && this.dropped === k) {
        this.dropped = k + 1;
        this.boom(d.cars.at(-1)!, 1, 3.4);
      }
      for (const i of d.cars) {
        const v = tr.vehicles[i]!;
        tr.setLag(i, gone > 0 ? draw(v.lag, CUT.far + lag, Math.min(CUT.drop, gone * 3), dt) : lag, dt);
      }
    });
    // across: he has the coal under his boots
    const on = tr.riding ? tr.vehicles.indexOf(tr.riding) : -1;
    if (on === TENDER || on === LOCO) return this.across(b);
    // off it: she labours, and the mare can catch her
    const p = g.player.pos;
    const down = on < 0 && g.player.grounded && !g.state.dead;
    const chased = down && this.behind(tr.vehicles[TENDER]!.pos) < CHASE;
    if (chased !== this.away) {
      this.away = chased;
      tr.hold('bess', chased ? CHASED : null);
    }
    // between the rails with the other half coming: out from under it
    if (down) {
      const box = tr.vehicles[BOX]!;
      tr.toLocal(box, p, _v);
      if (Math.abs(_v.x) < 2.1 && _v.z > box.front - 1 && _v.z < box.front + 16) {
        const s = _v.x < 0 ? -1 : 1;
        g.player.impulse.set(s * Math.cos(box.yaw) * 9, 0, -s * Math.sin(box.yaw) * 9);
      }
    }
    tr.toWorld(tr.vehicles[BOX]!, _v.set(0, ROOF, 4.4), _a);
    this.spot.x = _a.x;
    this.spot.y = _a.y;
    this.spot.z = _a.z;
  }

  /** Metres from the drifter to a place. */
  private behind(p: THREE.Vector3): number {
    return p.distanceTo(this.g.player.pos);
  }

  private across(b: Mob | null): void {
    const g = this.g;
    this.state = 'won';
    this.done = true;
    this.t = 0;
    this.boomed = false;
    this.release();
    // (down on the coal, and there he stays: the speed he came at is not his own)
    g.player.vel.x = g.player.vel.z = 0;
    g.player.impulse.set(0, 0, 0);
    g.cam.shake(0.5);
    g.cam.fovPunch += 0.05;
    g.vfx.dust(g.player.pos, 2);
    bus.emit('sfx', { name: 'hit_heavy', pos: { x: g.player.pos.x, y: g.player.pos.y, z: g.player.pos.z } });
    bus.emit('task', { by: 'boss_bess', title: 'Boiler Bess', text: 'Take the engine from her' });
    // (boots first, and she did not think he would)
    if (b && !b.dead && b.wpos.distanceToSquared(g.player.pos) < 6 * 6) {
      b.knockOpen(2.4);
      g.mobs.opened(b);
    }
  }

  private release(): void {
    if (this.away) this.g.train.hold('bess', null);
    this.away = false;
  }

  // ---------------------------------------------------------------- the rope

  private throwRope(): void {
    const g = this.g;
    if (!this.ropable) return;
    this.zip = 0;
    this.rope ??= new RopeLine(g.gfx.scene);
    g.player.anim.play('lasso_spin', { speed: 3, exclusive: false });
    g.player.yaw = g.train.vehicles[BOX]!.yaw;
    g.sound.cue('lariat_throw', g.player.pos);
  }

  private fly(dt: number): void {
    if (this.zip < 0) return;
    const g = this.g;
    const tr = g.train;
    const pl = g.player;
    const thrown = 0.24;
    const was = this.zip;
    this.zip += dt;
    if (was < thrown && this.zip >= thrown) {
      this.zipFor = 0.5 + this.gap * 0.045;
      g.sound.cue('lariat_snap', pl.pos);
      g.cam.shake(0.25);
      pl.anim.stop('lasso_spin');
      pl.anim.play('haul');
      tr.zipTo(tr.vehicles[TENDER]!, 0, 2.8, -1.5, this.zipFor);
    }
    const over = this.zip > thrown + 0.1 && (pl.mode !== 'leap' || g.state.dead);
    if (over || this.zip > 3 || this.state === 'whole') {
      this.zip = -1;
      this.rope?.hide();
      pl.anim.stop('haul');
      return;
    }
    pl.human.sockets.handR.getWorldPosition(_hand);
    tr.toWorld(tr.vehicles[TENDER]!, _v.set(0, 2.95, -2.95), _a);
    this.rope!.draw(_hand, _a, this.zip < thrown ? 0.7 : 0.05, Math.min(1, this.zip / thrown));
  }

  // ---------------------------------------------------------------- what burns

  private boom(car: number, end: 0 | 1, size: number): void {
    const g = this.g;
    const v = g.train.vehicles[car]!;
    g.train.toWorld(v, _v.set(0, 1.8, end ? v.front - 0.3 : 0), _a);
    g.vfx.explosion(_a, size);
    bus.emit('sfx', { name: 'explosion', pos: { x: _a.x, y: _a.y, z: _a.z }, vol: 0.8 });
    g.cam.shake(0.35);
  }

  private burn(dt: number, b: Mob | null): void {
    const g = this.g;
    const tr = g.train;
    const lit = this.state === 'apart' || this.state === 'won' || this.state === 'last';
    if (!lit) {
      if (this.fires?.mesh.visible) {
        this.fires.begin(dt);
        this.fires.end();
      }
      return;
    }
    const F = (this.fires ??= new Fires(g.gfx.scene, 52, 'bess fire'));
    F.begin(dt);
    const eye = g.gfx.camera.position;
    const front = this.state === 'apart' ? fireAt(this.t) : 4.6;
    const box = tr.vehicles[BOX]!;
    const wind = box.yaw + Math.PI;
    if (box.lag < 80) {
      for (let k = 0; k < 13; k++) {
        const z = FIRE.back + 0.25 + k * 0.75;
        if (z > front) break;
        const size = Math.min(1.7, 0.35 + (front - z) * 0.55);
        for (const s of [-1, 1]) {
          tr.toWorld(box, _v.set(s * (0.62 + 0.25 * Math.sin(k * 2.3)), ROOF - 0.05, z + 0.2 * s), _a);
          F.tongue(_a, size, 0.4, wind);
        }
      }
      if (front > FIRE.back + 0.3) {
        tr.toWorld(box, _v.set(0.5 * Math.sin(this.t * 7), ROOF, front - 0.4), this.smokeAt);
        F.reek(g.vfx, this.smokeAt, 1.4, 0.1);
      }
    }
    // (the ones behind burn from the moment she lets them go)
    for (let i = 3; i < tr.vehicles.length; i++) {
      const v = tr.vehicles[i]!;
      if (v.lag >= CUT.far - 1 && v.pos.distanceToSquared(eye) > 130 * 130) continue;
      const y = v.model.decks[0]!.y;
      const grown = Math.min(1, 0.35 + this.t * 0.12);
      for (let k = 0; k < 5; k++) {
        tr.toWorld(v, _v.set(0.7 * Math.sin(k * 2.1 + i), y - 0.1, (k - 2) * 1.8), _a);
        F.tongue(_a, (1.5 + 0.7 * Math.sin(k * 1.7 + i)) * grown, 0.35, wind);
      }
    }
    F.end();

    // the fire at his back
    const z = this.state === 'apart' ? this.onRoof() : null;
    if (z === null || z > front - 0.3 || !b) {
      this.burnT = 0.35;
      return;
    }
    this.burnT -= dt;
    if (this.burnT > 0) return;
    this.burnT = 0.7;
    g.mobs.hurtPlayer(b, 0.3, { kind: 'blast' });
    g.player.impulse.addScaledVector(_v.set(Math.sin(box.yaw), 0, Math.cos(box.yaw)), 5);
  }

  // ---------------------------------------------------------------- whole again

  private goHome(): void {
    this.state = 'home';
    this.t = 0;
    this.release();
    bus.emit('task', { by: 'boss_bess', text: null });
  }

  /** Nobody at the fire: the engine slows, and what she let go of runs up behind and couples on, one after another. */
  private home(dt: number): void {
    const g = this.g;
    const tr = g.train;
    this.t += dt;
    let left = 0;
    let slow = false;
    for (let i = TENDER; i < tr.vehicles.length; i++) {
      const v = tr.vehicles[i]!;
      if (v.lag <= 0) {
        if (v.lagV) tr.setLag(i, 0, 0);
        continue;
      }
      // (far off, or where nobody is looking, it is simply there)
      const quick = tr.riding !== v && v.pos.distanceToSquared(g.player.pos) > 60 * 60 && !this.seen(v.pos) && !this.seen(tr.place0(i, _b));
      // (and never through the one before it)
      const to = Math.max(tr.vehicles[i - 1]!.lag, quick ? 0 : draw(v.lag, 0, CUT.home, dt));
      tr.setLag(i, to, quick ? 0 : dt);
      if (to > 0) {
        left++;
        if (v.lag < 50) slow = true;
      } else if (!quick) {
        g.sound.cue('coupler_clank', v.pos);
        if (tr.riding) g.cam.shake(0.18);
      }
    }
    const hold = slow && !tr.driving && !!tr.riding;
    if (hold !== this.away) {
      this.away = hold;
      tr.hold('bess', hold ? 6 : null);
    }
    if (left) return;
    this.release();
    for (const [i] of tr.vehicles.entries()) tr.setLag(i, 0, 0);
    this.state = 'whole';
  }

  private seen(p: THREE.Vector3): boolean {
    const cam = this.g.gfx.camera;
    _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    _s.center.copy(p);
    _s.radius = 7;
    return _fr.intersectsSphere(_s);
  }

  /** All of it back where it belongs, now (a set piece has the train). */
  mend(): void {
    this.release();
    for (const [i] of this.g.train.vehicles.entries()) this.g.train.setLag(i, 0, 0);
    this.state = 'whole';
    this.zip = -1;
    this.rope?.hide();
    if (this.pin) this.pin.visible = false;
  }

  private showPin(car: number, z: number, y: number, tilt = 0): void {
    const g = this.g;
    if (!this.pin) {
      this.pin = new THREE.Mesh(pinShape(), makeLit({}));
      this.pin.name = 'coupling pin';
      g.gfx.scene.add(this.pin);
    }
    const v = g.train.vehicles[car]!;
    g.train.toWorld(v, _v.set(0, y, z), this.pin.position);
    this.pin.rotation.set(tilt, v.yaw, 0, 'YXZ');
    this.pin.visible = true;
  }

  private sparks(car: number, z: number, y: number, n: number): void {
    const g = this.g;
    g.train.toWorld(g.train.vehicles[car]!, _v.set(0, y, z), _a);
    for (let i = 0; i < n; i++) g.vfx.clang(_a, UP);
  }

  /** Set the drifter down on a car. */
  private stand(car: number, x: number, y: number, z: number, yaw: number): void {
    const { train, player } = this.g;
    const v = train.vehicles[car]!;
    train.toWorld(v, _v.set(x, y, z), _a);
    player.carry(_a.x, _a.y, _a.z, 0);
    player.yaw = v.yaw + yaw;
    player.platformVel.set(0, 0, 0);
    train.riding = v;
  }

  private lens(s: Stage, car: number, from: readonly [number, number, number], at: readonly [number, number, number], fov: number, tall: number, cut: boolean): void {
    const tr = this.g.train;
    const v = tr.vehicles[car]!;
    s.look(tr.toWorld(v, _v.set(...from), _a), tr.toWorld(v, _v.set(...at), _b), fov, tall, cut);
  }

  // ---------------------------------------------------------------- she tears it

  private beat = 0;
  private readonly turn: Intro = {
    boss: 'boss_bess', name: '', sub: '', long: TURN.long, named: Infinity,
    begin: (m) => {
      const g = this.g;
      this.state = 'turn';
      this.t = this.dropped = this.calm = this.beat = 0;
      this.boomed = false;
      g.trainFight.barrels.clear();
      m.board(this.frame(TENDER), 0, -2.35, BACK);
      m.body.attack({ kind: 'aoe', anim: 'slam', windup: TURN.breaks, recover: 0.8, radius: 1, mult: 0, at: 'self' });
      this.stand(BOX, 0, ROOF + 0.03, 2.4, 0);
      g.combat.lend('bare');
      bus.emit('music:hit', { id: 'bess_turn' });
    },
    frame: (m, t, dt, s) => {
      const g = this.g;
      const tr = g.train;
      const past = (at: number) => t >= at && t - dt < at;
      this.stand(BOX, 0, ROOF + 0.03, 2.4, 0);
      if (past(TURN.clank)) {
        this.sparks(TENDER, HITCH.back, HITCH.y, 1);
        g.sound.cue('coupler_clank', m.wpos);
        g.cam.shake(0.2);
      }
      if (past(TURN.breaks)) {
        this.sparks(TENDER, HITCH.back, HITCH.y, 4);
        g.sound.cue('knock_iron', m.wpos);
        g.sound.cue('brake_screech', m.wpos);
        g.hitstop(0.06);
        g.cam.shake(0.7);
        g.player.anim.play('stagger_back');
      }
      const k = Math.max(0, t - TURN.breaks) / (TURN.long - TURN.breaks);
      const gap = CUT.least * k * k;
      for (let i = BOX; i < tr.vehicles.length; i++) tr.setLag(i, gap, dt);
      // the pin, struck once, jumps; struck twice, it is gone
      if (t < TURN.breaks) this.showPin(TENDER, HITCH.back, HITCH.y + (t > TURN.clank ? 0.12 : 0), t > TURN.clank ? 0.3 : 0);
      else {
        const f = t - TURN.breaks;
        this.showPin(TENDER, HITCH.back - f * 2.5, HITCH.y + 3.4 * f - 7 * f * f, f * 14);
        if (f > 0.8) this.pin!.visible = false;
      }
      const cut = this.beat;
      if (t < TURN.look) {
        this.beat = 1;
        const u = t / TURN.look;
        this.lens(s, TENDER, [4.7 - u * 0.5, 1.5, -5.1], [0, 2.75, -3.1], 44, 66, cut !== 1);
      } else {
        this.beat = 2;
        const u = (t - TURN.look) / (TURN.long - TURN.look);
        // over his shoulder, and down into it
        this.lens(s, BOX, [1.05, ROOF + 2.15, -0.9 + u * 0.4], [-0.15, 3.5 - u * 0.5, 8.4], 54, 74, cut !== 2);
        if (cut !== 2) g.mobs.bark(m, '52.14');
        m.yaw = BACK;
      }
    },
    over: () => {
      const g = this.g;
      this.state = 'apart';
      this.t = 0;
      if (this.pin) this.pin.visible = false;
      g.combat.lend(null);
      g.player.anim.stop('stagger_back');
      g.cam.director.cutTo(g.train.vehicles[BOX]!.yaw, -0.2);
      bus.emit('task', { by: 'boss_bess', title: 'Boiler Bess', text: 'Rope her tender, or leap when the gap is small' });
    },
  };

  // ---------------------------------------------------------------- and has it done to her

  private readonly finish: Finish = {
    boss: 'boss_bess', at: BESS_AT.last, label: 'Pull the pin', sub: 'Two can play that', sting: 'bess_finish',
    kill: LAST.bursts, end: LAST.end,
    ready: (m) => this.done && this.state !== 'home' && this.aboard() && m.frame === this.frame(TENDER) && !this.g.train.driving,
    begin: (m) => {
      const g = this.g;
      this.state = 'last';
      this.beat = 0;
      m.board(this.frame(TENDER), 0, 1.35, 0);
      this.stand(LOCO, ...PLATE, BACK);
      g.combat.lend('bare');
      g.player.anim.play('pull_pin');
      this.pound = 0;
    },
    hold: (m, t, dt, _n, s) => {
      this.stand(LOCO, ...PLATE, BACK);
      this.showPin(TENDER, HITCH.front, HITCH.y + 0.02 + 0.015 * Math.sin(t * 9));
      // she brings the maul down on the edge of her own coal, again and again, and cannot reach
      this.pound -= dt;
      if (this.pound <= 0) {
        this.pound = 2.7;
        this.struck = false;
        m.body.attack({ kind: 'aoe', anim: 'slam', windup: 1.5, recover: 0.9, radius: 1, mult: 0, at: 'self' });
      }
      if (!this.struck && this.pound <= 1.2) {
        this.struck = true;
        this.sparks(TENDER, 2.25, 2.7, 1);
        this.g.sound.cue('knock_iron', m.wpos);
        this.g.cam.shake(0.22);
      }
      this.vent(m, dt, 0.16);
      this.lens(s, LOCO, [4.9, 2.35, -4.75 + 0.12 * Math.sin(t * 0.7)], [0, 2.85, -4.35], 44, 64, t <= 0);
    },
    blow: (m, t, dt, _n, s) => {
      const g = this.g;
      const tr = g.train;
      const past = (at: number) => t >= at && t - dt < at;
      this.stand(LOCO, ...PLATE, BACK * (1 - THREE.MathUtils.smoothstep(t, 4.5, 5.3)));
      if (past(LAST.pin)) {
        g.sound.cue('coupler_clank', m.wpos);
        this.sparks(TENDER, HITCH.front, HITCH.y, 2);
        g.cam.shake(0.4);
        g.mobs.bark(m, '52.15');
        g.player.anim.stop('pull_pin');
      }
      if (t < LAST.look) {
        const f = Math.min(1, t / LAST.pin);
        this.showPin(LOCO, -3.45, HITCH.y + f * f * 0.75, 0);
      } else this.pin!.visible = false;
      const f = Math.max(0, t - LAST.pin);
      const lag = f < 2.5 ? 2.6 * f * f : 16.25 + (f - 2.5) * 12;
      for (let i = TENDER; i < tr.vehicles.length; i++) tr.setLag(i, Math.max(tr.vehicles[i]!.lag, lag), dt);
      if (t < LAST.bursts) this.vent(m, dt, 0.05);
      if (past(LAST.bursts)) {
        m.center(_a);
        g.vfx.explosion(_a, 6);
        g.vfx.poof(_a, [0.95, 0.95, 0.97], 3);
        bus.emit('sfx', { name: 'explosion', pos: { x: _a.x, y: _a.y, z: _a.z } });
        bus.emit('sfx', { name: 'steam_burst', pos: { x: _a.x, y: _a.y, z: _a.z } });
        g.cam.shake(0.9);
        s.white();
      }
      // up out of her own steam, and down on the coal
      const u = t - LAST.bursts;
      if (u > 0 && u < 0.9) m.pos.y = Math.max(m.frame!.y, m.frame!.y + 8.5 * u - 9.5 * u * u);
      const cut = this.beat;
      if (t < LAST.look) {
        this.beat = 1;
        this.lens(s, LOCO, [4.9, 2.35, -4.75], [0, 2.85, -4.35], 44, 64, cut !== 1);
      } else {
        this.beat = 2;
        // out of the cab, past him, down the line
        this.lens(s, LOCO, [-0.62, 3.02, -0.98], [0.12, 2.5, -9], 50, 70, cut !== 2);
      }
    },
    over: () => {
      const g = this.g;
      if (this.pin) this.pin.visible = false;
      g.combat.lend(null);
      g.player.anim.stop('pull_pin');
      g.cam.director.cutTo(g.train.loco.yaw, -0.15);
      this.goHome();
    },
  };
  private pound = 0;
  private struck = false;
  private ventT = 0;

  /** Steam out of the boiler on her back. */
  private vent(m: Mob, dt: number, every: number): void {
    this.ventT -= dt;
    if (this.ventT > 0) return;
    this.ventT = every;
    m.center(_a).setY(_a.y + 0.55);
    this.g.vfx.burst(_a, STEAM);
  }
}

const STEAM = { shape: 'steam' as const, n: 3, speed: [2.5, 6] as [number, number], dir: new THREE.Vector3(0, 1, 0), cone: 0.6, life: [0.4, 0.9] as [number, number], size: [0.14, 0.3] as [number, number], grow: 4, color: [1, 0.97, 0.94] as [number, number, number], alpha: 0.4, drag: 1.5, gravity: -1.2 };
