// The people of the mesa in the world: one skinned humanoid per NpcDef,
// built when the player first comes within BUILD_RANGE and hidden beyond
// HIDE_RANGE. They idle, turn to face you, talk while you talk to them and
// now and then say something to nobody in particular.

import * as THREE from 'three';
import { HumanAnim } from '../../chars/humanAnim';
import { buildHumanoid, type Humanoid } from '../../chars/humanoid';
import { castsDynamic } from '../../render/shadows';
import { POIS } from '../../world/pois';
import { NPCS } from '../data/npcs';
import type { NpcDef } from '../defs';
import type { Game } from '../game';
import { npcFlag, npcPlace, npcSpot } from './logic';
import { NPC_LOOKS } from './looks';

export const BUILD_RANGE = 90;
export const HIDE_RANGE = 100;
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
  bark = '';
  barkLeft = 0;
  private barkCd: number;
  private talkOn = false;
  private settled = false;
  private settleTries = 0;
  private baseY = 0;
  private collider: Collider | null = null;
  private acc = 0;

  constructor(def: NpcDef, index: number) {
    this.def = def;
    this.index = index;
    const h = NPC_LOOKS[def.look]?.height ?? 1;
    this.tagHeight = 1.95 * h + 0.42;
    this.barkCd = 6 + ((index * 7.3) % 14);
  }

  /** Can you talk to them where they are? (Wen in her cage cannot.) */
  get free(): boolean {
    return this.place !== 'wen_cage';
  }

  get built(): boolean {
    return this.human !== null;
  }

  say(text: string, seconds = 4.5): void {
    this.bark = text;
    this.barkLeft = seconds;
  }

  /** Called by NpcActors with a fresh spot. */
  moveTo(x: number, y: number, z: number, yaw: number, game: Game): void {
    this.pos.set(x, y, z);
    this.baseY = y;
    this.homeYaw = this.yaw = yaw;
    this.settled = false;
    this.settleTries = 0;
    this.dropCollider(game);
    if (this.human) {
      this.human.root.position.copy(this.pos);
      this.human.root.rotation.y = this.yaw;
    }
  }

  private dropCollider(game: Game): void {
    if (this.collider) {
      game.physics.world.removeCollider(this.collider, false);
      this.collider = null;
    }
  }

  build(game: Game): void {
    const look = NPC_LOOKS[this.def.look];
    if (!look) return;
    const h = buildHumanoid(look, 101 + this.index * 17);
    this.human = h;
    this.anim = new HumanAnim(h);
    this.anim.seed = this.index * 3.7 + 1;
    castsDynamic(h.root);
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.yaw;
    game.gfx.scene.add(h.root);
  }

  /** Put the feet on whatever is solid under the spot (boardwalks, mine floors). */
  settle(game: Game): void {
    if (this.settled) return;
    this.settleTries++;
    const gy = game.physics.groundY(this.pos.x, this.baseY + 2.4, this.pos.z, 9);
    if (gy > -Infinity) {
      this.pos.y = gy;
      this.settled = true;
    } else if (this.settleTries > 90) {
      this.settled = true;
    }
    if (this.settled && !this.collider) {
      _c.set(this.pos.x, this.pos.y + 0.95, this.pos.z);
      this.collider = game.physics.addCylinder(_c, 0.85, 0.3);
    }
  }

  get isSettled(): boolean {
    return this.settled;
  }

  update(dt: number, px: number, py: number, pz: number, frame: number): void {
    const human = this.human!;
    const anim = this.anim!;
    const dx = px - this.pos.x;
    const dz = pz - this.pos.z;
    const near = this.dist < FACE_RANGE || this.talking;
    const toPlayer = Math.atan2(dx, dz);
    const target = near ? toPlayer : this.homeYaw;
    this.yaw = wrap(this.yaw + wrap(target - this.yaw) * Math.min(1, dt * (near ? 3.2 : 1.2)));
    const look = this.dist < 11 ? Math.max(-1.1, Math.min(1.1, wrap(toPlayer - this.yaw))) : 0;
    anim.lookYaw = look;
    anim.lookPitch = this.dist < 11 ? Math.max(-0.4, Math.min(0.4, Math.atan2(py - this.pos.y, Math.max(1, this.dist)))) : 0;

    const wantTalk = this.talking || this.barkLeft > 0;
    if (wantTalk !== this.talkOn) {
      this.talkOn = wantTalk;
      if (wantTalk) anim.play('talk', { exclusive: false });
      else anim.stop('talk');
    }

    // far ones animate at a fraction of the frame rate
    this.acc += dt;
    const step = this.dist < 30 ? 1 : this.dist < 60 ? 2 : 4;
    if ((frame + this.index) % step === 0) {
      anim.update(this.acc);
      this.acc = 0;
    }
    human.root.position.copy(this.pos);
    human.root.rotation.y = this.yaw;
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

export class NpcActors {
  readonly list: NpcActor[] = [];
  private readonly byId = new Map<string, NpcActor>();
  private frame = 0;
  /** Seconds before anyone else may bark. */
  private barkGap = 4;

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

  /** Where everyone should be, from flags and quest state; moves only those whose place changed. */
  placeAll(questState: (id: string) => string = () => 'locked'): void {
    const st = this.game.state;
    const places = new Map<NpcActor, string>();
    for (const a of this.list) places.set(a, npcPlace(a.def, st.getFlag(npcFlag(a.def.id)), questState));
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
      a.place = place;
      if (!dirty.has(place)) continue;
      const sharing = this.list.filter((b) => places.get(b) === place).map((b) => b.def.id);
      const spot = npcSpot(a.def, place, findPoi, sharing);
      if (!spot) continue;
      const y = spot.y ?? this.game.terrain.heightAt(spot.x, spot.z) + (spot.deck ? 0.34 : 0);
      a.moveTo(spot.x, y, spot.z, spot.yaw, this.game);
    }
  }

  update(dt: number): void {
    const g = this.game;
    const p = g.player.pos;
    const eye = g.gfx.camera.position;
    this.frame++;
    this.barkGap -= dt;
    for (const a of this.list) {
      const dx = p.x - a.pos.x;
      const dz = p.z - a.pos.z;
      const dy = p.y - a.pos.y;
      a.dist = Math.abs(dy) > 30 ? Infinity : Math.sqrt(dx * dx + dz * dz);
      if (a.dist > HIDE_RANGE) {
        if (a.human && a.human.root.visible) a.human.root.visible = false;
        if (a.barkLeft > 0) a.tickBark(dt);
        continue;
      }
      if (!a.built && a.dist < BUILD_RANGE) a.build(g);
      if (!a.human) continue;
      // a face filling the lens is no picture: someone the camera has backed into steps out of it
      const inLens = Math.hypot(eye.x - a.pos.x, eye.z - a.pos.z) < 1.25 && eye.y > a.pos.y - 0.3 && eye.y < a.pos.y + 2.2;
      if (a.human.root.visible === inLens) a.human.root.visible = !inLens;
      if (!a.isSettled && (this.frame + a.index) % 6 === 0) a.settle(g);
      if (a.tickBark(dt) && a.dist < BARK_RANGE && a.dist > 2.2 && !a.talking && this.barkGap <= 0 && a.def.idle.length) {
        a.say(a.def.idle[Math.floor(Math.random() * a.def.idle.length)]!);
        a.resetBark();
        this.barkGap = 9;
      }
      a.update(dt, p.x, p.y, p.z, this.frame);
    }
  }
}
