// The people of the mesa in the world: one skinned humanoid per NpcDef,
// built when the player first comes within BUILD_RANGE and hidden beyond
// HIDE_RANGE. They idle, turn to face you, talk while you talk to them and
// now and then say something to nobody in particular.

import * as THREE from 'three';
import { isAsleep, lookFrom, Pace, turn, type Turns } from '../../chars/pace';
import { bodyOf, newBody } from '../../chars/folk/cast';
import { HumanAnim } from '../../chars/humanAnim';
import { occupation, workLabel } from '../../chars/townWork';
import { trades } from '../../chars/handWork';
import { buildHumanoid, type Humanoid } from '../../chars/humanoid';
import { bus } from '../../core/events';
import { castsDynamic } from '../../render/shadows';
import { casting } from '../../chars/cast';
import { numberOf } from '../../story/small-talk';
import { loudAt, remarkSecs, voiceOf } from '../../story/voices';
import { POIS } from '../../world/pois';
import { idleOf, NPCS } from '../data/npcs';
import type { NpcDef } from '../defs';
import type { Game } from '../game';
import { crossing, traveller } from '../boarding-logic';
import { besieged } from '../siege-logic';
import { GONE, npcFlag, npcPlace, npcSpot } from './logic';
import { NPC_LOOKS } from './looks';
import { ATTEND, BECKON, ringStations, roundFor, startRound, stepRound, turnStation, type Act, type RoundState, type Station } from './townlife-logic';

export const BUILD_RANGE = 90;
/** Further off than this nobody's shadow is made out. */
const CAST_FAR = 34;
export const HIDE_RANGE = 100;
/** A rider is a bigger thing to see. */
const SADDLE_SEEN = 155;
/** Turn to face the player inside this. */
const FACE_RANGE = 6;
/** Bark when the player is inside this. */
const BARK_RANGE = 11;

type Collider = ReturnType<Game['physics']['addCylinder']>;

const TAU = Math.PI * 2;
const wrap = (a: number) => a - Math.round(a / TAU) * TAU;
const poiById = new Map(POIS.map((p) => [p.id, p]));
const findPoi = (id: string) => poiById.get(id);
const _c = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const rand = () => Math.random();
/** The animator clip for each act at a station (all of them existing clips). */
const ACT_CLIP: Record<Act, string | null> = { idle: null, work: 'work', lean: 'lean', talk: 'talk', interact: 'interact' };
/** A fight this close keeps people at home. */
const FIGHT_RANGE = 50;

export class NpcActor {
  readonly def: NpcDef;
  readonly index: number;
  /** Feet. Interactables and tags hold this vector, so it is moved in place. */
  readonly pos = new THREE.Vector3();
  yaw = 0;
  homeYaw = 0;
  /** Where they stand now (POI id or a script spot such as 'wen_cage'). */
  place = '';
  human: Humanoid | null = null;
  anim: HumanAnim | null = null;
  /** Height of the name tag over the feet. */
  readonly tagHeight: number;
  /** Horizontal distance to the player (Infinity when on another level). */
  dist = Infinity;
  talking = false;
  /** Seconds they may still stand about after a talk before they are where the story wants them next. */
  linger = 0;
  bark = '';
  barkLeft = 0;
  private barkCd: number;

  private settled = false;
  private settleTries = 0;
  private baseY = 0;
  private collider: Collider | null = null;
  private readonly pace: Pace;
  readonly turns: Turns = {};
  /** Their work round (station 0 is home); fewer than two means they stand at home. */
  round: Station[] = [];
  private roundSt: RoundState | null = null;
  /** Seconds before they come into sight (still behind a door). */
  unseen = 0;
  /** Somebody walks with the drifter: where they go this frame (story/walk.ts), in place of a round. */
  led: ((dt: number) => { x: number; z: number; yaw: number; speed: number }) | null = null;
  /** They have a quest to give or take for the drifter (a yellow ! or ?). */
  beckon = false;
  /** A fight is on near them. */
  fight = false;
  /** Sitting, where the story put them (src/story/sets/bench.ts): only the head turns, and their round waits. */
  sits = false;
  /** Up on a horse, and somebody else's to move and to pose (extras/june.ts). */
  saddled = false;
  /** What they are doing now, in words (the station's label), or '' walking. */
  doing = '';
  private act: Act | null = null;
  private actT = 0;
  private groundT = 0;

