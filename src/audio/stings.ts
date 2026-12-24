// The bosses' own hits of music: one short piece for the turn of each fight and
// one for its finish, and the held breath before a last blow. These are the ones
// made in code; a recorded clip of the same name is played instead when it is
// here (Engine.sting). Each piece begins with the picture, and its hits fall on
// the picture's own times: `HITS` says when, and stings.test.ts holds the
// finishers (game/finish-logic.ts) to them.
import { Fx } from './core';
import { anvil, bowed, brass, choir, churchBell, cymbalCrash, cymbalSwell, heart, lowString, mtof, pluck, strum, timpani, timpRoll, tom, tubular, whistle } from './instruments';

export const STING_IDS = [
  'thunder_turn', 'thunder_finish', 'hobb_turn', 'hobb_finish', 'lou_turn', 'lou_finish', 'bess_turn', 'bess_finish',
  'deacon_turn', 'deacon_finish', 'crowe_turn', 'crowe_finish', 'queen_turn', 'queen_finish',
  'ending_sight', 'ending_knock', 'ending_four', 'ending_four_g',
] as const;
export type StingId = (typeof STING_IDS)[number];

/** Seconds from the start of each piece to its hits, the biggest last, and to its end. */
export const HITS: Record<StingId, { at: readonly number[]; end: number }> = {
  thunder_turn: { at: [0, 1.6, 3], end: 5 },
  thunder_finish: { at: [0.15, 2.6], end: 5.5 },
  hobb_turn: { at: [1.5], end: 4 },
  hobb_finish: { at: [0.3, 1.7], end: 6 },
  lou_turn: { at: [0.2, 1.5], end: 4 },
  lou_finish: { at: [1.4, 0.5], end: 3.5 },
  bess_turn: { at: [0.4, 1], end: 4 },
  bess_finish: { at: [0.5, 3], end: 6.5 },
  deacon_turn: { at: [1.9, 4.6, 5.7], end: 6 },
  deacon_finish: { at: [1.6, 2.4, 4.2], end: 7 },
  crowe_turn: { at: [0], end: 3.5 },
  crowe_finish: { at: [0, 1], end: 6.4 },
  queen_turn: { at: [0.6, 2.2], end: 4 },
  queen_finish: { at: [0], end: 6 },
  // she is seen, whole (game/queen-sight.ts); and every car knocks: long, short, short, long
  ending_sight: { at: [10], end: 14 },
  ending_knock: { at: [0.06, 0.78, 1.14, 1.5], end: 3.4 },
  // the train's four notes, alone: in C minor (Iron, the hum, the walk home) and in G minor (the count)
  ending_four: { at: [0.05, 1.29, 1.91, 2.53], end: 5.6 },
  ending_four_g: { at: [0.05, 1.29, 1.91, 2.53], end: 5.6 },
};

/** Everybody at once, on D or wherever `root` is. */
function hit(S: Fx, t: number, k: number, root = 38, chord: readonly number[] = [0, 12, 19, 24, 27]): void {
  for (const n of chord) brass(S, t, mtof(root + n), 0.7 * k + 0.25, 0.17 * k);
  timpani(S, t, mtof(root), 0.7 * k);
  tom(S, t, 62, 0.5 * k);
  cymbalCrash(S, t, 0.16 * k);
}
/** A plucked figure going up, a note every `d`. */
function climb(S: Fx, t: number, notes: readonly number[], d: number, amp: number): void {
  notes.forEach((n, i) => pluck(S, t + i * d, mtof(n), amp * (0.7 + (0.5 * i) / notes.length), 'steel'));
}
const DARK = [0, 12, 15, 19, 24] as const;
const BRIGHT = [0, 12, 16, 19, 24] as const;

/** Long, short, short, long: the four notes on one pipe. */
const four = (S: Fx, notes: readonly number[]): void => notes.forEach((n, i) => whistle(S, HITS.ending_four.at[i]!, mtof(n), [1.1, 0.5, 0.5, 2.4][i]!, 0.14));

