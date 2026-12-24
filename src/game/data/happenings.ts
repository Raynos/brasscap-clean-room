// Happenings: world events that start on their own near the player (never on
// top of them), announce themselves, give an objective and a clock, pay out
// and cool down. Quests ask for some by script key: `happening:<id>` in
// onAccept / onComplete queues it, and the quest's `happening:ended` event
// objective is met when it ends with success (see extras/happenings.ts).
//
// Sites are where things appear: per region lists (vetted against the bake
// in happenings.test.ts), the raid's town edges, the stampede routes over the
// Lazy K and trackside spots along the open line.
import type { ExtraSite } from './extras-sites';
import type { Reward } from './collectibles';

export type HappeningKind = 'raid' | 'storm' | 'stampede' | 'wyrm' | 'mail' | 'rescue' | 'strike' | 'wanted';

export interface HappeningDef {
  id: string;
  /** Banner title. */
  name: string;
  /** Banner line under it. */
  sub: string;
  kind: HappeningKind;
  /** Regions (rpg region ids) it may start in: the player's region decides. */
  regions: string[];
  minLevel: number;
  /** Starts on its own; false = only when a quest or script asks. */
  auto: boolean;
  /** Seconds on the clock. */
  duration: number;
  /** Seconds before it may start on its own again. */
  cooldown: number;
  /** Relative odds among the ones that fit. */
  weight: number;
  /** Enemy ids it brings; empty = the region's own (data/spawns.ts). */
  enemies: string[];
  /** Raids come in waves: who, which end of the street (split between the two if both), and what is shouted a moment before. */
  waves?: RaidWave[];
  /** Spawn level is the player's, clamped to this. */
  level: [number, number];
  /** Things to do: sacks to find, shots to turn the herd, swings at the seam, beasts to drive off. */
  count: number;
  /** Where things appear: a HAPPENING_SITES key, 'region' (the player's region), 'track' or 'stampede'. */
  sites: string;
  /** Sound cue on the announcement. */
  cue: string;
  /** `table: 'band'` rolls the region's chest table. */
  reward: Reward;
}

/** The two ends of Main Street a raid rides in at: the depot is at the south one. */
export type RaidEnd = 'depot' | 'top';
export interface RaidWave {
  foes: string[];
  from: RaidEnd[];
  /** Mags's shout, by its line in the script (story/script.ts). */
  call: string;
  /** The first of `foes` leads them: a level up, and his name is called. */
  led?: boolean;
}

const OUTDOOR = ['stage_road', 'telegraph_hill', 'needles', 'lazy_k', 'boot_hill', 'draw', 'perdition', 'high_rim', 'sorrow'];