  constructor(def: NpcDef, index: number) {
    this.def = def;
    this.index = index;
    this.pace = new Pace(index);
    const h = NPC_LOOKS[def.look]?.height ?? 1;
    this.tagHeight = 1.95 * h + 0.42;
    this.barkCd = 6 + ((index * 7.3) % 14);
  }

  /** Can you talk to them where they are? (Wen in her cage cannot.) */
  get free(): boolean {
    return !this.saddled && this.place !== 'wen_cage' && this.place !== GONE && !this.place.endsWith('_inside');
  }

  get built(): boolean {
    return this.human !== null;
  }

  say(text: string, seconds = 4.5): void {
    const id = text ? numberOf(this.def.id, text) : null;
    this.bark = text;
    this.barkLeft = remarkSecs(id, seconds);
    if (id) bus.emit('remark', { id, pos: { x: this.pos.x, y: this.pos.y + 1.6, z: this.pos.z } });
    const loud = id && voiceOf(id, 0);
    if (text && !this.fight) this.anim?.say(loud ? { who: this.def.id, text, seconds: loud.secs, loudAt: (t) => loudAt(id, 0, t) } : { who: this.def.id, text, seconds });
  }

  /** Give them a work round (already checked clear by NpcActors). */
  setRound(stations: Station[]): void {
    this.anim?.clearJobs();
    this.round = stations;
    this.roundSt = stations.length > 1 ? startRound(rand, stations) : null;
    this.doing = stations[0]?.label ?? '';
  }

  /** Called by NpcActors with a fresh spot. */
  moveTo(x: number, y: number, z: number, yaw: number, game: Game): void {
    this.pos.set(x, y, z);
    this.baseY = y;
    this.groundY = y;
    this.homeYaw = this.yaw = yaw;
    // The three at Underhalt stand on surveyed boards. A ray can hit
    // freight, and a cylinder here would block the stairs or the key.
    this.settled = this.place.endsWith('_platform');
    this.settleTries = 0;
    this.dropCollider(game);
    if (this.human) {
      this.human.root.position.copy(this.pos);
      this.human.root.rotation.y = this.yaw;
    }
  }

  /** Into the saddle (no longer something to walk into), or out of it. */
  saddle(game: Game, up: boolean): void {
    this.saddled = up;
    if (up) this.dropCollider(game);
  }

  private dropCollider(game: Game): void {
    if (this.collider) {
      game.physics.world.removeCollider(this.collider, false);
      this.collider = null;
    }
  }

  build(game: Game): void {
    const look = NPC_LOOKS[this.def.look];
    if (!look || this.coming) return;
    const seed = 101 + this.index * 17;
    const old = () => {
      const h = buildHumanoid(look, seed);
      castsDynamic(h.root);
      return h;
    };
    if (!bodyOf(this.def.look)) return this.wear(old(), game);
    this.coming = true;
    void newBody(this.def.look, look, seed, game.gfx).then((h) => this.wear(h ?? old(), game));
  }
  /** Their body is asked for, and on its way. */
  coming = false;

  private wear(h: Humanoid, game: Game): void {
    this.human = h;
    this.anim = new HumanAnim(h);
    this.anim.seed = this.index * 3.7 + 1;
    // (a body with a level for every distance stands and hangs as people do: HumanAnim.loose)
    if (h.update) this.anim.loose = 1;
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.yaw;
    game.gfx.scene.add(h.root);
  }

