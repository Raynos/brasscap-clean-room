// What is heard in a scene, against the scene's own clock (story/scenes.ts), and what a creature sounds like while it
// attacks. Tables only: audiobridge.ts plays them. The times are taken from the marks the pictures are cut on, so that a
// scene that is cut again keeps its sounds on their frames.
import type { Ambience, SfxName } from '../audio/types';
import { getScene } from '../story/scenes';
import { ABOARD, BESS, CROWE, DEACON, FALLS, HAND, HOBB, RISES, SCALES, WAKES } from '../story/sets/marks';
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

/** The flames lean for this long, and the sound of it stops as they stand thin (sfx.ts, wicks). */
const DRAWN = 1.55;
/** The plates of the eye are this long in moving (sfx.ts, plates_move). */
export const PLATES = 1.5;
/** The glasses on the bar shake for this long before they walk (sfx.ts, glasses; sets/wakes.ts). */
const SHAKE = 0.42;
/** The water is this long going down before it gulps, and the river this long lifting before it breaks (sfx.ts). */
const DRAIN = 2.35;
const SWELL = 1.32;
/** The valve is home this long into its sound (sfx.ts, steam_shut). */
const SHUT = 0.27;
/** The blades are home this long into the sound of the points, and a boot finds the tread this long into the pull. */
const HOME = 0.44;
const TREAD = 0.42;
/** The wave is past us this long into its sound (sfx.ts, wave). */
const GONE_BY = 2.18;
/** The Cistern, the street, Ada's door, the page: when each picture comes (scenes.ts, `ledger`). */
const [, STREET = 3, ADA = 6, PAGE = 8, SOLD = 12] = (getScene('ledger')?.shots ?? []).map((s) => s.t);
const BAR = getScene('wakes')?.shots.find((s) => s.frame.includes('glasses'))?.t ?? 10;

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
  // no word is said in it. (The five knocks are the picture's own: the glove jumps with them, sets/wakes.ts.)
  wakes: [
    { t: WAKES.thin - DRAWN, name: 'wicks' },
    { t: WAKES.seam, name: 'seam_open' },
    { t: WAKES.plates, name: 'plates_move', vol: 0.5 },
    { t: WAKES.glass - SHAKE, name: 'glasses' },
    { t: WAKES.breath, name: 'intake' },
  ],
  deacon: [
    { t: DEACON.hemp, name: 'rope' },
    { t: DEACON.knot, name: 'knot' },
    { t: DEACON.bell, name: 'bell_held' },
  ],
  bess: [
    { t: BESS.firebox, name: 'firebox' },
    { t: BESS.shovel, name: 'shovel' },
    { t: BESS.coal, name: 'coal' },
    { t: BESS.haft, name: 'step_wood', vol: 1.5, pitch: 0.8 },
    { t: BESS.maul, name: 'land_hard', vol: 1, pitch: 0.75 },
  ],
  hobb: [
    { t: HOBB.rocker, name: 'creak', vol: 1.2 },
    { t: HOBB.cigar, name: 'cigar' },
    { t: HOBB.fuse, name: 'fuse_light' },
    { t: HOBB.hiss, name: 'fuse_run' },
    { t: HOBB.cage, name: 'cage' },
  ],
  scales: [
    { t: SCALES.valve, name: 'block_clang', vol: 0.4, pitch: 0.7 },
    { t: SCALES.gulp - DRAIN, name: 'drain' },
    { t: SCALES.bail, name: 'bail' },
    { t: SCALES.water, name: 'sheets', vol: 0.4, pitch: 1.2 },
    { t: SCALES.breath, name: 'deep_breath' },
    { t: SCALES.gasp, name: 'gasp' },
    { t: SCALES.skid, name: 'skid' },
    { t: SCALES.grit, name: 'grit' },
  ],
  crowe: [
    // the last three blows of the picks: two hands behind the first, one behind the second, and then one alone
    ...CROWE.picks.flatMap((t, i) => [1, 0.5, 0.28].slice(0, 3 - i).map((vol, n): Cue => ({ t: t + n * 0.21, name: 'pick_clink', vol, pitch: 1 - n * 0.08 }))),
    { t: CROWE.valve, name: 'steam_burst', vol: 0.5 },
    ...CROWE.boots.map((t, i): Cue => ({ t, name: 'step_metal', vol: 1.5, pitch: 0.62 - i * 0.02 })),
    { t: CROWE.pressure - SHUT, name: 'steam_shut' },
    { t: CROWE.chain, name: 'chain', vol: 0.9 },
    { t: CROWE.ratchet, name: 'ratchet' },
  ],
  // (the drifter speaks as the weight moves, and Sato over the wheels: both are quieter than they could be)
  aboard: [
    { t: ABOARD.throw - HOME, name: 'points', vol: 0.6 },
    { t: ABOARD.throw + 0.46, name: 'steam_burst', vol: 0.35, pitch: 0.9 },
    { t: ABOARD.brake, name: 'brake_screech', vol: 0.5, pitch: 0.85 },
    { t: ABOARD.stop, name: 'coupler_clank', vol: 0.8 },
    { t: ABOARD.stop + 0.12, name: 'steam_burst', vol: 0.4 },
    { t: ABOARD.hands, name: 'tack', vol: 1.2 },
    { t: ABOARD.pull, name: 'hauled' },
    { t: ABOARD.pull + TREAD, name: 'step_metal', vol: 1.1, pitch: 0.9 },
    { t: ABOARD.dust, name: 'seam_open', vol: 0.35, pitch: 0.8 },
    { t: ABOARD.dust + 0.2, name: 'grit' },
    { t: ABOARD.dust + 0.3, name: 'bail' },
  ],
  // nobody speaks: what is left of the bell, at the bottom of the well; three hats on Main Street, where it should be
  // heard and is not; and a finger down a page, which stops at a name
  ledger: [
    { t: 0.05, name: 'bell_under', vol: 0.4 },
    { t: 1.3, name: 'drip', vol: 0.8 },
    { t: 2.35, name: 'drip', vol: 0.55 },
    { t: STREET + 1.35, name: 'tack', vol: 0.8 },
    { t: STREET + 1.75, name: 'tack', vol: 0.6 },
    { t: PAGE + 0.45, name: 'finger', vol: 0.8 },
  ],
  // (Sato's shout and the brakes are the hunt's own)
  rises: [
    { t: RISES.brakes, name: 'rails', vol: 0.4 },
    { t: RISES.breach - SWELL, name: 'swell', vol: 0.3 },
    { t: RISES.breach, name: 'breach', vol: 0.8 },
    { t: RISES.sheets, name: 'sheets', vol: 0.6 },
    { t: RISES.growl, name: 'wyrm_gape', vol: 1.6, pitch: 0.62 },
  ],
  // (the four notes over the river are Story's)
  falls: [
    { t: FALLS.beams, name: 'beams' },
    { t: FALLS.head, name: 'breach', vol: 0.9, pitch: 0.85 },
    { t: FALLS.wash - GONE_BY, name: 'wave' },
  ],
};

