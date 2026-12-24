// What the player's money has put in the world (data/wants.ts): a cup on Mags's bar, a coat on Odalys's form, a bell on the
// mare, a piano that plays. All that stands in one place is one mesh, built again when something in it is bought, so twenty
// things cost a draw for each place and nothing for each thing. None of it is in the baked town.
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { buyWant, drawStake, getWant, hasWant, rungs, SAVING, saveFor, saving, shown, stakeDue, wantFlag, whyNot } from '../data/wants';
import { input } from '../../input';
import { Sitting } from '../../ui/photograph';
import { SPOTS, type Solid } from '../data/want-spots';
import { stageOf } from '../data/town-stages';
import { BED, worth } from '../data/doors';
import { VOICES } from '../../story/script';
import { CUP_WORDS, SOLD_WORDS, TENTH } from '../../story/want-talk';
import { readyLines } from '../../story/voices';
import { requestSave } from './common';
import { Fireworks } from './fireworks';
import { Major } from './major';
import { Pup } from './pup';
import { HOOKS, onTheGlass, PILLOW, roomNine, roomSolids, toLet, TRUNK, UP as UPSTAIRS } from './room-nine';
import { brassPlate, coatStand, cupOnBar, framed, isPlate, jimsGrave, longCoat, mareBell, rimBench, rocketCrate, stake, stoneTrough, townBoard, townClock } from './want-shapes';

/** The saloon and the store stand on this side of Main Street, their fronts to the west (world/places/brasscap.ts). */
const EAST_X = 238.6;
const WEST = -Math.PI / 2;
/** The Mesa House is across the way. */
const HOUSE = { x: 217.4, z: 78, yaw: Math.PI / 2 };
const BANK_Z = 61.8;
/** Whose things are on the wall: the ones that were brought in. */
const taken = (g: Game): string[] => HOOKS.filter((id) => g.state.save.quests[`bounty_${id}`]?.state === 'done');
/** The card is up while the landing is still being painted; the walls go up from the third stage of the town on, when it is sold (held-rooms.ts `hotel:mine`). */
const roomThere = (g: Game): boolean => shown(g.state, getWant('room')!);
const UP = new THREE.Vector3(0, 1, 0);
const FLOOR = 0.34;
/** In the saloon's frame (world/places/rooms.ts): the bar's face and top, and the back wall the piano is against. */
/** The inside of the saloon's back wall: thirteen metres deep, less the wall. */
const BACK = -13 + 0.16;
const BAR = { x: 2.18, z: -6.5, top: FLOOR + 1.09 };

/** The Mercantile's window, in the store's frame. */
const GLASS = { x: -3, z: -0.62, up: 0.58 };

const { bench: RIM, marker: HILL, trough: WATER, count: BOARD, clock: CLOCK, fireworks: CRATE } = SPOTS;
/** Up on a box in the ring of dancers (data/town-people.ts). */
const FIDDLER = { x: 229.9, z: 94.6 };
/** Its seat over the ground, and how far before the middle of it the feet stand (as on the platform, story/sets/bench.ts). */
const SEAT = { top: 0.49, feet: 0.52 };
/** Who lives in Brasscap at each stage of the town, by its own count. */
const SOULS = { 1: 61, 2: 74, 3: 96, 4: 131 } as const;
const souls = (g: Game): number => SOULS[stageOf(g.state.save.quests)] + (hasWant(g.state, 'pup') ? 1 : 0);

interface Place {
  x: number;
  z: number;
  yaw: number;
  /** Drawn within this many metres. */
  far: number;
  /** What it looks like now, as a key: built again when that changes. */
  state(g: Game): string;
  build(m: MeshBuilder, g: Game): void;
  solids?(g: Game): readonly Solid[];
}