export const STINGS: Record<StingId, (S: Fx) => void> = {
  ending_four: (S) => four(S, [72, 75, 77, 79]),
  ending_four_g: (S) => four(S, [67, 70, 72, 74]),
  // the ground goes: a crack, and the stones come up under it
  thunder_turn: (S) => {
    hit(S, 0, 0.7, 26, DARK);
    timpRoll(S, 0.2, mtof(38), 1.35, 0.05, 0.5);
    cymbalSwell(S, 0.5, 1.1, 0.12);
    hit(S, 1.6, 0.9, 38, DARK);
    timpRoll(S, 1.9, mtof(33), 1.05, 0.08, 0.5);
    hit(S, 3, 1.1, 38, DARK);
    choir(S, 3, [50, 57, 62, 65], 1, 0.12, 'ah', 0.1, 0.9);
  },
  // the shot, then nothing: he hangs there, and comes down like a tree
  thunder_finish: (S) => {
    hit(S, 0.15, 0.55, 38, [0, 12]);
    bowed(S, 0.8, mtof(74), 1.6, 0.05, 0.6);
    cymbalSwell(S, 1.3, 1.3, 0.2);
    timpRoll(S, 1.5, mtof(38), 1.08, 0.04, 0.6);
    hit(S, 2.6, 1.4, 26, [0, 12, 24, 28, 31, 36]);
    tubular(S, 2.6, mtof(74), 0.14, 3);
    choir(S, 2.65, [62, 66, 69, 74], 1.2, 0.12, 'ah', 0.12, 1.6);
    strum(S, 3.5, [50, 57, 62, 66, 69, 74], 0.3, 'steel', 0.05);
  },
  hobb_turn: (S) => {
    climb(S, 0, [38, 41, 44, 45, 50, 53], 0.24, 0.3);
    cymbalSwell(S, 0.4, 1.1, 0.14);
    hit(S, 1.5, 1.1, 38, DARK);
    for (let i = 0; i < 6; i++) lowString(S, 2 + i * 0.3, mtof(i % 2 ? 41 : 38), 0.2);
  },
  // the boot, the keg goes across to her, and her eyes on it
  hobb_finish: (S) => {
    tom(S, 0.3, 90, 0.6);
    climb(S, 0.5, [62, 65, 68, 71, 74, 77, 80], 0.16, 0.26);
    hit(S, 1.7, 1.3, 38, DARK);
    for (let i = 0; i < 3; i++) pluck(S, 3.1 + i * 0.42, mtof([57, 53, 50][i]!), 0.4, 'steel');
    strum(S, 4.5, [38, 50, 57, 62, 66], 0.34, 'steel', 0.03);
  },
  lou_turn: (S) => {
    anvil(S, 0.2, 0.3);
    for (let i = 0; i < 12; i++) lowString(S, 0.3 + i * 0.1, mtof(38 + (i % 3)), 0.12 + i * 0.012);
    hit(S, 1.5, 1.1, 38, DARK);
    for (let i = 0; i < 12; i++) lowString(S, 1.8 + i * 0.16, mtof([38, 38, 45, 38, 41, 38][i % 6]!), 0.2);
  },
  // both ropes tight, and he is out of the saddle
  lou_finish: (S) => {
    whistle(S, 0, mtof(74), 0.42, 0.14, mtof(62));
    hit(S, 0.5, 1.2, 38, BRIGHT);
    timpani(S, 1.4, mtof(33), 0.8);
    tom(S, 1.4, 58, 0.6);
    strum(S, 2.1, [50, 57, 62, 66, 69, 74], 0.32, 'steel', 0.035);
  },
  bess_turn: (S) => {
    anvil(S, 0.4, 0.45);
    hit(S, 1, 1.1, 33, DARK);
    for (let i = 0; i < 10; i++) lowString(S, 1.4 + i * 0.2, mtof(i % 4 === 3 ? 40 : 33), 0.22);
  },
  bess_finish: (S) => {
    anvil(S, 0.5, 0.5);
    for (let i = 0; i < 9; i++) lowString(S, 0.7 + i * 0.24, mtof(38 - Math.floor(i / 2)), 0.2 - i * 0.012);
    cymbalSwell(S, 1.9, 1.1, 0.2);
    timpRoll(S, 1.9, mtof(33), 1.08, 0.05, 0.6);
    hit(S, 3, 1.4, 26, [0, 12, 24, 28, 31]);
    strum(S, 4.5, [45, 52, 57, 61, 64, 69], 0.32, 'steel', 0.05);
  },
  // the great bell comes down: the floor, the water under it, and up out of that
  deacon_turn: (S) => {
    choir(S, 0, [50, 53, 57], 1.4, 0.1, 'oo', 0.5, 0.4);
    hit(S, 1.9, 1.1, 38, DARK);
    churchBell(S, 1.9, mtof(50), 0.5, 4);
    whistle(S, 2.3, mtof(50), 2, 0.05, mtof(74));
    hit(S, 4.6, 0.9, 33, DARK);
    churchBell(S, 4.6, mtof(45), 0.4, 2);
    timpani(S, 5.7, mtof(26), 0.8);
  },
  deacon_finish: (S) => {
    for (let i = 0; i < 5; i++) anvil(S, 0.6 + i * 0.19, 0.12 + i * 0.03);
    hit(S, 1.6, 1.2, 38, DARK);
    timpani(S, 2.4, mtof(26), 0.9);
    choir(S, 2.5, [50, 53, 57, 62], 1.2, 0.12, 'oo', 0.3, 0.8);
    churchBell(S, 4.2, mtof(38), 0.6, 2.8);
    tubular(S, 4.2, mtof(62), 0.12, 2.8);
  },
  crowe_turn: (S) => {
    anvil(S, 0, 0.5);
    timpani(S, 0, mtof(26), 0.9);
    bowed(S, 1, mtof(26), 1.8, 0.16, 0.8);
    heart(S, 1.2, 0.4);
    heart(S, 2.2, 0.45);
  },
  // the valve, his boiler, the plates ringing down one after another, and one small tune for who was inside
  crowe_finish: (S) => {
    anvil(S, 0, 0.4);
    whistle(S, 0.15, mtof(81), 0.75, 0.06, mtof(62));
    hit(S, 1, 1.2, 33, DARK);
    [1.2, 1.55, 1.95, 2.25, 2.6].forEach((t, i) => tubular(S, t, mtof([74, 69, 65, 62, 57][i]!), 0.12, 1.2));
    [[3.4, 69, 0.6], [4, 72, 0.4], [4.4, 71, 0.4], [4.8, 65, 0.7], [5.5, 62, 0.8]].forEach(([t, n, d]) => whistle(S, t!, mtof(n!), d!, 0.13, undefined, undefined, true));
  },
  queen_turn: (S) => {
    hit(S, 0.6, 1, 38, DARK);
    timpRoll(S, 1, mtof(33), 1.15, 0.08, 0.6);
    hit(S, 2.2, 1.2, 33, DARK);
    choir(S, 2.2, [57, 60, 64, 69], 0.9, 0.12, 'ah', 0.08, 0.8);
  },
  // on the shot; then nobody plays till the smoke is through the ring
  queen_finish: (S) => {
    hit(S, 0, 1.1, 38, [0, 12, 24]);
    timpRoll(S, 1, mtof(38), 1.4, 0.04, 0.6);
    hit(S, 2.45, 1.4, 38, BRIGHT);
    choir(S, 2.5, [62, 66, 69, 74], 2, 0.14, 'ah', 0.15, 1.4);
    strum(S, 3.4, [50, 57, 62, 66, 69, 74], 0.3, 'steel', 0.05);
  },
  ending_sight: (S) => {
    bowed(S, 0, mtof(26), 9.8, 0.12, 0.5);
    timpRoll(S, 4, mtof(33), 5.8, 0.02, 0.6);
    cymbalSwell(S, 6, 3.9, 0.2);
    choir(S, 6.5, [50, 57, 62], 3.4, 0.1, 'ah', 2, 0.1);
    hit(S, 10, 1.3, 33, DARK);
    choir(S, 10, [57, 60, 64, 69], 2.4, 0.14, 'ah', 0.08, 1.4);
  },
  ending_knock: (S) => {
    for (const t of [0.06, 0.78, 1.14, 1.5]) for (let i = 0; i < 5; i++) (i % 2 ? tom(S, t + i * 0.012, 90 + 14 * i, 0.3) : anvil(S, t + i * 0.012, 0.09));
  },
};

/** How much of the fight's own tune is left under a piece: a finish has the air to itself. */
export const under = (id: StingId): number => (id.endsWith('_finish') || id === 'ending_sight' ? 0 : 0.22);

/** One bar of the held breath before a last blow: a heart, a low string, and a high one that does not move. */
export const HOLD_BAR = 2;
/** Bars of it in the recorded piece. */
export const HOLD_BARS = 3;
export function holdBar(S: Fx): void {
  for (const t of [0, 1]) heart(S, t, 0.5);
  bowed(S, 0, mtof(26), HOLD_BAR, 0.14, 0.5);
  bowed(S, 0, mtof(81), HOLD_BAR, 0.022, 0.5);
  for (let i = 0; i < 8; i++) lowString(S, i * 0.25, mtof(38), i % 4 ? 0.05 : 0.1, 0.1);
}