/**
 * Until when in a scene there is nothing to hear: no gun still ringing, no music, and none of the game's own good news.
 * The Queen has been killed, and we look her in the eye while it goes out.
 */
const STILL: Readonly<Record<string, number>> = { falls: FALLS.beams };
export function stillIn(id: string, t: number): boolean {
  return t < (STILL[id] ?? -Infinity);
}

/** Skipped, and not run to its end (whose last sound may ring on into what follows). */
export function cutShort(id: string, t: number): boolean {
  return t < (getScene(id)?.length ?? 0) - 0.5;
}

/**
 * Where the ear is when the picture is not where the drifter stands: from each moment on, the air there (what is not
 * named is not heard), or null: back with the drifter. It changes on the frame, as the picture does.
 */
export type Air = Readonly<Partial<Ambience>> | null;
const AIR: Readonly<Record<string, readonly (readonly [number, Air])[]>> = {
  // she looks at us, and there is nothing at all; then a bar on Main Street, a long way over her; then the mine again
  wakes: [[WAKES.seen, {}], [BAR, { town: 0.75, wind: 0.15 }], [WAKES.mine, null]],
  // the back of the train, where nobody is: a breath of the rock, and that is all until it moves
  aboard: [[ABOARD.rear, { cave: 0.12 }], [ABOARD.wait, null]],
  // the padres' water; the street with no bell over it; her door; and the altar, where the drifter reads
  ledger: [[0, { cave: 0.3 }], [STREET, { wind: 0.3 }], [ADA, { wind: 0.16 }], [PAGE, { wind: 0.06 }], [SOLD, {}]],
  // the river, with nobody on it
  falls: [[FALLS.river, { river: 0.9, wind: 0.15 }]],
};
export function airIn(id: string, t: number): Air {
  let air: Air = null;
  for (const [at, a] of AIR[id] ?? []) if (t >= at) air = a;
  return air;
}

