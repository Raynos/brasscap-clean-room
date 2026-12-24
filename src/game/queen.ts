// The Silver Queen's hunt: the end of the main quest. With the drifter on
// the roofs and Sato at the regulator, she comes up out of the ground beside
// the line and paces the train, striking at the cars. Two thirds of her
// health drive her off twice; then Sato runs for the trestle, stands the
// train on the middle of it, and she rises out of the river for the last of
// it.
//
// She is an ordinary boss to everything else in the game (health bar, hits,
// loot, the kill): what is special is where she stands. Her "deck" is a frame
// this system carries along beside the train, down on whatever ground is
// there, so her brain (mobs/brains.ts queenFight) fights from a standstill
// while the world goes by.
import { scriptIds } from '../story/heard';
import { RISES } from '../story/sets/marks';
import * as THREE from 'three';
import type { Shot } from './director-logic';
import { bus } from '../core/events';
import { RAIL_Y, RIVER_Y } from '../world/layout';
import { BOSS_LEVELS } from './data/enemies';
import type { Game, System } from './game';
import type { Mob, MobFrame } from './mobs/mob';
import { QueenFoe } from './mobs/queen-foe';
import { DARK, QueenDark } from './queen-dark';
import { QueenHands } from './queen-hands';
import { overFor, QueenOver } from './queen-over';
import { QueenBrass } from './queen-brass';
import { QueenMarks } from './queen-marks';
import { BOSS_ON } from './boss-on';
import { LIFT, QueenLift } from './queen-lift';
import { QueenSight, SIGHT } from './queen-sight';
import { introFlag } from './boss-stage';
import { lights, type PointLight } from '../render/lit';
import type { Vehicle } from './train';
import { BORE, BRASS, HUNT, QUEEN, boreRoom, boreRound, inHead, QUEEN_LAST, ahead, healthFor, inSpan, phaseFor, shoveClear, spans, standSpeed, type Span } from './queen-logic';

/** Set when the main quest's last chapter is taken (mq13 onAccept, a recorded script). */
const HUNT_FLAG = 'script:queen:hunt';
const UNDERHALT = 775; // middle of the 15 m strip in mines-south
const FOLLOWED = 'Sato: She has followed us in. Behind you, on the roofs!';
const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

type Stage = 0 | 1 | 2;

/** What to do about each of her moves in the open. */
const TODO: Partial<Record<string, string>> = {
  spit: 'Silver coming. Keep moving',
  sweep: 'Jump her tail, or roll under it',
  coil: 'Shoot her loose, or get off this car',
  breath: 'Get to the next car',
};

export class QueenHunt implements System {
  /** The Queen, while she is in the world. */
  mob: Mob | null = null;
  /** What is left of her, kept across a fall from the train. */
  hp = -1;
  private g: Game;
  private node = new THREE.Object3D();
  private vel = new THREE.Vector3();
  private frame: MobFrame;
  private trestles: Span[] = [];
  private tunnels: Span[] = [];
  /** Signed metres out from the rails (eased across when she changes sides, under the ground). */
  private lat: number = HUNT.lateral;
  /** Her place along the train, metres from its head (eased toward the drifter's). */
  private along = 20;
  private gy = RAIL_Y - 2;
  private off = 0;
  private dustT = 0;
  private shakeT = 0;
  private stood = false;
  /** Sato has brought the train to rest on the span. The scene uses the
   * hunt's decision, including a stop after a fall and a change of side. */
  get atStand(): boolean { return !BOSS_ON.queen && this.stood && !!this.mob && !this.mob.dead; }
  /** Under the rock: how far behind the drifter her head is, m; and whether she is going. */
  private gap: number = BORE.far;
  private going = false;
  /** The roof she bites at, over the rail; and her place along the train while a bite is on (it does not follow them). */
  private deck = 4.07;
  private bites = 0;
  private marks = new QueenMarks();
  /** What she can be called with, and how often she had been when last looked at. */
  private brass: QueenBrass;
  private sight: QueenSight | null = null;
  /** The coach in her coils (queen-lift.ts); and it has been fought for, and is down. */
  readonly lift: QueenLift;
  private lifted = false;
  /** The place for the first sight of her went by and it could not be played: the hunt goes on without. */
  private missed = false;
  /** Seconds they have fought her in the open and in the dark; and it is time for the trestle. */
  private fought = 0;
  private due = false;
  private rung = 0;
  private glow: PointLight;
  private glowX = 0;
  private setAt = 0;
  private said = new Set<string>();
  private fellT = -1;
  private test: boolean;
  private testOff = 0;
  private wasOpen = false;
  private framing: Shot | null = null;
  private rollT = -1;
  private rollShot = -1;
  private rollShown = -1;
  private rollShow: Shot | null = null;
  private rollFrom = new THREE.Vector3();
  private rollAt = new THREE.Vector3();

  constructor(g: Game) {
    this.g = g;
    this.brass = new QueenBrass(g);
    this.lift = new QueenLift(g);
    if (BOSS_ON.queen) {
      g.bossStage?.intro((this.sight = new QueenSight(g)));
      g.bossStage?.finish(this.lift.finish);
    }
    this.night = new QueenDark(g, this.brass);
    this.hands = new QueenHands(g);
    this.over = new QueenOver(g);
    // (each place torn open is a third of what she has left to lose)
    this.lift.torn = (left) => {
      const m = this.mob;
      if (!m) return;
      const floor = Math.ceil(QUEEN_LAST * m.maxHp);
      m.hp = Math.max(floor, Math.round(floor + ((m.hp - floor) * left) / (left + 1)));
    };
    this.frame = { node: this.node, y: 0, minX: -1, maxX: 1, minZ: -1, maxZ: 1, vel: this.vel };
    g.gfx.scene.add(this.node);
    this.glow = lights.add(new THREE.Vector3(0, -9999, 0), 0xb8c8ff, 24, { priority: 3, moves: true });
    this.test = new URLSearchParams(location.search).has('queen');
    bus.on('script', ({ key }) => {
      if (key === 'queen:driven_off') {
        this.testOff++;
        if (this.testOff >= 2) this.say('off_2', '13.11 13.12');
        // (she goes over them first: Sam calls it when she is in the ground on the other side)
        else this.owed = BOSS_ON.queen && !this.passed ? 9 : 0.01;
      }
      if (key === 'ending:roll') this.ending();
    });
    bus.on('enemy:killed', ({ defId }) => {
      if (defId !== QUEEN) return;
      this.fellT = HUNT.after;
      this.lift.letDown();
      this.hp = -1;
      g.cam.shake(0.9);
      g.hitstop(0.22);
      // the silver goes out of her from the head down
      const m = this.mob;
      if (m) {
        for (let i = 0; i < 9; i++) {
          _v.copy(m.wpos).setY(m.wpos.y + 2 + i * 2.6);
          g.vfx.glitter(_v, 16, [3.2, 4.4, 7]);
          if (i % 3 === 0) g.vfx.poof(_v, [0.8, 0.86, 0.95], 4);
        }
      }
      this.job(null);
      bus.emit('banner', { title: 'The Silver Queen Falls', sub: 'The rails are quiet' });
      // In the story the four notes wait for empty water.
      if (g.state.save.quests.mq13?.state !== 'active') bus.emit('sfx', { name: 'whistle' });
    });
  }

