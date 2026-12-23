// The RPG layer, wired into the running game in one place: the quest log,
// the people of the mesa, talking, the bounty board, quest props, hitching
// posts and fast travel, the menu panels, the minimap, the quest tracker,
// discovery and regions, world-script flags and saving.
//
//   game.rpg = new Rpg(game);       // after game.combat
//   game.systems.push(game.rpg);    // world tick (stops while paused)
//   game.uiSystems.push(game.rpg.ui) // real-time tick (panels, minimap, tags)

import '../../ui/rpg.css';
import * as THREE from 'three';
import { bus, type GameEvents } from '../../core/events';
import { input } from '../../input';
import { lights, type PointLight } from '../../render/lit';
import { MINI_SPAN } from '../../ui/minimap';
import { Panels } from '../../ui/panels';
import { POIS, type Poi } from '../../world/pois';
import type { Game, System } from '../game';
import { QuestLog } from '../quests/questlog';
import { Autosave, defaultStorage, deleteSave } from '../rules/save';
import { quitToTitle } from '../front';
import {
  boardConversation,
  boardMarker,
  buildConversation,
  discoveryBanner,
  CLAIM,
  discoveryLine,
  EXTRA_ANCHORS,
  findable,
  inDiscoverRange,
  Interactions,
  markerLook,
  recordWorldScript,
  REGION_BANDS,
  REGION_NAMES,
  RegionMap,
  talkHolds,
  type Interactable,
  type MarkerLook,
} from './logic';
import { NpcActors, type NpcActor } from './npcs';
import { TownLife } from './townlife';
import { Chat } from './chat';
import { Daily } from './daily';
import { RpgProps } from './props';
import { Tags, type Tag } from './tags';
import { Tracker } from './tracker';

/** Where the bounty board stands on Main Street (src/world/places/brasscap.ts). */
/** Places found are said together: after this long with no other found, or this long after the first. */
const FOUND_QUIET = 8;
const FOUND_MAX = 30;
/** combat.ts wakes the dead this long after the fall (its slowed clock): the black goes down just before. */
const WAKE = 3.4;
const BOARD_AT = { x: 221.2, z: 64.2 };
const AUTOSAVE_EVERY = 30;
/** How far off the drifter's line the talk's lens may stand, in the order tried (m). */
const TALK_SIDES = [0.5, 0.85, 0.25] as const;
/** Where the talk shot looks for a clear sight of the speaker: across (metres) and up from the face. */
const FACE_RAYS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-0.14, 0],
  [0.14, 0],
  [-0.3, -0.38],
  [0.3, -0.38],
];
const _ray = new THREE.Raycaster();
const _side = new THREE.Vector3();
const _aim = new THREE.Vector3();
const REGION_TITLES = new Set<string>(Object.values(REGION_NAMES));
/** A region's "you are entering" card (soft, titled with the region's name). */
const isRegionCard = (b: { title: string }): boolean => REGION_TITLES.has(b.title);
const MINIMAP_EVERY = 0.1;

/** What the audio bridge offers for the volume sliders (optional: compiles without it). */
interface VolumeSink {
  setVolumes(master: number, music: number, sfx: number): void;
}

const poiById = new Map(POIS.map((p) => [p.id, p]));

export class Rpg implements System {
  readonly quests: QuestLog;
  readonly panels: Panels;
  /** Everything you can press F / tap the prompt on. Add your own with `rpg.interact.add({...})`. */
  readonly interact = new Interactions();
  readonly npcs: NpcActors;
  /** Townsfolk on Main Street and drifters on the roads. */
  readonly town: TownLife;
  /** Talk near the drifter, answers to their quick replies, and the loot and money ledger. */
  readonly chat: Chat;
  /** Today's posters and the dungeons' daily rules. */
  readonly daily: Daily;
  readonly props: RpgProps;
  readonly regions: RegionMap;
  /** Real-time tick: runs every frame, also while paused. */
  readonly ui: System;
  /** Region id the player is in. */
  region = '';

