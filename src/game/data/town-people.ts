// Who has a place on Main Street, at the Halt and on Boot Hill at each stage, besides those who walk the
// street from door to door: few and heads down while the town is held, at work when the bell is down and
// on the railway, and a street full when the names come home. One table; rpg/townlife.ts puts them there,
// sends those in the street indoors from a fight and has the others get down.
// Pure: no three.js, nothing of the world.
import type { Stage, StagePlace } from './town-stages';

export interface Spot {
  x: number;
  z: number;
}
export interface Part {
  id: string;
  from: Stage;
  to: Stage;
  /** Main Street, if nothing is said. */
  place?: StagePlace;
  /** One of those the train brought home, by their name in the book (story/roster.ts): in their own clothes, with their own line for the drifter. */
  who?: string;
  /** A key of chars/looks.ts. */
  look: string;
  /** Shirt, or dress. */
  wears?: number;
  /** A child: so tall against a grown person. */
  child?: number;
  /** Where they stand, or the middle of where they dance. */
  at: Spot;
  /** Facing there: 0 south, a quarter turn east. */
  yaw?: number;
  /** A clip they keep up (chars/humanAnim.ts). */
  act?: string;
  /** So far over the ground there: on a scaffold. */
  up?: number;
  /** The floor they stand on, where the land says something else: under a cliff, on a wharf. */
  y?: number;
  /** A place the day's run can fill with foes again (rpg/daily-logic.ts): they are not in it while it is open. */
  daily?: 'hanging_houses' | 'mission';
  /** They turn to the drifter who comes by and wave. */
  waves?: true;
  /** To and fro along these, or round them. */
  way?: readonly Spot[];
  round?: true;
  pace?: number;
  /** So far along their way at the start, 0 to 1. */
  phase?: number;
  /** What they carry: there, and on `way` not back. */
  load?: 'crate' | 'board' | 'trunk';
  /** One of a pair going round each other, the pair going round `at` this wide. */
  dance?: { wide: number; pair: number; side: 0 | 1 };
}

const N = Math.PI;
const S = 0;
const E = Math.PI / 2;
const W = -Math.PI / 2;
const [HE, SHE, HIM, HER, HAND] = ['townsman_a', 'townswoman_a', 'townsman_b', 'townswoman_b', 'miner'];

/** The Halt's own frame (world/rail.ts trackFrame at the stop): x out from the rails, z the way the train runs. */
export const HALT_FRAME = { x: 266.70278, z: 208.81824, yaw: -0.76851 } as const;
/** How high one stands: what the ground is looked for from. */
export const PLACE_Y: Readonly<Record<StagePlace, number>> = { street: 250, halt: 21.75, hill: 250, houses: 260, mission: 265 };
const on = (x: number, z: number): Spot => {
  const [c, s] = [Math.cos(HALT_FRAME.yaw), Math.sin(HALT_FRAME.yaw)];
  return { x: HALT_FRAME.x + x * c + z * s, z: HALT_FRAME.z - x * s + z * c };
};
const RAILS = E + HALT_FRAME.yaw;
const HOUSE = W + HALT_FRAME.yaw;
const UP = N + HALT_FRAME.yaw;
const DOWN = S + HALT_FRAME.yaw;

/** Round the well, clear of its flowers. */
const ring = (x: number, z: number, r: number, n = 10): Spot[] => Array.from({ length: n }, (_, i) => ({ x: x + r * Math.sin((i / n) * 2 * Math.PI), z: z + r * Math.cos((i / n) * 2 * Math.PI) }));