const PLACES: Place[] = [
  {
    x: EAST_X, z: 75.2, yaw: WEST, far: 46,
    state: ({ state }) => `${hasWant(state, 'cup')}${hasWant(state, 'piano')}${isPlate(state.getFlag(wantFlag('photo')))}`,
    build(m, { state }) {
      if (hasWant(state, 'cup')) {
        m.push().translate(BAR.x + 0.15, BAR.top, BAR.z - 0.35);
        cupOnBar(m);
        m.pop();
      }
      const plate = state.getFlag(wantFlag('photo'));
      if (isPlate(plate)) {
        m.push().translate(-2.95, FLOOR + 2.02, BACK + 0.01).rotate(0.05, 0, 0);
        framed(m, plate);
        m.pop();
      }
      if (hasWant(state, 'piano')) {
        m.push().translate(-3, FLOOR, BACK);
        brassPlate(m);
        m.pop();
      }
    },
  },
  {
    x: EAST_X, z: 98, yaw: WEST, far: 50,
    state: ({ state }) => `${shown(state, getWant('longcoat')!) && !hasWant(state, 'longcoat')}`,
    build(m, { state }) {
      if (!shown(state, getWant('longcoat')!) || hasWant(state, 'longcoat')) return;
      // (up on a stand right behind the glass of the window left of the door, where one who walks by has it before him)
      m.push().translate(GLASS.x, FLOOR, GLASS.z);
      coatStand(m, GLASS.up);
      m.translate(0, GLASS.up, 0).rotate(0, 0.22, 0);
      longCoat(m);
      m.pop();
    },
    solids: ({ state }) => (shown(state, getWant('longcoat')!) && !hasWant(state, 'longcoat') ? [[GLASS.x, FLOOR + 0.9, GLASS.z, 0.33, 0.9, 0.3]] : []),
  },
  {
    x: RIM.x, z: RIM.z, yaw: 0, far: 90,
    state: ({ state }) => `${shown(state, getWant('bench')!)}${hasWant(state, 'bench')}`,
    build(m, { state }) {
      if (hasWant(state, 'bench')) rimBench(m);
      else if (shown(state, getWant('bench')!)) {
        m.rotate(0, Math.PI, 0);
        stake(m, ['Room for', 'a bench']);
      }
    },
    solids: ({ state }) => (hasWant(state, 'bench') ? SPOTS.bench.solids : []),
  },
  {
    x: WATER.x, z: WATER.z, yaw: WATER.yaw, far: 110,
    state: ({ state }) => `${shown(state, getWant('trough')!)}${hasWant(state, 'trough')}`,
    build(m, { state }) {
      if (hasWant(state, 'trough')) stoneTrough(m);
      else if (shown(state, getWant('trough')!)) stake(m, ['Wanted', 'water']);
    },
    solids: ({ state }) => (hasWant(state, 'trough') ? SPOTS.trough.solids : []),
  },
  {
    x: BOARD.x, z: BOARD.z, yaw: 0, far: 130,
    state: (g) => `${shown(g.state, getWant('count')!)}${hasWant(g.state, 'count') && souls(g)}`,
    build(m, g) {
      if (hasWant(g.state, 'count')) townBoard(m, souls(g));
      else if (shown(g.state, getWant('count')!)) stake(m, ['Wanted', 'a board']);
    },
    solids: ({ state }) => (hasWant(state, 'count') ? SPOTS.count.solids : []),
  },
  {
    x: HILL.x, z: HILL.z, yaw: HILL.yaw, far: 90,
    state: ({ state }) => `${shown(state, getWant('marker')!)}${hasWant(state, 'marker')}`,
    build(m, { state }) {
      if (shown(state, getWant('marker')!)) jimsGrave(m, hasWant(state, 'marker'));
    },
  },
  {
    // (it goes by the clock of whoever is playing: to the minute, and a new one is made when the minute is over)
    x: CLOCK.x, z: CLOCK.z, yaw: 0, far: 120,
    state: ({ state }) => {
      const now = new Date();
      return hasWant(state, 'clock') ? `${now.getHours()}:${now.getMinutes()}` : `${shown(state, getWant('clock')!)}`;
    },
    build(m, { state }) {
      const now = new Date();
      if (hasWant(state, 'clock')) townClock(m, now.getHours(), now.getMinutes());
      else if (shown(state, getWant('clock')!)) stake(m, ['Wanted', 'the time']);
    },
    solids: ({ state }) => (hasWant(state, 'clock') ? SPOTS.clock.solids : []),
  },
  {
    x: CRATE.x, z: CRATE.z, yaw: CRATE.yaw, far: 60,
    state: ({ state }) => `${hasWant(state, 'fireworks')}`,
    build(m, { state }) {
      if (hasWant(state, 'fireworks')) rocketCrate(m);
    },
    solids: ({ state }) => (hasWant(state, 'fireworks') ? SPOTS.fireworks.solids : []),
  },
  {
    ...HOUSE, far: 32,
    state: (g) => (roomThere(g) ? `${hasWant(g.state, 'room')}${hasWant(g.state, 'bed')}${hasWant(g.state, 'wall') && taken(g)}` : ''),
    build(m, g) {
      if (!roomThere(g)) return;
      if (!hasWant(g.state, 'room')) toLet(m);
      else roomNine(m, { bed: hasWant(g.state, 'bed'), wall: hasWant(g.state, 'wall'), taken: taken(g) });
    },
    solids: (g) => (roomThere(g) && hasWant(g.state, 'room') ? roomSolids(hasWant(g.state, 'bed')) : []),
  },
  {
    x: EAST_X, z: BANK_Z, yaw: WEST, far: 40,
    state: ({ state }) => `${hasWant(state, 'stake')}`,
    build(m, { state }) {
      if (!hasWant(state, 'stake')) return;
      m.translate(-2.65, FLOOR + 1.62, 0.035);
      onTheGlass(m);
    },
  },
];

