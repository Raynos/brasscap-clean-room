// The game's ears: turns bus events and loose 'sfx' cue names into calls on
// the procedural audio engine (src/audio), and drives the listener, music
// state, ambience beds, positioned loops (river, campfires) and the
// low-health heartbeat from where the player is.
import { CREDITS } from '../story/credits';
import { COUNT } from '../story/roll';
import { ease } from './frames';
import * as THREE from 'three';
import { audio, audioStats, SFX_NAMES, type LoopHandle, type LoopName, type MusicState, type SfxName } from '../audio';
import { HITS, type StingId } from '../audio/stings';
import { bus, type V3 } from '../core/events';
import { hushOf, isUnder, soundscape, type Threat } from '../audio/place';
import { echoes, feel } from '../audio/space';
import type { Ambience, TrainSound } from '../audio/types';
import { GROUP, QUERY_SOLID, QUERY_WORLD_ONLY } from '../physics/physics';
import { atmo } from '../render/atmosphere';
import { HAILS, shoutsOf } from '../story/ahead';
import { callOut, passRemark, readyCalls, readyLines } from '../story/voices';
import { RIVER_Y, riverPath } from '../world/layout';
import { poi } from '../world/pois';
import { getDef } from './data';
import { getEnemy } from './data/enemies';
import type { EnemyDef, WeaponClass } from './defs';
import { NOT_HERE, NO_MUSIC, airIn, blowCues, cutShort, due, roomFor, stillIn, worldIn, type Air } from './foley';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';
import { inVoice, leaveLines, spotLines } from './mobs/shouts';
import { groundOf, type Ground } from './underfoot';

// ================================================================ cues

export interface CueSpec {
  name: SfxName;
  vol?: number;
  pitch?: number;
  /** Seconds after it is asked for. */
  delay?: number;
}
export type CueEntry = SfxName | SfxName[] | CueSpec;

/** A cue resolved to one concrete voice. */
export interface Resolved {
  name: SfxName;
  vol: number;
  pitch: number;
  delay?: number;
}

const SFX = new Set<string>(SFX_NAMES);

/** Gameplay cue name -> engine sound. Cues that already are SfxNames pass straight through. */
export const CUES: Record<string, CueEntry> = {
  // stance
  draw: 'hammer_cock',
  holster: { name: 'hammer_cock', pitch: 0.78, vol: 0.55 },
  // melee
  swing: 'swing_light',
  swing_heavy: 'swing_heavy',
  hit_blade: 'hit_slash',
  hit_heavy: 'hit_blunt',
  // guns (shot_${cls}: the class is 'revolvers', the sound 'shot_revolver')
  shot_revolvers: 'shot_revolver',
  // (a moment after the shot, in its tail: on the same instant the report hid them. The one that puts a man down has weight.)
  hit_bullet: { name: 'impact_flesh', vol: 1.15, delay: 0.06 },
  hit_head: { name: 'impact_flesh', pitch: 1.3, vol: 1.35, delay: 0.06 },
  kill_shot: { name: 'hit_blunt', pitch: 0.72, vol: 0.85, delay: 0.11 },
  enemy_shot: { name: 'shot_revolver', vol: 0.85 },
  // abilities & items
  skill: { name: 'swing_heavy', pitch: 1.35, vol: 0.8 },
  drink: 'heal',
  fuse: 'fuse_light',
  pickup: 'loot',
  // ui-ish aliases
  click: 'ui_click',
  open: 'ui_open',
  close: 'ui_close',
  equip: 'ui_equip',
  error: 'ui_error',
};

const GUN_SOUND: Partial<Record<WeaponClass, 'revolver' | 'lever' | 'coachgun' | 'buffalo' | 'crank'>> = {
  revolvers: 'revolver',
  lever: 'lever',
  coachgun: 'coachgun',
  buffalo: 'buffalo',
  crank: 'crank',
};
/** The crank gun's reload is a drum changed, not rounds fed: what each of the common cues is with it in the hands. */
const DRUM: Record<string, CueSpec> = {
  reload_open: { name: 'drum_catch' },
  load_round: { name: 'drum_seat' },
  reload_done: { name: 'drum_catch', pitch: 1.3, vol: 0.5 },
};
/** Its six barrels, no two quite alike: a run of them turns over like the wheel it is, where one note would be a machine's. */
const BARRELS = [1, 1.06, 0.97, 1.03, 0.94, 1.045];

/** Cue names nothing maps; filled as they are met (tests read it). */
export const missingCues = new Set<string>();

function pickEntry(e: CueEntry): Resolved {
  if (typeof e === 'string') return { name: e, vol: 1, pitch: 1 };
  if (Array.isArray(e)) return { name: e[Math.floor(Math.random() * e.length)]!, vol: 1, pitch: 1 };
  return { name: e.name, vol: e.vol ?? 1, pitch: e.pitch ?? 1, delay: e.delay };
}

/**
 * Pure cue lookup. `weapon` is the weapon class involved (the player's
 * current weapon for reloads, the shooter's for enemy_shot). Unknown cues
 * return null and are remembered in `missingCues`.
 */
export function resolveCue(cue: string, weapon?: WeaponClass | null): Resolved | null {
  const gun = weapon ? GUN_SOUND[weapon] : undefined;
  if (gun === 'crank' && DRUM[cue]) return pickEntry(DRUM[cue]);
  switch (cue) {
    case 'reload':
      return { name: `reload_${gun ?? 'revolver'}`, vol: 1, pitch: 1 };
    case 'reload_open':
      return { name: gun === 'lever' || gun === 'buffalo' ? 'lever_cycle' : 'hammer_cock', vol: 0.6, pitch: 0.85 };
    case 'load_round':
      return { name: 'shell_drop', vol: 0.9, pitch: 1.5 };
    case 'reload_done':
      return { name: gun === 'lever' || gun === 'buffalo' ? 'lever_cycle' : 'hammer_cock', vol: 1, pitch: 1 };
    case 'enemy_shot':
      return { name: `shot_${gun ?? 'revolver'}`, vol: 0.85, pitch: 0.97 };
  }
  const e = CUES[cue];
  if (e) return pickEntry(e);
  if (SFX.has(cue)) return { name: cue as SfxName, vol: 1, pitch: 1 };
  missingCues.add(cue);
  return null;
}