  private readonly tags: Tags;
  private readonly npcTags = new Map<NpcActor, Tag>();
  private readonly boardTag: Tag;
  private boardMk: MarkerLook = { glyph: '', tone: 'grey' };
  private readonly boardPos: THREE.Vector3;
  private readonly tracker: Tracker;
  private readonly autosave: Autosave | null;
  private readonly fadeEl: HTMLElement;
  private readonly miniCtx: CanvasRenderingContext2D | null;
  private miniSize = 0;
  private miniDirty = true;
  private miniT = 0;
  private rev = -1;
  private pausedByUs = false;
  private lastMode: string | null = null;
  private prompted: Interactable | null = null;
  private placeT = 0;
  /** Seconds since a death on combat.ts's slowed clock, or -1 (the wake's fade). */
  private dyingT = -1;
  /** Places found and not yet said: one line for a walk past several (discoveryLine). */
  private found: { name: string; post: boolean }[] = [];
  private foundT = 0;
  private foundAge = 0;
  private pendingRegion = '';
  private pendingN = 0;
  private saveT = 0;
  private readonly discovered: Set<string>;
  private readonly poiY = new Map<string, number>();
  private travelling = false;

  constructor(private readonly game: Game) {
    const g = game;
    const st = g.state;

    // world scripts land as flags first, so nothing the quest log does at start is missed
    bus.on('script', ({ key }) => this.onScript(key));
    // a blow landing ends a talk (talkHolds)
    bus.on('player:damaged', () => {
      if (this.talkWith) this.talkHurt = true;
    });
    // A death: the line on screen makes way for the death card at once, and the wake is a fade through
    // black (it was a hard cut, with the card's ghost and the target bar over the town). The black is
    // down before combat.ts moves him (WAKE of its slowed clock), and lifts once the camera has its room.
    bus.on('player:died', () => {
      this.dyingT = 0;
      g.hud.messages.hush();
    });
    bus.on('player:respawned', () => {
      this.dyingT = -1;
      // the HUD starts clean under the black: no banner, no target bar, the place he wakes in
      g.hud.reset();
      g.mobs.focus = null;
      this.found = [];
      this.checkRegion(true);
      setTimeout(() => this.blackout(false), 420);
    });

    this.regions = RegionMap.fromPois(POIS, EXTRA_ANCHORS, (x, z) => g.terrain.heightAt(x, z));
    this.quests = new QuestLog(st);
    this.quests.regionAt = (p) => this.regions.at(p);

    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    this.panels = new Panels({
      root: g.hud.panels,
      state: st,
      quests: this.quests,
      terrain: g.terrain,
      player: g.player,
      onOpenChange: () => this.syncPause(),
      travel: (id) => this.travel(id),
      play: (name) => bus.emit('sfx', { name }),
      onVolume: (m, mu, s) => (g as unknown as { sound?: VolumeSink }).sound?.setVolumes(m, mu, s),
      quit: () => quitToTitle(g),
      unstuck: () => g.unstuck.press(),
      // (the chat is made once the people are; the panel only asks once it is open)
      chat: {
        get log() {
          return self.chat.log;
        },
        get revision() {
          return self.chat.revision;
        },
        quick: (id) => self.chat.quick(id),
        setOpen: (on) => self.chat.setOpen(on),
      },
    });

    // ---- people
    // the player plate is a direct child; enemy name plates (also .plate) live deeper
    this.tags = new Tags(g.hud.root, g.hud.root.querySelector(':scope > .plate'));
    this.npcs = new NpcActors(g);
    this.npcs.placeAll((id) => this.quests.stateOf(id));
    this.town = new TownLife(g, this.tags);
    this.chat = new Chat(g, () => this.npcs.list, this.town);
    this.daily = new Daily(g);
    // waypoints to a person point at where they stand, not at their place's POI
    this.quests.npcAt = (id) => this.npcs.get(id)?.pos;
    for (const a of this.npcs.list) {
      this.npcTags.set(a, this.tags.add(a.pos, a.tagHeight, a.def.name, a.def.role));
      this.interact.add({
        id: `npc:${a.def.id}`,
        pos: a.pos,
        radius: 3,
        label: `Talk to ${a.def.name}`,
        icon: 'chat',
        kind: 'npc',
        claim: () => (a.beckon ? CLAIM.work : g.time - (this.heard.get(a) ?? -Infinity) > CLAIM.quiet ? CLAIM.word : 0),
        enabled: () => a.built && a.free && a.dist < 8,
        use: () => this.talkTo(a),
      });
    }

    // ---- the bounty board
    this.boardPos = new THREE.Vector3(BOARD_AT.x, g.terrain.heightAt(BOARD_AT.x, BOARD_AT.z), BOARD_AT.z);
    this.boardTag = this.tags.add(this.boardPos, 3.1, 'Bounty Board', 'Wanted');
    this.interact.add({
      id: 'board',
      pos: this.boardPos,
      radius: 2.8,
      label: 'Read the bounty board',
      icon: 'quests',
      kind: 'board',
      use: () => this.readBoard(),
    });

    // ---- stand-in props, hitching posts, quest pickups
    this.props = new RpgProps(g, this.interact, this.quests, (poiId) => this.openMapAt(poiId));

    // ---- HUD
    this.tracker = new Tracker(
      g.hud.tracker,
      this.quests,
      () => (g.hud.layoutKind === 'desktop' ? 3 : 2),
      () => st.level,
      // at rest, one objective line (src/ui/quiet-logic.ts)
      () => g.hud.quiet.tracker === 'line',
    );
    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'rpg-fade';
    g.hud.root.append(this.fadeEl);
    this.miniCtx = g.hud.miniCanvas.getContext('2d');
    const onResize = () => (this.miniDirty = true);
    addEventListener('resize', onResize);
    addEventListener('orientationchange', onResize);

    // ---- discovery
    this.discovered = new Set(st.save.discovered);
    for (const p of POIS) this.poiY.set(p.id, p.y ?? g.terrain.heightAt(p.x, p.z));

    // ---- saving
    const q = new URLSearchParams(location.search);
    const cheats = q.has('lvl') || q.has('gear');
    // the posts where the props stand them (the unstuck facility wakes the drifter at one)
    g.unstuck.posts = (id) => this.props.travelSpot(id);
    g.unstuck.safe.record(g.player.pos.x, g.player.pos.y, g.player.pos.z);
    // (the saved spot itself is placed by Game.boot once every solid is built: placeSaved)
    this.autosave = cheats
      ? null
      : new Autosave({
          storage: defaultStorage(),
          world: g.worldStamp,
          get: () => {
            const s = st.save;
            // never the spot he is in now (a car's roof, a crease, the rock): the last open ground, else the post
            s.pos = g.unstuck.spotToSave();
            return s.hp > 0 ? s : { ...s, hp: 1 };
          },
        });
    const save = () => {
      if (!this.forgotten) this.autosave?.request();
    };
    // every milestone asks for a save; Autosave debounces them into one write
    const evs: (keyof GameEvents)[] = [
      'quest:accepted', 'quest:objective', 'quest:completed', 'bounty:claimed', 'player:levelup',
      'poi:discovered', 'item:equipped', 'travel:used', 'collectible:found', 'chest:opened',
      'activity:finished', 'duel:finished', 'happening:ended', 'train:captured',
    ];
    for (const ev of evs) bus.on(ev, save);
    bus.on('enemy:killed', (e) => {
      if (e.boss || e.elite) save();
    });
    const flush = () => {
      if (!this.forgotten) this.autosave?.flush(true);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    addEventListener('pagehide', flush);

    this.ui = { update: (dt) => this.uiUpdate(dt) };
    this.refresh();
  }

  /** Write the save now (Save & Quit). */
  saveNow(): void {
    this.autosave?.flush(true);
  }

  /** Wipe the save and stop writing it (New game, just before the page reloads). */
  forgetSave(): void {
    this.autosave?.dispose();
    this.forgotten = true;
    deleteSave(defaultStorage());
  }
  private forgotten = false;

  // ================================================================== world tick

  update(dt: number): void {
    const g = this.game;
    const pl = g.player;
    this.quests.update(dt, pl.pos);
    if (this.quests.revision !== this.rev) this.refresh();
    this.npcs.update(dt);
    this.holdTalk();
    this.town.update(dt);
    this.chat.update(dt);
    this.props.update(dt);
    if (this.dyingT >= 0) {
      this.dyingT += dt / Math.max(0.2, g.slowmo);
      if (this.dyingT > WAKE - 0.45) this.blackout(true);
    }

    this.placeT -= dt;
    if (this.placeT <= 0) {
      this.placeT = 0.25;
      // (half the canyon goes by in the opening's dark: none of it is found from there)
      if (!g.story?.opening.on) {
        this.checkDiscovery();
        this.checkRegion();
      }
    }
    // the places found on a walk are said in one line, once the walk has gone a few seconds without another
    if (this.found.length) {
      this.foundT += dt;
      this.foundAge += dt;
      if (this.foundT > FOUND_QUIET || this.foundAge > FOUND_MAX) this.sayFound();
    }

    this.saveT += dt;
    if (this.saveT >= AUTOSAVE_EVERY) {
      this.saveT = 0;
      this.autosave?.request();
    }

    // the prompt and the interact button
    let best: Interactable | null = null;
    if (!this.panels.isOpen && !g.state.dead && !this.travelling && !g.story?.opening.busy) {
      const f = pl.forward;
      best = this.interact.pick(pl.pos.x, pl.pos.y, pl.pos.z, f.x, f.z);
    }
    pl.hasPrompt = best !== null;
    if (best !== this.prompted) {
      this.prompted = best;
      g.hud.prompt(best ? best.label : null, best?.icon ?? 'interact');
    }
    if (best && input.pressed('interact')) this.use(best);
  }

  /** Quest state moved: markers, Wen's whereabouts, props. */
  private refresh(): void {
    this.rev = this.quests.revision;
    this.npcs.placeAll((id) => this.quests.stateOf(id));
    for (const [a, tag] of this.npcTags) {
      const mk = a.free ? this.quests.marker(a.def.id) : 'none';
      tag.marker = markerLook(mk);
      // a yellow ! or ? stops them on their round and turns them to the drifter
      a.beckon = mk === 'available' || mk === 'ready';
    }
    this.boardMk = markerLook(boardMarker(this.quests.board(), this.game.state.level));
    this.boardTag.marker = this.boardMk;
    this.props.refresh();
  }

  private use(it: Interactable): void {
    // NPCs, the board and travel announce themselves here; quest props do it in their own use()
    if (it.kind === 'npc' || it.kind === 'board' || it.kind === 'travel') bus.emit('interact', { id: it.id, kind: it.kind });
    it.use();
    this.prompted = null;
    this.game.hud.prompt(null);
  }

  // ================================================================== talking

  /** Who the drifter is talking to, where the talk began, and whether a blow or a fight has broken it. */
  private talkWith: NpcActor | null = null;
  /** Whoever the drifter is talking to now (walkers keep out from between them). */
  get talkPartner(): NpcActor | null {
    return this.talkWith;
  }
  /** When each of them last said their piece (game seconds). */
  private heard = new Map<NpcActor, number>();
  /** The talk under way has a job in it, given or handed in: a fight starting somewhere does not end it. */
  private talkWork = false;
  private talkStart = new THREE.Vector3();
  private talkHurt = false;
  private talkFight = false;

  /** A talk holds the drifter; the world carrying the two apart, a blow or a new fight ends it. */
  private holdTalk(): void {
    const a = this.talkWith;
    if (!a) return;
    if (!a.talking) {
      this.talkWith = null;
      return;
    }
    const g = this.game;
    const p = g.player.pos;
    const holds = talkHolds({
      moved: Math.hypot(p.x - this.talkStart.x, p.z - this.talkStart.z),
      apart: Math.hypot(p.x - a.pos.x, p.z - a.pos.z),
      hurt: this.talkHurt,
      fight: !this.talkFight && !this.talkWork && (g.mobs?.inCombat ?? 0) > 0,
      dead: g.state.dead,
    });
    if (!holds) this.panels.close();
  }

  private talkFrom = new THREE.Vector3();
  private talkAt = new THREE.Vector3();
  private talkTo_ = new THREE.Vector3();
  /** A lamp held up for a face in the dark, while a conversation lasts. */
  private talkKey: PointLight | null = null;

  talkTo(a: NpcActor, chained = false): void {
    if (this.panels.isOpen) return;
    const g = this.game;
    const id = a.def.id;
    if (!chained) bus.emit('npc:talked', { npcId: id });
    const conv = buildConversation(this.quests, id, g.state.level);
    const handIns = conv.turnIns.length > 0;
    this.talkWork = handIns || conv.offers.length > 0;
    a.talking = true;
    this.talkWith = a;
    this.talkStart.copy(g.player.pos);
    this.talkHurt = false;
    // (a fight already on when it began does not end it; one starting does)
    this.talkFight = (g.mobs?.inCombat ?? 0) > 0;
    a.bark = '';
    a.barkLeft = 0;
    g.player.yaw = Math.atan2(a.pos.x - g.player.pos.x, a.pos.z - g.player.pos.z);
    this.frameTalk(a);
    this.panels.openDialogue(conv, () => {
      a.talking = false;
      this.heard.set(a, g.time);
      if (this.talkWith === a) this.talkWith = null;
      if (g.cam.cine?.from === this.talkFrom) g.cam.cine = null;
      if (this.talkKey) lights.remove(this.talkKey);
      this.talkKey = null;
      this.refresh();
      // a hand-in may have unlocked their next job: offer it straight away
      if (handIns && !chained && this.quests.marker(id) === 'available') this.talkTo(a, true);
    });
  }

  /**
   * A conversation is a close shot: the eye comes off the boom to the
   * drifter's shoulder and looks the other party in the face, with the head
   * high in a tall frame so the words have the bottom of the screen.
   */
  private frameTalk(a: NpcActor): void {
    const g = this.game;
    const p = g.player.pos;
    let dx = a.pos.x - p.x;
    let dz = a.pos.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6 || d > 6 || Math.abs(a.pos.y - p.y) > 1.5) return;
    dx /= d;
    dz /= d;
    const fwd = Math.max(-0.2, Math.min(0.5, d - 1.7));
    const portrait = g.gfx.camera.aspect < 1;
    this.talkAt.set(a.pos.x, a.pos.y + (portrait ? 1.27 : 1.5), a.pos.z);
    // over either shoulder, then wider or tighter: the first spot whose sight of the face and the
    // shoulders is clear of colliders and of what is drawn (a porch post has no collider, and stood
    // across half of Fitch). Failing that, the one that sees most of them, clear of colliders.
    let fallback: THREE.Vector3 | null = null;
    let best = -1;
    let picked = false;
    for (const side of TALK_SIDES) {
      for (const s of [1, -1]) {
        this.talkFrom.set(p.x + dx * fwd + dz * side * s, p.y + 1.6, p.z + dz * fwd - dx * side * s);
        // sight to just short of them: their own body is in the way of the last half metre
        this.talkTo_.copy(this.talkAt).sub(this.talkFrom).setLength(Math.max(0.1, this.talkFrom.distanceTo(this.talkAt) - 0.6)).add(this.talkFrom);
        if (!g.physics.lineOfSight(this.talkFrom, this.talkTo_)) continue;
        const seen = this.faceSeen(this.talkFrom, this.talkAt, a);
        if (seen >= FACE_RAYS.length) {
          picked = true;
          break;
        }
        if (seen > best) {
          best = seen;
          fallback = (fallback ?? new THREE.Vector3()).copy(this.talkFrom);
        }
      }
      if (picked) break;
    }
    if (!picked && fallback) this.talkFrom.copy(fallback);
    if (picked || fallback) {
      g.cam.cine = { from: this.talkFrom, at: this.talkAt, fov: portrait ? 54 : 34, blend: 5, cut: true };
      // under the rock a face is a shadow under a hat brim: a lamp from the eye's side picks it out
      if (!this.talkKey && g.terrain.heightAt(a.pos.x, a.pos.z) - a.pos.y > 10) {
        this.talkTo_.lerpVectors(this.talkFrom, this.talkAt, 0.45);
        this.talkTo_.y += 0.35;
        this.talkKey = lights.add(this.talkTo_, 0xffd9a8, 4.2, { priority: 6, intensity: 0.85 });
      }
      return;
    }
  }

