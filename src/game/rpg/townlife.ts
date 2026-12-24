// A town with hours: the bodies. Unnamed townsfolk come out of one door on
// Main Street, walk to another and go in; named drifters with levels walk or
// ride the roads between places. The choices are in townlife-logic.ts.
// Bodies are built only when needed and put away out of sight: townsfolk
// indoors, drifters past range or beyond the nearest few.

import * as THREE from 'three';
import { bus } from '../../core/events';
import { StreetAlarm } from '../../chars/shelter';
import { forwardSeat } from '../../chars/gait';
import { HumanAnim } from '../../chars/humanAnim';
import { tier } from '../../base/tier';
import { lookFrom, Pace, turn, type Turns } from '../../chars/pace';
import { roomStaff, type ShopWorkers } from '../../chars/shopWorkers';
import { B, type Humanoid } from '../../chars/humanoid';
import { someone, townSettled } from '../../chars/folk/town';
import { handOver } from '../../chars/folk/cast';
import { headed, headOf } from '../../chars/folk/heads';
import { goOn } from '../../chars/folk/late';
import { disposeTree } from '../../render/dispose';
import { lookFor } from '../../chars/looks';
import { STEED, STEEDS, Steed } from '../../chars/steed';
import { castsDynamic } from '../../render/shadows';
import { ROADS } from '../../world/roads';
import type { Game } from '../game';
import { homeTalk, numberOf, voiceOfLook } from '../../story/small-talk';
import { clothes } from '../../story/passengers';
import { ROSTER, type Bought } from '../../story/roster';
import { remarkSecs } from '../../story/voices';
import type { Stage } from '../data/town-stages';
import { PARTS, PLACE_Y, standAt, type Part } from '../data/town-people';
import { during, STAGE_PLACES } from '../data/town-stages';
import { streetLimit } from '../extras/town-talk';
import { inHand } from './in-hand';
import { riderPost } from '../horse-logic';
import type { Tag, Tags } from './tags';
import {
  alongTrip,
  lineFor,
  DOORS,
  doorOpens,
  DRIFTERS,
  drifterShown,
  apart, giveWay, stepAside,
  passDog,
  BERTH,
  lineLength,
  MAIN_STREET,
  mayGoOut,
  pickDoor,
  streetPath,
  TOWNSFOLK,
  TOWNSFOLK_LOOKS,
  passBy,
  passesAt,
  turnToward,
  WALK,
  type DrifterDef,
  type P,
} from './townlife-logic';

/** Main Street's middle, and how near the drifter must be for anyone to be out in it. */
const TOWN = { x: 228, z: 88, y: 250, r: 120 };
/** A drifter on the road stops for the drifter this close, and for a fight this close. */
const PASS_STOP = 1.6;
/** In a cut nobody's way comes this near the drifter or the lens: they would fill the picture, or walk through an elbow. */
const CLEAR_OF_LENS = 6.5;
/** The Halt and Boot Hill have people about while the drifter is this near, and they stay down this long after a fight. */
const AWAY = { r: 90, high: 30, down: 5, fight: 60 };
const FIGHT_NEAR = 40;
/** Seconds between two strokes of the clip `work` (chars/humanAnim.ts). */
const HAMMER = 1.1;
const WALKS: Record<string, HumanAnim['walk']> = {
  townsman_a: 'old', townswoman_a: 'brisk', townsman_b: 'heavy', miner: 'tired',
};

/** So near, somebody the train brought home has a word for the drifter. */
const MEETS = 4.6;
/** So near, the head that is theirs is sent for (it shows from 3.6 m). */
const KNOWN = 16;
const OWN_WORK = new Set(['Samuel Reddick', 'Wen Li']);
/** Those the train brought home who have no place of their own (data/town-people.ts): they are who walks the street. */
export const WALK_HOME: readonly string[] = (() => {
  const placed = new Set(PARTS.map((p) => p.who));
  // (Sam and Wen are met where their own work is: data/npcs.ts)
  return ROSTER.filter((r) => !r.dead && !placed.has(r.name) && homeTalk(r.name) && !OWN_WORK.has(r.name)).map((r) => r.name);
})();
/** Whose turn it is to walk the street: those the drifter has not heard yet, one after another; then each keeps their walk. */
export class Home {
  private readonly line: string[];
  constructor(names: readonly string[]) {
    this.line = [...names];
  }
  /** Who comes out of the door where `was` went in. */
  next(was: string | undefined, met: boolean): string | undefined {
    if (!this.line.length) return was;
    if (was && !met) this.line.push(was);
    return this.line.shift();
  }
}
const boughtBy = (name: string | undefined): Bought | undefined => (name ? ROSTER.find((r) => r.name === name) : undefined);

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const rand = () => Math.random();