/** What an enemy sounds like when it turns on you and when it drops. */
export function enemyVoice(d: Pick<EnemyDef, 'id' | 'look' | 'rig' | 'brain'>): { aggro: CueSpec; death: CueSpec } {
  const k = `${d.id} ${d.look}`;
  if (k.includes('silver_queen')) return { aggro: { name: 'queen_roar' }, death: { name: 'queen_roar', pitch: 0.75 } };
  if (d.brain === 'snake') return { aggro: { name: 'rattle' }, death: { name: 'snake_hiss', pitch: 0.8 } };
  if (d.rig === 'serpent') return { aggro: { name: 'wyrm_roar' }, death: { name: 'wyrm_roar', pitch: 0.72, vol: 0.9 } };
  if (d.rig === 'quadruped') {
    if (k.includes('cougar')) return { aggro: { name: 'cougar_snarl' }, death: { name: 'cougar_snarl', pitch: 0.75 } };
    return { aggro: { name: 'growl' }, death: { name: 'coyote_yip', pitch: 0.8 } };
  }
  if (d.rig === 'flyer') {
    if (k.includes('bat')) return { aggro: { name: 'bat_squeak' }, death: { name: 'bat_squeak', pitch: 0.75 } };
    return { aggro: { name: 'vulture_screech' }, death: { name: 'vulture_screech', pitch: 0.8, vol: 0.8 } };
  }
  if (d.rig === 'crawler') return { aggro: { name: 'crawler_chitter' }, death: { name: 'crawler_chitter', pitch: 0.7 } };
  return { aggro: { name: 'shout', vol: 0.8 }, death: { name: 'death', vol: 0.9 } };
}

// ================================================================ music

export interface MusicInputs {
  prev: MusicState;
  dead: boolean;
  /** Seconds of victory sting left (boss kill). */
  victory: number;
  /** Seconds left of a boss's own finish (audio/stings.ts): it has the air to itself, and no fight tune comes back after it. */
  finish?: number;
  /** A boss or elite is fighting the player. */
  boss: boolean;
  /** Any enemy is fighting the player. */
  combat: boolean;
  /** Seconds since the last enemy dropped aggro. */
  sinceCombat: number;
  /** Metres of rock above the player's head (terrain top minus player y). */
  overhead: number;
  /** Horizontal metres to Brasscap, Infinity when not on the town's level. */
  townDist: number;
  /** A quick-draw stand-off is on: everything else waits. */
  duel?: boolean;
  /** Which boss it is, when one with music of their own is fighting. */
  bossId?: string;
  /** Riding the train. */
  riding?: boolean;
  /** How high the player stands. */
  y?: number;
  /** Horizontal metres to Boot Hill or the mission, whichever is nearer. */
  gravesDist?: number;
  /** What the story is doing: everybody out of the mine, the count at the halt, or a place for the main theme. */
  story?: 'run' | 'count' | 'theme' | 'silence' | 'ending_home' | null;
  /** The ending on the train, which has pieces of its own even over the fight (queen.ts `tune`). */
  ending?: MusicState | null;
}

/** Bosses with a track of their own. Boiler Bess has the train's. */
const THEIRS: Record<string, MusicState> = { boss_deacon: 'flock', boss_crowe: 'tinplate', boss_silver_queen: 'queen', boss_bess: 'train',
  // (they had none of their own: the Queen's was lent to one, the raiders' to the others)
  boss_old_thunder: 'thunder_fight', boss_ma_hobb: 'thunder_fight', elite_lariat_lou: 'thunder_fight' };
/** Who has pieces of music of their own for the turn and the end of the fight: the pack they are in (tools/audio/stings.py). */
export const PIECES: Record<string, string> = {
  boss_old_thunder: 'boss_thunder', boss_ma_hobb: 'boss_hobb', elite_lariat_lou: 'boss_lou', boss_bess: 'boss_bess',
  boss_deacon: 'boss_deacon', boss_crowe: 'boss_crowe', boss_silver_queen: 'boss_queen',
};
/** And what the ending has besides. */
export const ENDING_PACK = 'ending';
/** The recorded pieces to have here with this foe about. */
export const piecesOf = (id: string): string[] => (PIECES[id] ? [PIECES[id]!, 'boss_hold'] : []);
const FIGHTS: ReadonlySet<MusicState> = new Set<MusicState>(['combat', 'boss', 'flock', 'tinplate', 'queen', 'train']);
/** Below this the walls stand over you. */
const DEEP = 150;

/** How long combat music holds after the last enemy lets go. */
export const COMBAT_HOLD = 4;

/** Pure music choice with hysteresis (combat hold, mine, town, canyon and graveyard edges). */
export function decideMusic(i: MusicInputs): MusicState {
  if (i.dead) return 'silence';
  if (i.duel) return 'duel';
  if (i.ending) return i.ending;
  if ((i.finish ?? 0) > 0) return 'silence';
  if (i.victory > 0) return 'victory';
  if (i.boss) return THEIRS[i.bossId ?? ''] ?? 'boss';
  if (i.story && i.story !== 'theme' && i.story !== 'ending_home') return i.story;
  if (i.combat) return i.riding ? 'train' : 'combat';
  if (FIGHTS.has(i.prev) && i.sinceCombat < COMBAT_HOLD) return i.prev;
  if (i.story) return i.story;
  if (i.overhead > 12 || (i.prev === 'mine' && i.overhead > 6)) return 'mine';
  if (i.townDist < 70 || (i.prev === 'town' && i.townDist < 90)) return 'town';
  const graves = i.gravesDist ?? Infinity;
  if (graves < 45 || (i.prev === 'graves' && graves < 65)) return 'graves';
  const y = i.y ?? Infinity;
  if (y < DEEP || (i.prev === 'canyon' && y < DEEP + 25)) return 'canyon';
  return 'explore';
}

/** Under the living there is a tune; under Sato's eleven, Sam and you there is none; and with the morning, the way home. */
export function countTune(t: number): 'count' | 'silence' | 'ending_home' {
  if (t < COUNT.dead - 1.2) return 'count';
  return t < COUNT.length + COUNT.face + COUNT.nothing + COUNT.answer ? 'silence' : 'ending_home';
}