/** Three notes of her own, and the gap after each, seconds. (Sam's four are Sam's: story/story.ts.) */
const TUNE = [['whistle_short', 0.55], ['whistle_long', 1.2], ['whistle_short', 0]] as const;

/** Seconds the piano's roll lasts, and the least between two of its own accord. */
const ROLL = 11;
const REST = 75;

const said = ([id, , , text]: (typeof CUP_WORDS)[number]): { id: string; text: string } => ({ id, text });

export class Wants {
  private readonly made = new Map<Place, { key: string; mesh: THREE.Mesh | null; at: THREE.Vector3; stops: unknown[] }>();
  private bell: THREE.Mesh | null = null;
  private readonly v = new THREE.Vector3();
  private readonly pianoAt: THREE.Vector3;
  private playing = 0;
  private quiet = 12;
  private word = 0;
  private look = 0;

  private readonly pup: Pup;
  /** Made on the first frame: the game makes its horse after its extras (game.ts). */
  private major: Major | null = null;
  /** The mare herself, whichever horse is out: the bell is hers. */
  private mare: Game['horse']['body'] | null = null;
  private sat: THREE.Vector3 | null = null;
  private posing = false;
  /** Mags's plate made ready while the shop is open, so that taking it holds nothing up. */
  private sitting: Sitting | null = null;
  private pumped = -9;
  private readonly rockets: Fireworks;
  /** The fiddler's: seconds until there is something to play again, and whether the drifter was by. */
  private bow = 0;
  private by = false;
  private hour = new Date().getHours();
  private strokes = 0;
  private stroke = 0;
  /** What is left of the tune on the whistle: the note to come, and in how long. */
  private note = -1;
  private noteT = 0;
  private readonly noteAt = new THREE.Vector3();