  /**
   * How much of the face at `at` and the shoulders under it is in sight from
   * `from` past everything drawn: how many of `FACE_RAYS` (the middle of the
   * face, a hand either side, and the shoulders) get there, each stopping short
   * of the body; the two people in the shot do not count against it.
   */
  private faceSeen(from: THREE.Vector3, at: THREE.Vector3, a: NpcActor): number {
    const g = this.game;
    const mine = (o: THREE.Object3D | null) => {
      for (; o; o = o.parent) if (o === g.player.human.root || o === a.human?.root) return true;
      return false;
    };
    _side.subVectors(at, from).setY(0).normalize();
    _side.set(-_side.z, 0, _side.x);
    let seen = 0;
    for (const [u, v] of FACE_RAYS) {
      _aim.copy(at).addScaledVector(_side, u).sub(from);
      _aim.y += v;
      const far = _aim.length() - 0.35;
      _ray.set(from, _aim.normalize());
      _ray.far = far;
      const hit = _ray.intersectObjects(g.gfx.scene.children, true).some((h) => h.object.visible && (h.object as THREE.Mesh).isMesh && !mine(h.object));
      if (!hit) seen++;
    }
    return seen;
  }

  private readBoard(): void {
    if (this.panels.isOpen) return;
    this.panels.openDialogue(this.daily.atBoard(boardConversation(this.quests, this.game.state.level)), () => this.refresh());
  }