/**
 * Seconds of the main theme still owed to the ending. The names are called and everybody is home: it begins there, and
 * goes on a little after the sheriff has said her thanks. Only as it happens: a save made after it is an ordinary day.
 */
export function endingTheme(was: string | null, is: string, left: number): number {
  if (was === 'active' && is === 'ready') return 150;
  if ((was === 'active' || was === 'ready') && is === 'done') return 45;
  return left;
}

/** How hard it is going, 0..1: how many are at you, how near, and how hurt you are. The drums come in with it. */
export function pushOf(threats: readonly Threat[], hp: number, galloping: boolean): number {
  let n = 0;
  for (const t of threats) if (t.aware) n += THREE.MathUtils.clamp(1.3 - t.d / 70, 0.15, 1);
  if (n === 0) return galloping ? 1 : 0;
  return THREE.MathUtils.clamp(n / 2.5 + (hp < 0.4 ? 0.35 : 0), 0, 1);
}

// ================================================================ rate limits

/** Minimum seconds between two plays of the same sound. */
const GAP: Partial<Record<SfxName, number>> = {
  step_sand: 0.1, step_rock: 0.1, step_wood: 0.1, step_metal: 0.1, step_water: 0.1, tack: 0.2, breath: 0.25,
  coin: 0.07, loot: 0.12, loot_rare: 0.3, xp_tick: 0.25,
  impact_flesh: 0.05, impact_tin: 0.05, impact_rock: 0.05, hit_slash: 0.05, hit_blunt: 0.05,
  pain: 0.7, grunt: 0.5, heartbeat: 0.5, heal: 0.4, shout: 0.8,
  quest_progress: 0.3, ui_click: 0.04, ui_error: 0.25, explosion: 0.06,
};
const DEFAULT_GAP = 0.03;
/** Hard cap on one-shots started in one frame. */
const PER_FRAME = 8;

function nowSec(): number {
  return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
}

// ================================================================ the bridge

const _pos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _v = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const STEP: Record<Ground, SfxName> = { sand: 'step_sand', rock: 'step_rock', wood: 'step_wood', metal: 'step_metal', water: 'step_water' };
const HOOF: Record<Ground, SfxName> = { sand: 'hoof', rock: 'hoof_rock', wood: 'hoof_wood', metal: 'hoof_wood', water: 'step_water' };
/** The cry is one man's, and the drifter is one of three: how much higher or lower hers, the big one's and the young one's is. */
const OWN_CRY = [1.12, 0.8, 0.92];
/** Heard for a long way: what puts the birds up. */
const LOUD = /^(shot_|enemy_shot|explosion|dynamite)/;

export class AudioBridge implements System {
  /** What is sounding, for whoever counts (tools/bots/count.mjs). */
  readonly stats = audioStats;
  readonly audio = audio;
  private readonly last = new Map<string, number>();
  private frameCount = 0;
  private offs: (() => void)[] = [];
  private listener: V3 = { x: 0, y: 0, z: 0 };

  private music: MusicState = 'silence';
  private waiting = true;
  private begun = 0;
  private seen = 0;
  private flowing = 0;
  private push = 0;
  private pushed = 0;
  private sinceCombat = 99;
  private victory = 0;
  private finish = 0;
  private dead = false;
  private underground = false;
  private overhead = 0;

  private envT = 0;
  private readonly amb: Ambience = { wind: 0.2, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 0, insects: 0 };
  private readonly town: { x: number; z: number; y: number } | null;
  private readonly mission: { x: number; z: number; y: number } | null;
  private readonly graves: { x: number; z: number; y: number } | null;
  private townDist = Infinity;
  private riverDist = Infinity;
  private sinceShot = 99;
  private spaceT = 0;
  private readonly rider: TrainSound = { loco: { x: 0, y: 0, z: 0 }, car: { x: 0, y: 0, z: 0 }, speed: 0, riding: false, bore: 0, hid: 0, open: 1, rail: 99, trucks: 8 };
  private railPts: [number, number, number][] | null = null;
  private hooves = 0;
  /** Which of the crank gun's barrels is next. */
  private barrel = 0;
  /** Seconds left of the main theme over the ending, and how the last quest stood when last looked at. */
  private ending = 0;
  private lastQuest: string | null = null;
  /** Seconds of quiet left before the theme answers the whistle. */
  private hushed = 0;
  /** The scene that is on, and how much of it has been heard. */
  private readonly scene = { id: '', t: -1 };
  /** The air of the picture, while that is somewhere else (foley.ts). */
  private air: Air = null;
  /** Nothing is to be heard just now (foley.ts, STILL). */
  private still = false;
  /** Of each creature: which of its attacks was last heard, and how far into it. */
  private readonly blows = new WeakMap<Mob, { n: number; t: number }>();
  private scuttleT = 0;
  /** Those whose words have been fetched, and who has just called something out, and when. */
  private readonly hailed = new WeakSet<Mob>();
  private readonly called = new Map<number, number>();
  /** The nearest thing that goes under the ground: which it is, whether it is under, and the sound it makes there. */
  private readonly under = { uid: -1, down: false, name: '', loop: null as LoopHandle | null };

  private river: LoopHandle | null = null;
  private riverPts: [number, number, number][] | null = null;
  private readonly fires = new Map<THREE.Vector3, LoopHandle>();
  private saloon: LoopHandle | null = null;
  /** The saloon's doors. */
  private readonly bar: V3 | null;

  private hbT = 0;
  private stepSide = false;
  private lastHit = { at: -1, armored: false };
  private raf = 0;

