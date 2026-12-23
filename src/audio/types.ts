// Public types and the name lists for the procedural audio engine.
import type { V3 } from '../core/events';

export type { V3 };

/** Every one-shot sound. The array drives the dev audition page. */
export const SFX_NAMES = [
  // guns
  'shot_revolver', 'shot_lever', 'shot_coachgun', 'shot_buffalo',
  'dry_fire', 'hammer_cock', 'lever_cycle',
  'reload_revolver', 'reload_lever', 'reload_coachgun', 'reload_buffalo',
  'shell_drop', 'bullet_whiz', 'ricochet',
  'impact_flesh', 'impact_tin', 'impact_rock', 'impact_wood',
  // melee
  'swing_light', 'swing_heavy', 'hit_slash', 'hit_blunt', 'hit_pick', 'maul_slam', 'block_clang',
  // movement
  'step_sand', 'step_rock', 'step_wood', 'step_metal',
  'jump', 'land', 'land_hard', 'roll', 'ladder', 'splash',
  // dynamite
  'fuse_light', 'explosion', 'explosion_far',
  // lariat
  'lariat_throw', 'lariat_snap',
  // horse
  'hoof', 'whinny', 'snort', 'mount',
  // train
  'whistle', 'whistle_long', 'whistle_short', 'knock_iron', 'train_bell', 'brake_screech', 'coupler_clank', 'steam_burst',
  // creatures
  'coyote_howl', 'coyote_yip', 'growl', 'rattle', 'snake_hiss',
  'wyrm_roar', 'wyrm_burst', 'vulture_screech', 'bat_squeak',
  'crawler_chitter', 'cougar_snarl', 'queen_roar',
  // people
  'grunt', 'pain', 'death', 'shout',
  // world
  'bell_toll', 'crow', 'wind_gust', 'thunder_far', 'creak', 'pick_clink',
  'drip', 'rockfall', 'door', 'chest_open', 'glass_break', 'target_ding',
  // ui
  'ui_click', 'ui_open', 'ui_close', 'ui_equip', 'ui_error',
  'coin', 'loot', 'loot_rare',
  'quest_accept', 'quest_progress', 'quest_complete',
  'level_up', 'discover', 'duel_bell', 'duel_draw',
  'heartbeat', 'heal', 'xp_tick',
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

export const LOOP_NAMES = [
  'train_chuff', 'train_wheels', 'fuse_hiss', 'wyrm_rumble', 'lift_winch',
  'ore_cart', 'zipline', 'river', 'campfire', 'storm_wind', 'handcar',
  'lariat_whirl', 'quake',
] as const;
export type LoopName = (typeof LOOP_NAMES)[number];

export const MUSIC_STATES = [
  'silence', 'explore', 'town', 'combat', 'boss', 'duel', 'mine', 'victory',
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
}

export interface LoopHandle {
  setVol(v: number): void;
  setPitch(p: number): void;
  setPos(p: V3): void;
  stop(fade?: number): void;
}

export interface Ambience {
  wind: number;
  canyon: number;
  cave: number;
  storm: number;
  town: number;
}