/**
 * How much of the train and the weather is let into a scene, from each moment on (1 where a scene is not named). A blow is
 * as loud as the quiet before it: over the side, there is the air, a coat, and then the river.
 */
const WORLD: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  hand: [[0, 0.5], [LANDS + 0.05, 0.16]],
  river: [[0, 0.5]],
  // (a pick, a coal and a cigar are small sounds: with the whole of the works or the train round them nobody hears one)
  deacon: [[0, 0.6]],
  bess: [[0, 0.5]],
  hobb: [[0, 0.5]],
  crowe: [[0, 0.5]],
  rises: [[0, 0.5]],
  // (the open car and the empty caboose: everybody else is aboard, and it is quiet back there)
  aboard: [[0, 0.6], [ABOARD.rear, 0.12], [ABOARD.wait, 0.6]],
};
export function worldIn(id: string, t: number): number {
  let k = 1;
  for (const [at, v] of WORLD[id] ?? []) if (t >= at) k = v;
  return k;
}

/**
 * Scenes with no music under them: the whistle has the tune, and the theme answers it when they are over; and the mine has
 * to be quiet enough for five knocks, and for what hears them (the run out of it has the music). So with a wall that
 * breathes, and with the Queen: her music begins when she is up, and is done when she is down.
 * And everybody going aboard: the car nobody is in has to be quiet. And the bell, which is not heard any more.
 */
export const NO_MUSIC: ReadonlySet<string> = new Set(['hand', 'river', 'wakes', 'scales', 'aboard', 'rises', 'falls', 'ledger']);

/** What the rest of the game may ask for in a scene, and must not have: the engine's own whistle half a second before Sam's
 *  hand is on the cord, and the small splash under the big one. */
export const NOT_HERE: Readonly<Record<string, ReadonlySet<string>>> = { hand: new Set(['whistle', 'splash']), river: new Set(['whistle']),
  // (she is under the river yet when the fight would have her roar, and Sato is speaking; the scene has its own breach)
  rises: new Set(['queen_roar', 'wyrm_burst', 'land']),
  // (the scene has a hand on the bell; the mission would toll it again as the Deacon begins to count)
  deacon: new Set(['bell_toll']) };

/** Scenes of small things: a coal, a cigar, a pick a long way off. All that goes on by itself sinks before each of them. */
const SMALL: ReadonlySet<string> = new Set(['bess', 'hobb', 'crowe']);
/** It has sunk by then. */
const BEFORE = 0.2;
/** For how many seconds from now to make room for what comes next, as the clock goes from `from` to `to`; 0: nothing does. */
export function roomFor(id: string, from: number, to: number): number {
  if (!SMALL.has(id)) return 0;
  const next = due(id, from + BEFORE, to + BEFORE).at(-1);
  return next ? next.t - to + 0.45 : 0;
}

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