  constructor(private readonly game: Game) {
    audio.prepare();
    const at = (id: string): AudioBridge['town'] => {
      try {
        const p = poi(id);
        return { x: p.x, z: p.z, y: (p as { y?: number }).y ?? game.terrain.heightAt(p.x, p.z) };
      } catch {
        return null;
      }
    };
    this.town = at('brasscap');
    this.mission = at('mission');
    this.graves = at('boot_hill');
    const bar = at('saloon');
    this.bar = bar && { x: bar.x, y: bar.y + 1.6, z: bar.z };
    this.bindUnlock();
    this.bindEvents();
    // The engine schedules music ahead from its own clock; keep it fed even
    // while the game is paused (systems stop ticking then).
    if (typeof requestAnimationFrame !== 'undefined') {
      let prev = nowSec();
      const tick = () => {
        this.raf = requestAnimationFrame(tick);
        const t = nowSec();
        // (the title: nothing else in here runs yet)
        if (this.game.titleCam && this.music !== 'theme') audio.music((this.music = 'theme'), 0);
        audio.update(Math.min(0.1, t - prev));
        prev = t;
        this.frameCount = 0;
      };
      this.raf = requestAnimationFrame(tick);
    }
  }

  // ------------------------------------------------------------ public

  /** Volume sliders, each 0..1 (the pause menu calls this). */
  setVolumes(master: number, music: number, sfx: number, voice = 1): void {
    audio.setVolumes({ master, music, sfx, voice });
  }

  /** A UI sound by cue or SfxName (ui_click, ui_open, coin...). Never positioned. */
  ui(name: string): void {
    this.cue(name);
  }

  /** Play a gameplay cue (same mapping as the 'sfx' event). */
  cue(name: string, pos?: V3, vol = 1): void {
    const g = this.game;
    if (NOT_HERE[this.scene.id]?.has(name)) return;
    if (LOUD.test(name)) this.sinceShot = 0;
    let weapon: WeaponClass | null | undefined;
    const held = g.combat?.current?.cls;
    if (name === 'reload' || name === 'reload_done' || (held === 'crank' && name in DRUM)) weapon = held;
    else if (name === 'enemy_shot' && pos) weapon = this.shooterWeapon(pos);
    const r = resolveCue(name, weapon);
    if (!r) return;
    if (name === 'explosion' && pos && this.dist(pos) > 90) r.name = 'explosion_far';
    if (name === 'shot_crank') r.pitch *= BARRELS[this.barrel++ % BARRELS.length]!;
    if (name === 'death' && !pos) r.pitch *= OWN_CRY[Number(g.state.getFlag('drifter') ?? 0)] ?? 1;
    // the bullet / blade landed: tin men clang instead of thud
    const tin = nowSec() - this.lastHit.at < 0.1 && this.lastHit.armored;
    if ((name === 'hit_bullet' || name === 'hit_head') && tin) {
      r.name = 'impact_tin';
      if (Math.random() < 0.3) this.play('ricochet', { vol: 0.5, delay: 0.1 });
    } else if ((name === 'hit_blade' || name === 'hit_heavy') && tin) this.play('impact_tin', { vol: 0.6 });
    this.play(r.name, { pos, vol: r.vol * vol, pitch: r.pitch, delay: r.delay });
    if (name === 'enemy_shot' && pos) this.whiz(pos);
  }

  /** One of the mare's hooves comes down at `pos` (horse.ts knows when). */
  hoof(pos: V3, vol: number, pitch: number): void {
    const n = this.hooves++;
    audio.play(HOOF[this.ground(pos, true)], { pos, vol, pitch });
    // what she wears creaks and rings, and at a run she blows
    if (n % 3 === 0) this.play('tack', { pos, vol: 0.5 + 0.5 * vol });
    if (vol > 0.7 && n % 4 === 1) this.play('breath', { pos, vol: vol * 0.8 });
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs = [];
    if (this.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf);
    this.river?.stop(0.5);
    this.river = null;
    this.saloon?.stop(0.5);
    this.saloon = null;
    this.under.loop?.stop(0.5);
    this.under.loop = null;
    for (const h of this.fires.values()) h.stop(0.5);
    this.fires.clear();
  }

  /**
   * The title's tap has let us sound already. The engine takes over from the title's theme (audio/door.ts) when frames
   * flow, not on the first: that one can stand for seconds while the shaders are made, and an engine that is not fed
   * is silent, while the title's loop goes round by itself. Nor are the tracks fetched while the world still is.
   */
  private enter(): void {
    const t = nowSec();
    this.begun ||= t;
    this.flowing = t - this.seen < 0.2 ? this.flowing + 1 : 0;
    this.seen = t;
    if (!audio.ready && this.flowing < 8 && t - this.begun < 12) return;
    this.waiting = false;
    if (audio.let && !audio.ready) audio.unlock();
  }

  // ------------------------------------------------------------ frame

  update(dt: number): void {
    const g = this.game;
    this.frameCount = 0;
    if (this.waiting) this.enter();
    const cam = g.gfx.camera;
    cam.getWorldPosition(_pos);
    cam.getWorldDirection(_fwd);
    this.listener.x = _pos.x;
    this.listener.y = _pos.y;
    this.listener.z = _pos.z;
    audio.setListener(_pos, _fwd);

    const mobs = g.mobs;
    if (mobs && mobs.inCombat > 0) this.sinceCombat = 0;
    else this.sinceCombat += dt;
    if (this.victory > 0) this.victory -= dt;
    if (this.finish > 0) this.finish -= dt;
    if (this.hushed > 0) this.hushed -= dt;
    else if (this.ending > 0) this.ending -= dt;
    this.foley();
    this.creatures(dt);

    // low health heartbeat
    const st = g.state;
    const frac = st.maxHp > 0 ? st.hp / st.maxHp : 1;
    if (!st.dead && frac < 0.25) {
      this.hbT -= dt;
      if (this.hbT <= 0) {
        this.play('heartbeat', { vol: 0.7 + (0.25 - frac) * 1.6 });
        this.hbT = frac < 0.12 ? 0.75 : 0.9;
      }
    } else this.hbT = 0;

    this.sinceShot += dt;
    audio.setTrain(this.trainNow());
    this.wyrms();
    this.envT -= dt;
    if (this.envT <= 0) {
      this.envT = 0.25;
      this.environment();
      this.hail();
    }
  }

  /** What the people ahead may call out is fetched before they have seen you. */
  private hail(): void {
    if (!audio.ready) return;
    const p = this.game.player.pos;
    for (const m of this.game.mobs?.list ?? []) {
      if (m.dead || this.hailed.has(m) || m.wpos.distanceToSquared(p) > HAILS * HAILS) continue;
      this.hailed.add(m);
      // (a beast has none of its own, but what the drifter says of it)
      const own = shoutsOf(m.def.id);
      if (own.length) readyLines(own, 0);
      else if (!m.def.boss && m.def.rig === 'humanoid') readyCalls(inVoice([...spotLines(m.def), ...leaveLines(m.def)], m));
    }
  }

