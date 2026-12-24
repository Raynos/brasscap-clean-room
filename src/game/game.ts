// The whole game in one object: owns every system and runs the frame.
import * as THREE from 'three';
import { bus } from '../core/events';
import { steadily } from '../core/steady';
import { input } from '../input';
import { Physics } from '../physics/physics';
import { newGfx, type BaseGfx } from '../base/gfx';
import { tier } from '../base/tier';
import { SUN_DIR } from '../render/atmosphere';
import { B } from '../chars/skeleton';
import { lights } from '../render/lit';
import { catchDraws } from '../render/net';
import { FpsCounter } from '../ui/fps';
import { Hud } from '../ui/hud';
import { LipMark } from '../ui/lip';
import { bootState, LoadProgress } from './front-logic';
import { openFrontDoor, rideAddress } from './front';
import type { Entry } from './entry';
import { APRON, ZONE } from '../world/layout';
import { poi } from '../world/pois';
import { createFarland, streamFarland } from '../world/farland';
import { Terrain } from '../world/terrain';
import type { World } from '../world/world';
import { atOnce, inSlices } from '../world/slices';
import { ridePath } from '../world/ride-path';
import { LateWorld } from './late-world';
import { prepareWorld } from '../world/prepare-world';
import { buildRoadMask } from '../world/roads';
import { finishPacks, loadPacks, PACK_NAMES } from '../world/props/packs';
import { AudioBridge } from './audiobridge';
import { CameraRig } from './camera';
import { built, DrawnNear } from './drawn';
import { PlantLens } from './lens';
import { programs, readySetting, readyTrain } from './setting';
import { layBodies, layFirst, laySamples, type Samples } from './samples';
import { MapRenderer } from '../ui/minimap';
import { sheetsOnTitle } from '../ui/sheets-on-title';
import { Combat } from './combat';
import { DUNGEON_SPAWNS } from './data/dungeon-spawns';
import { kitIds, progress, tonicOf, wellGeared } from './data/kit';
import { SPAWNS } from './data/spawns';
import type { Extras } from './extras';
import { Mobs } from './mobs/mobs';
import { Horse } from './horse';
import { TownDog } from './townDog';
import { Pickups } from './pickups';
import { payEnemyLoot } from './payout';
import { Vfx } from './vfx';
import { Player } from './player';
import type { Carts } from './carts';
import type { Duels } from './duels';
import type { Lariat } from './lariat';
import { Ladders } from './ladders';
import { Coach } from './coach';
import { Eye } from './eye';
import { Vistas } from './vistas';
import { FightCam } from './fightcam';
import { Gauge } from './gauge';
import { cleanAddress, comeBack, guardDevice } from './lost';
import { backHere, watchHere } from './here';
import { besideSave, carries, fromTab } from './here-logic';
import { WorldKeep } from '../render/letgo';
import { firsts } from '../render/firsts';
import { Governor } from './governor';
import type { Handcar } from './handcar';
import type { QueenHunt } from './queen';
import type { Ziplines } from './zipline';
import type { Mission } from './mission';
import { Nets, Watch, WATCH, type Ticks } from './nets';
import { Rides } from './rides';
import { giveRoles } from './roles';
import { Train, type Car } from './train';
import type { BossAgain } from './boss-again';
import { BossStage } from './boss-stage';
import { Solids, standingSolids } from '../world/solids';
import type { RideWorld } from '../world/ride-world';
import { TrainFight } from './trainfight';
import { Rpg } from './rpg/rpg';
import { PlayerState, defaultStorage, deleteSave, newGame, nukeLegacySaves, readKept, readMark, readSave, type SaveMark } from './rules';
import { brasscapStamp } from '../physics/stamp';
import { TownStage } from './town-stage';
import { SetBack } from './setback';
import { harm } from './setback-logic';
import { Unstuck } from './unstuck';
import { Wardrobe } from './wardrobe';
import { seenOn } from './data/wants';
import { bringGangs, bringLookout, rankFoes } from '../chars/folk/foe';
import { bringTown, townAfter } from '../chars/folk/town';
import { bringLeaders } from '../chars/folk/leaders';
import { drifterOf, type Drifter } from '../story/drifters';
import { Story } from '../story/story';
import { windowHeight } from '../ui/window-size';

/** Anything that wants a tick. */
export interface System {
  update(dt: number): void;
  /** Runs before the drifter moves (things that carry them). */
  pre?(dt: number): void;
}

/** How long a first ride waits for its world when all of it is on this side of the line already, ms. */
const MOMENT = 1500;
/** And so long is waited for it before the ride is laid by itself, where it may be there at once, ms. */
const WHOLE = 2500;
/** The eyes of somebody on a carriage roof, over the rails. */
const _roof = new THREE.Vector3(0, 5.5, 0);
/** The most the title waits, once the first picture is out, for what is met next to be made ready, ms. */
const SETTLE = 1500;