  /** Tell her which plate was rung, in the frame she fights from. */
  private call(m: Mob): void {
    const p = this.brass.called();
    m.mem.lure = p ? 1 : 0;
    const rung = this.brass.lure.rung;
    const more = rung > this.rung;
    this.rung = rung;
    if (more) {
      if (rung === 1) bus.emit('script', { key: 'queen:brass_rung' });
      // she does not wait her turn for it
      if (!m.busy) m.mem.cd = Math.min(m.mem.cd ?? 0, m.time + BRASS.soon);
    }
    if (!p) return;
    this.node.worldToLocal(_w.copy(p.v.model.mesh.localToWorld(_v.copy(p.at))));
    m.mem.lureX = _w.x;
    m.mem.lureY = _w.y;
    m.mem.lureZ = _w.z;
    m.mem.lureSide = p.side;
  }

  /** What to do, by what she is doing; when nothing is coming it is the brass, until they have tried it. */
  private todo(m: Mob, lunge: number): string {
    if (this.low()) return 'Climb to the roof';
    if (lunge > 0.9) return 'Strike while her teeth are in the roof';
    if (this.brass.called()) return 'She heard the brass. Keep away from it';
    if (m.busy) return (m.mem.bore !== 1 && m.body instanceof QueenFoe && m.body.act && TODO[m.body.act.kind]) || 'Get off the mark';
    if (this.brass.lure.rung) return 'Keep your feet and shoot';
    // (the moment for somebody to say it aloud: Story plays 13.07 on this)
    if (!this.said.has('brass')) {
      this.said.add('brass');
      bus.emit('script', { key: 'queen:brass' });
    }
    return 'Hit the brass: she strikes where it rings';
  }

  /** Is the drifter down at the end of a car with a roof over it? She is fought from the roofs. */
  private low(): boolean {
    const { train: tr, player: pl } = this.g;
    const v = tr.riding;
    if (!v || !['coach', 'caboose'].includes(v.model.kind)) return false;
    return v.model.decks[0]!.y > tr.toLocal(v, pl.pos, _v).y + 1.3;
  }

  /** What to do about her this moment, where the errand is written the rest of the time. */
  private job(text: string | null): void {
    if (text === this.told) return;
    this.told = text;
    this.g.mobs.told(text !== null && this.mob?.mem.bore === 1);
    bus.emit('task', { by: 'queen', title: 'The Silver Queen', text });
  }
  private told: string | null = null;

  private say(id: string, text: string): void {
    if (this.said.has(id)) return;
    this.said.add(id);
    if (scriptIds(text)) bus.emit('script', { key: 'say', value: text });
    else bus.emit('toast', { text, kind: 'quest' });
  }

  /** The line, read once: where it is on a trestle, where it is under the rock. */
  private survey(): void {
    if (this.trestles.length || this.tunnels.length) return;
    const g = this.g;
    const path = g.train.path;
    const under = (s: number): number => {
      path.at(s, _p);
      return g.terrain.heightAt(_p[0], _p[2]);
    };
    this.trestles = spans(path.length, 4, (s) => under(s) < RAIL_Y - HUNT.drop).filter((t) => t.s1 - t.s0 > 24);
    this.tunnels = spans(path.length, 4, (s) => under(s) > RAIL_Y + HUNT.wall);
  }

  private readonly room = { in: false, left: 0 };
  private readonly stop = { speed: 0, on: false };

  /** 0 = no hunt, 1 = drive her off, 2 = finish her. */
  private stage(): Stage {
    if (this.test) return this.testOff >= 2 ? 2 : 1;
    if (!this.g.state.getFlag(HUNT_FLAG)) return 0;
    const q = this.g.rpg.quests;
    const i = q.objectiveIndex('mq13');
    if (i < 0) return 0;
    const o = q.def('mq13')?.objectives[i];
    if (o?.type === 'event' && o.key === 'queen:driven_off') return 1;
    return o?.type === 'kill' ? 2 : 0;
  }

  private spawn(drivenOff: number): void {
    const g = this.g;
    this.stand();
    this.bites = 0;
    this.struck = 0;
    const m = g.mobs.spawn(QUEEN, 0, 0, 0, 0, { frame: this.frame, camp: 'queen', level: BOSS_LEVELS[QUEEN] });
    if (!m) return;
    const frac = this.hp > 0 ? Math.min(this.hp, healthFor(drivenOff)) : healthFor(drivenOff);
    m.hp = Math.max(1, Math.round(m.maxHp * frac));
    m.mem.phase = phaseFor(frac);
    m.mem.side = this.lat >= 0 ? 1 : -1;
    m.mem.blocked = 1;
    m.alerted = true;
    this.mob = m;
    this.glow.edges = (m.body.materials[0] as THREE.ShaderMaterial).uniforms;
    this.stood = false;
    this.count();
    this.brass.hang(true);
    this.say('rails', 'The rails are singing.');
  }

  /** The frame she fights from in the open: a spot of ground, and no light of hers. */
  private stand(): void {
    Object.assign(this.frame, { y: 0, minX: -1, maxX: 1, minZ: -1, maxZ: 1, deck: undefined });
    this.going = false;
    this.g.train.lanternAt = null;
    this.glow.pos.set(0, -9999, 0);
  }

  /** Where they are taken up again after a death, metres along the line: set by it, if she was after them. */
  back: 'first' | 'second' | 'lift' | null = null;
  /** The bottles they had when that part of it began. */
  private bottles = new Map<string, number>();
  private count(): void {
    this.bottles.clear();
    for (const { id, count } of this.g.state.inv.bags) if (id.startsWith('tonic')) this.bottles.set(id, (this.bottles.get(id) ?? 0) + count);
  }

  /** Woken from a death in the hunt: on the roof again, with the bottles they had, a little before where it was. */
  comeBack(): boolean {
    const { back: at, g } = this;
    this.back = null;
    if (!at || !this.stage() || !g.train) return false;
    const tr = g.train;
    tr.goOn(at === 'lift' ? this.lift.stopAt - AGAIN.lift : at === 'second' ? AGAIN.second : AGAIN.first);
    const v = tr.vehicles[LIFT.stand]!;
    const deck = v.model.decks[0]!;
    tr.toWorld(v, _v.set(0, deck.y + 0.05, (deck.minZ + deck.maxZ) / 2), _w);
    g.player.teleport(_w.x, _w.y, _w.z, v.yaw, true);
    g.cam.director.cutTo(v.yaw);
    tr.riding = v;
    this.off = 0;
    this.passed = at !== 'first';
    this.fought = at === 'first' ? 0 : DUE.after + 1;
    for (const [id, n] of this.bottles) if (g.state.inv.count(id) < n) g.state.inv.add(id, n - g.state.inv.count(id));
    bus.emit('toast', { text: 'Sato hauls you back aboard.', kind: 'info' });
    return true;
  }