export interface Folk extends Turns {
  look: string;
  seed: number;
  human: Humanoid | null;
  anim: HumanAnim | null;
  out: boolean;
  /** Seconds indoors before they come out again. */
  wait: number;
  door: number;
  path: P[];
  leg: number;
  pace: number;
  pos: THREE.Vector3;
  yaw: number;
  groundY: number;
  groundT: number;
  /** Their own head was sent for. */
  faced?: boolean;
  /** Seconds stood behind the drifter. */
  held?: number;
  paced?: Pace;
  /** One with a place in the street (data/town-people.ts), and whether they are at it or on their way to or from a door. */
  part?: Part;
  there?: boolean;
  /** The day's run was open, or a foe of it alive, when the drifter was last by: they come once the drifter has been away. */
  kept?: boolean;
  /** They went in from something, and come out by the door again; and are on their way back to their place. */
  fled?: boolean;
  back?: boolean;
  /** Seconds into what they do; until when they wave, and when they may again. */
  t: number;
  waving: number;
  /** They have said their line to the drifter. */
  met?: boolean;
  /** Home (stage 4): whoever walks the street is one of those the train brought, by their name in the book. */
  who?: string;
  load?: THREE.Object3D;
}

export interface Drifter extends Turns {
  def: DrifterDef;
  line: P[];
  L: number;
  /** Metres into the out-and-back trip. */
  s: number;
  human: Humanoid | null;
  anim: HumanAnim | null;
  steed: Steed | null;
  root: THREE.Object3D | null;
  tag: Tag;
  pos: THREE.Vector3;
  yaw: number;
  dist: number;
  shown: boolean;
  groundT: number;
  barkCd: number;
  barkLeft: number;
  /** Metres off the road's line (stepping round the drifter). */
  off: number;
  paced?: Pace;
}

export class TownLife {
  private readonly alarm = new StreetAlarm();
  private workers?: ShopWorkers;
  readonly folk: Folk[] = [];
  readonly drifters: Drifter[] = [];
  /** Doors whose way to the street is clear (checked once the world is solid). */
  private doors: number[] | null = null;
  private doorsFor: Stage = 1;
  private showT = 0;
  private readonly speaker: Tag;
  private speaking?: Folk;
  private until = 0;

  constructor(
    private readonly game: Game,
    tags: Tags,
  ) {
    bus.on('sfx', ({name,pos}) => {
      if (name !== 'enemy_shot' && name !== 'explosion' && !name.startsWith('shot_')) return;
      const at = pos ?? game.player.pos;
      if (Math.abs(at.y-TOWN.y)<25 && Math.hypot(at.x-TOWN.x, at.z-TOWN.z)<65) this.alarm.shot(at);
    });
    this.speaker = tags.add(new THREE.Vector3(), 2.18, 'Main Street');
    for (let i = 0; i < TOWNSFOLK; i++) {
      this.folk.push({
        look: TOWNSFOLK_LOOKS[i % TOWNSFOLK_LOOKS.length]!,
        seed: 401 + i * 23,
        human: null,
        anim: null,
        out: false,
        wait: 1 + i * 2.2,
        door: i % DOORS.length,
        path: [],
        leg: 1,
        pace: WALK * (0.85 + ((i * 37) % 10) / 30),
        pos: new THREE.Vector3(),
        yaw: 0,
        groundY: TOWN.y,
        groundT: 0,
        t: 0,
        waving: 0,
      });
    }
    PARTS.forEach((part, i) =>
      this.folk.push({
        look: part.look, seed: 1201 + i * 37, human: null, anim: null, out: false, wait: 0, door: 0, path: [], leg: 0,
        pace: WALK * (0.95 + 0.03 * (i % 5)), pos: new THREE.Vector3(part.at.x, TOWN.y, part.at.z), yaw: part.yaw ?? 0, groundY: TOWN.y, groundT: 0, part, t: 0, waving: -9 - i,
      }),
    );
    for (const def of DRIFTERS) {
      const line = lineFor(def, ROADS);
      const L = lineLength(line);
      const pos = new THREE.Vector3();
      const at = alongTrip(line, L, def.phase * 2 * L);
      pos.set(at.x, game.terrain.heightAt(at.x, at.z), at.z);
      const tag = tags.add(pos, def.ride ? 2.95 : 2.35, def.name, `Lv ${def.level} · ${def.role}`);
      tag.dist = Infinity;
      this.drifters.push({ def, line, L, s: def.phase * 2 * L, human: null, anim: null, steed: null, root: null, tag, pos, yaw: at.yaw, dist: Infinity, shown: false, groundT: 0, barkCd: 8 + Math.random() * 20, barkLeft: 0, off: 0 });
    }
  }

  /** Put a line over a drifter's head for a few seconds. */
  /** A stretch of street to be kept empty, while it is: where one at a spot goes to be out of it, or null (duels). */
  clear: ((p: P) => P | null) | null = null;

  sayFor(d: Drifter, text: string): void {
    d.tag.bark = text;
    d.barkLeft = this.remark(numberOf(voiceOfLook(d.def.look), text), d.pos, 4);
    d.barkCd = 25 + rand() * 25;
  }

  sayInStreet(f: Folk, text: string, name = 'Main Street', id = numberOf(voiceOfLook(f.look), text)): void {
    if (!f.out) return;
    this.speaker.call(name);
    this.speaking = f;
    this.speaker.pos = f.pos;
    this.speaker.bark = text;
    this.until = this.game.time + this.remark(id, f.pos, 4.5);
  }