export class Game {
  gfx!: BaseGfx;
  /** What the story's scenes are made of, made ready ahead (samples.ts). */
  samples?: Samples;
  physics!: Physics;
  terrain!: Terrain;
  world!: World;
  player!: Player;
  cam!: CameraRig;
  hud!: Hud;
  fps!: FpsCounter;
  vfx!: Vfx;
  mobs!: Mobs;
  combat!: Combat;
  sound!: AudioBridge;
  pickups!: Pickups;
  /** Quests, NPCs, talking, menus, map, discovery, saving. */
  rpg!: Rpg;
  train!: Train;
  /** The train's cars, if a first ride has built them ahead of the train itself. */
  cars?: Car[];
  /** One of each body of a first ride, laid out while the last of it was on its way (samples.ts). */
  bodies?: THREE.Group;
  extras!: Extras;
  /** What the town, the Halt and Boot Hill show of the story (data/town-stages.ts). */
  townStage!: TownStage;
  rides!: Rides;
  carts!: Carts;
  duels!: Duels;
  mission!: Mission;
  ladders!: Ladders;
  lariat!: Lariat;
  zipline!: Ziplines;
  queen!: QueenHunt;
  handcar!: Handcar;
  /** Keeps the fight in frame: room for big foes, a turn toward them on a phone. */
  fightCam!: FightCam;
  /** Kessler's bay: called, ridden, leapt off onto the train. */
  horse!: Horse;
  dog!: TownDog;
  /** The Tin Hand crew aboard, Boiler Bess, and the capture. */
  trainFight!: TrainFight;
  /** The bosses' own shots: how they come in, and the last blow. */
  bossStage!: BossStage;
  bossAgain!: BossAgain;
  /** The Count: scenes, the opening, the chase, the ending (src/story). */
  story!: Story;
  /** Level, health, bags, quests: everything that is saved. */
  state!: PlayerState;
  /** The stamp of the world as built at boot (physics/stamp.ts): a save's spot is kept only under the same stamp. */
  worldStamp = '';
  /** The built world, while a first ride is on its way to it (late-world.ts). */
  late?: LateWorld;
  /** The loaded save's spot, when written in this very world (still to be checked for open ground), and the spot it held at all. */
  loaded: { spot: [number, number, number] | null; was: [number, number, number] | null; stale: boolean; mark?: SaveMark } = { spot: null, was: null, stale: false };
  private readonly wardrobe = new Wardrobe();
  /** Never stuck in the world: the safe spot, the stuck watch, the Unstuck button. */
  unstuck!: Unstuck;
  setBack!: SetBack;
  /** Game clock (seconds), stops while paused. */
  time = 0;
  private readonly stops = new Set<string>();
  /**
   * Stop the world, or let it go, by name: it goes on when nobody holds it, so a panel that closes over
   * the title or a page of the story does not set it going behind them.
   */
  stop(who: string, on: boolean): void {
    if (on) this.stops.add(who);
    else this.stops.delete(who);
  }
  get paused(): boolean {
    return this.stops.size > 0;
  }
  /** The ride is over and the country is not in yet: nothing on the screen moves, and there is nothing better to do than to build it. */
  get waiting(): boolean {
    return this.stops.has('terrain');
  }
  /** (By no name: the title, a lost device, the tools.) */
  set paused(on: boolean) {
    this.stop('game', on);
  }
  /** Hit-stop: seconds of near-frozen time left. */
  private freezeLeft = 0;
  /** Slow motion multiplier (duels, killing blows); eases back to 1. */
  slowmo = 1;
  private slowmoHold = 0;
  /**
   * A camera that takes over while it is set, also while the game is paused: the title's slow drift.
   * Called with real seconds; it places the camera and returns the point the near shadows centre on.
   */
  titleCam: ((real: number, cam: THREE.PerspectiveCamera) => THREE.Vector3) | null = null;
  /** Real seconds spent under a title camera: the sky and the river keep moving while the game clock is stopped. */
  private drift = 0;
  private face = new THREE.Vector3();
  readonly systems: System[] = [];
  /** Ticked every frame with real time, also while paused (menus, minimap). */
  readonly uiSystems: System[] = [];
  private last = 0;
  /** What a system throws is caught here, and the frame goes on (nets.ts). */
  readonly nets = new Nets({
    now: () => performance.now() / 1000,
    name: (who) => this.nameOf(who),
    save: () => void this.rpg?.saveNow(),
    back: (why, must) => void comeBack(this, why, must ? 'must' : 'may'),
  });
  /** Real seconds this frame took (Dead Eye is timed by the hand, not by the slowed world). */
  realDt = 0;
  frames = 0;
  /** Debug: a fixed camera for looking at the world (?fly=x,y,z,yawDeg,pitchDeg[,fov]). */
  fly: number[] | null = null;
  /** Smoothed CPU ms per frame, for the adaptive resolution. */
  ms = 0;