  private openMapAt(poiId: string): void {
    this.panels.open('map');
    this.panels.select(poiId);
  }

  // ================================================================== travel

  travel(poiId: string): void {
    const g = this.game;
    const to = poiById.get(poiId);
    const spot = this.props.travelSpot(poiId);
    if (!to || !spot || this.travelling) return;
    let from = '';
    let fd = Infinity;
    for (const p of POIS) {
      if (!p.travel) continue;
      const d = Math.hypot(p.x - g.player.pos.x, p.z - g.player.pos.z) + Math.abs(this.poiY.get(p.id)! - g.player.pos.y) * 2;
      if (d < fd) {
        fd = d;
        from = p.id;
      }
    }
    this.travelling = true;
    this.fadeEl.classList.add('on');
    setTimeout(() => {
      // cards for places on this side of the ride must not come up on the other
      g.hud.dropBanners((b) => !!b.soft);
      g.player.teleport(spot.x, spot.y + 0.5, spot.z, spot.yaw);
      g.cam.yaw = spot.yaw;
      g.mobs.calm();
      g.unstuck.safe.record(g.player.pos.x, g.player.pos.y, g.player.pos.z);
      bus.emit('travel:used', { from, to: poiId });
      setTimeout(() => {
        // (the place is solid by now: find the camera some room before the fade lifts)
        g.cam.arrive(g.player, spot.yaw, spot.post);
        this.fadeEl.classList.remove('on');
        this.travelling = false;
      }, 180);
    }, 320);
  }