  constructor(private readonly g: Game) {
    const it = g.rpg.interact;
    // (here and not beside its declaration: `g` is not there yet when the fields are set)
    this.pianoAt = this.spot(EAST_X, 75.2, WEST, -3, 0.9, BACK + 1.2);
    this.pup = new Pup(g, () => {
      readyLines([SOLD_WORDS.pup![0]], 0);
      this.offer('pup', 'June');
    });
    const at = (x: number, z: number, up = 0.4) => new THREE.Vector3(x, g.terrain.heightAt(x, z) + up, z);
    it.add({
      id: 'want:bench', pos: at(RIM.x, RIM.z), radius: 1.7, label: 'The bench', icon: 'peak',
      enabled: () => !this.sat && !g.horse.mounted && g.mobs.inCombat <= 0 && shown(g.state, getWant('bench')!),
      use: () => (hasWant(g.state, 'bench') ? this.sit() : this.offer('bench', 'A stake on the rim')),
    });
    it.add({
      id: 'want:marker', pos: at(HILL.x, HILL.z), radius: 1.9, label: 'A bare grave', icon: 'cross',
      enabled: () => shown(g.state, getWant('marker')!) && !hasWant(g.state, 'marker'),
      use: () => this.offer('marker', 'A bare grave'),
    });
    for (const [id, p, who] of [['trough', WATER, 'A stake in the street'], ['count', BOARD, 'A stake in the street'], ['clock', CLOCK, 'A stake in the street']] as const) it.add({
      id: `want:${id}`, pos: at(p.x, p.z), radius: 1.9, label: 'The stake', icon: 'town',
      enabled: () => shown(g.state, getWant(id)!) && !hasWant(g.state, id) && !g.horse.mounted,
      use: () => this.offer(id, who),
    });
    it.add({
      id: 'want:tune', pos: at(FIDDLER.x, FIDDLER.z, 1.4), radius: 2.6, label: 'The fiddler', icon: 'star',
      enabled: () => this.dancing() && shown(g.state, getWant('tune')!) && !g.horse.mounted && (!hasWant(g.state, 'tune') || this.bow <= 0),
      use: () => (hasWant(g.state, 'tune') ? this.fiddle(true) : this.offer('tune', 'The fiddler')),
    });
    // upstairs in the Mesa House: what is to be had there, and what one does in a room of one's own
    const upstairs = (id: string, spot: { x: number; z: number }, radius: number, icon: string, label: string, when: () => boolean, use: () => void): void => {
      const pos = this.spot(HOUSE.x, HOUSE.z, HOUSE.yaw, spot.x, UPSTAIRS + 0.6, spot.z);
      it.add({ id, pos, radius, label, icon, use, enabled: () => roomThere(g) && Math.abs(g.player.pos.y + 0.6 - pos.y) < 1.3 && when() });
    };
    const has = (id: string): boolean => hasWant(g.state, id);
    const sale = 'The card';
    upstairs('want:room', { x: 3.6, z: -1.9 }, 1.7, 'key', 'Read the card', () => !has('room'), () => this.offer('room', sale));
    upstairs('want:bed', { x: 4.2, z: -2.3 }, 1.6, 'tent', 'Bare boards', () => has('room') && !has('bed'), () => this.offer('bed', sale));
    upstairs('want:wall', { x: 2.9, z: -2.75 }, 0.95, 'skull', 'The bare wall', () => has('bed') && !has('wall'), () => this.offer('wall', sale));
    upstairs('want:sleep', PILLOW, 1.25, 'tent', 'Sleep in your own bed', () => has('bed') && worth(g.state.save, BED), () => g.extras.rooms.sleep(0));
    upstairs('want:trunk', TRUNK, 1.25, 'bags', 'Open your trunk', () => has('bed'), () => g.rpg.panels.openShop('trunk', ''));
    this.rockets = new Fireworks(g, at(CRATE.x, CRATE.z));
    it.add({
      id: 'want:rockets', pos: at(CRATE.x, CRATE.z), radius: 1.7, label: 'Light the fuse', icon: 'fire',
      enabled: () => hasWant(g.state, 'fireworks') && !this.rockets.going && !g.horse.mounted && g.mobs.inCombat <= 0,
      use: () => this.rockets.light(),
    });
    it.add({
      id: 'want:pump', pos: at(WATER.x, WATER.z - 1.37, 0.9), radius: 1.6, label: 'Work the pump', icon: 'horseshoe',
      enabled: () => hasWant(g.state, 'trough') && !g.horse.mounted && g.time - this.pumped > 1.2,
      use: () => {
        this.pumped = g.time;
        g.sound.cue('splash', this.v.set(WATER.x, g.terrain.heightAt(WATER.x, WATER.z) + 0.6, WATER.z), 0.4);
      },
    });
    it.add({
      id: 'want:cup', pos: this.spot(EAST_X, 75.2, WEST, BAR.x - 0.55, FLOOR, BAR.z - 0.35), radius: 1.1, label: 'Your cup', icon: 'mug', priority: 0.1,
      enabled: () => hasWant(g.state, 'cup'),
      use: () => {
        g.sound.cue('glasses', g.player.pos, 0.5);
        g.rpg.panels.openAside('Mags', [said(CUP_WORDS[this.word++ % CUP_WORDS.length]!)]);
      },
    });
    it.add({
      id: 'want:piano', pos: this.pianoAt, radius: 1.7, label: 'Start the piano', icon: 'star',
      enabled: () => hasWant(g.state, 'piano') && this.playing <= 0,
      use: () => this.play(),
    });
    g.train.tune = (p) => {
      if (!hasWant(g.state, 'whistle') || g.story?.director.scene) return false;
      this.noteAt.copy(p);
      this.note = this.noteT = 0;
      return true;
    };
    bus.on('money:changed', ({ delta, total }) => this.paid(delta, total));
    g.uiSystems.push({ update: () => this.studio() });
  }