export const PARTS: readonly Part[] = [
  // ---- 1. held. This is the town as it is first seen, from the head of the lift (story/scenes.ts `lift`): the lens
  // looks up the street from (222.6, 120.5), and between the wagon and the Company's board are two who quarrel at
  // the notice, a household put out in the road and its people packing, and two children who wait at the well
  { id: 'reads-board', from: 1, to: 1, look: HAND!, at: { x: 232.5, z: 93.3 }, yaw: E - 0.2, act: 'talk' },
  { id: 'quarrels', from: 1, to: 1, look: HER!, wears: 0x7a3a34, at: { x: 233.9, z: 93.7 }, yaw: W - 0.2, act: 'talk' },
  { id: 'packs', from: 1, to: 1, look: HIM!, wears: 0x6a5a4c, at: { x: 226.1, z: 105 }, way: [{ x: 225.9, z: 107.3 }, { x: 226.0, z: 102.7 }], pace: 0.95, load: 'trunk' },
  { id: 'packs-too', from: 1, to: 1, look: SHE!, wears: 0x46505a, at: { x: 224.5, z: 104.0 }, yaw: N, act: 'haul' },
  { id: 'at-the-well', from: 1, to: 3, look: HER!, wears: 0x8a7a5c, child: 0.7, at: { x: 230.5, z: 89.6 }, yaw: S - 0.4, act: 'lean', waves: true },
  { id: 'at-the-well-too', from: 1, to: 3, look: HE!, wears: 0x5e6a72, child: 0.62, at: { x: 229.9, z: 90.5 }, yaw: E + 0.4, act: 'bowed' },
  { id: 'reads-board-too', from: 1, to: 1, look: SHE!, wears: 0x6a5a4c, at: { x: 228.6, z: 115.2 }, yaw: S + 0.5, act: 'bowed' },
  { id: 'turned-out', from: 1, to: 1, look: HER!, wears: 0x5c5a5e, at: { x: 222.9, z: 76.2 }, yaw: E - 0.3, act: 'bowed' },

  // ---- 2. mending: everybody who can hold a hammer
  { id: 'painter', from: 2, to: 2, look: HE!, wears: 0xe0d5b8, at: { x: 220.85, z: 82.5 }, yaw: W, up: 3.13, act: 'paint' },
  { id: 'boards-up', from: 2, to: 2, look: HIM!, wears: 0x8a4a34, at: { x: 229, z: 92 }, way: [{ x: 230.2, z: 119.5 }, { x: 226.8, z: 104 }, { x: 226.8, z: 98 }, { x: 225.9, z: 92 }, { x: 225.8, z: 82 }, { x: 226.6, z: 60 }, { x: 222.6, z: 49.6 }], pace: 1.35, phase: 0.3, load: 'board' },
  { id: 'boards-up-too', from: 2, to: 2, look: HAND!, wears: 0x5e6a42, at: { x: 229, z: 92 }, way: [{ x: 230.9, z: 120.5 }, { x: 228.4, z: 105 }, { x: 227.6, z: 97 }, { x: 231.7, z: 92 }, { x: 231.7, z: 86 }, { x: 228.5, z: 60 }, { x: 222.8, z: 47.8 }], pace: 1.25, phase: 0.62, load: 'board' },
  { id: 'frame-hammer', from: 2, to: 2, look: HIM!, wears: 0xa07a34, at: { x: 218.5, z: 44.2 }, yaw: W, act: 'work' },
  { id: 'frame-owner', from: 2, to: 2, look: SHE!, at: { x: 223.4, z: 45.4 }, yaw: W + 0.4, act: 'talk' },
  { id: 'frame-owner-too', from: 2, to: 2, look: HE!, wears: 0x6f8494, at: { x: 225.4, z: 113.4 }, yaw: E - 0.4, act: 'lean', waves: true },

  { id: 'lets-down', from: 2, to: 2, look: HAND!, wears: 0x9a4935, at: { x: 230.9, z: 95.3 }, yaw: 2.55, act: 'haul' },
  { id: 'lets-down-too', from: 2, to: 2, look: HIM!, wears: 0xc9bda0, at: { x: 230.3, z: 96.3 }, yaw: 2.55, act: 'haul' },
  { id: 'wall-painter', from: 2, to: 2, look: HE!, wears: 0xc9bda0, at: { x: 211.7, z: 94.2 }, yaw: N, act: 'paint' },

  // ---- 3. the line: goods coming up, and people to buy them
  { id: 'store-hand', from: 3, to: 3, look: HIM!, wears: 0x9a4935, at: { x: 230, z: 100.6 }, way: [{ x: 227.1, z: 100.6 }, { x: 235.6, z: 100.6 }], pace: 1.2, load: 'crate' },
  { id: 'freight-hand', from: 3, to: 3, look: HAND!, wears: 0x41666a, at: { x: 232, z: 123 }, way: [{ x: 231.9, z: 123.6 }, { x: 236.3, z: 122 }], pace: 1.1, load: 'crate' },
  { id: 'freight-hand-too', from: 3, to: 3, look: HE!, wears: 0xa07a34, at: { x: 232, z: 124 }, way: [{ x: 231.7, z: 126 }, { x: 229.2, z: 121 }, { x: 229, z: 108.5 }], pace: 1.2, phase: 0.4, load: 'crate' },
  { id: 'buys', from: 3, to: 3, look: SHE!, wears: 0x556b8a, at: { x: 232.6, z: 102.6 }, yaw: E - 0.5, act: 'talk', waves: true },
  { id: 'buys-too', from: 3, to: 3, look: HIM!, wears: 0x6f8494, at: { x: 233.6, z: 103.1 }, yaw: W, act: 'lean' },
  { id: 'bank-first', from: 3, to: 3, look: HE!, at: { x: 235.7, z: 63.3 }, yaw: N, act: 'lean' },
  { id: 'bank-second', from: 3, to: 3, look: HER!, wears: 0x556b8a, at: { x: 235.6, z: 64.5 }, yaw: N + 0.1, act: 'talk' },
  { id: 'bank-third', from: 3, to: 3, look: HIM!, wears: 0x7a8a6a, at: { x: 235.7, z: 65.6 }, yaw: N - 0.1, act: 'talk' },
  { id: 'off-the-train', from: 3, to: 3, look: SHE!, wears: 0x8a4a34, at: { x: 229, z: 118 }, way: [{ x: 228.4, z: 127 }, { x: 228.2, z: 95.5 }, { x: 231.7, z: 91.6 }, { x: 231.7, z: 86 }, { x: 229, z: 56 }, { x: 223.2, z: 46.6 }], pace: 1.3, phase: 0.2, load: 'trunk' },
  { id: 'house-guest', from: 3, to: 3, look: HER!, wears: 0xa8763f, at: { x: 223.2, z: 43.6 }, yaw: E - 0.5, act: 'talk', waves: true },
  { id: 'house-guest-too', from: 3, to: 3, look: HE!, wears: 0x5c5a6a, at: { x: 225.6, z: 112.6 }, yaw: E - 0.4, act: 'lean', waves: true },

  // ---- 4. home: the street is for standing about in
  { id: 'dance-1', who: 'Kit Yarrow', from: 4, to: 4, look: HIM!, wears: 0x8a4a34, at: { x: 229.2, z: 98.6 }, dance: { wide: 1.35, pair: 0, side: 0 } },
  { id: 'dance-2', who: 'Clara Voss', from: 4, to: 4, look: SHE!, wears: 0xa83f30, at: { x: 229.2, z: 98.6 }, dance: { wide: 1.35, pair: 0, side: 1 } },
  { id: 'dance-3', who: 'Will Sorley', from: 4, to: 4, look: HE!, wears: 0x6f8494, at: { x: 229.2, z: 98.6 }, dance: { wide: 1.35, pair: 0.5, side: 0 } },
  { id: 'dance-4', who: 'Annie Mackay', from: 4, to: 4, look: HER!, wears: 0x41666a, at: { x: 229.2, z: 98.6 }, dance: { wide: 1.35, pair: 0.5, side: 1 } },
  { id: 'claps-1', who: 'Big Otto Kranz', from: 4, to: 4, look: HAND!, wears: 0xc9bda0, at: { x: 232.6, z: 97.2 }, yaw: W + 0.3, act: 'clap' },
  { id: 'claps-2', who: 'Nettie Boone', from: 4, to: 4, look: SHE!, wears: 0xc8952e, at: { x: 232.7, z: 99.2 }, yaw: W, act: 'clap' },
  { id: 'claps-3', who: 'Josiah Pell', from: 4, to: 4, look: HE!, wears: 0xa07a34, at: { x: 227.6, z: 102.2 }, yaw: N - 0.4, act: 'clap' },
  // (a ring of them all the way round, and the music up on a box, so that it is a party from either end of the street)
  { id: 'fiddler', from: 4, to: 4, look: HAND!, wears: 0x3a6c96, at: { x: 229.9, z: 94.6 }, yaw: S, up: 0.62, act: 'fiddle' },
  { id: 'claps-4', who: 'Mateo Vega', from: 4, to: 4, look: HIM!, wears: 0x6f8494, at: { x: 225.7, z: 97.4 }, yaw: E - 0.2, act: 'clap' },
  { id: 'claps-5', who: 'Ruth Ann Tully', from: 4, to: 4, look: HER!, wears: 0x556b8a, at: { x: 225.6, z: 99.5 }, yaw: E, act: 'clap' },
  { id: 'claps-6', who: 'Bridget Noonan', from: 4, to: 4, look: SHE!, wears: 0x5e6a42, at: { x: 231.6, z: 101.6 }, yaw: W - 0.5, act: 'clap' },
  { id: 'claps-7', who: 'Lupe Arriaga', from: 4, to: 4, look: HER!, wears: 0xa8763f, at: { x: 227.4, z: 95.5 }, yaw: S + 0.4, act: 'clap' },
  { id: 'claps-child-2', from: 4, to: 4, look: HE!, wears: 0xa83f30, child: 0.66, at: { x: 226.3, z: 101.1 }, yaw: N - 0.7, act: 'clap' },
  { id: 'claps-child', from: 4, to: 4, look: HER!, wears: 0x8a4a34, child: 0.7, at: { x: 228.7, z: 102.4 }, yaw: N - 0.1, act: 'clap' },
  // a family that has found each other
  { id: 'found-her', from: 4, to: 4, look: HER!, wears: 0x556b8a, at: { x: 224.6, z: 111.4 }, yaw: S + 0.7, act: 'talk', waves: true },
  { id: 'found-him', who: 'Walker Dunne', from: 4, to: 4, look: HAND!, wears: 0x8a4a34, at: { x: 225.6, z: 112.1 }, yaw: W - 0.6, act: 'talk', waves: true },
  { id: 'found-child', from: 4, to: 4, look: HE!, wears: 0xc8952e, child: 0.66, at: { x: 224.7, z: 112.6 }, yaw: E + 0.4, act: 'lean', waves: true },
  // and one still coming up from the depot: as far as the lens behind the drifter, where they come up (story/sets/marks.ts), and no further
  { id: 'comes-him', from: 4, to: 4, look: HIM!, wears: 0x5e6a42, at: { x: 228, z: 126 }, way: [{ x: 227.6, z: 138 }, { x: 227.4, z: 118 }], pace: 1.15, phase: 0.1, load: 'trunk' },
  { id: 'comes-her', who: 'Hanna Lindqvist', from: 4, to: 4, look: SHE!, wears: 0x6a4058, at: { x: 229, z: 126 }, way: [{ x: 228.7, z: 138.3 }, { x: 228.5, z: 118.3 }], pace: 1.15, phase: 0.1 },
  { id: 'comes-child', from: 4, to: 4, look: HER!, wears: 0x41666a, child: 0.64, at: { x: 230, z: 126 }, way: [{ x: 229.5, z: 137.6 }, { x: 229.3, z: 117.6 }], pace: 1.15, phase: 0.1 },
  { id: 'chase-1', from: 4, to: 4, look: HIM!, wears: 0xa83f30, child: 0.7, at: { x: 228, z: 88 }, way: ring(228, 88, 3.75), round: true, pace: 2.7 },
  { id: 'chase-2', from: 4, to: 4, look: SHE!, wears: 0xe0d5b8, child: 0.64, at: { x: 228, z: 88 }, way: ring(228, 88, 3.75), round: true, pace: 2.7, phase: 0.13 },
  { id: 'at-the-rail', who: 'Hattie Rusk', from: 4, to: 4, look: HER!, wears: 0xa8763f, at: { x: 222.8, z: 60.4 }, yaw: E, act: 'talk', waves: true },
  { id: 'at-the-rail-too', from: 4, to: 4, look: HE!, wears: 0x46505a, at: { x: 223.5, z: 61.6 }, yaw: N + 0.3, act: 'lean', waves: true },
  { id: 'bread', who: 'Sofia Petrakis', from: 4, to: 4, look: SHE!, wears: 0xd8ccb4, at: { x: 223.0, z: 35.4 }, yaw: W, act: 'talk', waves: true },
  { id: 'bread-child', from: 4, to: 4, look: HE!, wears: 0x3a6c96, child: 0.68, at: { x: 223.3, z: 36.5 }, yaw: W - 0.2, act: 'bowed' },
  { id: 'teacher', from: 4, to: 4, look: HER!, wears: 0x39485a, at: { x: 223.6, z: 141.2 }, yaw: N - 0.3, act: 'talk', waves: true },
  { id: 'pupil', from: 4, to: 4, look: HE!, wears: 0x8a4a34, child: 0.72, at: { x: 224.6, z: 140.4 }, yaw: W + 0.4, act: 'lean' },

  // ================================================================ the Halt
  { id: 'halt-waits', place: 'halt', from: 1, to: 1, look: HE!, wears: 0x5c5a5e, at: on(-5.5, 9.3), yaw: RAILS, act: 'bowed' },
  // Sato's section gang, camped behind the platform
  { id: 'gang-ties', place: 'halt', from: 2, to: 2, look: HIM!, wears: 0x9a4935, at: on(-8.9, 8.3), yaw: DOWN, act: 'work' },
  { id: 'gang-fire', place: 'halt', from: 2, to: 2, look: HAND!, wears: 0x5e6a42, at: on(-19.4, 9.6), yaw: DOWN + 0.5, act: 'talk' },
  { id: 'gang-fire-too', place: 'halt', from: 2, to: 2, look: HE!, wears: 0xa07a34, at: on(-17.2, 12.4), yaw: HOUSE + 0.5, act: 'lean' },
  { id: 'gang-carries', place: 'halt', from: 2, to: 2, look: HAND!, wears: 0xc9bda0, at: on(-3.2, 0), way: [on(-3.2, -12.2), on(-3.2, 9.4)], pace: 1.25, phase: 0.2, load: 'board' },
  { id: 'gang-roof', place: 'halt', from: 2, to: 2, look: HE!, wears: 0xe0d5b8, at: on(-9.35, -2.6), yaw: HOUSE, up: 7.83, act: 'paint' },
  // the line's own: freight going aboard, and people to go with it
  { id: 'halt-freight', place: 'halt', from: 3, to: 3, look: HIM!, wears: 0x41666a, at: on(-3.2, 0), way: [on(-5.5, -9.6), on(-3.2, -8), on(-3.2, 9.6)], pace: 1.2, load: 'crate' },
  { id: 'halt-early', place: 'halt', from: 3, to: 3, look: SHE!, wears: 0x8a4a34, at: on(-5.6, -12.6), yaw: RAILS - 0.5, act: 'talk', waves: true },
  { id: 'halt-early-too', place: 'halt', from: 3, to: 3, look: HE!, wears: 0x46505a, at: on(-4.8, -13.3), yaw: HOUSE + 0.6, act: 'lean' },
  { id: 'halt-traveller', place: 'halt', from: 3, to: 3, look: HER!, wears: 0x556b8a, at: on(-4.9, 9.2), yaw: RAILS + 0.4, act: 'talk', waves: true },
  { id: 'halt-traveller-too', place: 'halt', from: 3, to: 3, look: HE!, wears: 0x46505a, at: on(-4.0, 9.9), yaw: UP - 0.5, act: 'lean' },
  { id: 'stall-keeper', place: 'halt', from: 3, to: 3, look: SHE!, wears: 0xd8ccb4, at: on(-11.7, 5.55), yaw: DOWN, act: 'talk', waves: true },
  { id: 'stall-keeper-home', who: 'Pearl Jessup', place: 'halt', from: 4, to: 4, look: SHE!, wears: 0xd8ccb4, at: on(-11.7, 5.55), yaw: DOWN, act: 'talk', waves: true },
  { id: 'stall-buyer', place: 'halt', from: 3, to: 3, look: HAND!, wears: 0x8a4a34, at: on(-11.3, 7.15), yaw: UP, act: 'lean' },
  { id: 'stall-buyer-home', who: 'Chen Bao', place: 'halt', from: 4, to: 4, look: HAND!, wears: 0x8a4a34, at: on(-11.3, 7.15), yaw: UP, act: 'lean' },
  // home: some for the next train and some for whoever is on it
  { id: 'meets-1', place: 'halt', from: 4, to: 4, look: HER!, wears: 0xa83f30, at: on(-3.4, -6.2), yaw: RAILS - 0.3, act: 'wave' },
  { id: 'meets-2', place: 'halt', from: 4, to: 4, look: HE!, wears: 0xc9bda0, at: on(-4.3, -6.9), yaw: RAILS, act: 'clap', waves: true },
  { id: 'meets-child', place: 'halt', from: 4, to: 4, look: HIM!, wears: 0xc8952e, child: 0.66, at: on(-3.5, -7.4), yaw: RAILS + 0.2, act: 'wave' },
  { id: 'together-1', who: 'Tilda Horne', place: 'halt', from: 4, to: 4, look: SHE!, wears: 0x41666a, at: on(-4.6, 9.0), yaw: DOWN + 0.3, act: 'talk', waves: true },
  { id: 'together-2', who: 'Moses Abbott', place: 'halt', from: 4, to: 4, look: HIM!, wears: 0x6f8494, at: on(-4.2, 10.0), yaw: UP + 0.3, act: 'talk', waves: true },
  { id: 'halt-porter', who: 'Leander Cobb', place: 'halt', from: 4, to: 4, look: HE!, wears: 0x147553, at: on(-3.2, 0), way: [on(-5.3, -9.6), on(-5.2, 0.6)], pace: 1.1, load: 'trunk' },
  { id: 'halt-chase-1', place: 'halt', from: 4, to: 4, look: SHE!, wears: 0xa8763f, child: 0.68, at: on(-9, 8), way: [on(-14.2, 7.9), on(-7.4, 7.9), on(-5.9, 7.0)], pace: 2.4 },
  { id: 'halt-chase-2', place: 'halt', from: 4, to: 4, look: HE!, wears: 0x3a6c96, child: 0.72, at: on(-9, 8), way: [on(-14.2, 7.9), on(-7.4, 7.9), on(-5.9, 7.0)], pace: 2.4, phase: 0.06 },

  // ================================================================ Boot Hill
  { id: 'at-amos', place: 'hill', from: 2, to: 3, look: SHE!, wears: 0x39485a, at: { x: 151.6, z: 233.5 }, yaw: N, act: 'bowed' },
  { id: 'roofer', place: 'hill', from: 3, to: 3, look: HIM!, wears: 0xa07a34, at: { x: 143.9, z: 228.3 }, yaw: W, act: 'work' },
  { id: 'roofer-too', place: 'hill', from: 3, to: 3, look: HAND!, wears: 0x5e6a42, at: { x: 144.4, z: 224.9 }, yaw: E - 0.3, act: 'talk' },
  { id: 'mourns-1', place: 'hill', from: 4, to: 4, look: HER!, wears: 0x39485a, at: { x: 148.0, z: 228.3 }, yaw: N, act: 'bowed' },
  { id: 'mourns-2', place: 'hill', from: 4, to: 4, look: HE!, wears: 0x46505a, at: { x: 148.8, z: 228.4 }, yaw: N - 0.2, act: 'lean' },
  { id: 'mourns-child', place: 'hill', from: 4, to: 4, look: SHE!, wears: 0xe0d5b8, child: 0.66, at: { x: 147.4, z: 228.6 }, yaw: N + 0.3, act: 'bowed' },
  { id: 'crew-widow', place: 'hill', from: 4, to: 4, look: SHE!, wears: 0x4a3a44, at: { x: 150.3, z: 228.7 }, yaw: N + 0.4, act: 'bowed' },
  { id: 'visits-amos', place: 'hill', from: 4, to: 4, look: HIM!, wears: 0x7a8a6a, at: { x: 151.6, z: 233.6 }, yaw: N, act: 'bowed' },
  { id: 'to-chapel', who: 'Abel Greer', place: 'hill', from: 4, to: 4, look: HAND!, wears: 0xc9bda0, at: { x: 143.6, z: 231.3 }, yaw: E - 0.6, act: 'talk', waves: true },

  // ================================================================ the Hanging Houses, won: on the rim always, below while nobody is there to fight
  { id: 'rim-cook', place: 'houses', from: 2, to: 4, look: SHE!, wears: 0x8a4a34, at: { x: 109.2, z: 273.0 }, yaw: W - 0.3, act: 'talk', waves: true },
  { id: 'rim-idler', place: 'houses', from: 2, to: 4, look: HAND!, wears: 0x5e6a42, at: { x: 107.6, z: 273.9 }, yaw: E + 0.5, act: 'lean', waves: true },
  { id: 'rim-carries', place: 'houses', from: 2, to: 4, look: HIM!, wears: 0xa07a34, at: { x: 106, z: 275 }, way: [{ x: 109.0, z: 270.6 }, { x: 105.4, z: 274.6 }, { x: 101.2, z: 276.4 }, { x: 95.5, z: 276.1 }], pace: 1.15, load: 'crate' },
  { id: 'alcove-fire', place: 'houses', daily: 'hanging_houses', from: 2, to: 4, look: HER!, wears: 0x41666a, at: { x: 90.4, z: 280.2 }, y: 211.5, yaw: E, act: 'talk', waves: true },
  { id: 'alcove-mends', place: 'houses', daily: 'hanging_houses', from: 2, to: 4, look: HE!, wears: 0xc9bda0, at: { x: 100.6, z: 279.1 }, y: 211.5, yaw: N, act: 'work' },
  { id: 'wharf-hauls', place: 'houses', daily: 'hanging_houses', from: 2, to: 4, look: HAND!, wears: 0x9a4935, at: { x: 93.0, z: 337.2 }, y: 18.2, yaw: 0.45, act: 'haul' },
  { id: 'wharf-loads', place: 'houses', daily: 'hanging_houses', from: 2, to: 4, look: HE!, wears: 0x6f8494, at: { x: 87, z: 332.9 }, y: 18.2, way: [{ x: 81.6, z: 333.0 }, { x: 92.2, z: 333.0 }, { x: 92.2, z: 337.6 }], pace: 1.15, load: 'crate' },
  { id: 'wharf-waits', place: 'houses', daily: 'hanging_houses', from: 2, to: 4, look: SHE!, wears: 0x556b8a, at: { x: 82.4, z: 340.4 }, y: 18.2, yaw: S, act: 'lean', waves: true },

  // ================================================================ the Mission, won
  { id: 'gate-keeper', place: 'mission', from: 2, to: 4, look: HIM!, wears: 0x7a8a6a, at: { x: 128.0, z: 241.0 }, yaw: E - 0.3, act: 'talk', waves: true },
  { id: 'gate-mends', place: 'mission', from: 2, to: 4, look: HAND!, wears: 0xa07a34, at: { x: 127.9, z: 235.3 }, yaw: W, act: 'work' },
  { id: 'top-fire', place: 'mission', daily: 'mission', from: 2, to: 4, look: SHE!, wears: 0x8a4a34, at: { x: 73.9, z: 228.6 }, y: 336, yaw: W - 0.7, act: 'talk', waves: true },
  { id: 'top-fire-too', place: 'mission', daily: 'mission', from: 2, to: 4, look: HE!, wears: 0x5c5a6a, at: { x: 70.9, z: 226.3 }, y: 336, yaw: E, act: 'lean' },
  { id: 'top-mends', place: 'mission', daily: 'mission', from: 2, to: 4, look: HER!, wears: 0xa8763f, at: { x: 84.2, z: 222.6 }, y: 336, yaw: E, act: 'paint' },
];