  /**
   * Back where the save was written: its spot when the world is the one it was
   * written in and the spot is open ground, else the nearest open ground to it,
   * else the post nearest to it (docs/SAVES.md). A remastered world never takes
   * a raw spot from an old one.
   */
  /**
   * Set the drifter down where the save left him (docs/SAVES.md). Game.boot
   * calls it after every system with a solid is built (the lift cages and
   * their landing blocks, the mission door): checked before them, a spot in a
   * shaft or a doorway reads as open and he wakes inside a block or the door.
   */
  placeSaved(): void {
    const q = new URLSearchParams(location.search);
    if (q.has('at') || q.has('poi') || q.has('new') || this.game.state.save.playSeconds <= 10) return;
    const l = this.game.loaded;
    this.game.unstuck.placeLoaded(l.spot, l.was);
  }

  // ================================================================== discovery, regions, scripts

  private checkDiscovery(): void {
    const g = this.game;
    const p = g.player.pos;
    for (const poi of POIS) {
      if (this.discovered.has(poi.id) || !findable(poi.id, (id) => this.quests.stateOf(id))) continue;
      if (!inDiscoverRange(p.x, p.y, p.z, poi.x, this.poiY.get(poi.id)!, poi.z)) continue;
      this.discover(poi);
    }
  }

