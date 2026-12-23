// What is heard in a scene, against the scene's own clock (story/scenes.ts), and what a creature sounds like while it
// attacks. Tables only: audiobridge.ts plays them. The times are taken from the marks the pictures are cut on, so that a
// scene that is cut again keeps its sounds on their frames.
import type { SfxName } from '../audio/types';
import { getScene } from '../story/scenes';
import { HAND } from '../story/sets/marks';
import type { EnemyDef } from './defs';
import type { Attack } from './mobs/types';

export interface Cue {
  /** Seconds into the scene, or, of a blow, after it lands (before it: from when it begins to be drawn). */
  t: number;
  name: SfxName;
  vol?: number;
  pitch?: number;
}

/** The maul lands this long into its shot (sets/hand.ts). */
const LANDS = HAND.blow + 0.34;
const WATER = HAND.black - 0.12;
/** The rush of the air as they fall lasts this long, and is loudest at the end of it. */
const FALL = 2.4;

const river = getScene('river')?.shots ?? [];
const CORD = river.at(-1)?.t ?? 8;

export const SCENE_CUES: Readonly<Record<string, readonly Cue[]>> = {
  hand: [
    // the cuff on the hand on the cord
    { t: 0.3, name: 'chain', vol: 0.45 },
    { t: 0.86, name: 'chain', vol: 1 },
    { t: 2.1, name: 'chain', vol: 0.4 },
    { t: HAND.sam + 0.12, name: 'chain', vol: 0.55 },
    { t: HAND.sam + 1.0, name: 'chain', vol: 0.35 },
    // Bess comes up the ladder: three boots on iron, and the maul onto a shoulder
    { t: HAND.bess + 0.08, name: 'step_metal', vol: 1.2, pitch: 0.75 },
    { t: HAND.bess + 0.42, name: 'step_metal', vol: 1.3, pitch: 0.7 },
    { t: HAND.bess + 0.8, name: 'step_metal', vol: 1.5, pitch: 0.65 },
    { t: HAND.bess + 1.02, name: 'knock_iron', vol: 0.35, pitch: 1.5 },
    // back, and round, at half the speed of life
    { t: HAND.blow + 0.08, name: 'swing_heavy', vol: 1.4, pitch: 0.65 },
    { t: LANDS, name: 'maul_slam', vol: 2.2, pitch: 0.9 },
    { t: LANDS, name: 'block_clang', vol: 0.9, pitch: 0.75 },
    { t: LANDS + 0.03, name: 'chain', vol: 0.5, pitch: 0.8 },
    { t: WATER - FALL, name: 'fall_air', vol: 0.7 },
    { t: WATER, name: 'plunge', vol: 1.7 },
  ],
  river: [
    { t: 0.35, name: 'step_water', vol: 0.5 },
    { t: 1.0, name: 'drip', vol: 0.8 },
    { t: 2.7, name: 'drip', vol: 0.6 },
    { t: CORD + 0.05, name: 'chain', vol: 0.9 },
    { t: CORD + 0.95, name: 'chain', vol: 0.4 },
  ],
};

/**
 * How much of the train and the weather is let into a scene, from each moment on (1 where a scene is not named). A blow is
 * as loud as the quiet before it: over the side, there is the air, a coat, and then the river.
 */
const WORLD: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  hand: [[0, 0.5], [LANDS + 0.05, 0.16]],
  river: [[0, 0.5]],
};
export function worldIn(id: string, t: number): number {
  let k = 1;
  for (const [at, v] of WORLD[id] ?? []) if (t >= at) k = v;
  return k;
}

/** Scenes with no music under them: the whistle has the tune, and the theme answers it when they are over. */
export const NO_MUSIC: ReadonlySet<string> = new Set(['hand', 'river']);

/** What the rest of the game may ask for in a scene, and must not have: the engine's own whistle half a second before Sam's
 *  hand is on the cord, and the small splash under the big one. */
export const NOT_HERE: Readonly<Record<string, ReadonlySet<string>>> = { hand: new Set(['whistle', 'splash']), river: new Set(['whistle']) };

/** The cues that came due as the clock went from `from` to `to`. */
export function due(id: string, from: number, to: number): Cue[] {
  return (SCENE_CUES[id] ?? []).filter((c) => c.t > from && c.t <= to);
}

/**
 * A creature's attack, in the order it is heard: `t` below 0 is when it draws back (once, as it begins), 0 and up are
 * seconds after the blow lands. People are not here: they grunt and shout when they are hurt, and their guns speak.
 */
export function blowCues(d: Pick<EnemyDef, 'id' | 'look' | 'rig' | 'brain' | 'boss'>, a: Pick<Attack, 'kind'> & { air?: number }): Cue[] {
  const k = `${d.id} ${d.look}`;
  if (k.includes('silver_queen')) return [];
  if (d.brain === 'snake') return [{ t: 0, name: 'snake_hiss' }];
  if (d.rig === 'serpent') {
    const pitch = d.boss ? 0.8 : 1;
    // the stones, then the mouth (the ground breaking between them is heard when it breaks: audiobridge.ts, wyrms)
    if (a.kind === 'erupt') return [{ t: -1, name: 'wyrm_stones', pitch }, { t: 0.32, name: 'wyrm_roar', vol: 0.8, pitch }];
    if (a.kind === 'spit') return [{ t: -1, name: 'wyrm_gape', pitch }, { t: 0, name: 'snake_hiss', vol: 1.4, pitch: 0.6 }];
    return [{ t: -1, name: 'wyrm_gape', pitch }, { t: 0, name: 'wyrm_snap', pitch }];
  }
  if (d.rig === 'crawler') {
    if (a.kind === 'spit') return [{ t: -1, name: 'crawler_chitter', vol: 0.6, pitch: 0.85 }, { t: 0, name: 'snake_hiss', vol: 0.8 }];
    return [{ t: -1, name: 'crawler_chitter', vol: 0.6, pitch: 1.2 }, { t: 0, name: 'claw_snap', pitch: a.kind === 'aoe' ? 0.75 : 1 }];
  }
  if (d.rig === 'quadruped') {
    // (a leap lands when it has crossed the air)
    const t = a.kind === 'leap' ? (a.air ?? 0) : 0;
    if (k.includes('cougar')) return [{ t: -1, name: 'cougar_snarl', vol: 0.8 }, { t, name: 'bite_snap', pitch: 0.8 }];
    if (/hound|dog|coyote|wolf/.test(k)) return [{ t: -1, name: 'growl', vol: 0.75, pitch: 1.15 }, { t, name: 'bite_snap' }];
  }
  return [];
}