  static async boot(canvas: HTMLCanvasElement, ui: HTMLElement, entry?: Entry): Promise<Game> {
    const g = new Game();
    performance.mark('boot:game code');
    // Let a title tap paint between module evaluation, HUD layout and GPU setup.
    const paint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    if (entry) await paint();
    // the builds before the world stamp saved a raw spot under other keys: gone, before anything reads a save
    nukeLegacySaves(defaultStorage());
    const hud = new Hud(ui);
    g.hud = hud;
    // the bar follows the load as it really goes (front-logic.ts): each stage says how far it has got
    const load = new LoadProgress();
    load.done('code');
    const show = () => {
      hud.loading(load.fraction, load.label);
      entry?.screen.wait(load.label, load.fraction);
    };
    show();
    if (entry) await paint();
    g.gfx = newGfx();
    guardDevice(g);
    g.fps = new FpsCounter(ui, g.gfx);
    performance.mark('boot:graphics');
    if (entry) await paint();
    // What the first picture needs comes together: the physics, the ground, the lamps along the line and what lays it.
    // What only the built world needs (the rest of the packs, the worker that places it) waits till that is in, and
    // then comes while the systems are made, or while the train is rolling (late-world.ts).
    //
    // On a slow line they come in the order they can be worked on, and two at a time, so that neither it nor we are ever
    // idle: the ground (the line is laid, the train built, and their programs made while the bodies come), the bodies (and
    // theirs while the physics comes), and last the physics, which nothing has to be made ready to be drawn with.
    let sendPhysics!: () => void;
    const starting = new Promise<void>((r) => (sendPhysics = r)).then(() => Physics.create());
    void starting.catch(() => {}); // (awaited below)
    let grounded: Promise<unknown> = Promise.resolve();
    let answered = false;
    /** One of those who ride is here. Nobody, until it is known who. */
    let someone: Promise<unknown> | undefined;
    void entry?.answer.then(() => (answered = true));
    // (while the title waits, the browser writes its own programs for what will slide and fade in play)
    // (?nosheets: without, to time the load by)
    if (entry && !new URLSearchParams(location.search).has('nosheets')) void sheetsOnTitle(ui, () => answered).catch((e) => console.warn('sheets on the title:', e));
    // One build switch returns the ride to complete packs and original textures.
    const stageRide = !!entry && import.meta.env.PROD && import.meta.env.VITE_RIDE_STAGING !== '0';
    const lamps = loadPacks(undefined, stageRide, ['lamps']);
    performance.mark('boot:packs started');
    g.terrain = new Terrain();
    const onWorld = (f: number) => {
      load.set('world', f);
      performance.mark('boot:world ' + f);
      show();
    };
    /** Everybody the first picture has in it: known once the choice is made, and here once they are all in. */
    let cast!: (bodies: Promise<unknown>[]) => void;
    const bodies = new Promise<Promise<unknown>[]>((r) => (cast = r)).then((all) => Promise.allSettled(all));
    let placement: ReturnType<typeof prepareWorld> | undefined;
    let line: Promise<typeof import('../world/ride-world')> | undefined;
    let heights: Promise<void> | undefined;
    let worldProgress = 0, showingWorld = false;
    let ahead: Promise<unknown> = Promise.resolve();
    /** The heights and the light are the bake's own to the last bit. */
    let surveyed: Promise<void> | undefined;
    if (entry) {
      const flags = new URLSearchParams(location.search);
      const { fields, rock, exact } = g.terrain.prime(entry.answer.then(a => a.what === 'new' && !flags.has('opening')));
      heights = fields;
      line = import('../world/ride-world');
      void line.catch(() => {}); // (asked for again where it is needed)
      // (and first of all the rest of the rock beside the line, which the train slows down without)
      // (whoever has chosen is waited for before it. While the title is still being read nobody is, and the country is placed meanwhile)
      ahead = Promise.allSettled([starting, lamps, rock, line]).then(() => (answered ? bodies : undefined)).then(() => g.terrain.askTrack?.());
      grounded = rock.catch(() => {});
      void fields.then(() => performance.mark('boot:fields'), () => {}) // (load() reports errors)
        // (while the title is read there is nothing better to fetch)
        .then(() => (answered ? grounded.then(() => someone) : undefined)).then(sendPhysics);
      surveyed = ahead.then(exact);
      void surveyed.catch(() => {});
      if (!flags.has('kit') && !flags.has('cost') && !flags.has('natoff') && !flags.has('natlog'))
        placement = ahead.then(() => prepareWorld(g.terrain, Promise.all([surveyed, packs]), f => {
          worldProgress = f;
          if (showingWorld) onWorld(f);
        }));
    }
    if (!entry) sendPhysics();
    let packed = false;
    const packs = Promise.all([lamps, ahead.then(() => loadPacks(undefined, stageRide, PACK_NAMES.filter((n) => n !== 'lamps')))]);
    void packs.then(() => (packed = true));
    const answer = await entry?.answer;
    performance.mark('boot:choice ready');
    if (answer?.what === 'new') history.replaceState(null, '', rideAddress(answer.drifter));
    const q = new URLSearchParams(location.search);
    // Once a new drifter has been chosen their download can overlap building
    // the world. Continue still waits for a validated save before picking.
    const staged = stageRide && answer?.what === 'new' && !q.has('opening') && !q.has('oldbody');
    // The train only spawns cutthroats. Continue can start beside any foe.
    const lookout = staged ? grounded.then(() => bringLookout()) : undefined;
    const loadRider = async ({ body, look }: Drifter) => {
      try {
        if (staged) await grounded;
        const { makeFolk } = await steadily(() => import('../chars/folk/folk'));
        const rider = await makeFolk(body, { tier: g.gfx.tier.name, look, renderer: g.gfx.renderer,
          ride: staged });
        rider.who = 'player';
        return rider;
      } catch (e) {
        console.warn(`${body} could not be loaded; the old body stands in`, e);
        return undefined;
      }
    };
    const chosen = answer?.what === 'new' && !q.has('oldbody') ? loadRider(drifterOf(answer.drifter)) : undefined;
    cast([lookout, chosen].filter((p) => p !== undefined));
    if (staged) someone = Promise.race([lookout, chosen]);
    // (the train is made ready while the ground is on its way: it has nothing else to wait for but its lamps)
    const coupled = staged ? lamps.then(() => readyTrain(g)).catch((e) => console.warn('The train is made ready with the first picture instead', e)) : undefined;
    // (and the map in the corner is painted, which the first frame did)
    if (staged) void Promise.all([coupled, heights]).then(() => MapRenderer.ahead(g.terrain)).catch(() => {});
    // the terrain says 0.1 with its manifest, 0.6 with its data fetched, 1 with its mesh built
    await g.terrain.load((f) => {
      performance.mark('boot:ground ' + f);
      if (f <= 0.6) load.set('fetch', f / 0.6);
      else load.set('terrain', (f - 0.6) / 0.4);
      show();
    });
    load.done('terrain');
    const foes = lookout ?? (q.has('oldbody') ? undefined : bringGangs());
    bringLeaders(g.gfx);
    performance.mark('boot:terrain');
    g.gfx.scene.add(g.terrain.group);
    // Tool cameras expect the whole horizon on frame one. Players can start without it.
    const streamFar = bootState(location.search) !== 'play';
    if (!streamFar) g.gfx.scene.add(await createFarland(g.terrain.manifest.far));
    // A new drifter sets out over the line alone, and the country comes after (late-world.ts).
    // (not where all of it has come already and the machine is quick: the country is placed in a moment there, and to set out
    // over the line first cost more than it saved)
    const whole = answer?.what === 'new' && packed && g.gfx.tier.name === 'desktop' && placement
      ? await Promise.race([placement.then(Boolean), new Promise<boolean>((r) => setTimeout(r, WHOLE, false))]) : false;
    const laid = !whole && answer?.what === 'new' && g.terrain.finishGround && placement ? await line?.catch(() => undefined) : undefined;
    const country = laid ? undefined : import('./country-systems');
    void country?.catch(() => {}); // (awaited below)
    let early: { first: RideWorld; list: Solids } | undefined;
    if (laid) {
      showingWorld = true;
      load.set('world', 0.1);
      show();
      await lamps;
      await coupled;
      // (it is laid into a list, and the list stood up when the physics is here)
      const list = new Solids();
      const first = await inSlices(laid.layingLine(g.terrain, list), () => 40, 'line');
      g.world = first.world;
      early = { first, list };
      performance.mark('boot:line');
      g.gfx.scene.add(g.world.group);
      const way = ridePath(g.world.rail.portals.find((p) => p.out < 0)?.s ?? 527);
      const eye = new THREE.Vector3(...way[6]!).add(_roof), to = new THREE.Vector3(...way[18]!).add(_roof);
      g.gfx.resize();
      g.world.dresser.cull(eye);
      g.terrain.cull(eye);
      load.set('world', 0.4);
      show();
      await readySetting(g.gfx, eye, to, 'line');
      performance.mark('boot:setting');
      load.set('world', 0.7);
      show();
      const human = await chosen;
      if (human) {
        g.gfx.scene.add((g.bodies = layBodies(human)));
        await readySetting(g.gfx, eye, to, 'bodies');
        performance.mark('boot:bodies');
      }
      load.done('world');
      show();
    }
    const physics = await starting;
    g.physics = physics;
    load.done('physics');
    performance.mark('boot:physics');
    show();
    physics.setTerrain(g.terrain.chunks);
    performance.mark('boot:rock index');
    if (early) {
      const { first, list } = early;
      first.solids = await inSlices(standingSolids(list.list, physics), () => 40, 'stand');
      g.late = new LateWorld(g, first);
    } else {
      showingWorld = true;
      load.set('world', worldProgress);
      show();
      await paint();
      await Promise.all([packs, surveyed]);
      if (!g.terrain.finishGround) await finishPacks();
      performance.mark('boot:packs');
      const packet = await placement;
      if (packet) {
        performance.mark('boot:worker ready');
        g.terrain.setRoadMask(buildRoadMask((x, z) => g.terrain.heightAt(x, z)));
        const { assemble } = await import('../world/assemble');
        g.world = assemble(packet, g.terrain, physics, onWorld);
      } else {
        const { buildWorld } = await steadily(() => import('../world/world'));
        g.world = buildWorld(g.terrain, physics, onWorld);
      }
      load.done('world');
      performance.mark('boot:world ready');
      // the world stamp: every static solid buildWorld placed and the baked rock, before a save is read
      g.worldStamp = brasscapStamp(physics, (x, z) => g.terrain.heightAt(x, z), undefined,
        // (of the rock as it was baked: what travels is rounded, world/rock-pack.ts)
        g.terrain.manifest.stream?.rock);
      performance.mark('boot:stamp');
    }
    show();
    await paint();
    // the render base bakes fixed lamp light onto the floor under each lamp: tell it where that floor is
    // (the lowest of five rays, one straight down and four a metre out: a lamp's own post, or the table
    // it hangs over, is not its floor)
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3();
    // Asked again for every body near, every frame, for the shade at its feet: 80 rays and as many KB
    // thrown away. So what was found is kept for the hand's breadth it was found at, for a second or two.
    const found = new Map<number, number | null>();
    let foundAt = 0;
    (g.gfx as { floorUnder?: (p: THREE.Vector3) => number | null }).floorUnder = (p) => {
      if (g.time - foundAt > 1.5 || g.time < foundAt || found.size > 2000) {
        found.clear();
        foundAt = g.time;
      }
      const key = ((Math.round(p.x * 8) & 8191) * 8192 + (Math.round(p.z * 8) & 8191)) * 4096 + (Math.round(p.y * 5) & 4095);
      const was = found.get(key);
      if (was !== undefined) return was;
      let low: number | null = null;
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const hit = physics.raycast(from.set(p.x + dx, p.y, p.z + dz), down, 24);
        if (hit && (low === null || hit.point.y < low)) low = hit.point.y;
      }
      found.set(key, low);
      return low;
    };
    // and whether a house or a rock close by has taken the sun from a figure (it lays a softer shade then)
    (g.gfx as { sunBlocked?: (p: THREE.Vector3) => boolean }).sunBlocked = (p) => !!physics.raycast(from.copy(p).addScaledVector(SUN_DIR, 0.8), SUN_DIR, 40);
    g.gfx.scene.add(g.world.group);
    g.gfx.shadows.farDirty = true;