  /** Heard as well, if the words have a number and are recorded. How long they stay up. */
  private remark(id: string | null, pos: THREE.Vector3, least: number): number {
    if (id) bus.emit('remark', { id, pos: { x: pos.x, y: pos.y + 1.6, z: pos.z } });
    return remarkSecs(id, least);
  }

  /** Townsfolk walking the street now, from door to door. */
  get outCount(): number {
    let n = 0;
    for (const f of this.folk) if (f.out && !f.part) n++;
    return n;
  }

  update(dt: number): void {
    const g = this.game;
    const p = g.player.pos;
    lookFrom(g.gfx.camera);
    const fighting = (g.mobs?.inCombat ?? 0) > 0;
    const inTown = this.watched || Math.abs(p.y - TOWN.y) < 30 && Math.hypot(p.x - TOWN.x, p.z - TOWN.z) < TOWN.r;
    this.alarm.tick(dt, fighting && inTown ? p : undefined);
    const alarm = inTown && this.alarm.remaining ? this.alarm : undefined;
    this.workers ??= roomStaff();
    this.workers?.update(g.gfx.scene, p, dt, !!alarm, alarm, g.world?.dresser.hinges, (w) => g.world.dresser.now(w), (at) => g.rpg?.gaze?.(at) ?? null);
    this.frame++;
    this.updateFolk(dt, inTown, !!alarm);
    this.updateAway(dt, fighting);
    if (this.speaking) {
      if (g.time >= this.until || !this.speaking.out || fighting || alarm) {
        this.speaking = undefined;
        this.speaker.dist = Infinity;
        this.speaker.bark = '';
      } else this.speaker.dist = p.distanceTo(this.speaking.pos);
    }
    this.updateDrifters(dt, fighting);
  }

  // ------------------------------------------------------------------ townsfolk

  /** A scene looks at the street while the drifter is somewhere else (story/sets/count.ts). */
  watched = false;
  private ducks = 0;
  private frame = 0;
  /** Those with a place at the Halt or on Boot Hill: no doors there, so from a fight they get down where they are. A scene there brings its own people. */
  private updateAway(dt: number, fighting: boolean): void {
    const g = this.game;
    const p = g.player.pos;
    const scene = g.story?.director.scene;
    // (a wyrm that comes up a quarter of a mile off sends nobody at a grave to the ground)
    const near = fighting && g.mobs.list.some((m) => m.aggro && !m.dead && m.wpos.distanceToSquared(p) < AWAY.fight * AWAY.fight);
    this.ducks = near ? AWAY.down : Math.max(0, this.ducks - dt);
    let built = false;
    for (const f of this.folk) {
      const place = f.part?.place;
      if (!place || place === 'street') continue;
      const at = STAGE_PLACES[place];
      const here = Math.abs(p.y - (f.part!.y ?? PLACE_Y[place])) < AWAY.high && Math.hypot(p.x - at.x, p.z - at.z) < AWAY.r;
      if (!here || (scene && !scene.free) || !during({ ...f.part!, place }, g.world.dresser.stages[place])) {
        if (f.out) this.goIn(f);
        if (!here) f.kept = false;
        continue;
      }
      if (f.part!.daily && !f.out) {
        f.kept ||= g.rpg.daily.open(f.part!.daily) || this.foeBy(f.part!);
        if (f.kept) continue;
      }
      if (!f.out) {
        if (!townSettled() || (built && !f.human)) continue;
        built ||= !f.human;
        this.takePlace(f);
      } else if (this.ducks > 0) {
        const a = f.anim!;
        if (!a.isPlaying('cower')) a.play('cower');
        a.speed = 0;
        a.update(dt);
      } else {
        if (f.anim!.isPlaying('cower')) {
          f.anim!.stop('cower');
          if (f.part!.act) f.anim!.play(f.part!.act);
        }
        const t = this.turnOf(f, dt);
        if (t >= 0) this.atPlace(f, t);
      }
    }
  }

  /** Is one of the day's run left alive near where they would stand? */
  private foeBy(part: Part): boolean {
    return this.game.mobs.list.some((m) => !m.dead && m.camp.startsWith(`${part.daily}.`) && Math.hypot(m.wpos.x - part.at.x, m.wpos.y - part.y!, m.wpos.z - part.at.z) < FIGHT_NEAR);
  }

  /** The seconds one who is out thinks and moves for in this frame, under 0 when it is not their turn (chars/pace.ts). */
  private turnOf(f: Folk, dt: number, now = false): number {
    const p = this.watched ? this.game.gfx.camera.position : this.game.player.pos;
    return turn(f, dt, Math.hypot(p.x - f.pos.x, p.z - f.pos.z), f.seed, f.human!.root, f.pos, now);
  }

  /** The doors a body can walk out of: ground under the step and a clear line to the lane. */
  private openDoors(): number[] {
    // (a street that has come to another stage has other doors to come out of)
    if (!this.doors || this.doorsFor !== this.stage) {
      this.doorsFor = this.stage;
      this.doors = this.clearDoors();
    }
    return this.doors;
  }
  private get stage(): Stage {
    return this.game.world?.dresser.stages.street ?? 1;
  }
  private clearDoors(): number[] {
    const ph = this.game.physics;
    const ok: number[] = [];
    DOORS.forEach((d, i) => {
      if (!doorOpens(d, this.stage)) return;
      const gy = ph.groundY(d.x, TOWN.y + 3, d.z, 6);
      if (!(gy > -Infinity)) return;
      const lane = d.x < 228 ? MAIN_STREET.laneW : MAIN_STREET.laneE;
      _a.set(d.x, gy + 0.9, d.z);
      _b.set(lane, gy + 0.9, d.z);
      if (ph.lineOfSight(_a, _b)) ok.push(i);
    });
    return ok;
  }