  private discover(poi: Poi): void {
    this.discovered.add(poi.id);
    const save = this.game.state.save;
    if (!save.discovered.includes(poi.id)) save.discovered.push(poi.id);
    bus.emit('poi:discovered', { poiId: poi.id });
    // (a title card across the middle of a fight is in the way: mid-fight, a place found is a line at the side)
    if (discoveryBanner(poi.kind) && this.game.mobs.inCombat === 0) bus.emit('banner', { title: poi.name, sub: poi.travel ? 'Discovered · Hitching post' : 'Discovered', soft: true });
    else {
      // (a walk down Main Street finds five places in half a minute: they are one line, not five)
      if (!this.found.length) this.foundAge = 0;
      this.found.push({ name: poi.name, post: !!poi.travel });
      this.foundT = 0;
    }
  }

  private sayFound(): void {
    const text = discoveryLine(this.found, !this.game.state.getFlag('tip:hitch'));
    if (this.found.some((f) => f.post)) this.game.state.setFlag('tip:hitch', 1);
    this.found = [];
    bus.emit('toast', { text, kind: 'info' });
  }

  /** Black over everything while `on` (a ride, a wake after a death). */
  blackout(on: boolean): void {
    if (this.travelling) return;
    this.fadeEl.classList.toggle('on', on);
  }