    if (staged || answer?.what === 'continue') await foes;
    if (entry && !entry.unchanged()) {
      // A different tab played on during the download. Show its current slot.
      location.replace(location.pathname);
      return g;
    }
    const storage = defaultStorage();
    if (answer?.what === 'new') deleteSave(storage);
    let saved = q.has('new') || answer?.what === 'new' ? null : readSave(storage, undefined, g.worldStamp);
    const mark = readMark(storage);
    // back on a fresh page, in the same tab: where he stood, and what the browser would not store
    // (and Continue on the title, in whatever tab: the same spot too)
    const here = q.has('back') ? fromTab() : answer?.what === 'continue' ? besideSave() : null;
    cleanAddress();
    const kept = carries(here, mark);
    const carried = kept && readKept(kept, g.worldStamp);
    if (here && carried) {
      saved = carried;
      mark.run = here.run;
      mark.rev = here.rev;
    }
    if (answer?.what === 'continue' && !saved?.data) {
      location.replace(location.pathname);
      return g;
    }
    // which of the three drifters: from the save, or as just chosen on the siding (front.ts)
    const pick = q.get('drifter') ?? saved?.data?.flags.drifter;
    const rider = drifterOf(pick);
    const body = q.has('oldbody') ? undefined : await (chosen ?? loadRider(rider));
    g.player = new Player(physics, g.gfx.scene, pick == null ? undefined : rider.look, body);
    g.player.bed = (x, z) => g.terrain.heightAt(x, z);
    g.cam = new CameraRig(g.gfx.camera, physics);
    g.cam.plants = new PlantLens(g.world.group, g.world.dresser);
    // what the director judges a picture by: everything built (plants fade of themselves, lens.ts)
    const drawn = (g.cam.director.drawn = new DrawnNear());
    drawn.add(g.world.group, built);
    g.gfx.keep = new WorldKeep(g.world.group, g.terrain.group);
    performance.mark('boot:player');
    g.state = new PlayerState(saved?.data ?? newGame());
    if (q.has('drifter')) g.state.setFlag('drifter', rider.id);
    g.townStage = new TownStage(g);
    g.loaded = { spot: saved?.spot ?? null, was: saved?.data?.pos ?? null, stale: !!saved?.stale, mark };
    const at = q.get('at');
    const start = poi(q.get('poi') ?? 'north_trailhead');
    let sx = start?.x ?? 250;
    let sz = start?.z ?? 8;
    let sy = g.terrain.heightAt(sx, sz) + 0.5;
    let yaw = start?.yaw ?? 0;
    if (at) {
      const p = at.split(',').map(Number);
      sx = p[0]!;
      sy = p[1]!;
      sz = p[2]!;
      yaw = ((p[3] ?? 0) * Math.PI) / 180;
    }
    const fly = q.get('fly');
    if (fly) {
      g.fly = fly.split(',').map(Number);
      const look = q.get('look');
      if (look) {
        // aim at a point instead of giving angles
        const t = look.split(',').map(Number);
        const dx = t[0]! - g.fly[0]!;
        const dy = t[1]! - g.fly[1]!;
        const dz = t[2]! - g.fly[2]!;
        g.fly[5] = g.fly[3] ?? 0;
        g.fly[3] = (Math.atan2(dx, dz) * 180) / Math.PI;
        g.fly[4] = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
      }
      ui.style.display = 'none';
      if (!at) {
        sx = g.fly[0]!;
        sz = g.fly[2]!;
        sy = g.terrain.heightAt(sx, sz) + 0.5;
      }
    }
    g.player.teleport(sx, sy, sz, yaw);
    g.cam.director.cutTo(yaw);
    g.unstuck = new Unstuck(g);

