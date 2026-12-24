// The RPG layer, wired into the running game in one place: the quest log,
// the people of the mesa, talking, the bounty board, quest props, hitching
// posts and fast travel, the menu panels, the minimap, the quest tracker,
// discovery and regions, world-script flags and saving.
//
//   game.rpg = new Rpg(game);       // after game.combat
//   game.systems.push(game.rpg);    // world tick (stops while paused)
//   game.uiSystems.push(game.rpg.ui) // real-time tick (panels, minimap, tags)

import { TalkAhead } from '../../story/ahead';
import { MADE_WITH } from '../../story/credits';
import { readyLines, speak } from '../../story/voices';
import { DialogueMotion } from '../../chars/dialogueMotion';
import '../../ui/rpg.css';
import * as THREE from 'three';
import { bus, type GameEvents } from '../../core/events';
import { input } from '../../input';
import { lights, type PointLight } from '../../render/lit';
import { afterTalk } from '../director-logic';
import { stamp } from '../../ui/stamp';
import { MINI_SPAN } from '../../ui/minimap';
import { liftWalk } from '../../ui/map/long-drop';
import { Panels } from '../../ui/panels';
import { LOOKOUTS, POIS, type Poi } from '../../world/pois';
import type { Game, System } from '../game';
import { QuestLog } from '../quests/questlog';
import { Autosave, defaultStorage, deleteSave } from '../rules/save';
import { inPlay, quitToTitle } from '../front';
import {
  boardConversation,
  boardMarker,
  buildConversation,
  gazeYaw,
  talkShot,
  type Speaker,
  wakeYaw,
  discoveryBanner,
  CLAIM,
  discoveryLine,
  EXTRA_ANCHORS,
  findable,
  inDiscoverRange,
  Interactions,
  markerLook,
  recordWorldScript,
  arriving,
  hidePlaces,
  regionWarning,
  REGION_NAMES,
  RegionMap,
  talkHolds,
  UNDERHALT_STRIP,
  wakesAtUnderhalt,
  type Interactable,
  type MarkerLook,
} from './logic';
import { NpcActors, type NpcActor } from './npcs';
import type { TownLife } from './townlife';
import { Chat } from './chat';
import { Daily } from './daily';
import { RpgProps } from './props';
import { Tags, type Tag } from './tags';
import { Waymark } from '../../ui/map/waymark';
import { Tracker } from './tracker';
import { inWorkings, MINE_REGIONS, RegionLabel } from './region-label';

/** Where the bounty board stands on Main Street (src/world/places/brasscap.ts). */
const BOARD_AT = { x: 221.2, z: 64.2 };
/** Places found are said together: after this long with no other found, or this long after the first. */
const FOUND_QUIET = 8;
const FOUND_MAX = 30;
/** combat.ts wakes the dead this long after the fall (its slowed clock): the black goes down just before. */
const WAKE = 3.4;
const AUTOSAVE_EVERY = 30;
const _aim = new THREE.Vector3();
const _to = new THREE.Vector3();
const REGION_TITLES = new Set<string>(Object.values(REGION_NAMES));
/** A region's "you are entering" card (soft, titled with the region's name). */
const isRegionCard = (b: { title: string }): boolean => REGION_TITLES.has(b.title);
const MINIMAP_EVERY = 0.1;
const PLACE_EVERY = 0.25;

/** What the audio bridge offers for the volume sliders (optional: compiles without it). */
interface VolumeSink {
  setVolumes(master: number, music: number, sfx: number, voice: number): void;
}

const poiById = new Map(POIS.map((p) => [p.id, p]));

