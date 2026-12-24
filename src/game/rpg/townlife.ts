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
import { lookFor } from '../../chars/looks';
import { STEED, STEEDS, Steed } from '../../chars/steed';
import { castsDynamic } from '../../render/shadows';
import { ROADS } from '../../world/roads';
import type { Game } from '../game';
import { numberOf, voiceOfLook } from '../../story/small-talk';
import { remarkSecs } from '../../story/voices';
import type { Stage } from '../data/town-stages';
import { streetLimit } from '../extras/town-talk';
import { riderPost } from '../horse-logic';
import type { Tag, Tags } from './tags';
import {
  alongTrip,
  lineFor,
  DOORS,
  doorOpens,
  DRIFTERS,
  drifterShown,
  giveWay, stepAside,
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
  turnToward,
  WALK,
  type DrifterDef,
  type P,
} from './townlife-logic';

/** Main Street's middle, and how near the drifter must be for anyone to be out in it. */
const TOWN = { x: 228, z: 88, y: 250, r: 120 };
/** A drifter on the road stops for the drifter this close, and for a fight this close. */
const PASS_STOP = 1.6;
const FIGHT_NEAR = 40;
const WALKS: Record<string, HumanAnim['walk']> = {
  townsman_a: 'old', townswoman_a: 'brisk', townsman_b: 'heavy', miner: 'tired',
};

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
  /** Seconds stood behind the drifter. */
  held?: number;
  paced?: Pace;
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
      });
    }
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
    d.barkLeft = this.remark(d.def.look, text, d.pos, 4);
    d.barkCd = 25 + rand() * 25;
  }

  sayInStreet(f: Folk, text: string): void {
    if (!f.out) return;
    this.speaking = f;
    this.speaker.pos = f.pos;
    this.speaker.bark = text;
    this.until = this.game.time + this.remark(f.look, text, f.pos, 4.5);
  }

  /** Heard as well, if there is a recording of these words in the voice of that look. How long they stay up. */
  private remark(look: string, text: string, pos: THREE.Vector3, least: number): number {
    const id = numberOf(voiceOfLook(look), text);
    if (id) bus.emit('remark', { id, pos: { x: pos.x, y: pos.y + 1.6, z: pos.z } });
    return remarkSecs(id, least);
  }

  /** Townsfolk out in the street now. */
  get outCount(): number {
    let n = 0;
    for (const f of this.folk) if (f.out) n++;
    return n;
  }

  update(dt: number): void {
    const g = this.game;
    const p = g.player.pos;
    lookFrom(g.gfx.camera);
    const fighting = (g.mobs?.inCombat ?? 0) > 0;
    const inTown = Math.abs(p.y - TOWN.y) < 30 && Math.hypot(p.x - TOWN.x, p.z - TOWN.z) < TOWN.r;
    this.alarm.tick(dt, fighting && inTown ? p : undefined);
    const alarm = inTown && this.alarm.remaining ? this.alarm : undefined;
    this.workers ??= roomStaff();
    this.workers?.update(g.gfx.scene, p, dt, !!alarm, alarm, g.world?.dresser.hinges, (w) => g.world.dresser.now(w));
    this.updateFolk(dt, inTown, !!alarm);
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
        if (f.out) this.goIn(f);
      }
      return;
    }
    const doors = this.openDoors();
    if (doors.length < 2) return;
    const p = g.player.pos;
    const limit = Math.min(tier.walkers, streetLimit(g.train, this.stage));
    for (const f of this.folk) {
      const dt = f.out ? turn(f, gone, Math.hypot(p.x - f.pos.x, p.z - f.pos.z), f.seed, f.human!.root, f.pos, fight || !!this.clear) : gone;
      if (!dt) continue;
      if (!f.out) {
        // Keep returns staggered even if the last shot came long after the first.
        if (fight) f.wait = .24 * ((f.seed-401) % 13);
        else f.wait -= dt;
        if (f.wait <= 0 && townSettled() && !this.clear && this.outCount < limit && mayGoOut(this.outCount, fight)) this.goOut(f, doors);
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
          this.goIn(f);
          continue;
        }
      } else if (step > 0) {
        f.pos.x += way.x * step;
        f.pos.z += way.z * step;
      }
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
      a.speed = step > 0 ? pace : 0;
      a.moveAngle = 0;
      const dist = Math.hypot(px, pz);
      // far ones, and those out of the picture, are posed at a share of the frames
      const paced = (f.paced ??= new Pace(f.seed));
      const t = paced.step(dt, dist, f.pos, h.root, !!a.shelter);
      if (t < 0 && !paced.seen) continue;
      h.root.position.copy(f.pos);
      h.root.rotation.y = f.yaw;
      if (t >= 0) a.update(t);
    }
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
    f.path = streetPath(DOORS[from]!, DOORS[to]!);
    f.leg = 1;
    f.door = to;
    const d = DOORS[from]!;
    const gy = g.physics.groundY(d.x, TOWN.y + 3, d.z, 6);
    f.groundY = gy > -Infinity ? gy : g.terrain.heightAt(d.x, d.z);
    f.pos.set(d.x, f.groundY, d.z);
    f.yaw = d.yaw;
    if (!f.human) {
      const h = someone(lookFor(f.look), f.seed, { vary: true });
      f.human = h;
      f.anim = new HumanAnim(h);
      f.anim.seed = f.seed * 0.37;
      f.anim.loose = 1;
      f.anim.walk = WALKS[f.look] ?? 'regular';
      castsDynamic(h.root);
      g.gfx.scene.add(h.root);
    }
    f.human.root.visible = true;
    f.out = true;
  }

  /** The street as it is at any hour, for whoever comes on it by a cut: people already on their way, some of it walked. */
  peopled(n: number): void {
    if (!townSettled()) return;
    const doors = this.openDoors();
    if (doors.length < 2) return;
    const most = Math.min(n, tier.walkers, streetLimit(this.game.train, this.stage));
    for (const f of this.folk) {
      if (f.out) continue;
      if (this.outCount >= most) return;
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
      f.groundY = f.pos.y = this.game.terrain.heightAt(f.pos.x, f.pos.z);
      f.groundT = 0;
    }
  }

  /** Turn a walker for the nearest door from where they are. */
  private readonly leaving = new Set<Folk>();
  private headIn(f: Folk, doors: number[]): void {
    if (!doors.length) return;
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
      if (!dt) continue;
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