    // ---- cheats for testing: ?lvl=8&gear (the kit a well-geared drifter has at that level, data/kit.ts) or ?gear=id,id
    if (q.has('lvl')) g.state.save.level = Math.max(1, Math.min(20, Number(q.get('lvl'))));
    if (q.has('gear')) {
      const level = g.state.save.level;
      const named = q.get('gear');
      const kit = named && named !== '1' ? named.split(',') : kitIds(wellGeared(level));
      for (const id of kit) {
        g.state.giveItem(id, 1);
        g.state.equip(id);
      }
      g.state.giveItem('dynamite_stick', 12);
      g.state.giveItem(tonicOf(level), 5);
      g.state.addMoney(Math.max(250, Math.round(progress().money[level] ?? 0)));
    }
    if (q.has('lvl') || q.has('gear')) g.state.revive(1);

    input.attach(canvas);
    performance.mark('boot:teleport');
    hud.bind(g);
    g.vfx = new Vfx(g.gfx.scene);
    g.vfx.setFires(g.world.dresser.fires);
    g.mobs = new Mobs(g);
    // ?peace: an empty zone, for looking at the world and testing rides
    if (!q.has('peace')) g.mobs.addSpawns([...SPAWNS, ...DUNGEON_SPAWNS]);
    g.pickups = new Pickups(g);
    g.combat = new Combat(g);
    g.mobs.onDrops = (m, drops) => payEnemyLoot(g, m, drops);
    g.systems.push(g.combat, g.mobs, g.pickups);
    g.sound = new AudioBridge(g);
    g.systems.push(g.sound);
    g.rpg = new Rpg(g, storage);
    g.systems.push(g.rpg);
    performance.mark('boot:combat and rpg');
    g.uiSystems.push(g.rpg.ui);
    g.train = new Train(g);
    g.systems.push(g.train);
    performance.mark('boot:train');
    // (the cars are built things too, and a lens can be too near to one)
    for (const v of g.train.vehicles) drawn.add(v.node, () => true, true);
    // (and nobody on a platform is looked at from over the line with a train on it)
    const gauge = new Gauge(g.train);
    g.cam.keepOff = gauge.room;
    g.systems.push({ update: (dt) => gauge.update(dt, g.player.pos) });
    g.systems.push(g.townStage);
    g.bossStage = new BossStage(g);
    g.trainFight = new TrainFight(g);
    g.systems.push(g.trainFight);
    g.rides = new Rides(g);
    g.systems.push(g.rides);
    g.ladders = new Ladders(g);
    g.systems.push(g.ladders);
    // (what is only met off the train: a first ride has it with the country, late-world.ts)
    if (!g.late) {
      const { countrySystems } = await country!;
      g.systems.push(...atOnce(countrySystems(g)));
    }
    // (after every boss's own system: it plays what they ask for)
    g.systems.push(g.bossStage);
    g.horse = new Horse(g);
    g.systems.push(g.horse);
    g.vfx.dustFeet = (out) => {
      const bones = g.player.human.rig.bones;
      bones[B.footL]!.getWorldPosition(out[0]!);
      bones[B.footR]!.getWorldPosition(out[1]!);
      if (!g.horse.present || !g.horse.body.root.visible) return 2;
      for (let i = 0; i < 4; i++) g.horse.body.hoof(i, out[i + 2]!);
      return 6;
    };
    g.dog = new TownDog(g);
    g.systems.push(g.dog);
    g.fightCam = new FightCam(g);
    g.systems.push(g.fightCam);
    g.systems.push(new Eye(g));
    g.systems.push(new LipMark(g));
    g.systems.push(new Vistas(g));
    g.systems.push(new Coach(g));
    g.systems.push(new Governor(g));
    // after everything that moves: the scenes, the opening, the count
    g.story = new Story(g);
    g.systems.push(g.story);
    // last: judged after everything that moves or carries the drifter has had its turn
    g.setBack = new SetBack(g);
    g.systems.push(g.setBack);
    g.systems.push(g.unstuck);
    // the saved spot, now every solid is built (the lifts' landing blocks, the mission door): never before
    g.rpg.placeSaved();
    backHere(g, saved?.stale ? null : here); // (a spot in a world that has changed since is no spot)
    watchHere(g);
    const feet = new THREE.Vector3();
    bus.on('player:step', ({ speed }) => {
      if (speed > 4.5) g.vfx.dust(feet.copy(g.player.pos), speed > 7 ? 0.7 : 0.35, undefined, g.player.vel, 'boot');
    });
    bus.on('player:roll', () => g.vfx.dust(feet.copy(g.player.pos), 1.6, undefined, g.player.forward, 'dodge'));
    bus.on('player:jump', () => g.vfx.dust(feet.copy(g.player.pos), 0.6));
    bus.on('player:levelup', ({ level }) => {
      g.hud.showBanner(`Level ${level}`, 'You feel the mesa give a little', true);
      // XP arrives on the killing blow, one tick before the director takes
      // the roof. Leave the reward intact without a ring across the shot.
      if (g.state.sceneHeld || g.story.director.filming || g.queen?.mob?.dead) return;
      g.vfx.glitter(g.player.center(feet), 50);
      g.vfx.ring(g.player.pos, 0.3, 5, 0.7, [6, 4.4, 1.6]);
      g.slow(0.4, 0.35);
    });
    addEventListener('resize', () => g.resize());
    addEventListener('orientationchange', () => setTimeout(() => g.resize(), 250));
    g.resize();