  private dismiss(): void {
    const g = this.g;
    const m0 = this.mob;
    // (not seen yet, there is nothing to take up: the platform)
    if (g.state.dead) this.back = !m0 || m0.unseen || !BOSS_ON.queen ? null : this.lift.state !== 'off' ? 'lift' : this.passed || (m0.mem.phase ?? 1) >= 2 ? 'second' : 'first';
    if (this.mob) {
      if (!this.mob.dead) {
        this.hp = this.mob.hp / this.mob.maxHp;
        g.mobs.despawn(this.mob);
      }
      this.mob = null;
    }
    g.train.hold('queen', null);
    this.stood = false;
    this.stand();
    this.lift.end();
    this.hands.end();
    this.over.stop(m0);
    this.passed = false;
    this.owed = this.waitedT = 0;
    if (this.rocked) this.rocked.aloft.roll = 0;
    this.rocked = null;
    this.lifted = this.due = false;
    this.fought = 0;
    this.brass.hang(false);
    this.marks.clear();
    this.job(null);
    this.view(false, 0);
  }

  /** Stand the camera off so there is room in the frame for her. */
  private view(on: boolean, dt: number): void {
    const cam = this.g.cam;
    if (!on) {
      if (this.framing) cam.director.drop('queen');
      this.framing = null;
      return;
    }
    // (at the throttle the cab has the arm, and only she is kept beside it)
    const up = !!this.mob && !this.mob.burrowed;
    // (under the rock the eye stays below the timbers, or every one of them crosses her face)
    const bore = this.mob?.mem.bore === 1;
    const f = (this.framing ??= { rank: 'boss' });
    f.arm = this.g.train.driving ? undefined : bore ? BORE.arm : up ? 8.4 : 6;
    f.lift = this.g.train.driving ? undefined : bore ? -0.15 : up ? 1.5 : 0.6;
    f.second = up ? (bore ? this.face : this.herself(this.mob!, dt)) : null;
    f.round = undefined;
    if (bore && up) {
      // three-quarter on: they are on one side of the picture and all of her head on the other, the lens as
      // far over as the timbers leave room for. It changes sides only between bites, and only when they have
      const x = this.node.worldToLocal(_v.copy(this.g.player.pos)).x;
      if (!this.mob!.busy && x * this.lens > BORE.cross) this.lens = -this.lens as -1 | 1;
      f.round = -this.lens * boreRound(x * this.lens);
    }
    cam.director.ask('queen', f);
  }
  /**
   * Where she is, for the lens: her head while a blow is made with it. For the breath it is at the end of the car
   * and the rest of her out at the side, and framed with the rest of her the drifter was in the corner.
   */
  private herself(m: Mob, dt: number): THREE.Vector3 {
    const move = m.body instanceof QueenFoe ? m.body.act?.kind : undefined;
    const byHead = move === 'spit' || move === 'slam' || move === 'breath' || move === 'below';
    this.headW += ((byHead ? 1 : 0) - this.headW) * (1 - Math.exp(-dt * 3));
    if (byHead) (m.body as QueenFoe).head(this.headOff).sub(m.wpos);
    // (level with the rest of her: only the way to look is the head's)
    this.seen.copy(m.wpos);
    this.seen.x += this.headOff.x * this.headW;
    this.seen.z += this.headOff.z * this.headW;
    return this.seen;
  }
  private headW = 0;
  /** From the rest of her to her head (kept from the last blow while the view goes back: the train has moved on). */
  private headOff = new THREE.Vector3();
  private seen = new THREE.Vector3();
  /** Which side the lens stands on under the rock (+1 the train's left, her head then on the right of the picture). */
  private lens: -1 | 1 = 1;
  private lantern = new THREE.Vector3();
  /** The middle of her head, for the lens. */
  private face = new THREE.Vector3();

  /** Over the side: a line from the cab, and they are back on the nearest roof they can fight from. */
  private haul(): void {
    const g = this.g;
    const tr = g.train;
    const pl = g.player;
    if (tr.driving) return;
    if (this.lift.state !== 'off') {
      // (the coach is in the air: there is one roof to be on)
      if (this.lift.state !== 'turn') this.lift.seat();
      this.off = 0;
      return;
    }
    let on: Vehicle | null = null;
    let best: number = HUNT.gone;
    for (const v of tr.vehicles) {
      const d = v.pos.distanceTo(pl.pos);
      // (the boxcars and the coach: a whole roof with nothing in the way)
      if (d < best && v.model.decks[0]!.y > 3.9 && v.model.kind !== 'loco' && v.model.kind !== 'caboose' && v.aloft.up === 0) {
        best = d;
        on = v;
      }
    }
    if (!on) return;
    const deck = on.model.decks[0]!;
    tr.toWorld(on, _v.set(0, deck.y + 0.05, (deck.minZ + deck.maxZ) / 2), _w);
    pl.teleport(_w.x, _w.y, _w.z, on.yaw);
    g.cam.director.cutTo(g.cam.yaw);
    this.off = 0;
    bus.emit('toast', { text: 'Sato hauls you back aboard.', kind: 'info' });
    g.sound.cue('step_metal', _w);
  }