export const HAPPENINGS: HappeningDef[] = [
  {
    id: 'hap_raid',
    name: 'Tin Hand Raid',
    sub: 'Hold Main Street',
    kind: 'raid',
    regions: ['brasscap'],
    minLevel: 6,
    auto: true,
    duration: 180,
    cooldown: 1500,
    weight: 1,
    enemies: [],
    // (four at a time: the next are called when one of the last is left, so there are never more than five)
    waves: [
      { foes: ['tin_cutthroat', 'tin_gunhand', 'tin_cutthroat', 'tin_gunhand'], from: ['depot'], call: '14.01' },
      { foes: ['tin_dynamiter', 'tin_cutthroat', 'tin_rifleman', 'tin_cutthroat'], from: ['top'], call: '14.02' },
      { foes: ['tin_sergeant', 'tin_dynamiter', 'tin_gunhand', 'tin_cutthroat'], from: ['depot', 'top'], call: '14.03', led: true },
    ],
    level: [5, 10],
    count: 12,
    sites: 'raid',
    cue: 'bell_toll',
    reward: { money: 60, xp: 0.15, table: 'chest_7-9' },
  },
  {
    id: 'hap_dust_storm',
    name: 'Dust Storm',
    sub: 'Ride it out on the canyon floor',
    kind: 'storm',
    regions: ['sorrow'],
    minLevel: 9,
    auto: true,
    duration: 80,
    cooldown: 900,
    weight: 1,
    enemies: ['canyon_wyrm'],
    level: [9, 13],
    count: 0,
    sites: 'sorrow',
    cue: 'thunder_far',
    reward: { money: 45, xp: 0.12, table: 'chest_10-12' },
  },
  {
    id: 'hap_stampede',
    name: 'Stampede!',
    sub: 'Turn the herd before it goes over the rim',
    kind: 'stampede',
    regions: ['lazy_k'],
    minLevel: 3,
    auto: true,
    duration: 45,
    cooldown: 900,
    weight: 1.2,
    enemies: ['wyrmling'],
    level: [4, 6],
    count: 3,
    sites: 'stampede',
    cue: 'shout',
    reward: { money: 30, xp: 0.12, table: 'chest_4-6' },
  },
  {
    id: 'hap_wyrm_sign',
    name: 'Wyrm Sign',
    sub: 'Something huge is surfacing',
    kind: 'wyrm',
    regions: ['sorrow'],
    minLevel: 15,
    auto: true,
    duration: 150,
    cooldown: 1500,
    weight: 0.8,
    enemies: ['silverback_wyrm', 'canyon_wyrm', 'canyon_wyrm'],
    level: [15, 20],
    count: 0,
    sites: 'sorrow',
    cue: 'wyrm_roar',
    reward: { money: 120, xp: 0.25, table: 'chest_rich' },
  },
  {
    id: 'hap_mail_sacks',
    name: 'Mail on the Line',
    sub: 'The mail car burst open: gather the sacks',
    kind: 'mail',
    regions: ['sorrow'],
    minLevel: 8,
    auto: true,
    duration: 100,
    cooldown: 700,
    weight: 1,
    enemies: [],
    level: [9, 12],
    count: 6,
    sites: 'track',
    cue: 'whistle',
    reward: { money: 50, xp: 0.1 },
  },
  {
    id: 'hap_stranded',
    name: 'Stranded Stage',
    sub: 'Drive off the beasts, free the driver',
    kind: 'rescue',
    regions: OUTDOOR,
    minLevel: 1,
    auto: true,
    duration: 120,
    cooldown: 600,
    weight: 1,
    enemies: [],
    level: [1, 18],
    count: 3,
    sites: 'region',
    cue: 'shout',
    reward: { money: 25, xp: 0.1, table: 'band' },
  },
  {
    id: 'hap_silver_strike',
    name: 'Silver Strike',
    sub: 'Work the seam before the claim jumpers do',
    kind: 'strike',
    regions: ['needles', 'lazy_k', 'boot_hill', 'draw', 'perdition', 'high_rim', 'sorrow'],
    minLevel: 4,
    auto: true,
    duration: 90,
    cooldown: 800,
    weight: 0.9,
    enemies: [],
    level: [4, 18],
    count: 4,
    sites: 'region',
    cue: 'rockfall',
    reward: { money: 40, xp: 0.1 },
  },
  {
    id: 'hap_wanted',
    name: 'Wanted Man',
    sub: 'A price on his head, and he is close',
    kind: 'wanted',
    regions: OUTDOOR,
    minLevel: 2,
    auto: true,
    duration: 150,
    cooldown: 600,
    weight: 1,
    enemies: [],
    level: [1, 18],
    count: 0,
    sites: 'region',
    cue: 'duel_bell',
    reward: { money: 35, xp: 0.12, items: [{ id: 'wanted_scrap', count: 1 }], table: 'band' },
  },
];

const BY_ID = new Map(HAPPENINGS.map((h) => [h.id, h]));

export function getHappening(id: string): HappeningDef | undefined {
  return BY_ID.get(id);
}

const s = (x: number, z: number, y?: number): ExtraSite => (y === undefined ? { x, z } : { x, z, y });

/**
 * Open, level ground with room for a fight, per region (and the raid's town
 * edges). Picked by distance from the player when a happening starts.
 */