  private updateFolk(gone: number, inTown: boolean, fight: boolean): void {
    const g = this.game;
    if (!inTown) {
      // nobody about while the drifter is away: everyone indoors, bodies hidden
      for (const f of this.folk) {
        if (f.out && (f.part?.place ?? 'street') === 'street') this.goIn(f);
      }
      return;
    }
    const doors = this.openDoors();
    if (doors.length < 2) return;
    const p = g.player.pos;
    const stage = this.stage;
    const limit = Math.min(tier.walkers, streetLimit(g.train, stage));
    const abroad = this.folk.filter((f) => f.out).map((f) => f.pos);
    let built = false;
    for (const f of this.folk) {
      let dt = gone;
      if (f.part) {
        if ((f.part.place ?? 'street') !== 'street') continue;
        if (stage < f.part.from || stage > f.part.to) {
          if (f.out) this.goIn(f);
          f.fled = false;
          continue;
        }
        if (!f.out) {
          // (one body a frame: a street full of them at once is a frame that is felt)
          if (fight || this.clear || !townSettled() || (built && !f.human)) continue;
          built ||= !f.human;
          if (!f.fled) this.takePlace(f);
          else if ((f.wait -= gone) <= 0) this.goOut(f, doors);
          continue;
        }
        dt = this.turnOf(f, gone, fight || !!this.clear);
        if (dt < 0) continue;
        if (f.there && !fight && !this.clear?.(f.pos)) {
          this.atPlace(f, dt);
          continue;
        }
      } else if (f.out) dt = this.turnOf(f, gone, fight || !!this.clear);
      if (dt < 0) continue;
      if (!f.out) {
        // Keep returns staggered even if the last shot came long after the first.
        if (fight) f.wait = .24 * ((f.seed-401) % 13);
        else f.wait -= dt;
        if (f.wait <= 0 && townSettled() && !this.clear && this.outCount < limit && mayGoOut(this.outCount, fight)) {
          this.goOut(f, doors);
          if (!f.part && this.inPicture(f)) this.goIn(f);
        }
        continue;
      }
      // Pick the nearest door once. Replanning on every tick used to
      // strand a fleeing walker on the first corner for the entire fight.
      if (fight && !f.anim!.shelter) {
        this.headIn(f,doors);
        f.anim!.shelter = this.alarm;
      }
      // (a duel: whoever is in its way goes in at the nearest door on their own side, and nobody walks into it)
      const inWay = !!this.clear?.(f.pos);
      if (inWay && !this.leaving.has(f)) {
        this.leaving.add(f);
        const side = f.pos.x < 228;
        this.headIn(f, doors.filter((i) => DOORS[i]!.x < 228 === side));
      } else if (!this.clear) this.leaving.delete(f);
      const pace = f.anim!.shelter?.pace(f.anim!.seed) ?? (inWay ? Math.max(1.9, f.pace) : f.pace);
      const tgt = f.path[f.leg]!;
      const dx = tgt.x - f.pos.x;
      const dz = tgt.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      // give way to the drifter: walk round him, never up to him (waiting only when right on him);
      // in a talk, round him and whoever he is talking to, never between them
      const px = p.x - f.pos.x;
      const pz = p.z - f.pos.z;
      const dog = g.dog?.body.root.visible ? g.dog : null;
      const talk = g.rpg.talkPartner ?? (dog?.petting ? dog : null);
      let ox = px;
      let oz = pz;
      let room: number = BERTH.room;
      if (talk) {
        ox = (p.x + talk.pos.x) / 2 - f.pos.x;
        oz = (p.z + talk.pos.z) / 2 - f.pos.z;
        room = BERTH.room + Math.hypot(talk.pos.x - p.x, talk.pos.z - p.z) / 2 + 0.6;
      }
      let way = d > 1e-4 && Math.abs(p.y - f.pos.y) < 3 ? giveWay(dx / d, dz / d, ox, oz, room) : { x: dx / (d || 1), z: dz / (d || 1), wait: false };
      // (one after the other, so that two who came together do not go on as one)
      if (way.wait) {
        f.held = (f.held ?? 0) + dt;
        if (!talk && f.held > 1.2 + (f.seed % 5) * 0.7) way = stepAside(dx / d, dz / d, px, pz);
      } else if (Math.hypot(px, pz) > BERTH.room) f.held = 0;
      if (dog && !talk && Math.abs(dog.pos.y - f.pos.y) < 1.5) way = passDog(way, f.pos, dog.pos);
      const step = way.wait || (!inWay && this.clear?.({ x: f.pos.x + way.x * 0.6, z: f.pos.z + way.z * 0.6 })) ? 0 : pace * dt;
      if (d <= step) {
        f.pos.x = tgt.x;
        f.pos.z = tgt.z;
        f.leg++;
        if (f.leg >= f.path.length) {
          if (f.back) this.takePlace(f, true);
          else this.goIn(f);
          continue;
        }
      } else if (step > 0) {
        f.pos.x += way.x * step;
        f.pos.z += way.z * step;
      }
      const sidle = apart(abroad, abroad.indexOf(f.pos), dt);
      f.pos.x += sidle.x;
      f.pos.z += sidle.z;
      const sidles = Math.hypot(sidle.x, sidle.z) / Math.max(dt, 1e-4);
      if (pace) f.yaw = turnToward(f.yaw, Math.atan2(way.x, way.z), 7, dt);
      f.groundT -= dt;
      if (f.groundT <= 0) {
        f.groundT = 0.25;
        const gy = g.physics.groundY(f.pos.x, f.groundY + 1.6, f.pos.z, 4);
        if (gy > -Infinity) f.groundY = gy;
      }
      f.pos.y += (f.groundY - f.pos.y) * Math.min(1, dt * 10);
      const h = f.human!;
      const a = f.anim!;
      a.speed = step > 0 ? pace : sidles > 0.15 ? sidles : 0;
      a.moveAngle = step > 0 || sidles <= 0.15 ? 0 : Math.atan2(sidle.x, sidle.z) - f.yaw;
      const dist = Math.hypot(px, pz);
      if (f.who && dist < MEETS && Math.abs(p.y - f.pos.y) < 3 && !fight) this.meets(f, f.who);
      // far ones, and those out of the picture, are posed at a share of the frames
      const paced = (f.paced ??= new Pace(f.seed));
      const t = paced.step(dt, dist, f.pos, h.root, !!a.shelter);
      if (t < 0 && !paced.seen) continue;
      h.root.position.copy(f.pos);
      h.root.rotation.y = f.yaw;
      if (t >= 0) a.update(t);
    }
  }