  pre(dt: number): void {
    const g = this.g;
    const tr = g.train;
    const pl = g.player;
    this.dt = dt;
    this.marks.update(dt);
    this.brass.update(dt);
    this.shaken(dt);
    if (BOSS_ON.queen && tr.vehicles[LIFT.coach]) this.hands.update(dt, !!this.mob?.unseen && !this.shown);

    // she is dead: the train stands a moment over the river, then goes on
    if (this.fellT >= 0) {
      this.fellT -= dt;
      tr.hold('queen', this.fellT > 0 ? 0 : null);
      if (this.mob) this.lift.update(dt, this.mob);
      if (this.fellT <= 0) {
        this.lift.end();
        this.hands.end();
        this.fellT = -1;
        this.mob = null;
        this.brass.hang(false);
        this.view(false, 0);
      }
      return;
    }

    const stage = this.stage();
    const aboard = !!tr.riding && !g.state.dead;
    if (aboard) this.off = 0;
    else this.off += dt;
    if (stage === 0 || g.state.dead || this.off > HUNT.lose) {
      if (this.mob || this.stood) this.dismiss();
      if (stage === 0) this.said.clear();
      return;
    }
    if (this.mob?.dead) return;
    if (this.mob && this.off > HUNT.haul) this.haul();
    this.survey();
    if (!this.mob) {
      if (!aboard) return;
      // On a first boarding or a reload Sato drives away unopposed.
      // Measure from the last coupler. Train.length includes a spare gap.
      const caboose = tr.vehicles.at(-1)!;
      if (tr.s >= UNDERHALT - 7.5 && tr.s < UNDERHALT + 7.5 + 40 + (caboose.off - caboose.rear)) return;
      this.spawn(stage === 2 ? 2 : this.test ? this.testOff : g.state.save.quests.mq13!.count);
      if (!this.mob) return;
    }
    const m = this.mob;
    const path = tr.path;
    const L = path.length;

    // ---- where the drifter is along the train, and so where she runs
    const car = tr.riding ?? tr.vehicles[Math.min(2, tr.vehicles.length - 1)]!;
    let want = car.off;
    if (tr.riding) want = car.off - tr.toLocal(car, pl.pos, _v).z;
    // (with the coach in her coils she stands beyond it, so that whoever looks at her has all of them in the picture)
    const has = this.lift.state === 'held' || this.lift.state === 'last';
    if (has) want -= BEYOND;
    if (m.body instanceof QueenFoe) m.body.only = has ? 1 : 0;
    m.mem.holds = has ? 1 : 0;
    // (not while a blow is coming: its mark would creep along the roof after them)
    if (!m.busy) this.along += (want - this.along) * Math.min(1, dt * (m.mem.bore === 1 ? 4 : 1.2));
    const s = (((tr.s - this.along) % L) + L) % L;
    let inTunnel = false;
    for (const tunnel of this.tunnels) {
      if (inSpan(tunnel, s, L)) { inTunnel = true; break; }
    }

    // (the rail is the clock of this fight, not her health: the next time they come to the high trestle she takes the
    // coach, however much or little they have done to her)
    if (BOSS_ON.queen && !m.unseen && !this.lifted) {
      this.fought += dt;
      if (this.fought > DUE.after && ahead(tr.s, this.lift.stopAt, L) < DUE.near) this.due = true;
    }
    const last = stage === 2 || (m.mem.phase ?? 1) >= 3 || this.due;
    // ---- she does not fall before the trestle, however well they shoot: not till the empty car has been rung
    if (BOSS_ON.queen && !this.lift.rung) {
      m.least = Math.max(m.least, Math.ceil(QUEEN_LAST * m.maxHp));
      m.mem.unfit = 0;
    } else if (this.lift.rung) m.hp = Math.min(m.hp, Math.ceil(QUEEN_LAST * m.maxHp)); // (whoever does not shoot once more has done enough: the last blow is asked for)
    // ---- nobody has seen her yet: she keeps under until the river, and is seen there whole (queen-sight.ts)
    if (stage === 1 && this.lift.state === 'off' && this.unseen(m, dt)) return;
    // (she hunts them whether she has them in her eye or not: without it the last blow was never asked for after a death)
    if (!m.aggro && !m.dead) m.setAggro(true);
    if (this.underRock(m, car, s, last, dt)) return;

    // ---- Sato's hand on the regulator
    if (last) {
      // run for the trestle, and stand on the middle of it
      const st = BOSS_ON.queen ? this.toLift(m, L) : standSpeed(s, this.trestles, L, HUNT.run, this.stop);
      tr.hold('queen', st.speed);
      if (st.on && tr.speed < 0.6 && !this.stood) {
        this.stood = true;
        this.say('stand', '13.13');
      }
      this.fightFor(m, dt);
    } else tr.hold('queen', inTunnel ? HUNT.run : HUNT.cruise); // no station stops with her alongside

    // ---- driven off for the first time, she goes over the train and not under it
    if (BOSS_ON.queen && !this.passed && m.burrowed && m.mem.off === 2 && !inTunnel && tr.riding && this.lift.state === 'off') {
      // (where there is air on both sides of the train, and not through the rock beside the bore)
      if (this.open(s) || (this.waitedT += dt) > 4) {
        this.passed = true;
        this.over.start(this.along, this.lat >= 0 ? 1 : -1);
        m.mem.upAt = m.time + overFor + 0.3;
        this.outT = overFor + 0.8;
        this.rock(car);
      } else m.mem.upAt = Math.max(m.mem.upAt ?? 0, m.time + 0.3);
    }
    if (this.owed > 0 && ((this.owed -= dt) <= 0 || (this.passed && !this.over.on))) {
      this.owed = 0;
      this.say('off_1', '13.10');
    }
    if (this.over.on && !m.burrowed) this.over.stop(m);

    // ---- her side of the line: she crosses only under the ground
    const side = (m.mem.side ?? 1) >= 0 ? 1 : -1;
    if (m.burrowed) this.lat += (side * HUNT.lateral - this.lat) * Math.min(1, dt * 1.6);

    path.at(s, _p);
    path.tangent(s, _t);
    const yaw = Math.atan2(_t[0], _t[2]);
    // out to the side: the frame's own +x
    const x = _p[0] + Math.cos(yaw) * this.lat;
    const z = _p[2] - Math.sin(yaw) * this.lat;
    const ground = g.terrain.heightAt(x, z);
    const wall = inTunnel || ground > RAIL_Y + HUNT.wall;
    // on the last of it she waits for the trestle
    const blocked = wall || Math.abs(Math.abs(this.lat) - HUNT.lateral) > 2.5 || (last && !this.stood);
    // Let the water rise first. Taking the lens back cancels the wait on
    // this very frame. Her normal brain still surfaces her and chooses a blow.
    const film = g.story?.director;
    const rising = film?.scene?.id === 'rises' && film.filming;
    m.mem.blocked = blocked || (rising && film.t < RISES.breach) ? 1 : 0;
    if (rising) m.mem.cd = Math.max(m.mem.cd ?? 0, m.time + 0.12);
    // (nor does she ride up and down with the ground while a blow is coming, or it lands over or under the roof)
    if (!wall && !m.busy) this.gy += (Math.min(ground, RAIL_Y - 0.6) - this.gy) * Math.min(1, dt * (m.burrowed ? 8 : 2.5));
    this.node.position.set(x, this.gy, z);
    this.node.rotation.y = yaw;
    this.node.updateMatrixWorld(true);
    this.vel.set(_t[0], 0, _t[2]).multiplyScalar(tr.speed);

    this.view(true, dt);
    this.landed(m, car);
    this.others(m);
    this.measure(m, car);
    if (this.lift.state !== 'off') m.mem.carHalf = 0;
    this.call(m);
    // (standing on the trestle too: with the errand written over it nobody was told to jump her tail)
    if (this.lift.state === 'last') this.job('Ring the brass on the caboose');
    else if (this.lift.state === 'held') this.job(this.lift.target ? 'Shoot where her coil glows' : 'She is slipping. Keep your feet');
    else if (this.stood && !m.busy && !this.brass.called() && !(m.burrowed && (m.mem.phase ?? 1) >= 4)) this.job('Finish her while she is out of the river');
    else if (m.burrowed && (m.mem.phase ?? 1) >= 4) this.job('She is going round the train. Turn about');
    else this.job(m.burrowed ? null : this.todo(m, m.body instanceof QueenFoe ? m.body.lunge : 0));
    if (m.body instanceof QueenFoe) m.body.wall = Math.abs(this.lat) - 1.47;
    this.clear(m, yaw);
    this.blind(m, dt);

    // ---- the ground she tears up
    const up = !m.burrowed;
    if (up !== this.wasOpen) {
      this.wasOpen = up;
      if (up) {
        g.cam.shake(0.5);
        _v.set(x, this.gy + 0.5, z);
        for (let i = 0; i < 5; i++) g.vfx.poof(_w.set((Math.random() - 0.5) * 7, Math.random() * 3, (Math.random() - 0.5) * 7).add(_v), [0.9, 0.6, 0.4], 3);
      }
    }
    if (up) {
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = tr.speed > 2 ? 0.07 : 0.4;
        const a = Math.random() * Math.PI * 2;
        const body = m.body instanceof QueenFoe ? m.body.body : undefined;
        body?.fracture(m.mem.phase ?? 1);
        if (body?.wakeOn(_v, ground, RIVER_Y, a, g.terrain)) {
          const wet = _v.y === RIVER_Y;
          if (wet) body.soak(RIVER_Y);
          const jaw = wet ? body.dripAt(_w, Math.cos(a)) : undefined;
          g.vfx.queenWake(_v, wet, tr.speed > 2 ? 1 : 0.4, jaw && jaw.y > RIVER_Y ? jaw : undefined, wet ? body.breach : undefined);
        }
      }
      // the roofs shake with her
      this.shakeT -= dt;
      if (this.shakeT <= 0) {
        this.shakeT = 0.5;
        g.cam.shake(0.07);
      }
    }
  }

  /**
   * The first time she is not fought before she is seen: the run out of the
   * tunnel is quiet, and Sato slows by the river. True while that lasts.
   */
  private unseen(m: Mob, dt: number): boolean {
    const g = this.g;
    const tr = g.train;
    m.unseen = false;
    const now = g.bossStage?.playing;
    const playing = now?.boss === QUEEN && now.phase === 'intro';
    if (!playing) {
      if (this.shown) {
        // (she stands up beside them out of the last picture of it)
        this.shown = false;
        this.lat = -HUNT.lateral;
        m.mem.side = -1;
        m.mem.cd = m.time + 1.6;
        m.burrow(false);
        if (m.body instanceof QueenFoe) m.body.p.raised = 1;
        // (and they are looking at her)
        g.cam.director.cutTo((tr.riding ?? tr.vehicles[0]!).yaw - 1.25, -0.12);
        return false;
      }
      if (!this.sight || this.missed || g.state.getFlag(introFlag(QUEEN))) return false;
      // (past the place, and the screen was somebody else's all that time)
      if (tr.s > SIGHT.latest + 4 && tr.s < SIGHT.latest + 60) this.missed = true;
    }
    this.shown = playing;
    m.unseen = true;
    this.dark = this.tunnels.some((x) => inSpan(x, tr.s, tr.path.length));
    this.night.update(dt, this.dark);
    const d = SIGHT.from - tr.s;
    tr.hold('queen', playing || d <= 0 ? SIGHT.speed : Math.min(this.dark ? DARK.bore : DARK.open, Math.sqrt(SIGHT.speed ** 2 + 2 * HUNT.brake * 0.8 * d)));
    m.mem.blocked = 1;
    m.mem.cd = m.time + 1;
    this.lat = -HUNT.lateral;
    tr.path.at((((tr.s - this.along) % tr.path.length) + tr.path.length) % tr.path.length, _p);
    this.node.position.set(_p[0], RIVER_Y - 4, _p[2]);
    this.node.updateMatrixWorld(true);
    // (the errand says to drive her off, and for a minute there is nobody to drive)
    this.job(playing ? null : this.dark ? 'Ride. She is somewhere under the rails' : 'Watch the river');
    this.view(false, dt);
    return true;
  }
  private shown = false;
  private night!: QueenDark;
  private hands!: QueenHands;
  private over!: QueenOver;
  /** She has gone over the train once in this hunt. */
  private passed = false;
  /** Seconds in which Sam's word on it is still to come, and waited for room to go over. */
  private owed = 0;
  private waitedT = 0;

  /** No rock over the rails within a few lengths of the car to either side, `s` along the line. */
  private open(s: number): boolean {
    this.g.train.path.at(s, _p);
    this.g.train.path.tangent(s, _t);
    const l = Math.hypot(_t[0], _t[2]) || 1;
    for (const d of [-15, -8, 8, 15]) if (this.g.terrain.heightAt(_p[0] + (_t[2] / l) * d, _p[2] - (_t[0] / l) * d) > RAIL_Y + 2.5) return false;
    return true;
  }
  /** Until when the coach's lamps are out, and what is still rocking: a car, and since when (game time). */
  private outT = -1;
  private rocked: Vehicle | null = null;
  private rockT = 0;

  /** What a blow leaves behind it: the car rocks on its springs, and the lamps in the coach come back one by one. */
  private shaken(dt: number): void {
    const tr = this.g.train;
    if (this.outT >= 0) {
      this.outT -= dt;
      // (the last second and a half: one, and one, and one)
      tr.lampsOut(this.outT <= 0 ? 0 : Math.min(9, Math.ceil(this.outT / 0.4)));
    }
    const v = this.rocked;
    if (!v) return;
    this.rockT += dt;
    const k = this.rockT < 2 && this.lift.state === 'off' ? 0.06 * Math.exp(-2.1 * this.rockT) * Math.sin(this.rockT * 10.5) : 0;
    v.aloft.roll = k;
    if (this.rockT >= 2 || this.lift.state !== 'off') this.rocked = null;
  }
  private rock(v: Vehicle): void {
    if (this.lift.state !== 'off') return;
    if (this.rocked && this.rocked !== v) this.rocked.aloft.roll = 0;
    this.rocked = v;
    this.rockT = 0;
  }

  /** The coach is off the rails, in her coils. */
  get hasCoach(): boolean {
    return this.lift.state !== 'off';
  }

  /** What the ending is played over just now, where it is not the fight's own tune: the ear asks (audiobridge.ts). */
  get tune(): 'ending_dark' | 'ending_hum' | 'ending_lift' | 'silence' | null {
    const m = this.mob;
    if (this.fellT >= 0) return 'silence';
    if (!m || !BOSS_ON.queen) return null;
    if (this.lift.state !== 'off') return 'ending_lift';
    if (!m.unseen) return null;
    // (in the dark, almost nothing; and out by the river somebody has a harmonica, until she comes)
    return this.shown ? 'silence' : this.dark ? 'ending_dark' : 'ending_hum';
  }
  private dark = false;

  /** Sato's hand for the last of it: to the second trestle, with the coach over the middle of the river. */
  private toLift(m: Mob, L: number): { speed: number; on: boolean } {
    const { lift, stop } = this;
    const d0 = ahead(this.g.train.s, lift.stopAt, L);
    const d = d0 > L - 6 ? 0 : d0;
    stop.on = d < 0.8;
    stop.speed = stop.on ? 0 : Math.min(HUNT.run, Math.sqrt(2 * HUNT.brake * 0.8 * d) + 0.6);
    if (!this.lifted && lift.state === 'off' && d < LIFT.seen) {
      if (this.g.bossStage.play(m, lift.turn)) {
        // (what there was still to do before the last of it is done: nobody says over this that she is off)
        this.said.add('off_1').add('off_2');
        m.hp = Math.min(m.hp, Math.floor(TAKES * m.maxHp));
      }
    }
    return stop;
  }

  /** The coach is in the air: her head keeps to the other side of the train, and she is not beaten before it is down. */
  private fightFor(m: Mob, dt: number): void {
    const { lift } = this;
    if (lift.state === 'off') return;
    if (lift.state !== 'turn') this.lifted = true;
    m.mem.side = -LIFT.side;
    m.least = Math.max(m.least, Math.ceil(QUEEN_LAST * m.maxHp));
    const last = lift.state === 'last';
    lift.update(dt, m);
    if (lift.state !== 'last') return;
    const empty = this.g.train.vehicles[LIFT.caboose]!;
    if (!last) this.brass.mend(empty);
    if (this.brass.rungOn(empty)) lift.ring();
  }

  /**
   * In the tunnel she is with you: out of the dark behind, over the cars, her
   * eyes on you between the lamps; and down the roofs at you, again and again,
   * until the light shows ahead. True while she is there (nothing else moves her).
   */
  private underRock(m: Mob, car: Vehicle, s: number, last: boolean, dt: number): boolean {
    const g = this.g;
    const tr = g.train;
    const foe = m.body;
    if (!(foe instanceof QueenFoe)) return false;
    const mem = m.mem;
    const L = tr.path.length;
    const room = boreRoom(this.tunnels, s, L, this.room);
    if (mem.bore !== 1) {
      // (in the last of it too, while Sato runs for the trestle: the whole tunnel with nothing in it is no fight)
      if (this.stood || !room.in || !m.burrowed || m.busy || mem.off === 1 || mem.off === 2 || !tr.riding) return false;
      mem.bore = 1;
      mem.near = 0;
      this.going = false;
      this.gap = BORE.far;
      this.lat = 0;
      this.bites = foe.bites;
      foe.bore(true);
      m.burrow(false);
      g.sound.cue('queen_roar', m.wpos, 0.6);
      this.say('bore', FOLLOWED);
    }
    tr.hold('queen', HUNT.bore);
    this.view(true, dt);

    // ---- the node goes with the train, on the rail under the drifter; she lies back along it
    tr.path.at(s, _p);
    tr.path.tangent(s, _t);
    const yaw = Math.atan2(_t[0], _t[2]);
    this.node.position.set(_p[0], _p[1], _p[2]);
    this.node.rotation.y = yaw;
    this.node.updateMatrixWorld(true);
    this.vel.set(_t[0], 0, _t[2]).multiplyScalar(tr.speed);
    const f = this.frame;
    f.minX = -3;
    f.maxX = 3;
    f.minZ = -BORE.far - 2;
    f.maxZ = 8;
    if (tr.riding && !m.busy) {
      const y = tr.toLocal(car, g.player.pos, _v).y;
      // (the deck they are on: a roof, or a flat car)
      let deck = car.model.decks[0]!.y;
      for (const d of car.model.decks) if (Math.abs(d.y - y) < Math.abs(deck - y)) deck = d.y;
      this.deck = deck;
      f.deck = car.model.decks[0]!.maxX;
    }
    f.y = this.deck;

    // ---- how far off she lies
    this.going ||= !room.in || mem.off === 1 || !tr.riding;
    // it is on the trestle that she falls: with little left of her she drops back, and keeps it for that
    if (last && m.hp < m.maxHp * BORE.keep) this.going = true;
    m.invulnerable = last && this.going;
    if (this.going) {
      if (!m.busy) this.gap = Math.min(BORE.far, this.gap + BORE.leave * dt);
    } else this.gap = Math.max(BORE.near, this.gap - BORE.come * dt);
    mem.near = this.gap <= BORE.near + 0.5 && !this.going ? 1 : 0;
    const lie = -this.gap - 0.9 * Math.sin(m.time * 0.8) * mem.near;
    const at = foe.mark;
    const k = foe.lunge;
    const z = lie + (at.z - lie) * k;
    // (between bites she lies over toward the far side from the lens, and all of her head is in the picture)
    const over = -this.lens * BORE.lie * (1 - THREE.MathUtils.clamp(k, 0, 1));
    m.pos.set(THREE.MathUtils.clamp(at.x, -0.6, 0.6) * Math.max(0, k) + over, f.y, z);
    this.node.localToWorld(this.face.set(m.pos.x, f.y + 0.7, z - 1.6));
    // how the rest of her lies: round the bend, down onto the track behind the caboose
    tr.path.tangent((((s - 20) % L) + L) % L, _t);
    const turn = Math.atan2(_t[0], _t[2]) - yaw;
    foe.p.bend = -Math.atan2(Math.sin(turn), Math.cos(turn)) / 20;
    // (her head turned a little across the car, so that the lens has an eye and her brow and not only a mouth)
    foe.p.look = -this.lens * BORE.look * (1 - 0.45 * THREE.MathUtils.clamp(k, 0, 1));
    foe.p.over = 4.07 - this.deck;
    foe.p.end = Math.max(2, tr.length - this.along + z);

    // ---- the lantern is held up behind them, on the far side from the lens: an edge of light down their coat
    // and on her teeth, and none of it inside her mouth (over the middle of the car it was between her jaws)
    this.node.worldToLocal(_v.copy(g.player.pos));
    this.node.localToWorld(this.lantern.set(-this.lens * 1.7, f.y + 2.1, _v.z + 2.2));
    tr.lanternAt = this.lantern;
    // ---- a light of her own, and a cold one: by the wall on the lens's side and short of her nose, so that her
    // silver is silver and the rock behind her blue. It sinks as she comes down: it is close upon them both then
    this.node.worldToLocal(foe.head(_v));
    this.glowX += (this.lens * 2.5 - this.glowX) * Math.min(1, dt * 3);
    this.node.localToWorld(this.glow.pos.set(this.glowX, f.y + 1.3, _v.z + 3.5));
    this.glow.intensity = (0.95 - 0.5 * THREE.MathUtils.clamp(k, 0, 1)) * THREE.MathUtils.smoothstep(BORE.far - this.gap, 4, 26);
    // the timbers go by over her brow, and when her head is up they do not all miss it
    const place = Math.floor((s + z) / 7);
    if (place !== this.setAt) {
      this.setAt = place;
      if (foe.p.jaw > 0.3 && k < 0.95) {
        foe.head(_v).setY(_p[1] + 6.8);
        g.vfx.burst(_v, { n: 12, speed: [3, 9], dir: _w.set(0, -0.6, 0), cone: 1.2, life: [0.4, 0.9], size: [0.05, 0.16], color: [0.34, 0.22, 0.13], gravity: 14 });
      }
    }
    this.landed(m, car);
    this.call(m);
    this.herald(foe);
    mem.open = k > 0.9 && foe.bites > 0 ? 1 : 0;
    this.job(this.going ? null : this.todo(m, k));
    this.blind(m, dt);
    // nobody stands in her head: whoever is on the spot when it comes down is shoved off along the roof
    if (k > 0.6) {
      const pl = g.player;
      this.node.worldToLocal(_v.copy(pl.pos));
      const ahead = _v.z - m.pos.z;
      if (Math.abs(_v.x - m.pos.x) < 1.7 && ahead > -2.6 && ahead < 2.1 && Math.abs(_v.y - f.y) < 2) {
        // (a shove dies at 6 a second, so this much carries them just clear of her and no farther)
        const push = Math.min(14, 6 * (2.3 - ahead));
        pl.impulse.x = Math.sin(yaw) * push;
        pl.impulse.z = Math.cos(yaw) * push;
      }
    }

    // ---- gone back into the dark: under, and the hunt has her again
    if (this.going && this.gap >= BORE.far - 0.1 && !m.busy) {
      m.burrow(true);
      if (m.burrowed) {
        foe.bore(false);
        m.invulnerable = false;
        mem.bore = 0;
        mem.near = 0;
        mem.blocked = 1;
        // (out of the dark at that speed, the timbers of the portal are the last she gets: it drives her off once)
        if (BOSS_ON.queen && (mem.phase ?? 1) < 2 && this.fought > PORTAL.after) {
          m.hp = Math.min(m.hp, Math.floor(PORTAL.left * m.maxHp));
          foe.head(_v);
          g.vfx.poof(_v, [0.95, 0.7, 0.5], 4);
          g.vfx.burst(_v, { n: 26, spread: 2, speed: [5, 15], dir: _w.set(0, 1, 0), cone: 1.4, life: [0.6, 1.4], size: [0.1, 0.4], color: [0.36, 0.23, 0.14], gravity: 14 });
          g.sound.cue('queen_roar', _v, 1);
          g.cam.shake(0.6);
        }
        m.pos.set(0, 0, 0);
        this.stand();
      }
    }
    return true;
  }

  /** Out in the open too nobody stands in her head: it lies across the car, so the way off is along it. */
  private clear(m: Mob, yaw: number): void {
    const foe = m.body;
    if (!(foe instanceof QueenFoe) || !foe.act) return;
    const { kind, t, windup } = foe.act;
    // (a slam: before she is down, so that the lens is not for an instant between her jaws. Up through the roof: when she is
    // through it, or there is nothing to see but the side of her neck)
    if (kind === 'slam' ? foe.lunge < 0.5 : kind !== 'below' || t < windup || t > windup + 0.7) return;
    const pl = this.g.player;
    this.node.worldToLocal(_v.copy(pl.pos));
    if (Math.abs(_v.y - foe.mark.y) > 2) return;
    const half = m.mem.carHalf ?? 0;
    const z = m.mem.carZ ?? 0;
    const push = shoveClear(_v.z - foe.mark.z, half > 0 ? z + half - _v.z : 9, half > 0 ? _v.z - z + half : 9);
    if (!push) return;
    pl.impulse.x = Math.sin(yaw) * push;
    pl.impulse.z = Math.cos(yaw) * push;
  }

  private hidT = 0;
  /** The lens in her head sees black and nothing else: for as long as that takes she is a cloud of dust. */
  private blind(m: Mob, dt: number): void {
    const foe = m.body;
    if (!(foe instanceof QueenFoe) || m.dead || foe.lunge < 0.3) return void (this.hidT = 0);
    const skull = foe.body.spine[0]!;
    skull.updateWorldMatrix(true, false);
    if (!inHead(skull.worldToLocal(_w.copy(this.g.gfx.camera.position)))) return void (this.hidT = 0);
    foe.body.mesh.visible = false;
    if (this.hidT <= 0) {
      this.hidT = 0.12;
      this.g.vfx.poof(_w.copy(foe.mark).applyMatrix4(this.node.matrixWorld), [0.9, 0.6, 0.4], 4);
    } else this.hidT -= dt;
  }

  /** The car they are on, in the frame she fights from, for what is done to the whole of one. */
  private measure(m: Mob, car: Vehicle): void {
    // (not while a blow is coming: it was measured for that)
    if (m.busy) return;
    const deck = car.model.decks[0]!;
    // (the engine has no roof to stand on)
    m.mem.carHalf = car.model.kind === 'loco' || !this.g.train.riding ? 0 : (deck.maxZ - deck.minZ) / 2;
    this.g.train.toWorld(car, _v.set(0, deck.y, (deck.minZ + deck.maxZ) / 2), _w);
    this.node.worldToLocal(_w);
    m.mem.carX = _w.x;
    m.mem.carY = _w.y;
    m.mem.carZ = _w.z;
  }

  /** A blow is coming: heard as well as seen, whichever way they look. */
  private herald(foe: QueenFoe): void {
    const g = this.g;
    const a = foe.act;
    // (her plates as she draws back, and the air as she comes)
    if (a && a !== this.heard) {
      this.heard = a;
      this.rushed = false;
      g.sound.cue('queen_plates', foe.head(_w).clone(), 0.9);
    }
    if (a && !this.rushed && a.t > a.windup - 0.85) {
      this.rushed = true;
      g.sound.cue('wind_gust', this.node.localToWorld(_w.copy(foe.mark)).clone());
    }
  }

  /** What is seen and heard of the moves that are not a bite: before they land, and when they do. */
  private others(m: Mob): void {
    const foe = m.body;
    if (!(foe instanceof QueenFoe)) return;
    const g = this.g;
    const a = foe.act;
    const at = (x: number, y: number, z: number): THREE.Vector3 => this.node.localToWorld(_w.set(x, y, z));
    this.herald(foe);
    const k = foe.side();
    const half = foe.p.half;
    if (a && (this.stirT -= this.dt) <= 0) {
      this.stirT = 0.09;
      if (a.kind === 'below' && a.t < a.windup) {
        // told through the floor as well: the planks jump on the mark
        const r = Math.random() * Math.PI * 2;
        at(foe.mark.x + Math.cos(r) * 1.2, foe.mark.y + 0.06, foe.mark.z + Math.sin(r) * 2.2);
        g.vfx.burst(_w, { n: 5, speed: [2, 5], dir: _v.set(0, 1, 0), cone: 0.4, life: [0.2, 0.5], size: [0.04, 0.12], color: [0.42, 0.28, 0.17], gravity: 14 });
        g.cam.shake(0.05 + 0.12 * (a.t / a.windup));
      } else if (a.kind === 'breath' && a.t < a.windup) {
        // she draws it in: the dust of the whole roof goes into her mouth
        for (let i = 0; i < 3; i++) {
          at(foe.mark.x + (Math.random() - 0.5) * 2.4, foe.mark.y + 0.2 + Math.random() * 1.6, foe.mark.z + k * (Math.random() * 2 - 1) * half);
          foe.head(_v).sub(_w).normalize();
          g.vfx.burst(_w, { n: 2, speed: [9, 15], dir: _v, cone: 0.06, life: [0.35, 0.7], size: [0.06, 0.16], color: [0.95, 0.72, 0.56] });
        }
      } else if (a.kind === 'breath' && a.t < a.windup + 1.1) {
        // and out again, all down the car
        foe.head(_w);
        this.node.localToWorld(_v.set(foe.mark.x, foe.mark.y + 0.9, foe.mark.z - k * half));
        foe.body.exhale(_w, _v, g.player.pos, a.t - a.windup);
        _v.sub(_w).normalize();
        g.vfx.burst(_w, { shape: 'drop', n: 5, spread: 0.42, speed: [20, 31], dir: _v, cone: 0.17, life: [0.38, 0.7], size: [0.14, 0.42], color: [0.96, 1.95, 2.35], gravity: 4 });
      }
    }
    if (foe.struck.n === this.struck) return;
    this.struck = foe.struck.n;
    switch (foe.struck.move) {
      case 'sweep':
        g.cam.shake(0.45);
        for (let i = -2; i <= 2; i++) g.vfx.dust(at(foe.mark.x, foe.mark.y + 0.2, foe.mark.z + i * 2.4), 2);
        g.sound.cue('wind_gust', at(foe.mark.x, foe.mark.y, foe.mark.z));
        break;
      case 'coil':
        g.cam.shake(0.9);
        g.hitstop(0.05);
        g.sound.cue('queen_bite', at(foe.mark.x, foe.mark.y, foe.mark.z));
        for (const s of [-1, 1]) {
          at(foe.mark.x + s * 1.3, foe.mark.y, foe.mark.z);
          g.vfx.burst(_w, { n: 18, speed: [4, 11], dir: _v.set(0, 1, 0), cone: 1.2, life: [0.4, 1], size: [0.05, 0.18], color: [0.36, 0.23, 0.14], gravity: 16 });
        }
        break;
      case 'breath':
        g.cam.shake(0.5);
        g.sound.cue('queen_roar', foe.head(_w).clone(), 0.9);
        break;
      case 'below':
        g.cam.shake(0.8);
        g.hitstop(0.04);
        g.sound.cue('queen_bite', at(foe.mark.x, foe.mark.y, foe.mark.z));
        g.vfx.burst(_w, { n: 26, speed: [5, 14], dir: _v.set(0, 1, 0), cone: 0.7, life: [0.4, 1.1], size: [0.05, 0.2], color: [0.36, 0.23, 0.14], gravity: 16 });
        break;
      default:
    }
  }
  private struck = 0;
  private heard: QueenFoe['act'] = null;
  private rushed = false;
  private stirT = 0;
  private dt = 0;

  /** Her teeth have met the car: the roof is stove in and the whole of it jumps. */
  private landed(m: Mob, car: Vehicle): void {
    const foe = m.body;
    if (!(foe instanceof QueenFoe) || foe.bites === this.bites) return;
    this.bites = foe.bites;
    const g = this.g;
    this.node.localToWorld(_w.copy(foe.mark));
    this.brass.bitten(_w);
    // (the car the mark is on, which need not be the one they have got to)
    let on = car;
    for (const v of g.train.vehicles) {
      g.train.toLocal(v, _w, _v);
      if (_v.z <= v.front && _v.z >= v.rear) on = v;
    }
    g.train.toLocal(on, _w, _v);
    this.rock(on);
    if (m.mem.bore === 1) this.outT = Math.max(this.outT, 1.9);
    this.marks.bite(on, _v, m.mem.bore === 1 ? 0 : Math.PI / 2);
    // (she is here: nobody need be told she is coming)
    g.hud.messages.unsay(FOLLOWED);
    g.hud.messages.hush();
    g.cam.shake(0.75);
    g.hitstop(0.05);
    g.sound.cue('queen_bite', _w);
    g.vfx.burst(_w, { n: 26, speed: [4, 12], dir: _v.set(0, 1, 0), cone: 1.1, life: [0.4, 1], size: [0.05, 0.18], color: [0.36, 0.23, 0.14], gravity: 16 });
    g.vfx.burst(_w, { n: 14, speed: [5, 13], dir: _v.set(0, 1, 0), cone: 1.3, life: [0.2, 0.5], size: [0.03, 0.07], color: [6, 3.2, 1], add: true, gravity: 10 });
  }

  update(dt: number): void {
    const foe = this.mob?.body;
    if (foe instanceof QueenFoe) foe.body.lod(foe.head(_v).distanceTo(this.g.gfx.camera.position));
    if (this.over.on && this.mob) {
      this.over.update(dt, this.mob);
      this.glow.pos.copy(this.over.under);
      this.glow.intensity = this.over.on ? 1.2 : 0;
      if (!this.over.on) this.glow.pos.set(0, -9999, 0);
    }
    if (this.rollT >= 0) this.roll(dt);
    // keep what is left of her, in case the drifter comes off the train
    if (this.mob && !this.mob.dead) this.hp = this.mob.hp / this.mob.maxHp;
  }

  /** The ending: three long looks at the mesa with the Queen gone, then the drifter gets it all back. */
  private ending(): void {
    if (this.rollT >= 0) return;
    this.rollT = 0;
    this.rollShot = -1;
  }

  private roll(dt: number): void {
    const g = this.g;
    // not while the sheriff is still talking
    if (this.rollT < ROLL_LEAD && g.rpg.panels.isOpen) return;
    this.rollT += dt;
    let t = this.rollT - ROLL_LEAD;
    if (t < 0) return;
    const ui = document.getElementById('ui');
    let i = 0;
    while (i < ROLL.length && t >= ROLL[i]!.secs) t -= ROLL[i++]!.secs;
    if (i >= ROLL.length || g.state.dead) {
      this.rollT = -1;
      g.cam.director.drop('roll');
      ui?.classList.remove('roll');
      bus.emit('toast', { text: 'The mesa is yours to ride. Bounties, courses and Old Thunder are still out there.', kind: 'quest' });
      return;
    }
    const shot = ROLL[i]!;
    if (i !== this.rollShot) {
      this.rollShot = i;
      ui?.classList.add('roll');
      const mins = Math.max(1, Math.round(g.state.save.playSeconds / 60));
      bus.emit('banner', { title: shot.title, sub: shot.sub.replace('{time}', mins >= 120 ? `${Math.round(mins / 60)} hours` : mins === 1 ? 'A minute' : `${mins} minutes`), now: true });
      if (i === 0) g.sound.cue('quest_complete', undefined, 0.8);
    }
    // a slow crane: the eye drifts along its move for the length of the shot
    const u = t / shot.secs;
    this.rollFrom.set(shot.from[0] + shot.move[0] * u, shot.from[1] + shot.move[1] * u, shot.from[2] + shot.move[2] * u);
    this.rollAt.set(shot.at[0], shot.at[1], shot.at[2]);
    // (a crane laid out by hand: it moves as it was drawn, and eases from one to the next)
    if (this.rollShown !== i) {
      this.rollShown = i;
      this.rollShow = { rank: 'scene', from: this.rollFrom, subject: this.rollAt, fov: shot.fov, fovTall: shot.fov, blend: 1.4, fixed: true };
    }
    g.cam.director.ask('roll', this.rollShow!);
  }
}