  /** The ground shakes over a wyrm, breaks when it comes up or goes under, and above it the Queen's plates grind. */
  private wyrms(): void {
    const u = this.under;
    const l = this.listener;
    let near = null;
    let best = 130;
    for (const m of this.game.mobs?.list ?? []) {
      if (m.dead || !m.aggro || !/wyrm|queen|thunder/.test(m.def.id)) continue;
      const d = Math.hypot(m.wpos.x - l.x, m.wpos.y - l.y, m.wpos.z - l.z);
      if (d < best) {
        best = d;
        near = m;
      }
    }
    if (near && near.uid === u.uid && near.burrowed !== u.down) this.play('wyrm_burst', { pos: near.wpos, vol: near.burrowed ? 0.55 : 1, pitch: near.def.boss ? 0.8 : 1 });
    const name = !near ? '' : near.burrowed ? 'wyrm_rumble' : near.def.id === 'boss_silver_queen' ? 'queen_plates' : '';
    if (name !== u.name || near?.uid !== u.uid) {
      u.loop?.stop(0.4);
      u.loop = name && near ? audio.loop(name as LoopName, { pos: near.wpos }) : null;
      u.name = name;
    }
    u.uid = near?.uid ?? -1;
    u.down = near?.burrowed ?? false;
    if (near) u.loop?.setPos(near.wpos);
  }

  /** The sounds of the scene that is on, each on its frame. */
  private foley(): void {
    const s = this.scene;
    const d = this.game.story?.director;
    const id = d?.scene?.id ?? '';
    if (id !== s.id) {
      // the bank is over: the whistle has the last word, and then the theme, all the way to the Halt
      if (s.id === 'river') {
        this.hushed = 2.8;
        this.ending = 45;
      }
      // (black, and the river carrying them, before the bank)
      if (s.id === 'hand') this.hushed = 9;
      // (the four notes are still ringing over the river: they are the last thing said to her)
      if (s.id === 'falls') this.hushed = 3.5;
      if (NO_MUSIC.has(id) || NO_MUSIC.has(s.id)) this.envT = 0;
      if (s.id && cutShort(s.id, s.t)) audio.strike();
      s.id = id;
      s.t = -1;
      if (stillIn(id, 0)) {
        this.still = true;
        audio.strike(true);
        audio.still(true);
      }
    }
    if (this.still && !stillIn(id, d?.t ?? 0)) {
      this.still = false;
      audio.still(false);
    }
    if (d && id && d.t > s.t) {
      const room = roomFor(id, s.t, d.t);
      if (room > 0) audio.room(room);
      for (const c of due(id, s.t, d.t)) this.play(c.name, { vol: c.vol, pitch: c.pitch, scene: true });
      s.t = d.t;
    }
    // (the air changes with the picture, on its frame)
    if (airIn(s.id, s.t) !== this.air) this.envT = 0;
  }

  /** What a creature sounds like as it draws back and as it lands, and a crawler's legs. */
  private creatures(dt: number): void {
    this.scuttleT -= dt;
    let legs = 18;
    let who: Mob | null = null;
    for (const m of this.game.mobs?.list ?? []) {
      if (m.dead || m.def.rig === 'humanoid') continue;
      if (m.def.rig === 'crawler' && m.aggro && !m.blow && Math.hypot(m.vel.x, m.vel.z) > 1) {
        const d = this.dist(m.wpos);
        if (d < legs) {
          legs = d;
          who = m;
        }
      }
      const a = m.blow;
      if (!a) continue;
      let b = this.blows.get(m);
      if (!b) this.blows.set(m, (b = { n: -1, t: 0 }));
      const t = m.blowT - a.windup;
      const from = b.n === m.attacks ? b.t : -Infinity;
      if (b.n !== m.attacks || (t >= 0 && b.t < 2)) {
        for (const c of blowCues(m.def, a)) if (c.t < 0 ? from === -Infinity : c.t > from && c.t <= t) this.play(c.name, { pos: m.wpos, vol: c.vol, pitch: c.pitch });
      }
      b.n = m.attacks;
      b.t = t;
    }
    if (who && this.scuttleT <= 0) {
      this.scuttleT = 0.42;
      this.play('scuttle', { pos: who.wpos });
    }
  }