  /** A body for one who has none yet. */
  private readonly home = new Home(WALK_HOME);
  private clothe(f: Folk): void {
    const g = this.game;
    // (out of a door comes the next of them, until the drifter has had a line from every one: twelve walk, more came home)
    const next = !f.part && this.stage === 4 ? this.home.next(f.who, !!f.met) : undefined;
    if (next && next !== f.who) {
      const { human } = f;
      f.who = next;
      f.met = f.faced = false;
      f.human = f.anim = null;
      if (human) disposeTree(human.root, [human.material]);
    }
    if (!f.human) {
      const { part } = f;
      const bought = boughtBy(part?.who ?? f.who);
      const own = bought ? clothes(bought) : lookFor(f.look);
      const wears = bought || part?.wears === undefined ? {} : own.female ? { coatCol: part.wears } : { shirt: part.wears };
      // (a child: a big head for the body, no whiskers, and nobody's working hat)
      const small = part?.child ? { height: part.child, bulk: 0.92, beard: false, moustache: false, hat: 'none' as const } : {};
      const h = someone(part ? { ...own, ...wears, ...small, lean: true } : own, bought?.lamp ?? f.seed, { vary: !part?.child && !bought });
      f.human = h;
      f.anim = new HumanAnim(h);
      f.anim.seed = f.seed * 0.37;
      f.anim.loose = 1;
      f.anim.walk = part ? 'regular' : WALKS[f.look] ?? 'regular';
      if (part?.load) h.root.add((f.load = inHand(part.load, g.world.dresser.propMat)));
      if (part?.act === 'fiddle') {
        h.root.add(inHand('fiddle', g.world.dresser.propMat));
        h.sockets.handR.add(inHand('bow', g.world.dresser.propMat));
      }
      castsDynamic(h.root);
      g.gfx.scene.add(h.root);
    }
    f.human.root.visible = true;
    f.out = true;
  }

  /** At their place, or (`from` a door) come to it: what they are in the middle of. */
  private takePlace(f: Folk, from = false): void {
    const part = f.part!;
    this.clothe(f);
    f.there = true;
    f.fled = f.back = false;
    // (whoever goes to and fro takes it up where the way begins)
    if (from && part.way) f.t = -(part.phase ?? 0);
    const s = standAt(part, f.t);
    if (!from) f.pos.set(s.x, f.groundY, s.z);
    this.stoodOn(f, true);
    f.yaw = from ? f.yaw : s.yaw;
    // (now, and not at their first step: in a fight they get down where they are and take none)
    f.human!.root.position.copy(f.pos);
    f.human!.root.rotation.y = f.yaw;
    const a = f.anim!;
    const does = part.dance ? 'dance' : part.act;
    if (does && !a.isPlaying(does)) a.play(does, { fadeIn: from ? undefined : 0 });
  }

  private stoodOn(f: Folk, now: boolean): void {
    const g = this.game;
    if (f.part?.up) f.groundY = g.terrain.heightAt(f.pos.x, f.pos.z) + f.part.up;
    else {
      const land = g.terrain.heightAt(f.pos.x, f.pos.z);
      // (the first look is from over whatever they may stand on: a boardwalk, the platform)
      const from = !now ? f.groundY + 1.6 : (f.part?.place === 'hill' ? land : f.part?.y ?? PLACE_Y[f.part?.place ?? 'street']) + (f.part?.y ? 1 : 3);
      const gy = g.physics.groundY(f.pos.x, from, f.pos.z, now ? 8 : 4);
      f.groundY = gy > -Infinity ? gy : land;
    }
    if (now) f.pos.y = f.groundY;
  }