  /** A place in the frame of something that stands at (x, z). */
  private spot(x: number, z: number, yaw: number, lx: number, ly: number, lz: number): THREE.Vector3 {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return new THREE.Vector3(x + lx * c + lz * s, this.g.terrain.heightAt(x, z) + ly, z - lx * s + lz * c);
  }

  /** A word, once, when what is being saved for comes within the purse. */
  private paid(delta: number, total: number): void {
    const want = saving(this.g.state);
    if (!want || delta <= 0 || total < want.price || total - delta >= want.price) return;
    bus.emit('toast', { text: `You can pay for it now. ${want.name}: ${want.at}.`, kind: 'quest', key: 'want-saving' });
  }

  private play(): void {
    this.playing = ROLL;
    this.quiet = REST;
    this.g.sound.cue('piano_roll', this.pianoAt, 1);
  }

  /** Something that stands for itself, with nobody's shop behind it: what it is, what it costs, and the two things to do about it. */
  private offer(id: string, who: string): void {
    const st = this.g.state;
    const x = getWant(id)!;
    const no = whyNot(st, x);
    const on = st.getFlag(SAVING) === id;
    this.g.rpg.panels.openAside(who, [`${x.name}. ${x.note} $${x.price}.`], [
      no ? { label: `$${x.price}: ${no}`, choose: () => undefined } : { label: `Pay $${x.price}`, choose: () => this.pay(id, who) },
      { label: on ? 'Stop saving for it' : 'Save for it', choose: () => (saveFor(st, id), requestSave(this.g)) },
    ]);
  }

  private pay(id: string, who: string): void {
    const g = this.g;
    if (!buyWant(g.state, id)) return;
    g.sound.cue('coin', g.player.pos, 0.8);
    bus.emit('toast', { text: getWant(id)!.got, kind: 'quest' });
    this.look = 0;
    requestSave(g);
    // (off a card on a chair nobody says anything)
    const words = SOLD_WORDS[id];
    if (words && (words[1] === 'june' ? 'June' : VOICES[words[1]]) === who) g.rpg.panels.openAside(who, [said(words)]);
  }