export const partsAt = (stage: Stage): Part[] => PARTS.filter((p) => stage >= p.from && stage <= p.to);

const gap = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, b.z - a.z);
export const wayLength = (p: Part): number => {
  const w = p.way!;
  let L = p.round ? gap(w[w.length - 1]!, w[0]!) : 0;
  for (let i = 1; i < w.length; i++) L += gap(w[i - 1]!, w[i]!);
  return L;
};

/** Half the way across between two who dance, and how fast they go. */
const CLOSE = 0.36;
export const DANCE = { turn: 1.9, round: 0.42 } as const;

export interface Stand extends Spot {
  yaw: number;
  /** Which way they go there against the way they face, and how fast. */
  slant: number;
  speed: number;
  /** Their hands are full. */
  full: boolean;
}

/** Where they are `t` seconds in. */
export function standAt(p: Part, t: number): Stand {
  if (p.dance) {
    const { wide, pair, side } = p.dance;
    const [a, b] = [t * DANCE.round + pair * 2 * Math.PI, t * DANCE.turn + side * Math.PI + pair];
    const [vx, vz] = [wide * DANCE.round * Math.cos(a) + CLOSE * DANCE.turn * Math.cos(b), -wide * DANCE.round * Math.sin(a) - CLOSE * DANCE.turn * Math.sin(b)];
    // (each looks at the other, across the middle of the two)
    const yaw = b + Math.PI;
    return { x: p.at.x + wide * Math.sin(a) + CLOSE * Math.sin(b), z: p.at.z + wide * Math.cos(a) + CLOSE * Math.cos(b), yaw, slant: Math.atan2(vx, vz) - yaw, speed: Math.hypot(vx, vz), full: false };
  }
  if (!p.way) return { ...p.at, yaw: p.yaw ?? 0, slant: 0, speed: 0, full: !!p.load };
  const L = wayLength(p);
  const pace = p.pace ?? 1.3;
  const n = p.way.length;
  // a breath at each end of a way that turns back
  const REST = p.round ? 0 : 2.2 * pace;
  const all = p.round ? L : 2 * (L + REST);
  let u = ((t * pace + (p.phase ?? 0) * all) % all + all) % all;
  const back = !p.round && u >= L + REST;
  if (back) u -= L + REST;
  const rests = !p.round && u >= L;
  let left = Math.min(u, L);
  if (back) left = L - left;
  for (let i = 1; i <= n; i++) {
    const [a, b] = [p.way[i - 1]!, p.way[i % n]!];
    const d = gap(a, b);
    if (left <= d || i === (p.round ? n : n - 1)) {
      const k = Math.min(1, left / d);
      const s = back ? -1 : 1;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(s * (b.x - a.x), s * (b.z - a.z)), slant: 0, speed: rests ? 0 : pace, full: !!p.load && (p.load === 'trunk' || !back) };
    }
    left -= d;
  }
  return { ...p.at, yaw: 0, slant: 0, speed: 0, full: false };
}