  /** `seen`, but for somebody out of the picture only when they are posed or have something to say. */
  seenTo(dt: number, game: Game): void {
    this.late += dt;
    if (this.human && isAsleep(this.human.root) && !this.speaks) return;
    this.seen(this.late, game);
    this.late = 0;
  }
  private late = 0;

  /** There is something for them to say, or they are saying it. */
  get speaks(): boolean {
    return !!(this.human as (Humanoid & { speaks?: boolean }) | null)?.speaks;
  }

  /** Tell a body of V3 where it is seen from, once it is posed: its level, its face, and whom it looks at. */
  seen(dt: number, game: Game): void {
    const h = this.human;
    if (!h?.update) return;
    if ('pin' in h && this.place.endsWith('_platform')) h.pin = this.talking ? null : 'mid';
    // Scripted scenes hold several actors still at once. Only the open dialogue
    // has one partner who keeps the close pictures between lines.
    const shot = game.rpg?.talkPartner === this ? 'talk' : this.talking ? undefined : 'street';
    h.update(dt, game.gfx.camera, h.root.visible && this.dist < 11 ? _a.copy(game.player.pos).setY(game.player.pos.y + 1.6) : null, shot);
  }

  /** Put the feet on whatever is solid under the spot (boardwalks, mine floors). */
  settle(game: Game): void {
    if (this.settled) return;
    this.settleTries++;
    const gy = this.floorUnder(game, this.baseY + 2.4, 9);
    if (gy > -Infinity) {
      this.pos.y = gy;
      this.groundY = gy;
      this.settled = true;
    } else if (this.settleTries > 90) {
      this.settled = true;
    }
    if (this.settled && !this.collider) {
      _c.set(this.pos.x, this.pos.y + 0.95, this.pos.z);
      this.collider = game.physics.addCylinder(_c, 0.85, 0.3);
    }
  }

  /**
   * The first solid surface under their feet, not counting their own body: a
   * probe that starts inside their collider stops at once, and a walking one
   * stood on it (1.6 to 1.9 m up in the air) until this left it out.
   */
  private floorUnder(game: Game, fromY: number, drop: number): number {
    _a.set(this.pos.x, fromY, this.pos.z);
    const h = game.physics.raycast(_a, DOWN, drop, undefined, this.collider ?? undefined);
    return h ? h.point.y : -Infinity;
  }

  get isSettled(): boolean {
    return this.settled;
  }

  /** One step of the work round: feet, collider and what the hands do. */
  private work(dt: number, game: Game, frame: number): number {
    if (this.led && this.settled) {
      this.anim?.setJob(null);
      const s = this.led(dt);
      this.step(s, dt, game, frame);
      this.doing = '';
      return s.speed;
    }
    const st = this.roundSt;
    if (!st || !this.settled) return 0;
    const s = stepRound(st, this.round, this.pos, { dt, talking: this.talking, playerDist: this.dist, beckon: this.beckon, fight: this.fight, rand });
    this.step(s, dt, game, frame);
    this.doing = s.act ? (this.round[st.i]?.label ?? '') : '';
    const requested = occupation(this.round[st.i]?.label ?? '');
    // The furniture stays in the shops. A speaker can keep a portable
    // task while turning to a visitor, until one of them starts talking.
    const trade = trades[this.def.id as keyof typeof trades];
    const atMark = st.mode === 'dwell' || st.mode === 'attend';
    const task = requested === 'crate' ? requested : atMark ? trade : null;
    const job = this.dist < 30 && !this.talking && !this.fight && this.barkLeft <= 0 &&
      !game.story?.hushed && !game.duels?.active && !this.anim?.inDialogue ? task : null;
    this.anim?.setJob(job, true);
    if (job) this.doing = workLabel[job];
    this.setAct(job || requested || this.barkLeft > 0 ? null : s.act, dt);
    return s.speed;
  }
  private groundY = 0;