  /** Where they are a moment later: along their way, round their partner, or where they stand, a step aside for the drifter. */
  private atPlace(f: Folk, dt: number): void {
    const g = this.game;
    const part = f.part!;
    const a = f.anim!;
    const p = g.player.pos;
    const level = Math.abs(p.y - f.pos.y) < 2;
    // whoever has a way to go waits for one who is in it
    const next = standAt(part, f.t + 0.5);
    const blocked = !!part.way && level && Math.hypot(p.x - next.x, p.z - next.z) < 0.95;
    if (!blocked) f.t += dt;
    const s = standAt(part, f.t);
    let [x, z] = [s.x, s.z];
    let near = Math.hypot(x - p.x, z - p.z);
    if (level && near < BERTH.stop && !blocked) {
      const k = (BERTH.stop - near) / (near || 1);
      x += near ? (x - p.x) * k : BERTH.stop;
      z += (z - p.z) * k;
    }
    const ease = 1 - Math.exp(-dt * 9);
    f.pos.x += (x - f.pos.x) * ease;
    f.pos.z += (z - f.pos.z) * ease;
    near = Math.hypot(f.pos.x - p.x, f.pos.z - p.z);
    // a hand up to the drifter, now and then
    const greets = part.waves && level && near < 11 && !g.rpg.talkPartner;
    if (greets && g.time > f.waving + 24) {
      f.waving = g.time;
      a.play('wave');
    }
    // somebody who came up on that train, and knows who is passing: once, and not two at a time
    if (level && near < MEETS) this.meets(f, part.who);
    const waving = part.waves && g.time - f.waving < 3 && g.time >= f.waving;
    if (part.waves && !waving) a.stop('wave');
    f.yaw = turnToward(f.yaw, waving ? Math.atan2(p.x - f.pos.x, p.z - f.pos.z) : s.yaw, part.dance ? 12 : 5, dt);
    f.groundT -= dt;
    if (f.groundT <= 0) {
      f.groundT = 0.25;
      this.stoodOn(f, false);
    }
    f.pos.y += (f.groundY - f.pos.y) * Math.min(1, dt * 10);
    if (f.load && f.load.visible !== s.full) {
      f.load.visible = s.full;
      const how = part.load === 'board' ? 'shoulder' : 'carry';
      if (s.full) a.play(how);
      else a.stop(how);
    } else if (f.load && s.full && !a.isPlaying(part.load === 'board' ? 'shoulder' : 'carry')) a.play(part.load === 'board' ? 'shoulder' : 'carry');
    a.speed = blocked ? 0 : s.speed;
    a.moveAngle = s.slant;
    const root = f.human!.root;
    root.position.copy(f.pos);
    root.rotation.y = f.yaw;
    // (a hammer is heard, on the beat of the clip that swings it)
    if (part.act === 'work' && near < 28 && level && Math.floor(f.t / HAMMER) !== Math.floor((f.t - dt) / HAMMER) && Math.sin(f.t * 0.7) > -0.3) g.sound.cue('impact_wood', f.pos, 0.3);
    // (on a phone they have had their turn already, and out of the picture nobody is posed)
    if (tier.midRate && f.sees === false) return;
    const every = tier.midRate || near < 30 ? 1 : near < 60 ? 2 : 4;
    if ((this.frame + f.seed) % every === 0) a.update(dt * every);
    if (near < KNOWN && !f.faced && !this.facing && part.who) this.ownHead(f, part.who);
    f.human!.update?.(dt, g.gfx.camera, null);
  }
  /** One the train brought home has the drifter in front of them: their line, once, and not two at a time. */
  private meets(f: Folk, who: string | undefined): void {
    const g = this.game;
    if (!who || f.met || this.speaking || g.rpg.talkPartner || g.story?.director.scene) return;
    f.met = true;
    const own = homeTalk(who);
    this.sayInStreet(f, own?.text ?? boughtBy(who)!.line, who, own?.id ?? null);
  }
  private facing = false;

  /** Somebody who was read out at the Halt has here the face they had there. One at a time, and only once they are come near to. */
  private ownHead(f: Folk, who: string): void {
    f.faced = true;
    const bought = boughtBy(who);
    if (!bought || !headOf(who) || f.load || f.part?.act === 'fiddle') return;
    const { gfx } = this.game;
    this.facing = true;
    void headed(who, clothes(bought), bought.lamp, {}, gfx.tier.name).then((h) => {
      this.facing = false;
      const [old, was] = [f.human, f.anim];
      if (!h) return;
      if (!old?.root.parent || !was) return h.dispose();
      h.root.position.copy(old.root.position);
      h.root.rotation.copy(old.root.rotation);
      h.root.visible = old.root.visible;
      gfx.scene.add(h.root);
      handOver(old, h);
      f.human = h;
      const now = (f.anim = new HumanAnim(h));
      now.seed = was.seed;
      now.loose = was.loose;
      now.walk = was.walk;
      goOn(was, now);
      const does = f.part?.dance ? 'dance' : f.part?.act;
      if (does && f.there && !now.isPlaying(does)) now.play(does, { fadeIn: 0 });
      disposeTree(old.root, [old.material]);
    });
  }