  private checkRegion(now = false): void {
    const id = this.regions.at(this.game.player.pos);
    if (id === this.region) {
      this.pendingN = 0;
      return;
    }
    // a step over a border has to hold for two checks (no flicker on the line)
    if (!now && this.region && (id !== this.pendingRegion || ++this.pendingN < 2)) {
      if (id !== this.pendingRegion) {
        this.pendingRegion = id;
        this.pendingN = 1;
      }
      return;
    }
    this.region = id;
    this.pendingN = 0;
    const name = REGION_NAMES[id] ?? id;
    // a card for country already left (still waiting its turn behind others) would name the wrong place
    this.game.hud.dropBanners((b) => !!b.soft && isRegionCard(b) && b.title !== name);
    this.game.hud.setRegion(name);
    bus.emit('region:entered', { regionId: id });
    const seen = `seen:${id}`;
    // (and a country first entered fighting keeps its card for the next time in)
    if (!this.game.state.getFlag(seen) && this.game.mobs.inCombat === 0) {
      this.game.state.setFlag(seen, 1);
      bus.emit('banner', { title: name, sub: REGION_BANDS[id], soft: true });
    }
  }

  private onScript(key: string): void {
    // the quest log may not exist yet while it is being built
    if (recordWorldScript(this.game.state, key) === 'npc' && this.npcs && this.quests) this.npcs.placeAll((id) => this.quests.stateOf(id));
  }