  /**
   * Somebody who is led goes on being led out of sight: nothing is drawn or
   * felt for, they are only set down where they have got to, and find the floor
   * again when the drifter is near. (Amos stood in Hester's yard for good once
   * the drifter was a hundred metres ahead of him, and the talk at the rim waits for him.)
   */
  ledUnseen(dt: number, game: Game): void {
    const s = this.led?.(dt);
    if (!s || (s.x === this.pos.x && s.z === this.pos.z)) return;
    // (open ground is the floor out here; under a roof of rock their own height is nearer the truth)
    const top = game.terrain.heightAt(s.x, s.z);
    this.moveTo(s.x, Math.abs(top - this.pos.y) < 12 ? top : this.pos.y, s.z, s.yaw, game);
  }

  /** Feet to there, and on whatever is under them (boardwalk or street), eased. */
  private step(s: { x: number; z: number; yaw: number }, dt: number, game: Game, frame: number): void {
    const moved = s.x !== this.pos.x || s.z !== this.pos.z;
    this.pos.x = s.x;
    this.pos.z = s.z;
    this.homeYaw = s.yaw;
    if (!moved) return;
    this.groundT -= dt;
    if (this.groundT <= 0 || (frame + this.index) % 4 === 0) {
      this.groundT = 0.25;
      // (walking with somebody they leave home's height behind)
      const gy = this.floorUnder(game, (this.led ? this.pos.y : this.baseY) + 1.6, 4);
      if (gy > -Infinity) this.groundY = gy;
    }
    this.pos.y += (this.groundY - this.pos.y) * Math.min(1, dt * 10);
    if (this.collider) this.collider.setTranslation({ x: this.pos.x, y: this.pos.y + 0.95, z: this.pos.z });
  }

  private setAct(act: Act | null, dt: number): void {
    const anim = this.anim;
    if (!anim) return;
    if (act !== this.act) {
      const was = this.act ? ACT_CLIP[this.act] : null;
      if (was) anim.stop(was);
      this.act = act;
      this.actT = 0;
      const clip = act ? ACT_CLIP[act] : null;
      if (clip && clip !== 'interact') anim.play(clip, { exclusive: false });
    }
    // a one-shot reach (the counter, the well, the notice) comes round every few seconds
    if (act === 'interact') {
      this.actT -= dt;
      if (this.actT <= 0) {
        this.actT = 2.6 + Math.random() * 1.6;
        anim.play('interact', { exclusive: false });
      }
    }
  }

  update(dt: number, px: number, py: number, pz: number, frame: number, game?: Game): void {
    const human = this.human!;
    const anim = this.anim!;
    if (this.sits) anim.setJob(null);
    const speed = game && !this.sits ? this.work(dt, game, frame) : 0;
    anim.speed = speed;
    anim.moveAngle = 0;
    const dx = px - this.pos.x;
    const dz = pz - this.pos.z;
    const near = !this.sits && ((!this.led && this.dist < Math.max(FACE_RANGE, ATTEND)) || this.talking || (this.beckon && this.dist < BECKON));
    const toPlayer = Math.atan2(dx, dz);
    const target = near ? toPlayer : this.homeYaw;
    this.yaw = wrap(this.yaw + wrap(target - this.yaw) * Math.min(1, dt * (near ? 3.2 : speed > 0 ? 6 : 1.2)));
    const look = this.dist < 11 ? Math.max(-1.1, Math.min(1.1, wrap(toPlayer - this.yaw))) : 0;
    anim.lookYaw = look;
    anim.lookPitch = this.dist < 11 ? Math.max(-0.4, Math.min(0.4, Math.atan2(py - this.pos.y, Math.max(1, this.dist)))) : 0;

    if (this.talking || this.barkLeft > 0) {
      anim.setJob(null);
      this.setAct(null, dt);
    }
    if (this.fight || game?.duels?.active) anim.say(null);

    // far ones, and those out of the picture, are posed at a share of the frames
    const step = this.pace.step(dt, this.dist, this.pos, human.root, !game || this.talking || this.beckon || this.sits);
    if (step < 0 && !this.pace.seen) return;
    human.root.position.copy(this.pos);
    human.root.rotation.y = this.yaw;
    if (step >= 0) anim.update(step, game?.player?.pos);
  }