export class Rpg implements System {
  readonly quests: QuestLog;
  readonly panels: Panels;
  /** Everything you can press F / tap the prompt on. Add your own with `rpg.interact.add({...})`. */
  readonly interact = new Interactions();
  readonly npcs: NpcActors;
  /** Townsfolk on Main Street and drifters on the roads. */
  town!: TownLife;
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
  private readonly waymark = new Waymark();
  readonly autosave: Autosave | null;
  private readonly fadeEl: HTMLElement;
  private readonly miniCtx: CanvasRenderingContext2D | null;
  private miniSize = 0;
  private miniDirty = true;
  private miniT = 0;
  private rev = -1;
  private pausedByUs = false;
  private lastMode: string | null = null;
  private prompted: Interactable | null = null;
  private promptLabel?: string;
  private promptIcon?: string;
  /** The person the prompt offers to talk to, where they stand (the camera sets the two side by side: fightcam.ts). */
  get facing(): { x: number; y: number; z: number } | null {
    return this.prompted?.kind === 'npc' ? this.prompted.pos : null;
  }
  private placeT = 0;
  /** Seconds since a death on combat.ts's slowed clock, or -1 (the wake's fade). */
  private dyingT = -1;
  /** Places found and not yet said: one line for a walk past several (discoveryLine). */
  private found: { name: string; post: boolean }[] = [];
  private foundT = 0;
  private foundAge = 0;
  private pendingRegion = '';
  private inTransit = false;
  private readonly regionLabel = new RegionLabel();
  private saveT = 0;
  private readonly discovered: Set<string>;
  private readonly poiY = new Map<string, number>();
  private travelling = false;