  // ================================================================== real-time tick

  private syncPause(): void {
    const mode = this.panels.current;
    // (a job on the table stops the world too: nothing may take it away before it is answered)
    const full = mode !== null || this.panels.asking;
    if (full !== this.pausedByUs) {
      this.pausedByUs = full;
      this.game.paused = full;
      this.tags.setHidden(full);
    }
    if (this.lastMode === 'shop' && mode !== 'shop') this.autosave?.request();
    this.lastMode = mode;
    if (this.panels.isOpen && this.prompted) {
      this.prompted = null;
      this.game.hud.prompt(null);
    }
  }

  private uiUpdate(dt: number): void {
    const g = this.game;
    // whoever is asking goes on living while the world waits for the answer
    if (this.pausedByUs && this.talkWith) this.npcs.keep(this.talkWith, dt);
    this.chat.tick(dt);
    this.panels.update(dt);
    this.syncPause();
    this.tracker.update();

    // tags follow their owners
    for (const [a, tag] of this.npcTags) {
      tag.dist = a.built && a.human!.root.visible ? a.dist : Infinity;
      tag.bark = a.barkLeft > 0 ? a.bark : '';
      tag.off = a.talking;
    }
    const p = g.player.pos;
    this.boardTag.dist = Math.abs(p.y - this.boardPos.y) > 30 ? Infinity : Math.hypot(p.x - this.boardPos.x, p.z - this.boardPos.z);
    this.tags.update(g.gfx.camera);

    this.miniT -= dt;
    if (this.miniT <= 0 && this.miniCtx && !this.pausedByUs) {
      this.miniT = MINIMAP_EVERY;
      this.drawMinimap(this.miniCtx);
    }
  }

  private drawMinimap(ctx: CanvasRenderingContext2D): void {
    const canvas = this.game.hud.miniCanvas;
    if (this.miniDirty) {
      this.miniDirty = false;
      const css = (canvas.parentElement?.clientWidth ?? 96) || 96;
      const px = Math.round(css * Math.min(2, devicePixelRatio || 1));
      if (px !== canvas.width) {
        canvas.width = px;
        canvas.height = px;
      }
      this.miniSize = px;
    }
    const size = this.miniSize;
    this.panels.drawMinimap(ctx, size);

    // quest markers over people and the board
    const pl = this.game.player.pos;
    const R = size / 2;
    const s = size / MINI_SPAN;
    const r = Math.max(5, size * 0.055);
    const lim = R - r - 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `700 ${Math.round(r * 1.5)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1, r * 0.22);
    for (const [a, tag] of this.npcTags) this.miniMark(ctx, tag.marker, a.pos.x - pl.x, a.pos.z - pl.z, a.pos.y - pl.y, R, s, r, lim);
    this.miniMark(ctx, this.boardMk, this.boardPos.x - pl.x, this.boardPos.z - pl.z, this.boardPos.y - pl.y, R, s, r, lim);
  }

  private miniMark(ctx: CanvasRenderingContext2D, m: MarkerLook, dx: number, dz: number, dy: number, R: number, s: number, r: number, lim: number): void {
    if (!m.glyph || Math.abs(dy) > 40) return;
    const ox = dx * s;
    const oz = dz * s;
    if (ox * ox + oz * oz > lim * lim) return;
    const x = R + ox;
    const y = R + oz;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = m.tone === 'gold' ? '#f4b93e' : '#b9b2a6';
    ctx.strokeStyle = '#2a160d';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a160d';
    ctx.fillText(m.glyph, x, y + r * 0.08);
  }
}