  private goOut(f: Folk, doors: number[]): void {
    const g = this.game;
    const from = doors.includes(f.door) ? f.door : doors[Math.floor(rand() * doors.length)]!;
    const k = pickDoor(
      doors.map((i) => DOORS[i]!),
      doors.indexOf(from),
      rand,
    );
    const to = doors[k]!;
    f.path = streetPath(DOORS[from]!, f.part ? { ...standAt(f.part, -(f.part.phase ?? 0)), yaw: 0 } : DOORS[to]!);
    f.leg = 1;
    f.there = false;
    f.back = !!f.part;
    f.door = f.part ? from : to;
    const d = DOORS[from]!;
    const gy = g.physics.groundY(d.x, TOWN.y + 3, d.z, 6);
    f.groundY = gy > -Infinity ? gy : g.terrain.heightAt(d.x, d.z);
    f.pos.set(d.x, f.groundY, d.z);
    f.yaw = d.yaw;
    this.clothe(f);
    // held for debt, nobody lingers and nobody looks up
    const a = f.anim!;
    const pace = WALK * (0.85 + ((((f.seed - 401) / 23) * 37) % 10) / 30);
    if (!f.part) f.pace = this.stage === 1 ? Math.max(pace, 1.75) : pace;
    if (!f.part && this.stage === 1) {
      a.walk = 'brisk';
      if (!a.isPlaying('hurry')) a.play('hurry');
    } else if (!f.part) {
      a.walk = WALKS[f.look] ?? 'regular';
      a.stop('hurry');
    }
  }

  /** Where a scene has its lens and the drifter: while it is on, whoever has no way round them stays in. */
  keepOff: readonly P[] = [];
  private inPicture(f: Folk): boolean {
    return this.keepOff.some((p) => passesAt(f.pos, f.path, f.leg, p) < CLEAR_OF_LENS);
  }

  /** The street as it is at any hour, for whoever comes on it by a cut: people already on their way, some of it walked. */
  peopled(n: number): void {
    if (!townSettled()) return;
    const doors = this.openDoors();
    if (doors.length < 2) return;
    const most = Math.min(n, tier.walkers, streetLimit(this.game.train, this.stage));
    for (const f of this.folk) {
      if (f.out || f.part) continue;
      if (this.outCount >= most) return;
      // (another way is taken when this one goes through the front of the picture)
      for (let k = 0; k < 8; k++) {
        this.goOut(f, doors);
        let left = lineLength(f.path) * (0.15 + 0.55 * rand());
        while (f.leg < f.path.length) {
          const to = f.path[f.leg]!;
          const d = Math.hypot(to.x - f.pos.x, to.z - f.pos.z);
          const k = Math.min(1, left / (d || 1));
          f.yaw = Math.atan2(to.x - f.pos.x, to.z - f.pos.z);
          f.pos.x += (to.x - f.pos.x) * k;
          f.pos.z += (to.z - f.pos.z) * k;
          left -= d;
          if (k < 1) break;
          f.leg++;
        }
        if (!this.inPicture(f)) break;
      }
      if (this.inPicture(f)) {
        this.goIn(f);
        continue;
      }
      f.groundY = f.pos.y = this.game.terrain.heightAt(f.pos.x, f.pos.z);
      f.groundT = 0;
    }
  }