  /** Count down the bark; true when it may start a new one. */
  tickBark(dt: number): boolean {
    if (this.barkLeft > 0) {
      this.barkLeft -= dt;
      if (this.barkLeft <= 0) this.bark = '';
    }
    this.barkCd -= dt;
    return this.barkCd <= 0 && this.barkLeft <= 0;
  }

  resetBark(): void {
    this.barkCd = 14 + Math.random() * 16;
  }
}

/** Metres a second for somebody stepping out of the way. */
const STEP_OUT = 1.9;
/** Walks one over to a spot, and has them face `yaw` there. */
function walkOver(a: NpcActor, to: { x: number; z: number }, yaw: () => number, there?: () => void): NonNullable<NpcActor['led']> {
  return (dt) => {
    const dx = to.x - a.pos.x;
    const dz = to.z - a.pos.z;
    const d = Math.hypot(dx, dz);
    const step = STEP_OUT * dt;
    if (d <= step) {
      there?.();
      return { x: to.x, z: to.z, yaw: yaw(), speed: 0 };
    }
    return { x: a.pos.x + (dx / d) * step, z: a.pos.z + (dz / d) * step, yaw: Math.atan2(dx, dz), speed: STEP_OUT };
  };
}

/** After a talk: how long somebody the story moves on may stand there still, and how near the drifter must be for it (s, m). */
const LINGER = 20;
/** June comes out of the Lazy K's door when the siege breaks: from the doorway, after Walt (mobs/ranch-house.ts) and past him; how long after (s), and how near it is seen from (m). A step further in, and the floor under her would be the roof: the house is solid. */
const DOORWAY = { x: 447.66, z: 248.75 };
const PAST_WALT = { x: 442, z: 248.6 };
const AFTER_WALT = 1.5;
const DOOR_SEEN = 90;
const LINGER_NEAR = 15;
/** Wen is out of her cage once nobody is looking, or from this far off. */
const CAGE_SEEN = 60;

/**
 * Keep the stations a body can walk to: on ground near home's height, with
 * a clear line from the station before and back home again (so the round
 * never walks through a wall, a rail or a post).
 */
export function clearRound(ph: Game['physics'], stations: Station[], y: number): Station[] {
  const keep: Station[] = stations.slice(0, 1);
  const groundAt = (s: Station) => ph.groundY(s.x, y + 1.6, s.z, 4);
  const clear = (a: Station, ay: number, b: Station, by: number) => {
    _a.set(a.x, ay + 0.9, a.z);
    _b.set(b.x, by + 0.9, b.z);
    if (!ph.lineOfSight(_a, _b)) return false;
    // and no step on the way bigger than a boardwalk's
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const gy = ph.groundY(a.x + (b.x - a.x) * t, y + 1.6, a.z + (b.z - a.z) * t, 4);
      if (!(gy > -Infinity) || Math.abs(gy - (ay + (by - ay) * t)) > 0.5) return false;
    }
    return true;
  };
  const home = stations[0];
  if (!home) return keep;
  // (the ground probe can miss where they stand on a deck or a ledge: their own height will do)
  const gh = groundAt(home);
  const hy = gh > -Infinity ? gh : y;
  let prev = home;
  let py = hy;
  const tryAdd = (s: Station) => {
    const sy = groundAt(s);
    if (!(sy > -Infinity) || Math.abs(sy - hy) > 0.8) return;
    if (!clear(prev, py, s, sy) || !clear(s, sy, home, hy)) return;
    keep.push(s);
    prev = s;
    py = sy;
  };
  for (const s of stations.slice(1)) tryAdd(s);
  // the written stops would not fit here: find a couple of spots a few steps out that do
  if (keep.length < 2) {
    for (const s of ringStations(home)) {
      if (keep.length >= 3) break;
      tryAdd(s);
    }
  }
  // nowhere to walk to: a round on the spot, turning to other work
  if (keep.length < 2) keep.push(turnStation(home));
  return keep;
}