  /** On the bench until the stick is touched, looking at the canyon. */
  private sit(): void {
    const g = this.g, pl = g.player;
    const [x, z] = [RIM.x - 0.4, RIM.z + SEAT.feet];
    const y = g.terrain.heightAt(x, z);
    g.combat.putAway();
    pl.teleport(x, y + 0.03, z, 0);
    pl.anim.stopAll();
    this.sat = new THREE.Vector3(x, y, z);
    g.cam.yaw = 0.25;
  }

  /** What Mags says over the cup next, by its number. */
  nextWord(): string[] {
    return hasWant(this.g.state, 'cup') ? [CUP_WORDS[this.word % CUP_WORDS.length]![0]] : [];
  }

  /** What a keeper has of this when they are talked to (rooms.ts): the next thing that is theirs to sell, or what they owe. */
  offers(room: 'bank' | 'hotel', who: string): { label: string; choose(): void }[] {
    const st = this.g.state;
    const next = (room === 'bank' ? ['stake'] : ['room', 'bed', 'wall']).find((id) => shown(st, getWant(id)!) && !hasWant(st, id));
    // (what is said when it is theirs is sent for while the price is read)
    if (next && SOLD_WORDS[next]) readyLines([SOLD_WORDS[next][0]], 0);
    if (next) return [{ label: `${getWant(next)!.name} · $${getWant(next)!.price}`, choose: () => this.offer(next, who) }];
    const due = room === 'bank' ? stakeDue(st) : 0;
    if (due >= 5) readyLines([TENTH[0]], 0);
    return due < 5 ? [] : [{ label: `What has my tenth made? · $${due}`, choose: () => {
      const n = drawStake(st);
      this.g.sound.cue('coin', this.g.player.pos, 0.8);
      bus.emit('toast', { text: `Your tenth: $${n}.`, kind: 'loot' });
      requestSave(this.g);
      this.g.rpg.panels.openAside(who, [said(TENTH)]);
    } }];
  }

  update(dt: number): void {
    const g = this.g;
    this.playing = Math.max(0, this.playing - dt);
    this.quiet -= dt;
    this.pup.update(dt);
    if (!this.major) {
      this.mare = g.horse.body;
      this.major = new Major(g, () => this.offer('horse', 'Reed’s yard'));
    }
    this.major.update(dt);
    this.ring();
    this.rest();
    this.rockets.update(dt);
    this.toll(dt);
    this.reel(dt);
    if (this.note >= 0 && (this.noteT -= dt) <= 0) {
      const [cue, gap] = TUNE[this.note]!;
      g.sound.cue(cue, this.noteAt);
      this.noteT = gap;
      this.note = this.note + 1 < TUNE.length ? this.note + 1 : -1;
    }
    if (g.state.getFlag(wantFlag('photo')) === 1 && !this.posing && g.mobs.inCombat <= 0) this.pose();
    // (four times a second is soon enough to see something come up or go out of sight)
    if ((this.look -= dt) > 0) return;
    this.look = 0.25;
    for (const p of PLACES) this.stand(p);
    this.counters();
    // it plays by itself now and then, for whoever is near the doors and not in a fight
    if (this.quiet <= 0 && hasWant(g.state, 'piano') && g.mobs.inCombat <= 0 && !g.story?.director.scene && g.player.pos.distanceToSquared(this.pianoAt) < 26 ** 2) this.play();
  }