// (every one can be got to from town: quests/reach.test.ts)
export const HAPPENING_SITES: Record<string, ExtraSite[]> = {
  // Main Street's two ends, where the Tin Hand ride in
  raid: [s(226, 138), s(233, 141), s(220, 135), s(238, 137), s(228, 42), s(221, 38), s(235, 44)],
  stage_road: [s(300, 36), s(192, 15), s(346, 33), s(234, 6), s(324, 102), s(333, 12)],
  telegraph_hill: [s(108, 60), s(156, 96), s(177, 33), s(66, 24), s(156, 48), s(114, 96)],
  needles: [s(384, 60), s(342, 79), s(414, 6), s(432, 60)],
  lazy_k: [s(450, 330), s(492, 222), s(492, 420), s(432, 264), s(390, 312), s(450, 399)],
  boot_hill: [s(42, 216), s(186, 240), s(6, 318), s(6, 150), s(48, 276), s(144, 216)],
  draw: [s(148, 164, 169.7), s(6, 33), s(128, 122), s(24, 66, 235.6)],
  perdition: [s(180, 276, 123.3)],
  high_rim: [s(282, 438), s(9, 490), s(162, 426), s(348, 417), s(216, 492)],
  sorrow: [
    s(288, 270, 16.9), s(6, 444, 18.1), s(492, 156, 18.1), s(138, 366, 18.1), s(348, 138, 18.1), s(240, 360, 18.1),
    s(372, 228, 17.7), s(78, 414, 18.1), s(354, 300, 18.1), s(420, 162, 18.1),
    s(228, 288, 18.1), s(322, 226, 16.9), s(288, 330, 16.9), s(338, 160, 18.1), s(192, 378, 18.1),
    s(378, 180, 18.1), s(330, 156, 18.1), s(36, 420, 18.1), s(108, 390, 18.1), s(456, 174, 18.1), s(318, 306, 16.9),
  ],
};

/** The herd's runs over the Lazy K, from the range to the rim (first point = start). */
export const STAMPEDE_ROUTES: ExtraSite[][] = [
  [s(466, 232), s(440, 240), s(421, 248), s(406, 254)],
  [s(431, 336), s(420, 322), s(410, 310), s(403, 306)],
];

/**
 * How a herd fills each run (herd.ts): the middle of it so many metres to the right of the way, where the pens, the
 * sheds and the slope leave the most room; and the posts it parts round, [x, z, radius].
 */
export const STAMPEDE_LANES: { middle: number; posts: [number, number, number][] }[] = [
  { middle: 0.55, posts: [[419.9, 248.9, 0.3], [419.4, 251.4, 0.45]] },
  { middle: -1.6, posts: [] },
];

/** Beside the open line: [arc length along the track, x, z, y]. */
export const TRACKSIDE: [number, number, number, number][] = [
  [30, 447, 182.5, 20], [30, 441, 190, 20.2], [40, 440, 173.5, 18.2], [40, 432, 187, 18.4], [50, 429, 171, 19.9],
  [50, 424, 183, 18.3], [60, 419.5, 167, 19.8], [60, 415.5, 179.5, 18.3], [70, 410, 161, 18.3], [80, 398, 175.5, 18.3],
  [90, 389, 175, 18.4], [150, 329, 176.5, 20], [160, 318.5, 177, 18.4], [200, 280.5, 190.5, 18.2], 
  [250, 243, 230.5, 18.3], [260, 239.5, 241, 18.3], [270, 236.5, 251, 18.3],
  [280, 234.5, 261, 18.3], [280, 247, 263.5, 19.9], [380, 202.5, 355, 18.3], [390, 191, 353, 19.9], [400, 181, 356.5, 18.2],
  [420, 160.5, 345, 19.9], [420, 161.5, 355, 19.8], [430, 152, 359, 18.4], [440, 139, 345.5, 18.3], [440, 143, 361, 18.3],
  [450, 128.5, 349, 18.4], [450, 133.5, 360.5, 20.1], [460, 118.5, 353.5, 18.2], [460, 126.5, 367.5, 18.3], [470, 109.5, 359.5, 18.3],
  [480, 100.5, 367.5, 18.2], [480, 113, 377.5, 18.3], [490, 94, 376.5, 18.2], [490, 108, 384.5, 18.2], [500, 89, 386.5, 18.3],
  [500, 101, 391.5, 19.9], [510, 85.5, 397, 18.3], [510, 101, 401, 18.3], [520, 87, 409, 19.9],
];