  /** ~4x a second: where are we, what should it sound like. */
  private environment(): void {
    const g = this.game;
    const p = g.player.pos;
    this.overhead = g.terrain.heightAt(p.x, p.z) - p.y;
    this.underground = isUnder(this.overhead, this.underground);

    const flat = (o: { x: number; z: number; y: number } | null): number => (o && !this.underground && Math.abs(p.y - o.y) < 25 ? Math.hypot(p.x - o.x, p.z - o.z) : Infinity);
    const townDist = (this.townDist = flat(this.town));

    // music
    let boss = false;
    let bossId: string | undefined;
    const threats: Threat[] = [];
    if (g.mobs) {
      for (const m of g.mobs.list) {
        if (m.dead) continue;
        threats.push({ d: Math.hypot(m.wpos.x - p.x, m.wpos.y - p.y, m.wpos.z - p.z), aware: m.aggro });
        if (!m.aggro || !(m.def.boss || m.def.elite)) continue;
        boss = true;
        if (m.def.boss) bossId = m.def.id;
      }
    }
    const next = decideMusic({
      bossId,
      riding: !!g.train?.riding,
      y: p.y,
      gravesDist: Math.min(flat(this.mission), flat(this.graves)),
      story: this.storyBeat(),
      ending: this.game.queen?.tune,
      duel: !!this.game.duels?.active,
      prev: this.music,
      dead: this.dead,
      victory: this.victory,
      finish: this.finish,
      boss,
      combat: !!g.mobs && g.mobs.inCombat > 0,
      sinceCombat: this.sinceCombat,
      overhead: this.overhead,
      townDist,
    });
    // (rises at once, dies away over some seconds)
    const push = pushOf(threats, g.state.maxHp > 0 ? g.state.hp / g.state.maxHp : 1, !!g.horse?.mounted && g.horse.speed > 9);
    this.push = Math.max(push, this.push - 0.04);
    const step = Math.round(this.push * 4) / 4;
    if (next !== this.music || step !== this.pushed) {
      this.music = next;
      this.pushed = step;
      audio.music(next, step);
    }

    // ambience beds, eased
    this.loops(p);
    const hush = hushOf(threats, this.sinceShot);
    audio.readyPacks(this.packs(threats));
    const tgt = soundscape({
      y: p.y,
      overhead: this.overhead,
      under: this.underground,
      town: townDist,
      river: this.riverDist,
      mission: flat(this.mission),
      // the dust a storm raises is what the air is drawn with, so what is seen is what is heard; the opening has rain
      dust: atmo.uDust.value,
      rain: g.story?.opening.blowing ?? 0,
      train: g.train?.riding ? g.train.speed : 0,
      hush,
    });
    const a = this.amb;
    const world = worldIn(this.scene.id, this.scene.t);
    if (world < 1) for (const k of Object.keys(tgt) as (keyof Ambience)[]) if (k !== 'cave') tgt[k] *= world;
    const air = airIn(this.scene.id, this.scene.t);
    const cut = air !== this.air;
    this.air = air;
    if (air) for (const k of Object.keys(tgt) as (keyof Ambience)[]) tgt[k] = air[k] ?? 0;
    for (const k of Object.keys(a) as (keyof Ambience)[]) a[k] += (tgt[k] - a[k]) * (cut ? 1 : tgt[k] < a[k] && (k === 'birds' || k === 'insects') ? 0.9 : 0.35);
    audio.setAmbience(a, cut);

    // what a shot comes back from here
    this.spaceT -= 0.25;
    if (this.spaceT <= 0) {
      this.spaceT = 0.5;
      const under = this.underground ? 1 : 0;
      audio.setSpace(echoes(under ? [] : feel((x, z) => g.terrain.heightAt(x, z), p.x, p.y, p.z), { street: 1 - THREE.MathUtils.smoothstep(townDist, 30, 60), under }));
    }
  }

  /** The recordings about to be wanted here: fetched before the first shot, not at it. */
  private packs(near: readonly Threat[]): string[] {
    const g = this.game;
    const out = ['steps', 'guns', 'world'];
    if (g.horse && Math.hypot(g.horse.pos.x - g.player.pos.x, g.horse.pos.z - g.player.pos.z) < 60) out.push('horse');
    if (g.train?.vehicles.length && !this.underground) out.push('train');
    // (the four notes over the lamps at the Halt)
    const last = g.state.save.quests.mq13;
    if (last?.state === 'active' && (last.objective ?? 0) >= 4) out.push(ENDING_PACK);
    if (!near.some((t) => t.d < 110)) return out;
    out.push('hits', 'blast');
    const kinds = new Set<string>();
    for (const m of g.mobs.list) {
      if (m.dead || Math.abs(m.wpos.x - g.player.pos.x) > 110 || Math.abs(m.wpos.z - g.player.pos.z) > 110) continue;
      for (const p of piecesOf(m.def.id)) kinds.add(p);
      if (m.def.id === 'boss_silver_queen') kinds.add(ENDING_PACK);
      kinds.add(m.def.id === 'boss_silver_queen' ? 'queen' : m.def.rig === 'humanoid' ? 'people' : /wyrm|thunder/.test(m.def.id) ? 'wyrm' : 'beasts');
    }
    return [...out, ...kinds];
  }

  /** The two stretches of the story that have music of their own, wherever they happen. */
  private storyBeat(): 'run' | 'count' | 'theme' | 'silence' | 'ending_home' | null {
    const g = this.game;
    if (this.hushed > 0 || g.story?.stopped || NO_MUSIC.has(g.story?.director.scene?.id ?? '')) return 'silence';
    // (the last of all: four notes on a whistle, and nothing round them)
    if (g.story?.director.scene?.id === 'credits' && g.story.director.t > CREDITS.down - 2) return 'silence';
    const q = g.state.save.quests;
    if (q['mq12']?.state === 'active' && q['mq12'].objective === 10) return 'run';
    const end = q['mq13'];
    this.ending = endingTheme(this.lastQuest, end?.state ?? 'none', this.ending);
    this.lastQuest = end?.state ?? 'none';
    if (end?.state === 'active' && end.objective === 5) return countTune(g.story?.director.scene?.id === 'count' ? g.story.director.t : 0);
    // the opening (it rains there and nowhere else; a tunnel stops the rain, not the tune), and the ending
    const opening = (g.story?.opening.blowing ?? 0) > 0 || (this.music === 'theme' && !!g.train?.riding);
    // (and the way home, until it has been played: score.ts)
    return opening ? 'theme' : this.ending > 0 || g.story?.homeward ? 'ending_home' : null;
  }

  /** The train as the ear has it (null: too far off, or none). */
  private trainNow(): TrainSound | null {
    const g = this.game;
    const tr = g.train;
    if (!tr?.vehicles.length) return null;
    const r = this.rider;
    const l = this.listener;
    const loco = tr.vehicles[0]!;
    if (!tr.riding && Math.hypot(loco.pos.x - l.x, loco.pos.z - l.z) > 760) return null;
    const put = (o: V3, v: { x: number; y: number; z: number }, up: number) => {
      o.x = v.x;
      o.y = v.y + up;
      o.z = v.z;
    };
    put(r.loco, loco.pos, 2.5);
    let car = tr.riding ?? loco;
    if (!tr.riding) {
      let best = Infinity;
      for (const v of tr.vehicles) {
        const d = (v.pos.x - l.x) ** 2 + (v.pos.y - l.y) ** 2 + (v.pos.z - l.z) ** 2;
        if (d < best) {
          best = d;
          car = v;
        }
      }
    }
    put(r.car, car.pos, 0.6);
    r.trucks = Math.max(3, car.zb - car.za);
    r.speed = tr.speed;
    r.riding = !!tr.riding;
    r.level = worldIn(this.scene.id, this.scene.t);
    const rail = g.world.rail;
    const in_ = r.riding && rail.kindAt(tr.s - car.off) === 'tunnel' ? 1 : 0;
    r.bore += (in_ - r.bore) * ease(0.12, g.realDt);
    r.hid += ((rail.kindAt(tr.s) === 'tunnel' ? 1 : 0) - r.hid) * ease(0.08, g.realDt);
    const up = g.player.pos.y - car.pos.y;
    r.open = up > 3 || car.model.kind === 'flatcar' ? 1 : car.model.kind === 'coach' ? 0.25 : 0.7;
    return r;
  }

