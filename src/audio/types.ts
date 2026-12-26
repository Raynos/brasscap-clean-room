// Public types and the name lists for the procedural audio engine.
import type { V3 } from '../core/events';

export type { V3 };

/** Every one-shot sound. The array drives the dev audition page. */
export const SFX_NAMES = [
  // guns
  'shot_revolver', 'shot_lever', 'shot_coachgun', 'shot_buffalo',
  'dry_fire', 'hammer_cock', 'lever_cycle',
  'reload_revolver', 'reload_lever', 'reload_coachgun', 'reload_buffalo',
  // the guns that go on by themselves: the crank gun's works and its drum, and the clockwork pair
  'shot_crank', 'crank_up', 'crank_down', 'drum_catch', 'drum_off', 'drum_seat', 'drum_wind', 'reload_crank', 'gavel', 'shot_watch',
  'shell_drop', 'bullet_whiz', 'ricochet',
  'impact_flesh', 'impact_tin', 'impact_rock', 'impact_wood',
  // melee
  'swing_light', 'swing_heavy', 'hit_slash', 'hit_blunt', 'hit_pick', 'maul_slam', 'block_clang',
  // movement
  'step_sand', 'step_rock', 'step_wood', 'step_metal', 'step_water',
  'jump', 'land', 'land_hard', 'roll', 'ladder', 'splash', 'plunge', 'fall_air', 'chain',
  // dynamite
  'fuse_light', 'explosion', 'explosion_far',
  // lariat
  'lariat_throw', 'lariat_snap',
  // horse
  'hoof', 'hoof_rock', 'hoof_wood', 'whinny', 'snort', 'mount', 'tack', 'breath', 'mare_bell',
  // train
  'whistle', 'whistle_long', 'whistle_short', 'whistle_1', 'whistle_2', 'whistle_3', 'whistle_4', 'knock_iron', 'train_bell', 'brake_screech', 'coupler_clank', 'steam_burst',
  // creatures
  'coyote_howl', 'coyote_yip', 'growl', 'rattle', 'snake_hiss',
  'wyrm_roar', 'wyrm_burst', 'vulture_screech', 'bat_squeak',
  'crawler_chitter', 'cougar_snarl', 'queen_roar', 'queen_bite',
  'wyrm_stones', 'wyrm_gape', 'wyrm_snap', 'claw_snap', 'scuttle', 'bite_snap',
  // people
  'grunt', 'pain', 'death', 'shout',
  // world
  'bell_toll', 'gate_bell', 'crow', 'wind_gust', 'thunder_far', 'creak', 'pick_clink',
  'drip', 'rockfall', 'door', 'batwing', 'piano_roll', 'fiddle_reel', 'fiddle_tune', 'chest_open', 'glass_break', 'target_ding',
  // one scene each (game/foley.ts)
  'wicks', 'seam_open', 'plates_move', 'glasses', 'intake',
  'rope', 'knot', 'bell_held', 'firebox', 'shovel', 'coal', 'cigar', 'fuse_run', 'cage',
  'drain', 'bail', 'deep_breath', 'gasp', 'skid', 'grit', 'steam_shut', 'ratchet', 'points', 'hauled',
  'bell_crash', 'bell_roll', 'bell_shaft', 'bell_sunk', 'bell_under', 'finger',
  'rails', 'swell', 'breach', 'sheets', 'beams', 'wave',
  // ui
  'ui_click', 'ui_open', 'ui_close', 'ui_equip', 'ui_error',
  'coin', 'loot', 'loot_rare',
  'quest_accept', 'quest_progress', 'quest_complete',
  'level_up', 'discover', 'duel_bell', 'duel_draw',
  'heartbeat', 'heal', 'xp_tick',
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

export const LOOP_NAMES = [
  'saloon',
  'fuse_hiss', 'wyrm_rumble', 'queen_plates', 'lift_winch',
  'ore_cart', 'zipline', 'river', 'campfire', 'handcar',
  'lariat_whirl', 'quake',
] as const;
export type LoopName = (typeof LOOP_NAMES)[number];

/** What the score written in code can play: it keeps the duel, the wheels and the wins, and stands in for the rest. */
export const MADE_STATES = [
  'silence', 'explore', 'town', 'combat', 'boss', 'duel', 'mine', 'victory',
] as const;
export type MadeState = (typeof MADE_STATES)[number];

/** Every occasion for music. score.ts says which track, or which made state, each has. */
export const MUSIC_STATES = [
  ...MADE_STATES,
  'theme', 'canyon', 'graves', 'train', 'flock', 'tinplate', 'queen', 'run', 'count', 'thunder_fight',
  // the last quest: she holds up a car, the quiet before the worst, the tunnel, and the walk home
  'ending_lift', 'ending_hum', 'ending_dark', 'ending_home',
] as const;
export type MusicState = (typeof MUSIC_STATES)[number];

export interface PlayOpts {
  /** World position (y up). Omit for 2D/UI sounds. */
  pos?: V3;
  /** Linear gain multiplier, default 1. */
  vol?: number;
  /** Pitch multiplier, default 1 (on top of per-play random variation). */
  pitch?: number;
  /** Seconds to wait before playing. */
  delay?: number;
  /** It belongs to a scene, and stops with it when the scene is skipped (Engine.strike). */
  scene?: boolean;
}

export interface LoopHandle {
  setVol(v: number): void;
  setPitch(p: number): void;
  setPos(p: V3): void;
  stop(fade?: number): void;
}

/** How much of each bed is heard, 0..1 (place.ts works it out). */
export interface Ambience {
  wind: number;
  canyon: number;
  cave: number;
  storm: number;
  town: number;
  /** The water, from too far off to have a place of its own. */
  river: number;
  mission: number;
  rain: number;
  birds: number;
  insects: number;
}

/** The train, as the ear has it this frame. */
export interface TrainSound {
  /** Her stack, and the car ridden, or the one nearest the ear. */
  loco: V3;
  car: V3;
  /** m/s */
  speed: number;
  riding: boolean;
  /** 0..1: the ear is in the rock with her. */
  bore: number;
  /** 0..1: she is in the rock, and may be alone in it. */
  hid: number;
  /** 0..1: how much of the wind gets at a rider: a roof, or a seat inside. */
  open: number;
  /** Metres from the ear to the nearest rail. */
  rail: number;
  /** Metres between the two trucks of a car. */
  trucks: number;
  /** How much of her is let through, 0..1 (a scene holds her down); 1 when it is not said. */
  level?: number;
}