export class NpcActors {
  readonly list: NpcActor[] = [];
  private readonly byId = new Map<string, NpcActor>();
  private frame = 0;
  /** Seconds before anyone else may bark. */
  private barkGap = 4;
  /** Where each person's round starts, to check it again once the ground round them is solid. */
  private readonly homes = new Map<NpcActor, { spot: { x: number; z: number; yaw: number }; y: number }>();

  constructor(private readonly game: Game) {
    NPCS.forEach((def, i) => {
      const a = new NpcActor(def, i);
      this.list.push(a);
      this.byId.set(def.id, a);
    });
  }

  get(id: string): NpcActor | undefined {
    return this.byId.get(id);
  }

  /**
   * Must this one stay put for now? Nobody is taken away in the middle of a
   * talk (Sam was, 74 m off, by the talk's own quest, and the whole reunion was
   * lost), nor vanishes from in front of the drifter as it ends.
   */
  private stays(a: NpcActor): boolean {
    if (a.talking) return true;
    if (a.linger <= 0) return false;
    const g = this.game;
    if (Math.hypot(a.pos.x - g.player.pos.x, a.pos.z - g.player.pos.z) > (a.place === 'wen_cage' ? CAGE_SEEN : LINGER_NEAR)) return false;
    const cam = g.gfx.camera;
    cam.getWorldDirection(_a);
    return _a.dot(_b.copy(a.pos).sub(cam.position)) > 0;
  }

  /** A talk opens: they are held first, then the word goes round (it may send them somewhere else, for after). */
  beginTalk(a: NpcActor, chained = false): void {
    a.talking = true;
    if (!chained) bus.emit('npc:talked', { npcId: a.def.id });
  }

  endTalk(a: NpcActor): void {
    a.talking = false;
    a.linger = LINGER;
  }

  private questState: (id: string) => string = () => 'locked';

  /** Where everyone should be, from flags and quest state; moves only those whose place changed and who may go now. */
  placeAll(questState: (id: string) => string = this.questState): void {
    this.questState = questState;
    const st = this.game.state;
    const siege = besieged(st.save.quests.mq03);
    const places = new Map<NpcActor, string>();
    const trip = crossing(st.save.quests);
    for (const a of this.list) {
      const to = traveller(a.def.id, trip);
      const next = to ?? npcPlace(a.def, st.getFlag(npcFlag(a.def.id)), questState, siege);
      if (a.place === 'wen_cage' && next !== a.place && a.linger <= 0) a.linger = LINGER;
      const stays = to !== GONE && a.place && this.stays(a);
      places.set(a, stays ? a.place : next);
    }
    // places someone left or arrived at get re-seated (the ring at Candlewick changes)
    const dirty = new Set<string>();
    for (const a of this.list) {
      const np = places.get(a)!;
      if (a.place !== np) {
        dirty.add(a.place);
        dirty.add(np);
      }
    }
    if (!dirty.size) return;
    for (const a of this.list) {
      const place = places.get(a)!;
      const shut = a.place === 'june_inside' && place !== a.place;
      if (a.place !== place && a.place.endsWith('_platform') && a.human && 'pin' in a.human) a.human.pin = null;
      a.place = place;
      if (shut) a.led = null;
      if (!dirty.has(place)) continue;
      if (place === GONE) {
        // far under the world: out of range of every eye, bark and prompt
        a.moveTo(a.pos.x, -500, a.pos.z, 0, this.game);
        a.setRound([]);
        continue;
      }
      const sharing = this.list.filter((b) => places.get(b) === place).map((b) => b.def.id);
      const spot = npcSpot(a.def, place, findPoi, sharing);
      if (!spot) continue;
      const y = spot.y ?? this.game.terrain.heightAt(spot.x, spot.z) + (spot.deck ? 0.34 : 0);
      const p = this.game.player.pos;
      if (shut && Math.hypot(p.x - DOORWAY.x, p.z - DOORWAY.z) < DOOR_SEEN) {
        // out of the door on her own feet, not up from the ground where she will stand
        a.moveTo(DOORWAY.x, this.game.terrain.heightAt(DOORWAY.x, DOORWAY.z) + 0.36, DOORWAY.z, -Math.PI / 2, this.game);
        a.unseen = AFTER_WALT;
        const home = walkOver(a, spot, () => spot.yaw, () => (a.led = null));
        a.led = walkOver(a, PAST_WALT, () => -Math.PI / 2, () => (a.led = home));
      } else a.moveTo(spot.x, y, spot.z, spot.yaw, this.game);
      // a round at home only (a captive or a guest keeps still), and only along clear lines
      if (place === a.def.poi || place === 'sam_halt') { // (once it is all over Sam lives and works at the Halt)
        this.homes.set(a, { spot, y });
        a.setRound(clearRound(this.game.physics, roundFor(a.def.id, spot), y));
      } else {
        this.homes.delete(a);
        a.setRound([]);
      }
    }
  }