  /** Metres to the nearest rail (four times a second is enough). */
  private railDist(p: THREE.Vector3): number {
    const path = this.game.train?.path;
    if (!path) return 99;
    if (!this.railPts) {
      this.railPts = [];
      for (let s = 0; s < path.length; s += 5) this.railPts.push(path.at(s, [0, 0, 0]) ?? [0, 0, 0]);
    }
    let best = Infinity;
    for (const q of this.railPts) best = Math.min(best, (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2);
    return Math.sqrt(best);
  }

  private loops(p: THREE.Vector3): void {
    // river: one loop that slides along the bank with you
    const r = this.riverNearest(p);
    const rd = (this.riverDist = Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z));
    this.rider.rail = this.railDist(p);
    if (rd < 60) {
      if (!this.river) this.river = audio.loop('river', { pos: r });
      else this.river.setPos(r);
    } else if (rd > 70 && this.river) {
      this.river.stop(1.5);
      this.river = null;
    }

    // the saloon, from its doors
    const bar = this.bar;
    const bd = bar && !this.underground ? Math.hypot(bar.x - p.x, bar.y - p.y, bar.z - p.z) : Infinity;
    const still = !!this.game.story?.stopped;
    if (bar && bd < 46 && !still) this.saloon ??= audio.loop('saloon', { pos: bar });
    else if ((bd > 52 || still) && this.saloon) {
      this.saloon.stop(still ? 0.12 : 1);
      this.saloon = null;
    }

    // the two nearest campfires
    const fires = this.game.world?.dresser?.fires ?? [];
    const near: { f: THREE.Vector3; d: number }[] = [];
    for (const f of fires) {
      const d = f.distanceTo(p);
      if (d < 36) near.push({ f, d });
    }
    near.sort((x, y) => x.d - y.d);
    const keep = new Set<THREE.Vector3>();
    for (const n of near.slice(0, 2)) if (n.d < 30 || this.fires.has(n.f)) keep.add(n.f);
    for (const [f, h] of this.fires) {
      if (!keep.has(f)) {
        h.stop(1);
        this.fires.delete(f);
      }
    }
    for (const f of keep) if (!this.fires.has(f)) this.fires.set(f, audio.loop('campfire', { pos: f }));
  }