  constructor(private readonly game: Game, private readonly storage = defaultStorage()) {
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
      // A correction onto open ground sends the same event as a death.
      // Only a genuine wake can bypass the arrival delay.
      const waking = this.dyingT >= 0;
      this.dyingT = -1;
      // the HUD starts clean under the black: no banner, no target bar, the place he wakes in
      g.hud.reset();
      g.mobs.focus = null;
      this.found = [];
      this.checkRegion(0, waking);
      setTimeout(() => this.blackout(false), 420);
    });

    this.regions = RegionMap.fromPois(POIS, EXTRA_ANCHORS, (x, z) => g.terrain.heightAt(x, z));
    this.quests = new QuestLog(st);
    this.quests.regionAt = (p) => this.regions.at(p);

    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    this.panels = new Panels({
      payroll: () => g.extras?.payroll,
      requestSave: () => this.autosave?.request(),
      root: g.hud.panels,
      state: st,
      quests: this.quests,
      terrain: g.terrain,
      locomotive: () => g.train?.loco,
      player: g.player,
      onOpenChange: () => this.syncPause(),
      travel: (id) => this.travel(id),
      play: (name) => bus.emit('sfx', { name }),
      onFps: (on) => { g.fps.on = on; },
      onBar: (always) => { g.hud.bar.always = always; },
      onVolume: (m, mu, s, v) => (g as unknown as { sound?: VolumeSink }).sound?.setVolumes(m, mu, s, v),
      say: (id, words) => {
        const drifter = Number(st.getFlag('drifter') ?? 0);
        speak(id, drifter);
        const line = this.gestures.line(id, drifter, undefined, words);
        const partner = this.talkWith?.anim;
        if (!line || !partner || game.duels?.active || game.mobs?.inCombat) this.gestures.cut();
        else if (line.who === 'player') this.gestures.cue(line, game.player.anim, partner);
        else this.gestures.cue(line, partner, game.player.anim);
      },
      credits: MADE_WITH,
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
        get near() {
          return self.chat.near;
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
    this.chat = new Chat(g, () => this.npcs.list);
    this.daily = new Daily(g);
    // waypoints to a person point at where they stand, not at their place's POI
    this.quests.npcAt = (id) => this.npcs.get(id)?.pos;
    // and to a hunt, at whoever of them is still standing
    this.quests.markWorld = { foe: (id) => g.mobs.foeAt(id), drop: (id) => g.pickups.lying(id) };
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
      () => g.mobs?.boss?.def.name ?? null,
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
          storage,
          // (a first ride sets out before its world is stamped, late-world.ts: till then nothing is written)
          get world() {
            return g.worldStamp;
          },
          mark: g.loaded.mark,
          may: () => inPlay() && !!g.worldStamp,
          onStorageWarning: (show) => {
            const text = 'Autosave failed. Check browser storage before leaving.';
            if (show) g.hud.toast(text, 'warn');
            else g.hud.messages.unsay(text);
          },
          onStale: () => {
            if (!this.toldStale) bus.emit('toast', { text: 'You have played on in another tab. Nothing is saved here: reload to carry on from there.', kind: 'warn' });
            this.toldStale = true;
          },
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
      if (!this.forgotten) this.autosave?.hide();
    };
    const resume = () => {
      if (document.visibilityState !== 'hidden' && !this.reloadIfStale()) this.autosave?.resume();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
      else resume();
    });
    addEventListener('pagehide', flush);
    // (a page a phone froze, or the back button kept, wakes as it was)
    addEventListener('pageshow', (e) => {
      if (e.persisted) resume();
    });
    document.addEventListener('resume', resume);

    this.ui = { update: (dt) => this.uiUpdate(dt) };
    this.refresh();
  }

  private toldStale = false;

  /** This page's game is older than the one stored: load that one. (What was played here was written as it was left.) */
  reloadIfStale(): boolean {
    if (this.forgotten || !this.autosave?.stale) return false;
    this.autosave.dispose();
    location.reload();
    return true;
  }

  /** The browser does not keep the save (game/here.ts carries it from page to page then). */
  get unsaved(): boolean {
    return this.autosave?.unsaved ?? false;
  }

  /** Write the save now (Save & Quit). */
  saveNow(): string | null {
    return this.autosave ? this.autosave.saveNow() : 'Saving is disabled in this session.';
  }

  /** Wipe the save and stop writing it (New game, just before the page reloads). */
  forgetSave(): void {
    this.autosave?.dispose();
    this.forgotten = true;
    deleteSave(this.storage);
  }
  private forgotten = false;

  // ================================================================== world tick

  /** Whoever you walk up to has their voice at hand before they are spoken to: their first words come with it. */
  private readonly talkAhead = new TalkAhead<NpcActor>(
    (a) => this.quests.mayTalk(a.def.id),
    (ids) => readyLines(ids, Number(this.game.state.getFlag('drifter') ?? 0)),
    (a) => this.quests.maySay(a.def.id),
  );

  /** The people of the street and the roads are there (country-systems.ts). */
  settle(make: (tags: Tags) => TownLife): void {
    this.town = make(this.tags);
  }

  update(dt: number): void {
    const g = this.game;
    const pl = g.player;
    this.quests.update(dt, pl.pos);
    if (this.quests.revision !== this.rev) this.refresh();
    this.npcs.update(dt);
    this.down(dt);
    this.holdTalk();
    this.town?.update(dt); // (a first ride sets out without them)
    this.chat.update(dt);
    this.props.update(dt);
    if (this.dyingT >= 0) {
      this.dyingT += dt / Math.max(0.2, g.slowmo);
      if (this.dyingT > WAKE - 0.45) this.blackout(true);
    }

    this.placeT -= dt;
    if (this.placeT <= 0) {
      const elapsed = PLACE_EVERY - this.placeT;
      this.placeT = PLACE_EVERY;
      // (half the canyon goes by in the opening's dark: none of it is found from there)
      if (!this.placesHidden()) {
        if (this.canArrive()) this.checkDiscovery();
        this.checkRegion(elapsed);
        this.talkAhead.step(this.npcs.list, this.quests.revision);
      }
    }
    // the places found on a walk are said in one line, once the walk has gone a few seconds without another
    if (this.found.length && !this.placesHidden() && !this.game.mobs.inCombat) {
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
      // A passing train can offer a jump right through the baggage cart.
      // Keep the paid lift's walk clear, without losing Climb up aboard.
      const skipBoarding = !g.train?.riding && this.quests.objectiveIndex('mq01') === 2 &&
        Math.hypot(pl.pos.x - 264, pl.pos.z - 206) < 26;
      best = this.interact.pick(pl.pos.x, pl.pos.y, pl.pos.z, f.x, f.z, skipBoarding);
    }
    pl.hasPrompt = best !== null;
    // A car can still be in reach when its action changes from boarding
    // to climbing. Compare what we showed, since the car updates in place.
    if (best !== this.prompted || best?.label !== this.promptLabel || best?.icon !== this.promptIcon) {
      this.prompted = best;
      this.promptLabel = best?.label;
      this.promptIcon = best?.icon;
      g.hud.prompt(best ? best.label : null, best?.icon ?? 'interact');
    }
    if (best && input.pressed('interact')) this.use(best);
  }

  get climbOffered(): boolean {
    return this.prompted?.icon === 'climb';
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
  private readonly gestures = new DialogueMotion();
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

  /** Asked for from the saddle: it begins when the drifter's feet are on the ground, or soon after. */
  private getDown: { to: NpcActor; chained: boolean; left: number } | null = null;
  private down(dt: number): void {
    const d = this.getDown;
    if (!d) return;
    const pl = this.game.player;
    d.left -= dt;
    if (d.left > 0 && (this.game.horse?.mounted || pl.mode !== 'move' || !pl.grounded)) return;
    this.getDown = null;
    if (!this.game.horse?.mounted && !this.game.state.dead) this.talkTo(d.to, d.chained);
  }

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

  private talkAt = new THREE.Vector3();
  /** A lamp held up for a face in the dark, while a conversation lasts. */
  private talkKey: PointLight | null = null;

  talkTo(a: NpcActor, chained = false): void {
    // (nor in a scene: one that breaks in on a talk ends it, and the next job is not offered behind it)
    if (this.panels.isOpen || input.heldBy('scene')) return;
    const g = this.game;
    if (g.horse?.mounted) {
      // out of the saddle first, and then the talk: from up there her head is in the picture
      g.horse.dismount();
      this.getDown = { to: a, chained, left: 1.2 };
      return;
    }
    const id = a.def.id;
    const onBench = id === 'sato' && a.sits && this.quests.objectiveIndex('mq01') === 1;
    this.npcs.beginTalk(a, chained);
    const conv = buildConversation(this.quests, id, g.state.level);
    const handIns = conv.turnIns.length > 0;
    this.talkWork = handIns || conv.offers.length > 0;
    g.combat.putAway();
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
      this.npcs.endTalk(a);
      this.heard.set(a, g.time);
      if (this.talkWith === a) this.talkWith = null;
      // (seen by nobody: the talk's shot still has the picture)
      if (g.cam.director.live('talk')) {
        const p = g.player.pos;
        const first = onBench && this.quests.objectiveIndex('mq01') === 2 ? liftWalk(p)?.pts[0] : undefined;
        g.cam.director.cutTo(first ? Math.atan2(first.x-p.x,first.z-p.z) : afterTalk(g.cam.yaw, Math.atan2(a.pos.x-p.x,a.pos.z-p.z)));
      }
      g.cam.director.drop('talk');
      if (this.talkKey) lights.remove(this.talkKey);
      this.talkKey = null;
      this.refresh();
      // a hand-in may have unlocked their next job: offer it straight away
      if (handIns && !chained && this.quests.marker(id) === 'available') this.talkTo(a, true);
    });
  }

  /**
   * A conversation is a close shot of the one who speaks, the head high in a
   * tall frame so the words have the bottom of the screen: from anywhere, the
   * whole face (logic.ts `talkShot`).
   */
  private frameTalk(a: NpcActor): void {
    const g = this.game;
    const p = g.player.pos;
    this.shoot(a.sits ? { pos: a.pos, yaw: a.homeYaw, low: true } : { pos: a.pos, turn: (yaw) => (a.yaw = yaw) });
    // under the rock a face is a shadow under a hat brim: a lamp from the eye's side picks it out
    if (!this.talkKey && g.terrain.heightAt(a.pos.x, a.pos.z) - a.pos.y > 10) {
      _aim.set(p.x, p.y + 1.95, p.z).lerp(this.talkAt, 0.45);
      this.talkKey = lights.add(_aim, 0xffd9a8, 4.2, { priority: 6, intensity: 0.85 });
    }
  }

  /** Cut to `who`, and turn them to the lens in the same cut. */
  private shoot(who: Speaker): void {
    const { cam, player } = this.game;
    cam.director.ask('talk', talkShot(who, player.pos, this.talkAt));
    // (the place is found now: whoever speaks is turned to it before the first picture)
    cam.director.setShot(0);
    const to = this.gaze(who.pos);
    if (to) who.turn?.(Math.atan2(to.x - who.pos.x, to.z - who.pos.z));
  }

  private gazeAt = new THREE.Vector3();
  /** The point they look at who stand at `pos`, if they are the ones who speak in the picture: null, wherever they like. */
  gaze(pos: { x: number; y: number; z: number }): THREE.Vector3 | null {
    const { player, cam: { director: d } } = this.game;
    if (d.talkOut === null || Math.hypot(this.talkAt.x - pos.x, this.talkAt.z - pos.z) > 0.3 || Math.abs(this.talkAt.y - pos.y) > 2) return null;
    const yaw = gazeYaw(pos, player.pos, d.talkEye, d.talkOut);
    return this.gazeAt.set(pos.x + Math.sin(yaw) * 1.6, d.talkEye.y, pos.z + Math.cos(yaw) * 1.6);
  }

  /** Who spoke last in passing: what follows on a choice is said by them too. */
  private spoke: { name: string; who: Speaker } | null = null;

  /**
   * A word with somebody who has no quests: a keeper behind their counter, a stranger on the road. The same picture as
   * every other talk. Without `who` it is the one of that name who spoke last, if the drifter is still with them.
   */
  aside(name: string, lines: Parameters<Panels['openAside']>[1], choices: Parameters<Panels['openAside']>[2] = [], who?: Speaker): void {
    const { player, cam } = this.game;
    if (!who && this.spoke?.name === name && Math.hypot(this.spoke.who.pos.x - player.pos.x, this.spoke.who.pos.z - player.pos.z) < 5) who = this.spoke.who;
    this.spoke = who ? { name, who } : null;
    this.panels.openAside(name, lines, choices, () => {
      if (!who) return;
      if (cam.director.live('talk')) cam.director.cutTo(afterTalk(cam.yaw, Math.atan2(who.pos.x - player.pos.x, who.pos.z - player.pos.z)));
      cam.director.drop('talk');
    });
    if (who && this.panels.isOpen) this.shoot(who);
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
      g.cam.director.cutTo(spot.yaw);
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
    const g = this.game, l = g.loaded;
    // everybody is on the platform with the roof coming down: nobody is walked back to it from the last open ground
    if (wakesAtUnderhalt(this.quests)) {
      const s = UNDERHALT_STRIP, at = [s.x, s.y, s.z] as const;
      g.unstuck.placeLoaded(at, at);
      g.player.yaw = g.cam.yaw = s.yaw;
      return;
    }
    g.unstuck.placeLoaded(l.spot, l.was);
    this.faceNext();
  }

  /** Awake, and looking the way the story goes: it was one and the same way for everybody, as often as not their back to it. */
  private faceNext(): void {
    const g = this.game, p = g.player.pos;
    const main = this.quests.waypoints().find((w) => !!w.questId && this.quests.def(w.questId)?.kind === 'main');
    if (!main || g.train?.riding) return;
    const yaw = wakeYaw(p, main, (a) => g.physics.lineOfSight(_aim.set(p.x, p.y + 1.6, p.z), _to.set(p.x - Math.sin(a) * 4, p.y + 2, p.z - Math.cos(a) * 4)));
    if (yaw === null) return;
    g.player.yaw = yaw;
    g.cam.director.cutTo(yaw);
  }

  // ================================================================== discovery, regions, scripts

  private checkDiscovery(): void {
    const g = this.game;
    const p = g.player.pos;
    for (const poi of POIS) {
      if (this.discovered.has(poi.id) || !findable(poi.id, (id) => this.quests.stateOf(id))) continue;
      const l = LOOKOUTS[poi.id];
      if (!inDiscoverRange(p.x, p.y, p.z, poi.x, this.poiY.get(poi.id)!, poi.z) && !(l && inDiscoverRange(p.x, p.y, p.z, l.x, l.y, l.z))) continue;
      this.discover(poi);
    }
  }

  private discover(poi: Poi): void {
    this.discovered.add(poi.id);
    const save = this.game.state.save;
    if (!save.discovered.includes(poi.id)) save.discovered.push(poi.id);
    bus.emit('poi:discovered', { poiId: poi.id });
    // (a title card across the middle of a fight is in the way: mid-fight, or in a scene, a place found is a line at the side)
    if (discoveryBanner(poi) && this.game.mobs.inCombat === 0 && !this.game.story.director.scene) bus.emit('banner', { title: poi.name, sub: poi.travel ? 'Discovered · Hitching post' : 'Discovered', soft: true });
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

  private placesHidden(): boolean {
    const g = this.game;
    return hidePlaces(!!g.story?.opening.on, !!g.story?.director.scene, !!g.train?.scripted, this.quests.objectiveIndex('mq01') === 0);
  }

  private canArrive(): boolean {
    const g = this.game;
    return arriving(g.player.grounded, !!g.horse?.mounted, !!g.train?.riding, !!g.rides?.lifts.some(l => l.riding || l.aboard()));
  }

  private checkRegion(elapsed: number, now = false): void {
    if (this.placesHidden()) return;
    if (!this.canArrive()) {
      if (!this.inTransit) this.game.hud.dropBanners(b => !!b.soft && isRegionCard(b));
      this.inTransit = true;
      this.pendingRegion = '';
      this.regionLabel.sample(null, 0);
      return;
    }
    this.inTransit = false;
    const pos = this.game.player.pos;
    const visit = this.regions.at(pos);
    // Keep quest credit on the existing two checks over a border.
    if (visit !== this.region && (now || !this.region || visit === this.pendingRegion)) {
      this.region = visit;
      bus.emit('region:entered', { regionId: visit });
    }
    this.pendingRegion = visit;

    const below = inWorkings(pos, this.game.terrain.heightAt(pos.x, pos.z));
    const candidate = MINE_REGIONS.has(visit) === below ? visit : this.regions.at(pos, below);
    const before = this.regionLabel.id;
    const id = this.regionLabel.sample(candidate, elapsed, now);
    if (before && before !== candidate) this.game.hud.dropBanners(b => !!b.soft && isRegionCard(b));
    if (!id) return this.game.hud.setRegion('');
    if (id !== candidate) return;
    const firstLift = id === 'sorrow' && Math.hypot(pos.x - 264, pos.z - 206) < 70 &&
      !findable('brasscap_halt', id => this.quests.stateOf(id));
    const name = REGION_NAMES[id] ?? id;
    this.game.hud.setRegion(firstLift ? 'Brasscap Halt' : name);
    if (before === id) return;
    const seen = `seen:${id}`;
    // (and a country first entered fighting keeps its card for the next time in)
    // (nor over a scene: the lift's first ride went past a level 7 place on its way to the town)
    if (!firstLift && !this.game.state.getFlag(seen) && this.game.mobs.inCombat === 0 && !this.game.story.director.scene) {
      this.game.state.setFlag(seen, 1);
      bus.emit('banner', { title: name, sub: regionWarning(id, this.game.state.level), soft: true });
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
      this.game.stop('panel', full);
      this.tags.setHidden(full);
    }
    if (this.lastMode === 'shop' && mode !== 'shop') this.autosave?.request();
    this.lastMode = mode;
    if (this.panels.isOpen && this.prompted) {
      this.prompted = null;
      this.game.hud.prompt(null);
    }
  }

  private hidingPlaces = false;

  private syncPlaceVisibility(): void {
    const hidden = this.placesHidden();
    if (hidden === this.hidingPlaces) return;
    this.hidingPlaces = hidden;
    this.game.hud.hideRegion(hidden);
    if (hidden) {
      this.game.hud.dropBanners(b => !!b.soft && (isRegionCard(b) || POIS.some(p => p.name === b.title)));
      this.pendingRegion = '';
      this.regionLabel.sample(null, 0);
      this.inTransit = true;
    }
  }

  private uiUpdate(dt: number): void {
    const g = this.game;
    this.syncPlaceVisibility();
    // whoever is asking goes on living while the world waits for the answer
    if (this.pausedByUs && this.talkWith) {
      this.npcs.keep(this.talkWith, dt);
      g.player.anim.update(dt);
    }
    this.chat.tick(dt);
    this.panels.update(dt);
    this.syncPause();
    this.tracker.update();

    // tags follow their owners
    for (const [a, tag] of this.npcTags) {
      tag.dist = a.built && a.human!.root.visible ? a.dist : Infinity;
      tag.bark = !g.mobs.inCombat && a.barkLeft > 0 ? a.bark : '';
      tag.off = a.talking;
    }
    const p = g.player.pos;
    this.boardTag.dist = Math.abs(p.y - this.boardPos.y) > 30 ? Infinity : Math.hypot(p.x - this.boardPos.x, p.z - this.boardPos.z);
    this.tags.update(g.gfx.camera, !!g.mobs.inCombat);
    const guiding = !this.pausedByUs && !g.story?.director.scene && !g.mobs.inCombat && !g.train?.riding;
    this.waymark.project(g.hud.root, g.gfx.camera, guiding ? this.panels.walkingAim : undefined);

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
    this.panels.drawMinimap(ctx, size, this.game.cam.yaw);

    // quest markers over people and the board
    const pl = this.game.player.pos;
    const R = size / 2;
    const s = size / MINI_SPAN;
    const r = Math.max(5, size * 0.055);
    const lim = R - r - 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    const px = Math.round(r * 1.5);
    stamp(ctx, m.glyph, `700 ${px}px Georgia, serif`, px, '#2a160d', x, y + r * 0.08);
  }
}