  /**
   * Everybody in somebody's way steps out of it, and stands there looking on; `null`: back to where they were.
   * `way` says where one at a spot goes, on the side asked for, or null if they are in nobody's way.
   */
  stepOut(way: ((p: { x: number; z: number }, side: number) => { x: number; z: number } | null) | null): void {
    for (const [a, o] of this.out) {
      const back = o.led;
      this.out.delete(a);
      a.led = back ?? walkOver(a, o.from, () => o.yaw, () => (a.led = null));
    }
    if (!way) return;
    const ph = this.game.physics;
    for (const a of this.list) {
      if (!a.built || a.dist > 50 || !a.free) continue;
      const to = [0, -1, 1].map((side) => way(a.pos, side)).find((t) => {
        if (!t) return false;
        // (from outside their own body, which is solid)
        const d = Math.hypot(t.x - a.pos.x, t.z - a.pos.z) || 1;
        _a.set(a.pos.x + ((t.x - a.pos.x) / d) * 0.6, a.pos.y + 0.9, a.pos.z + ((t.z - a.pos.z) / d) * 0.6);
        return ph.lineOfSight(_a, _b.set(t.x, _a.y, t.z));
      });
      if (!to) continue;
      const from = { x: a.pos.x, z: a.pos.z };
      this.out.set(a, { from, yaw: a.homeYaw, led: a.led });
      a.led = walkOver(a, to, () => Math.atan2(from.x - to.x, from.z - to.z));
    }
  }
  private readonly out = new Map<NpcActor, { from: { x: number; z: number }; yaw: number; led: NpcActor['led'] }>();

  /** On their own feet again at (x, z): they walk from there, by `way`, to where they stand by day. */
  home(a: NpcActor, x: number, z: number, yaw: number, way: readonly (readonly [x: number, z: number])[] = []): void {
    const to = this.homes.get(a);
    a.moveTo(x, this.game.terrain.heightAt(x, z), z, yaw, this.game);
    if (!to) return;
    let go = walkOver(a, to.spot, () => to.spot.yaw, () => (a.led = null));
    for (const [wx, wz] of [...way].reverse()) {
      const then = go;
      go = walkOver(a, { x: wx, z: wz }, () => a.yaw, () => (a.led = then));
    }
    a.led = go;
  }