  private riverNearest(p: THREE.Vector3): V3 {
    const pts = (this.riverPts ??= riverPath().pts);
    let best = Infinity;
    const out = { x: 0, y: 0, z: 0 };
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const ez = b[2] - a[2];
      const l2 = ex * ex + ey * ey + ez * ez || 1;
      const t = THREE.MathUtils.clamp(((p.x - a[0]) * ex + (p.y - a[1]) * ey + (p.z - a[2]) * ez) / l2, 0, 1);
      const x = a[0] + ex * t;
      const y = a[1] + ey * t;
      const z = a[2] + ez * t;
      const d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2;
      if (d < best) {
        best = d;
        out.x = x;
        out.y = y;
        out.z = z;
      }
    }
    return out;
  }

  // ------------------------------------------------------------ plumbing

  private play(name: SfxName, o: { pos?: V3; vol?: number; pitch?: number; delay?: number; scene?: boolean } = {}): void {
    if (!o.scene && (this.still || NOT_HERE[this.scene.id]?.has(name))) return;
    const t = nowSec();
    const gap = GAP[name] ?? DEFAULT_GAP;
    const prev = this.last.get(name);
    if (prev !== undefined && t - prev < gap) return;
    if (this.frameCount >= PER_FRAME) return;
    this.last.set(name, t);
    this.frameCount++;
    audio.play(name, o);
  }

  private dist(p: V3): number {
    const l = this.listener;
    return Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z);
  }

  /** The weapon of the living enemy nearest a muzzle position. */
  private shooterWeapon(pos: V3): WeaponClass | null {
    const mobs = this.game.mobs;
    if (!mobs) return null;
    let best = 16;
    let w: WeaponClass | null = null;
    for (const m of mobs.list) {
      if (m.dead) continue;
      const d = (m.wpos.x - pos.x) ** 2 + (m.wpos.z - pos.z) ** 2;
      if (d < best) {
        best = d;
        w = m.def.weapon ?? null;
      }
    }
    return w;
  }

  /** Some enemy shots crack past your ear. */
  private whiz(from: V3): void {
    const d = this.dist(from);
    if (d < 6 || d > 120 || Math.random() > 0.35) return;
    const l = this.listener;
    const s = Math.random() < 0.5 ? -1 : 1;
    this.play('bullet_whiz', {
      pos: { x: l.x + _fwd.z * 1.5 * s, y: l.y + 0.3, z: l.z - _fwd.x * 1.5 * s },
      delay: d / 343,
      vol: 0.8,
    });
  }

  private mob(uid: number) {
    const L = this.game.mobs?.list;
    if (L) for (const m of L) if (m.uid === uid) return m;
    return null;
  }

  /** What is under a foot at `p`. `horse`: look past her own back at the world. */
  private ground(p: V3, horse = false): Ground {
    const g = this.game;
    const ph = g.physics;
    const tr = horse ? null : g.train?.riding;
    let on: 'land' | 'train' | 'platform' | 'built' | 'none' = 'none';
    let up = 1;
    if (tr) on = 'train';
    else {
      const h = ph?.raycast(_v.set(p.x, p.y + 0.4, p.z), DOWN, 1.6, horse ? QUERY_WORLD_ONLY : QUERY_SOLID);
      if (h) {
        up = h.normal.y;
        on = ph.terrainHandles.has(h.collider.handle) ? 'land' : (h.collider.collisionGroups() >>> 16) & GROUP.PLATFORM ? 'platform' : 'built';
      }
    }
    const m = this.mission;
    return groundOf({ on, car: tr?.model.kind, deck: tr ? p.y - tr.pos.y : 0, up, under: this.underground, y: p.y, water: RIVER_Y, stone: !!m && Math.hypot(p.x - m.x, p.z - m.z) < 40 });
  }

  private bindUnlock(): void {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      if (!audio.ready) audio.unlock();
    };
    const opts = { capture: true, passive: true } as const;
    // (Safari counts a finger lifted, not one put down)
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
      window.addEventListener(ev, unlock, opts);
      this.offs.push(() => window.removeEventListener(ev, unlock, opts));
    }
  }

  private bindEvents(): void {
    const on = this.offs;
    const g = this.game;
    on.push(bus.on('sfx', ({ name, pos, vol }) => this.cue(name, pos, vol ?? 1)));
    on.push(
      bus.on('music:hit', ({ id, on: up }) => {
        audio.sting(id, up ?? true);
        if (id.endsWith('_finish')) this.finish = (HITS[id as StingId]?.end ?? 6) + 0.5;
        this.envT = 0;
      }),
    );

    // ---- body
    on.push(
      bus.on('player:step', ({ speed }) => {
        this.stepSide = !this.stepSide;
        this.play(STEP[this.ground(g.player.pos)], {
          vol: THREE.MathUtils.clamp(0.35 + speed / 12, 0.35, 1),
          pitch: this.stepSide ? 0.96 : 1.04,
        });
      }),
    );
    on.push(bus.on('player:jump', () => this.play('jump')));
    on.push(
      bus.on('player:land', ({ impact }) => {
        if (impact > 10) this.play('land_hard', { vol: THREE.MathUtils.clamp(impact / 16, 0.7, 1.2) });
        else if (impact > 1.5) this.play('land', { vol: THREE.MathUtils.clamp(0.35 + impact / 12, 0.35, 1) });
      }),
    );
    on.push(bus.on('player:roll', () => this.play('roll')));
    on.push(
      bus.on('player:damaged', ({ amount }) => {
        const big = amount > g.state.maxHp * 0.15;
        this.play('impact_flesh', { vol: big ? 0.8 : 0.5, pitch: 0.85 });
        this.play('pain', { vol: big ? 1 : 0.75, pitch: OWN_CRY[Number(g.state.getFlag('drifter') ?? 0)] });
      }),
    );
    on.push(
      bus.on('player:died', () => {
        this.dead = true;
        this.envT = 0;
      }),
    );
    on.push(
      bus.on('player:respawned', () => {
        this.dead = false;
        this.envT = 0;
      }),
    );
    on.push(bus.on('mount:changed', ({ mounted }) => this.play('mount', { pitch: mounted ? 1 : 0.9, vol: mounted ? 1 : 0.7 })));

    // ---- enemies
    on.push(
      bus.on('enemy:damaged', ({ uid }) => {
        const m = this.mob(uid);
        this.lastHit.at = nowSec();
        this.lastHit.armored = !!m?.body.armored;
      }),
    );
    on.push(
      bus.on('enemy:shout', ({ id, uid, pos }) => {
        const on = this.game.story?.director.scene;
        if (this.still || (on && !on.free)) return;
        void callOut(id, pos).then((said) => {
          if (!said) return;
          if (this.called.size > 40) this.called.clear();
          this.called.set(uid, nowSec());
        });
      }),
    );
    on.push(
      bus.on('remark', ({ id, pos }) => {
        const on = this.game.story?.director.scene;
        if (!this.still && !(on && !on.free)) passRemark(id, pos);
      }),
    );
    on.push(
      bus.on('enemy:aggro', ({ uid, defId }) => {
        const d = getEnemy(defId);
        const m = this.mob(uid);
        if (!d || !m) return;
        // (nobody shouts across a scene they are not in)
        const on = this.game.story?.director.scene;
        if (on && !on.free) return;
        // (nor twice in a breath: he has just said it in words)
        if (nowSec() - (this.called.get(uid) ?? -9) < 2) return;
        const v = enemyVoice(d).aggro;
        this.play(v.name, { pos: m.wpos, vol: v.vol, pitch: v.pitch });
      }),
    );
    on.push(
      bus.on('enemy:killed', ({ defId, pos, boss }) => {
        const d = getEnemy(defId);
        if (d) {
          const v = enemyVoice(d).death;
          this.play(v.name, { pos, vol: v.vol, pitch: v.pitch });
        }
        if (boss) {
          // (one with a finish of its own has had its music)
          if (this.finish > 0) this.sinceCombat = 99;
          else this.victory = 8;
          this.envT = 0;
        }
      }),
    );

    // ---- progression, loot, quests
    // (a breath after the blow that earned it: a scene that begins with that blow takes it away unheard)
    on.push(bus.on('player:levelup', () => this.play('level_up', { delay: 0.2 })));
    on.push(bus.on('xp:gained', () => this.play('xp_tick', { vol: 0.6 })));
    on.push(
      bus.on('money:changed', ({ delta }) => {
        if (delta > 0) this.play('coin');
      }),
    );
    on.push(
      bus.on('item:gained', ({ itemId }) => {
        const r = getDef(itemId)?.rarity;
        if (r === 'rare' || r === 'epic' || r === 'legendary') this.play('loot_rare');
      }),
    );
    on.push(bus.on('item:equipped', () => this.play('ui_equip')));
    on.push(bus.on('chest:opened', () => this.play('chest_open')));
    on.push(bus.on('collectible:found', () => this.play('loot_rare', { vol: 0.8 })));
    on.push(bus.on('poi:discovered', () => this.play('discover')));
    on.push(bus.on('quest:accepted', () => this.play('quest_accept')));
    on.push(bus.on('quest:progress', () => this.play('quest_progress')));
    on.push(bus.on('quest:objective', () => this.play('quest_progress')));
    on.push(bus.on('quest:completed', () => this.play('quest_complete')));
    on.push(
      bus.on('toast', ({ kind }) => {
        if (kind === 'loot') this.play('loot');
        else if (kind === 'warn') this.play('ui_error', { vol: 0.7 });
      }),
    );
  }
}