/** So long fought, s, and so near before the place where the coach stops, m, and Sato runs for it. */
const DUE = { after: 26, near: 170 } as const;
/** What she has at the most when she takes the coach, of her health; and what the portal leaves her with. */
const TAKES = 0.32;
/** Where the head of the train is when they wake on it, m along the line: past the place where she is first seen; out of the bore; and before the stop at the trestle. */
const AGAIN = { first: 432, second: 100, lift: 60 } as const;
/** How much farther up the line than the drifter she stands while she has the coach, m. */
const BEYOND = 32;
const PORTAL = { left: 0.655, after: 20 } as const;

/** Seconds after the hand-in before the roll (the reward toasts get their moment first). */
const ROLL_LEAD = 2.2;

interface RollShot {
  from: [number, number, number];
  /** How far the eye travels over the shot. */
  move: [number, number, number];
  at: [number, number, number];
  fov: number;
  secs: number;
  title: string;
  sub: string;
}

const ROLL: RollShot[] = [
  // up out of Brasscap's main street at dusk
  { from: [228.5, 253.4, 122], move: [0, 9, 14], at: [229, 255, 70], fov: 50, secs: 6.5, title: 'Brasscap Mesa', sub: 'The line runs free from rim to river' },
  // the trestle she died under, and the river going on about its business
  { from: [262, 38, 300], move: [9, 7, -5], at: [228, 21, 318], fov: 46, secs: 6.5, title: 'The Silver Queen is dead', sub: 'The Brasscap & Sorrow runs on time' },
  // the long wall of the canyon, the Hanging Houses empty on it
  { from: [150, 150, 255], move: [15, 12, -15], at: [104, 140, 290], fov: 52, secs: 7, title: 'Thank you for riding', sub: '{time} on the mesa' },
];