  /** Turn a walker for the nearest door from where they are. */
  private readonly leaving = new Set<Folk>();
  private headIn(f: Folk, doors: number[]): void {
    if (!doors.length) return;
    if (f.part) f.fled = true;
    f.back = false;
    if (f.there) {
      // whatever is in their hands stays where it is dropped, and they run
      f.there = false;
      f.anim!.stopAll();
      if (f.load) f.load.visible = false;
    }
    let best = doors[0]!;
    let bd = Infinity;
    for (const i of doors) {
      const d = Math.hypot(DOORS[i]!.x - f.pos.x, DOORS[i]!.z - f.pos.z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    const door = DOORS[best]!;
    const lane = f.pos.x < 228 ? MAIN_STREET.laneW : MAIN_STREET.laneE;
    f.path = [{ x: f.pos.x, z: f.pos.z }, { x: lane, z: f.pos.z }, { x: lane, z: door.z }, { x: door.x, z: door.z }];
    f.leg = 1;
    f.door = best;
  }

  private goIn(f: Folk): void {
    f.out = false;
    f.there = false;
    f.wait = f.anim?.shelter ? 0 : 8 + rand() * 22;
    if (f.anim) f.anim.shelter = undefined;
    if (f.human) f.human.root.visible = false;
  }

  // ------------------------------------------------------------------ drifters

  private updateDrifters(gone: number, fighting: boolean): void {
    const g = this.game;
    const p = g.player.pos;
    for (const d of this.drifters) {
      d.dist = Math.abs(p.y - d.pos.y) > 40 ? Infinity : Math.hypot(p.x - d.pos.x, p.z - d.pos.z);
    }
    this.showT -= gone;
    if (this.showT <= 0) {
      this.showT = 0.5;
      const on = drifterShown(this.drifters.map((d) => d.dist));
      this.drifters.forEach((d, i) => this.show(d, on[i]!));
    }
    for (const d of this.drifters) {
      const dt = turn(d, gone, d.dist, d.def.level, d.root, d.pos, !!this.clear);
      if (dt < 0) continue;
      // they step round the drifter in their way and stop only when right on them, or while a fight is near;
      // otherwise they keep going, seen or not
      const hold = d.dist < PASS_STOP || (fighting && d.dist < FIGHT_NEAR);
      // (nor into a duel; one already in the way of it goes on, well to the side)
      const inWay = this.clear?.(d.pos);
      const v = hold || (this.clear && !inWay && this.clear(alongTrip(d.line, d.L, d.s + 2))) ? 0 : d.def.speed;
      d.s += v * dt;
      const at = alongTrip(d.line, d.L, d.s);
      const fx = Math.sin(at.yaw);
      const fz = Math.cos(at.yaw);
      const rx = p.x - at.x;
      const rz = p.z - at.z;
      const want = Math.abs(p.y - d.pos.y) < 3 ? passBy(rx * fx + rz * fz, rx * fz - rz * fx, d.off) : 0;
      const out = this.clear?.(at);
      d.off += ((out ? (out.x - at.x) * fz - (out.z - at.z) * fx : want) - d.off) * Math.min(1, dt * 2.5);
      d.pos.x = at.x + fz * d.off;
      d.pos.z = at.z - fx * d.off;
      const face = d.dist < PASS_STOP + 1 ? Math.atan2(p.x - d.pos.x, p.z - d.pos.z) : at.yaw;
      const yaw0 = d.yaw;
      d.yaw = turnToward(d.yaw, face, d.def.ride ? 2.2 : 5, dt);
      // a word to whoever passes
      d.barkCd -= dt;
      if (d.barkLeft > 0) {
        d.barkLeft -= dt;
        if (d.barkLeft <= 0) d.tag.bark = '';
      }
      if (!d.shown) {
        d.pos.y = g.terrain.heightAt(d.pos.x, d.pos.z);
        d.tag.dist = Infinity;
        continue;
      }
      d.groundT -= dt;
      if (d.groundT <= 0) {
        d.groundT = 0.3;
        const ty = g.terrain.heightAt(d.pos.x, d.pos.z);
        const gy = g.physics.groundY(d.pos.x, ty + 3, d.pos.z, 8);
        d.pos.y = gy > -Infinity ? gy : ty;
      }
      d.tag.dist = d.dist;
      const root = d.root!;
      const paced = (d.paced ??= new Pace(d.def.level));
      const step = paced.step(dt, d.dist, d.pos, root);
      if (step < 0 && !paced.seen) continue;
      root.position.copy(d.pos);
      root.rotation.y = d.yaw;
      if (step < 0) continue;
      const a = d.anim!;
      if (d.steed) {
        const horse = d.steed;
        horse.speed = v;
        horse.turn = THREE.MathUtils.clamp((d.yaw - yaw0) / Math.max(dt, 1e-4), -1.5, 1.5);
        horse.update(step);
        a.seated = 1;
        a.reins = 1;
        a.reinGive = horse.reinGive;
        a.post = riderPost(horse.speed, (horse.stride - 0.22) * Math.PI * 2);
        a.forward = forwardSeat(horse.speed);
        a.update(step);
        horse.reinTo(d.human!.rig.bones[B.handL]!, d.human!.root, a.reinHold);
      } else {
        a.speed = v;
        a.moveAngle = 0;
        a.update(step);
      }
    }
  }

  private show(d: Drifter, on: boolean): void {
    // (nobody is built before the wardrobe is in, or has failed)
    if (on === d.shown || (on && !d.root && !townSettled())) return;
    d.shown = on;
    if (on && !d.root) this.build(d);
    if (d.root) d.root.visible = on;
    if (!on) {
      d.tag.dist = Infinity;
      d.tag.bark = '';
    }
  }

  private build(d: Drifter): void {
    const g = this.game;
    const seed = 900 + d.def.level * 31;
    const h = someone(lookFor(d.def.look), seed);
    const a = new HumanAnim(h);
    a.seed = seed * 0.11;
    a.loose = 1;
    d.human = h;
    d.anim = a;
    if (d.def.ride) {
      const coats = ['horse_bay', 'horse_black', 'horse_grey', 'horse_palomino'];
      const horse = new Steed(STEEDS[coats[d.def.level % coats.length]!]!, seed);
      horse.seat!.add(h.root);
      // the hips on the saddle, as a mounted gunhand sits
      h.root.position.set(0, -STEED.seatDrop, 0);
      a.play('ride');
      a.grounded = true;
      a.seated = 1;
      a.stirrup = new THREE.Vector3(...STEED.ankle);
      d.steed = horse;
      d.root = horse.root;
    } else {
      d.root = h.root;
    }
    castsDynamic(d.root);
    g.gfx.scene.add(d.root);
  }
}