  /** One of them, breathing and looking at the drifter while the rest of the world is stopped. */
  keep(a: NpcActor, dt: number): void {
    if (!a.human) return;
    const p = this.game.player.pos;
    a.update(dt, p.x, p.y, p.z, this.frame);
    a.seen(dt, this.game);
  }

  update(dt: number): void {
    const g = this.game;
    const p = g.player.pos;
    const eye = g.gfx.camera.position;
    this.frame++;
    lookFrom(g.gfx.camera);
    this.barkGap -= dt;
    for (const a of this.list) {
      if (a.linger <= 0 || a.talking) continue;
      a.linger -= dt;
      if (this.stays(a)) continue;
      a.linger = 0;
      this.placeAll();
    }
    const fighting = (g.mobs?.inCombat ?? 0) > 0;
    for (const a of this.list) {
      if (fighting && a.barkLeft > 0) {
        a.barkLeft = 0;
        a.bark = '';
        a.anim?.say(null);
      }
      const dx = p.x - a.pos.x;
      const dz = p.z - a.pos.z;
      const dy = p.y - a.pos.y;
      a.dist = Math.abs(dy) > 30 ? Infinity : Math.sqrt(dx * dx + dz * dz);
      if (a.saddled) {
        if (a.human) a.human.root.visible = a.dist < SADDLE_SEEN;
        if (a.barkLeft > 0) a.tickBark(dt);
        continue;
      }
      if (a.place === 'kessler_inside' && a.anim?.weapon && a.dist < 55) {
        a.dist = Infinity; // the siege poses him in the window, without a tag or greeting
        a.seen(dt, g);
        continue;
      }
      if (a.unseen > 0) a.unseen -= dt;
      if (a.dist > HIDE_RANGE || a.place.endsWith('_inside') || a.unseen > 0) {
        if (a.human && a.human.root.visible) a.human.root.visible = false;
        if (a.human?.update) a.seen(dt, g);
        if (a.barkLeft > 0) a.tickBark(dt);
        a.ledUnseen(dt, g);
        continue;
      }
      if (!a.built && !a.coming && a.dist < BUILD_RANGE) {
        a.build(g);
        // the world round them is solid now: their round is checked against it again
        const h = this.homes.get(a);
        if (h) a.setRound(clearRound(this.game.physics, roundFor(a.def.id, h.spot), h.y));
      }
      if (!a.human) {
        // (their body is still on its way: whoever is led goes on all the same)
        a.ledUnseen(dt, g);
        continue;
      }
      // a face filling the lens is no picture: someone the camera has backed into steps out of it
      // (but whoever is being talked to is the picture: a talk's shot stands as near as 0.96 m)
      const inLens = Math.hypot(eye.x - a.pos.x, eye.z - a.pos.z) < (a.talking ? 0.55 : 1.25) && eye.y > a.pos.y - 0.3 && eye.y < a.pos.y + 2.2;
      if (a.human.root.visible === inLens) a.human.root.visible = !inLens;
      if (!a.isSettled && (this.frame + a.index) % 6 === 0) a.settle(g);
      const t = turn(a.turns, dt, a.dist, a.index, a.human.root, a.pos, a.talking || a.beckon || a.sits || !!a.led || a.speaks);
      if (t < 0) continue;
      a.fight = fighting && a.dist < FIGHT_RANGE;
      if (a.tickBark(t) && !fighting && a.dist < BARK_RANGE && a.dist > 2.2 && !a.talking && this.barkGap <= 0 && !g.story?.hushed && !g.rpg.quests.quiet) {
        const idle = idleOf(a.def, g.rpg.quests.past);
        const line = g.extras.talk.say(idle, Math.random, a.def.id);
        if (line) a.say(line);
        a.resetBark();
        if (line) this.barkGap = 9;
      }
      a.update(t, p.x, p.y, p.z, this.frame, g);
      a.seenTo(t, g);
      casting(a.human.root, a.dist < CAST_FAR);
    }
  }
}