    bus.on('player:land', ({ impact }) => {
      g.cam.land(impact);
      if (impact > 3) g.vfx.dust(feet.copy(g.player.pos), Math.min(3, impact * 0.22));
      const hurt = g.player.iframes <= 0 && g.player.mode !== 'dead' ? harm(impact, g.state.maxHp) : 0;
      // (from a rim it is no death: setback.ts has him back at the edge)
      if (g.setBack.takes(hurt)) return;
      if (hurt > 0) {
        g.state.damage(hurt, 'fall');
        g.cam.shake(Math.min(1, 0.3 + hurt / g.state.maxHp));
        g.sound.cue('hit_heavy', g.player.pos);
        bus.emit('toast', { text: hurt >= g.state.maxHp ? 'A long way down.' : 'Hard landing.', kind: 'info' });
      }
    });

    load.done('systems');
    performance.mark('boot:systems');
    // (the worker failed or was refused: the same is worked out here, and it holds the game up)
    const arriving = g.late?.arrive(placement!.then(async (p) => (await surveyed, p) ?? (await import('../world/placement')).construct((await import('../world/fields')).survey(g.terrain), () => {})));
    void arriving?.catch((e) => {
      console.error(e);
      g.stop('terrain', true);
      g.hud.showBanner('The maps could not load', 'Reconnect and reload to continue', true);
    });
    show();
    await paint();
    // (a line so quick that the world is all but there: a moment more, and the ride begins in it)
    if (g.late && packed) await Promise.race([g.late.known, new Promise((r) => setTimeout(r, MOMENT))]);
    if (g.late?.near) {
      g.late.begin();
      await arriving;
    }
    // Pose once using the same simulation and camera as every subsequent
    // frame. The first picture doubles as warm-up. Keep the clock stopped
    // until the GPU has finished it, including when returning to a save.
    openFrontDoor(g, answer?.what === 'continue' || q.has('back')); // (`back` is out of the address by now)
    // The first pose uses the middle mesh already in the body file. Wait
    // until it is on screen before asking for a close-up of the player.
    const deferNear = body?.pin === null;
    if (deferNear) body.pin = 'mid';
    g.last = performance.now();
    const dt = g.advance(await new Promise<number>(resolve => requestAnimationFrame(resolve)));
    input.endFrame();
    performance.mark('boot:warm start');
    // (the longest stage of all on a machine quick at everything else: with no word from it the bar stood at 88 for seconds)
    load.set('warmup', 0.2);
    show();
    const lot = layFirst(g);
    await g.gfx.firstRender(dt, g.time + g.drift);
    load.set('warmup', 0.7);
    show();
    // (then what the lens turns to next, and what the first picture leaves to the second: the shade in corners, the light meter)
    const made = firsts();
    if (made) made.room = () => g.room();
    await made?.settle(SETTLE);
    g.gfx['draw'](performance.now());
    g.gfx['meter']();
    if (made) made.missed.length = 0;
    performance.measure('startup:programs', { start: 0, detail: programs(g.gfx) });
    performance.mark('boot:settled');
    load.done('warmup');
    show();
    g.frames++;
    entry?.screen.close();
    hud.loaded();
    performance.mark('boot:frame');
    if (deferNear) body.pin = null;
    (window as unknown as { __bc: unknown }).__bc = { game: g, input, THREE, bus };
    g.last = performance.now();
    bus.onThrow = g.nets.heard;
    catchDraws(g.gfx.renderer);
    requestAnimationFrame(g.frame);
    g.keepWatch();
    performance.mark('boot:ready');
    g.late?.shown();
    // (on a slow line the country comes before whoever is in it)
    const stands = arriving?.catch(() => {}) ?? Promise.resolve();
    // (the country's files are in when it is known where everything stands. While it is put together, half a minute on a slow
    // phone, the line belongs to what the ride's end needs: the far rock and whoever is in the scenes there, who are never
    // filmed in a stand-in's body. The town's wardrobe, more than a megabyte, is for after them)
    const known = g.late ? placement?.then(() => {}, () => stands) ?? stands : stands;
    const filmed = known.then(() => (g.story.opening.on ? g.story.bringFirst() : undefined)).catch(() => {});
    if (streamFar) {
      const land = known.then(() => g.terrain.askGround?.());
      if (g.late) townAfter(land);
      void g.finishLandscape(stands);
    }
    void filmed.then(() => {
      void body?.finishLocks();
      if (staged) void bringGangs();
      void bringTown(q.has('oldbody'));
    });
    g.samples = laySamples(g, lot);
    return g;
  }

  /** `built`: the world stands. */
  private async finishLandscape(built: Promise<void>): Promise<void> {
    const terrain = this.terrain;
    if (terrain.finishGround) {
      // The train can keep moving through the cab scene. Hold only the
      // dark cut to the bank, including on an immediate skip.
      const gate = { update: () => {
        if (this.story.opening.on && !this.state.getFlag('opening:bank')) return;
        if (this.frames < 2) return;
        this.stop('terrain', true);
        this.hud.showBanner('Riding in the maps', 'Waiting for the rest of the country');
        this.uiSystems.splice(this.uiSystems.indexOf(gate), 1);
      } };
      this.uiSystems.push(gate);
      const publish = () => {
        this.physics.setTerrain(terrain.chunks);
        // (all of what is near at once only if he stands and waits for it: at one go it was 50 ms of a frame on a slow phone)
        this.physics.streamTerrain(this.player.pos, this.paused);
        this.gfx.shadows.farDirty = true;
      };
      // (asked for until it is here: what has come stays, and the gate holds the edge of it meanwhile)
      for (; terrain.finishGround; ) {
        try {
          if (terrain.finishTrack) {
            await terrain.finishTrack();
            publish();
            performance.mark('boot:track');
          }
          await built;
          void finishPacks().then(() => performance.mark('boot:detail'));
          await terrain.finishGround(() => this.late?.slice ?? (this.waiting ? 40 : 4));
          publish();
          performance.mark('boot:country');
          this.gfx.keep = new WorldKeep(this.world.group, terrain.group);
        } catch (error) {
          console.warn('The rest of the country did not come; asking again', error);
          if (this.stops.has('terrain')) this.hud.showBanner('Riding in the maps', 'The connection is slow. Still trying');
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
      const i = this.uiSystems.indexOf(gate);
      if (i !== -1) this.uiSystems.splice(i, 1);
      this.stop('terrain', false);
    }
    await streamFarland(this.gfx.scene, terrain.manifest.far, () => this.story.opening.on);
  }

  resize(): void {
    this.gfx.resize();
    this.hud.layout();
  }

  /** Freeze the action for a beat: the crunch of a heavy hit. */
  hitstop(seconds: number): void {
    this.freezeLeft = Math.max(this.freezeLeft, seconds);
  }

  /** Slow time to `scale` for `seconds` of real time, then ease back. */
  slow(scale: number, seconds: number): void {
    this.slowmo = Math.min(this.slowmo, scale);
    this.slowmoHold = Math.max(this.slowmoHold, seconds);
  }

  private frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const t0 = performance.now();
    let dt = 0;
    try {
      dt = this.advance(now);
      this.nets.fine(this);
    } catch (e) {
      this.nets.core(this, e);
    }
    this.nets.one(this.parts.ranks, dt);
    try {
      this.gfx.render(dt, this.time + this.drift);
      this.nets.fine(this.gfx);
      this.pictures++;
    } catch (e) {
      this.nets.core(this.gfx, e);
    }
    input.endFrame();
    const spent = performance.now() - t0;
    this.ms = this.ms * 0.95 + spent * 0.05;
    this.fps.frame(now, spent);
    this.frames++;
  };

  /** Pictures drawn whole: a frame whose drawing threw is not one. */
  pictures = 0;

  /** The parts of a frame that are no system of their own and that one can play without, each with its own turn in the net. */
  private readonly parts: Record<'world' | 'effects' | 'lamps' | 'hud' | 'ranks' | 'looks', Ticks> = {
    world: { update: (dt) => this.world.update(dt, this.gfx.camera.position, !!this.state.getFlag('script:pumps:running')) },
    effects: { update: (dt) => this.vfx.update(dt, this.gfx.camera, windowHeight(), this.gfx.height / Math.min(devicePixelRatio || 1, this.gfx.tier.maxDpr)) },
    lamps: { update: (dt) => lights.update(dt, this.gfx.camera.position, this.time, this.realDt) },
    hud: { update: (dt) => this.hud.update(dt) },
    ranks: { update: () => rankFoes(this.mobs.list, this.gfx.camera, this.realDt) },
    looks: {
      update: (dt) => {
        this.wardrobe.follow(this.player.human, seenOn(this.state.save));
        this.player.human.update?.(dt, this.gfx.camera);
        giveRoles(this.player.human.material, this.horse.body.material, this.player.mode === 'ride', this.mobs.list, this.mobs.focus);
      },
    },
  };

  /** What something is called here, by the name of the field that holds it. */
  private nameOf(who: object): string {
    if (who === this) return 'the frame';
    for (const from of [this, this.parts, this.rpg]) for (const [k, v] of Object.entries(from ?? {})) if (v === who) return k;
    const i = this.systems.indexOf(who as System);
    return i < 0 ? 'something on the screen' : `system ${i}`;
  }

  /** Looks once a second whether the picture still comes, and asks for a fresh page when it does not (nets.ts). */
  private keepWatch(): void {
    const watch = new Watch();
    const device = (this.gfx.renderer as unknown as { backend: { device?: EventTarget & { queue: { onSubmittedWorkDone(): Promise<unknown> } } } }).backend.device;
    let owes = false;
    const paid = (): void => void (owes = false);
    // (what the card finds wrong it says later, by itself, and drops all it was given with it)
    let refused = 0;
    device?.addEventListener('uncapturederror', () => refused++);
    let dots = devicePixelRatio;
    setInterval(() => {
      // (dragged to a screen of other dots the window may keep its size, and then nobody says so)
      if (dots !== devicePixelRatio) {
        dots = devicePixelRatio;
        this.resize();
      }
      const shown = document.visibilityState === 'visible';
      const wrong = watch.look(performance.now(), shown, this.pictures, owes, refused);
      refused = 0;
      // (what it refuses may be a small thing: then a fresh page or two must do)
      if (wrong) comeBack(this, `the picture: ${wrong}`, wrong === 'refused' ? 'may' : 'must');
      if (owes || !shown || !device) return;
      owes = true;
      device.queue.onSubmittedWorkDone().then(paid, paid);
    }, WATCH.every);
  }

  /** What a frame may spend now on getting ready what is still to come (render/firsts.ts), ms. */
  private room(): number {
    const { player: p, cam } = this;
    const way = cam.yaw + cam.pitch;
    const moved = this.rested.at.distanceToSquared(p.pos) > 0.01 || Math.abs(this.rested.way - way) > 0.01;
    if (moved || (this.mobs.inCombat ?? 0) > 0 || this.story.director.scene) {
      this.rested.at.copy(p.pos);
      this.rested.way = way;
      this.rested.from = performance.now();
    }
    // (nobody plays just now: a page is open, somebody talks, he has stood a while)
    if (this.paused || this.rpg.panels.isOpen) return 10;
    if (performance.now() - this.rested.from > 2500 && tier.idleRoom) return tier.idleRoom;
    // (a frame that is done early has the time anyway)
    return this.ms < 8 ? 2 : 0;
  }
  private readonly rested = { at: new THREE.Vector3(), way: 0, from: performance.now() };

  private advance(now: number): number {
    const real = Math.min(0.05, Math.max(0.0005, (now - this.last) / 1000));
    this.last = now;
    this.realDt = real;
    input.beginFrame(real);

    let dt = real;
    if (this.paused) dt = 0;
    else {
      if (this.slowmoHold > 0) this.slowmoHold -= real;
      else this.slowmo += (1 - this.slowmo) * Math.min(1, real * 5);
      dt *= this.slowmo;
      if (this.freezeLeft > 0) {
        this.freezeLeft -= real;
        dt *= 0.04;
      }
    }

    // A blow's flash on the drifter fades on the clock, not the game's: faded by game time it stayed lit
    // through hit-stop, slow motion and his whole death, and hid the flinch and the fall.
    const flash = this.player.human.material.uniforms.uFlash;
    if (flash && !this.paused) flash.value = Math.max(0, flash.value - real * 5);

    if (dt > 0) {
      this.time += dt;
      const p = this.player;
      this.state.update(dt);
      this.cam.look(real);
      const nets = this.nets;
      nets.pre(this.systems, dt);
      // (a fault in his own step must not hold up everybody else's)
      try {
        p.update(dt, this.cam.yaw);
        nets.fine(p);
      } catch (e) {
        nets.core(p, e);
      }
      nets.update(this.systems, dt);
      nets.one(this.parts.world, dt);
      this.physics.streamTerrain(p.pos);
      this.physics.step();
      this.cam.update(real, p);
      if (this.fly) {
        const f = this.fly;
        const c = this.gfx.camera;
        const yw = ((f[3] ?? 0) * Math.PI) / 180;
        const pt = ((f[4] ?? 0) * Math.PI) / 180;
        c.position.set(f[0]!, f[1]!, f[2]!);
        c.lookAt(f[0]! + Math.sin(yw) * Math.cos(pt), f[1]! + Math.sin(pt), f[2]! + Math.cos(yw) * Math.cos(pt));
        if (f[5] && c.fov !== f[5]) {
          c.fov = f[5];
          c.updateProjectionMatrix();
        }
      }
      nets.one(this.parts.effects, dt);
      nets.one(this.parts.lamps, dt);
    } else if (this.rpg.panels.asking) {
      // the world waits on an answer; the shot of whoever asks still comes on, and the thumb still leans it
      this.cam.look(real);
      this.cam.update(real, this.player);
    }
    this.nets.update(this.uiSystems, real);
    this.nets.one(this.parts.hud, real);
    if (this.titleCam) {
      this.drift += real;
      this.gfx.shadowFocus.copy(this.titleCam(real, this.gfx.camera));
      this.world.dresser.cull(this.gfx.camera.position);
    } else this.gfx.shadowFocus.copy(this.player.pos);
    // a talk's close-up: the render base holds a reflector to the speaker's face
    const partner = this.rpg.talkPartner;
    (this.gfx as { portrait?: THREE.Vector3 | null }).portrait = partner ? this.face.copy(partner.pos).setY(partner.pos.y + 1.6) : null;
    this.terrain.cull(this.gfx.camera.position);
    this.nets.one(this.parts.looks, dt);
    return dt;
  }
}