  private stand(p: Place): void {
    const g = this.g;
    let was = this.made.get(p);
    if (!was) this.made.set(p, (was = { key: '', mesh: null, at: this.spot(p.x, p.z, p.yaw, 0, 0, 0), stops: [] }));
    const near = was.at.distanceToSquared(g.player.pos) < p.far ** 2;
    if (was.mesh) was.mesh.visible = near;
    const key = p.state(g);
    if (!near || key === was.key) return;
    was.key = key;
    was.mesh?.removeFromParent();
    was.mesh?.geometry.dispose();
    was.mesh = null;
    for (const c of was.stops.splice(0)) g.physics.drop(c);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, p.yaw);
    for (const [x, y, z, hx, hy, hz] of p.solids?.(g) ?? []) {
      const at = this.v.set(x, y, z).applyQuaternion(q).add(was.at);
      was.stops.push(g.physics.addBox(at.clone(), new THREE.Vector3(hx, hy, hz), q));
      this.aside(x, y, z, hx, hy, hz, p.yaw, was.at);
    }
    const m = new MeshBuilder();
    p.build(m, g);
    if (!m.idx.length) return;
    was.mesh = new THREE.Mesh(m.geometry(), g.world.dresser.propMat);
    was.mesh.name = 'bought';
    was.mesh.position.copy(was.at);
    was.mesh.rotation.y = p.yaw;
    was.mesh.castShadow = false;
    was.mesh.receiveShadow = true;
    g.gfx.scene.add(was.mesh);
  }

  /** Is there a dance in the street (its last stage: data/town-people.ts), and nobody shooting? */
  private dancing(): boolean {
    const g = this.g;
    return stageOf(g.state.save.quests) === 4 && g.mobs.inCombat <= 0 && !g.story?.director.scene;
  }

  private fiddle(mine: boolean): void {
    this.bow = (mine ? 25.5 : 12) + 7;
    this.g.sound.cue(mine ? 'fiddle_tune' : 'fiddle_reel', this.v.set(FIDDLER.x, this.g.terrain.heightAt(FIDDLER.x, FIDDLER.z) + 1.9, FIDDLER.z), 1);
  }

  /** The dancers have a reel to dance to; and the drifter's own tune, when it is bought, as they come up. */
  private reel(dt: number): void {
    this.bow -= dt;
    const p = this.g.player.pos;
    const d = Math.hypot(p.x - FIDDLER.x, p.z - FIDDLER.z);
    const near = d < 34 && this.dancing();
    const came = near && !this.by;
    if (near || d > 60) this.by = near;
    if (!near || this.bow > 0) return;
    this.fiddle(came && hasWant(this.g.state, 'tune'));
  }

  /** The clock strikes the hours for whoever is in the street. */
  private toll(dt: number): void {
    const g = this.g;
    const hour = new Date().getHours();
    if (hour !== this.hour) {
      this.hour = hour;
      const near = Math.hypot(g.player.pos.x - CLOCK.x, g.player.pos.z - CLOCK.z) < 90;
      if (near && hasWant(g.state, 'clock') && g.mobs.inCombat <= 0 && !g.story?.director.scene) this.strokes = hour % 12 || 12;
    }
    if (this.strokes <= 0 || (this.stroke -= dt) > 0) return;
    this.strokes--;
    this.stroke = 1.9;
    g.sound.cue('bell_toll', new THREE.Vector3(CLOCK.x, g.terrain.heightAt(CLOCK.x, CLOCK.z) + 3.4, CLOCK.z), 0.35);
  }

  /** Whoever paid stands where it goes up: a step out of it, by the shorter way. */
  private aside(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw: number, at: THREE.Vector3): void {
    const g = this.g, pl = g.player;
    const d = pl.pos.clone().sub(at).applyAxisAngle(UP, -yaw);
    const [ox, oz] = [hx + 0.5 - Math.abs(d.x - x), hz + 0.5 - Math.abs(d.z - z)];
    if (ox <= 0 || oz <= 0 || Math.abs(d.y + 0.9 - y) > hy + 0.8 || pl.mode !== 'move') return;
    if (ox < oz) d.x += Math.sign(d.x - x || 1) * ox;
    else d.z += Math.sign(d.z - z || 1) * oz;
    d.applyAxisAngle(UP, yaw).add(at);
    pl.teleport(d.x, pl.pos.y + 0.03, d.z, pl.yaw);
  }

  /** Coming up to a keeper, or to the trunk: the sheet is made ready before it is asked for. */
  private counters(): void {
    const g = this.g;
    if (g.mobs.inCombat > 0 || g.story?.director.scene) return;
    const keeper = g.rpg.npcs.list.find((a) => a.def.shop && a.dist < 7);
    if (keeper) g.rpg.panels.prepare(keeper.def.shop!, keeper.def.id);
    else if (hasWant(g.state, 'bed') && this.spot(HOUSE.x, HOUSE.z, HOUSE.yaw, TRUNK.x, UPSTAIRS + 0.6, TRUNK.z).distanceToSquared(g.player.pos) < 49) g.rpg.panels.prepare('trunk', '');
  }

  /** (while the game is held by the shop's sheet) */
  private studio(): void {
    const g = this.g, flag = g.state.getFlag(wantFlag('photo'));
    const due = !this.posing && (flag === 1 || (!flag && g.rpg.panels.atShop === 'shop_saloon' && shown(g.state, getWant('photo')!)));
    if (due) this.sitting ??= new Sitting(g);
    else if (this.sitting) {
      this.sitting.end();
      this.sitting = null;
    }
  }

  /** Sit still: the plate is made on the day it is paid for (and again another time, if it did not come out). */
  private pose(): void {
    this.posing = true;
    const sitting = this.sitting ?? new Sitting(this.g);
    this.sitting = null;
    void sitting.take().then((plate) => {
      if (plate && this.g.state.getFlag(wantFlag('photo')) === 1) {
        this.g.state.setFlag(wantFlag('photo'), plate);
        requestSave(this.g);
      }
      setTimeout(() => (this.posing = false), plate ? 0 : 60000);
    });
  }

  private rest(): void {
    if (!this.sat) return;
    const g = this.g, pl = g.player, a = pl.anim;
    const moved = Math.hypot(pl.pos.x - this.sat.x, pl.pos.z - this.sat.z) > 0.25 || Math.abs(pl.pos.y - this.sat.y) > 0.6;
    const asked = Math.hypot(input.moveX, input.moveY) > 0.2 || (['jump', 'dodge', 'attack', 'aim'] as const).some((k) => input.down(k));
    if (moved || asked || pl.mode !== 'move' || g.state.dead || g.mobs.inCombat > 0) {
      this.sat = a.seat = null;
      a.stop('sit');
      return;
    }
    a.seat ??= { y: SEAT.top, z: -SEAT.feet };
    if (!a.isPlaying('sit')) a.play('sit', { exclusive: false });
  }

  /** The bell hangs from her breast strap, swings with her chest, and is heard when a forefoot comes down. */
  private ring(): void {
    const g = this.g;
    const mare = g.horse;
    if (!mare.present || mare.body !== this.mare || !hasWant(g.state, 'bell')) {
      if (this.bell) this.bell.visible = false;
      return;
    }
    if (!this.bell) {
      const chest = mare.body.rig.bones.find((b) => b.name === 'chest');
      if (!chest) return;
      const m = new MeshBuilder();
      mareBell(m);
      this.bell = new THREE.Mesh(m.geometry(), g.world.dresser.propMat);
      this.bell.name = 'mare-bell';
      // (the ring of the strap is at 1.113 up, 0.827 forward; the chest bone at 1.2, 0.3: chars/mareMesh.ts)
      this.bell.position.set(0, -0.1, 0.545);
      chest.add(this.bell);
    }
    this.bell.visible = true;
    const sp = mare.body.speed;
    this.bell.rotation.x = Math.sin(g.time * 9) * Math.min(0.5, sp * 0.06);
    if (sp > 0.4 && mare.body.struck & 3) g.sound.cue('mare_bell', this.bell.getWorldPosition(this.v), Math.min(0.9, 0.35 + sp * 0.05));
  }

  /** For a check: what is on show, and what one is saving for. */
  report(): { rungs: string[]; saving: string | undefined } {
    return { rungs: rungs(this.g.state).map((r) => `${r.id} ${r.price}`), saving: saving(this.g.state)?.id };
  }
}
