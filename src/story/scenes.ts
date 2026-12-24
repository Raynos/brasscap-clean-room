// The scenes, in the order they come (docs/v3/STORY.md). Grey for now: today's
// people, today's places, the right shots and the right lines.
//
// Marks: 'you' is the player; an NPC's id is that person where they stand;
// anything else is a mark story.ts sets (the hand on the cord, a hat, a car).
import type { Laid, SceneDef } from './scene-def';
import { ABOARD, CROWE, FALLS, RISES, SCALES, WAKES } from './second-half';
import { CREDITS } from './credits';
import { COUNT } from './roll';
import { ROW } from './sets/row';
import { BESS, COACH, CORD, DAYLIGHT, DEACON, EMPTY, HAND, HOBB, HOMECOMING, KNOCK, LIFT } from './sets/marks';
import { lineSecs } from './script';

/** Lines one after another from `t`, each given its time and a gap. */
function talk(t: number, gap: number, ...ids: string[]): { t: number; id: string }[] {
  return ids.map((id) => {
    const at = t;
    t += lineSecs(id) + gap;
    return { t: Math.round(at * 100) / 100, id };
  });
}
const until = (lines: { t: number; id: string }[]) => {
  const l = lines.at(-1)!;
  return l.t + lineSecs(l.id);
};

const river = talk(1.2, 0.3, '1.10', '1.11');
/** Where "Chained." begins, in "There's people on it. Chained." */
const CHAINED = river[1]!.t + 1.12;
/** And then who: the nine. */
const COUNTED = CHAINED + 1.75;
const rim = talk(0.6, 0.5, '2.30');
const rim2 = talk(until(rim) + 3.4, 0.8, '2.31', '2.32', '2.33', '2.34');
const dollar = talk(1.0, 0.35, '4.10', '4.11', '4.12', '4.13');
/** Amos is down the steps and halfway over the street, with a hat on and a pot to carry. */
const SHOT = until(dollar) + 1.4;
/** The hat in the street: a breath, the word, and two seconds of nothing. */
const STREET = SHOT + 2.2;
const named = talk(STREET + 2, 0, '4.19');
const deal = talk(until(named) + 2.4, 0, '4.14');

/** The lens abreast of the row at the Halt, in the place that walks along it. */
const ALONG = { in: 'lens', from: [ROW.lens, 1.15 + ROW.high, 0.35], look: [ROW.front, 1.15 + ROW.high - 0.1, -0.1], sway: 0.004 } satisfies Laid;

export const SCENES: readonly SceneDef[] = [
  // 1. The hand on the cord: ten seconds, the reason for everything after (sets/hand.ts)
  {
    id: 'hand',
    length: HAND.black,
    shots: [
      // the cord, from behind a shoulder; the fire beyond
      { t: 0, frame: ['hand'], laid: { in: 'cab', from: [-0.2, 2.96, -2.36], look: [-0.215, 2.96, CORD.z], to: [-0.235, 3.0, -2.2], lookTo: [-0.235, 2.985, CORD.z], sway: 0.0015 }, fov: 34, focus: 'hand', open: 0.7, tall: { fov: 48 } },
      // who it was meant for
      { t: HAND.you, frame: ['you+1.5'], laid: { in: 'tender', from: [-0.62, 4.24, 3.05], look: [0.12, 4.33, 1.35], to: [-0.56, 4.24, 2.95], sway: 0.004 }, fov: 30, focus: 'you+1.6', open: 0.8, tall: { fov: 38 } },
      // the cord in one hand, and round to see
      { t: HAND.sam, frame: ['sam+1.6'], laid: { in: 'cab', from: [-1.02, 3.2, -2.7], look: [-0.06, 3.14, -1.54], sway: 0.003 }, fov: 30, focus: 'sam+1.6', open: 0.7, tall: { fov: 42 } },
      // up out of the cab, over a brim
      { t: HAND.bess, frame: ['bess+1.5'], laid: { in: 'tender', from: [-0.42, 3.94, -0.2], look: [0.08, 4.46, 2.2], sway: 0.004 }, fov: 38, focus: 'bess+1.5', open: 0.6, tall: { fov: 50 } },
      // from the side, the engine running on ahead
      { t: HAND.blow, frame: ['you+1', 'bess+1'], laid: { in: 'tender', from: [-5.6, 3.7, -1.1], look: [0, 4.05, 0.5], lookTo: [0, 4.05, 0.15], sway: 0.012 }, fov: 32, tall: { fov: 54 } },
      // the river
      { t: HAND.drop, frame: ['you'], laid: { in: 'river', from: [0, 0.16, 0], look: [12, 6.8, -5.4], sway: 0.014 }, fov: 58, tall: { fov: 74, laid: { look: [12, 9.2, -5.4], lookTo: [12, 10, -5.4] } } },
    ],
    lines: [{ t: HAND.you + 0.15, id: '1.04' }, { t: HAND.sam + 0.3, id: '1.05' }, { t: HAND.bess + 0.75, id: '1.06' }],
    events: [{ t: 0.85, do: 'grip' }, { t: 0.95, do: 'whistle' }, { t: HAND.bess, do: 'bess' }, { t: HAND.blow + 0.36, do: 'hit' }, { t: HAND.black - 0.12, do: 'splash' }],
  },
  // the bank (sets/river.ts): Sato and the trestle; "Chained" is said over the hand on the cord
  {
    id: 'river',
    length: COUNTED + COACH.secs,
    shots: [
      { t: 0, frame: ['sato+1.2', 'you+0.9'], laid: { in: 'bank', from: [-0.55, 0.98, 3.5], look: [0.34, 1.0, 0], to: [-0.4, 0.98, 3.2], sway: 0.006 }, fov: 36, focus: 'face', open: 0.5, tall: { fov: 50 } },
      { t: river[0]!.t + 2.75, frame: ['sato+1.5'], laid: { in: 'bank', from: [-0.15, 1.32, 1.3], look: [0.98, 1.56, -0.6], sway: 0.004 }, fov: 28, focus: 'sato+1.6', open: 0.8, tall: { fov: 36 } },
      // chest up, the whole hat; the lantern on one cheek and the storm on the other
      { t: river[1]!.t - 0.35, frame: ['you+1.5'], laid: { in: 'bank', from: [0.55, 0.84, 2.2], look: [0.07, 0.93, 0.06], to: [0.53, 0.84, 2.08], sway: 0.004 }, fov: 26, focus: 'face', open: 0.8, tall: { fov: 38 } },
      { t: CHAINED, frame: ['hand'], laid: { in: 'cab', from: [-0.21, 2.96, -2.34], look: [-0.215, 2.96, CORD.z], to: [-0.235, 2.98, -2.24], sway: 0.0015 }, fov: 34, focus: 'hand', open: 0.7, tall: { fov: 46 } },
      // down the aisle of the coach: count them (the same picture again in quest 8, and at the Halt)
      { t: COUNTED, frame: ['coach'], laid: COACH.laid, fov: COACH.fov, tall: { fov: COACH.tall } },
    ],
    lines: river,
    events: [{ t: CHAINED + 0.45, do: 'whistle' }],
  },
  // 2. Up the wall (sets/lift.ts): free, so any step or look round takes the lens back
  {
    id: 'lift',
    length: LIFT.end,
    free: true,
    shots: [
      { t: 0, frame: ['you+1.4'], laid: { in: 'cage', from: [0.38, 1.45, -0.52], look: [-1.15, 1.56, 0.6], to: [0.34, 1.5, -0.5], sway: 0.005 }, fov: 50, tall: { fov: 64 } },
      { t: LIFT.side, frame: ['you+1'], laid: { in: 'cage', from: [-3.4, 2.1, -2.2], look: [0.1, 1.1, 1.1], to: [-4.1, 2.9, -2.9], ease: 'even', sway: 0.01 }, fov: 46, tall: { fov: 60 } },
      { t: LIFT.own, frame: ['you'], own: true, fov: 50 },
      // from the pier, the rope running; and up into the picture they come, with the gulf behind them
      { t: LIFT.crest, frame: ['you+1.4'], laid: { in: 'pier', from: [1.05, 0.95, -4.7], look: [-0.3, 1.25, 0], to: [0.8, 1.1, -4.3], ease: 'even', sway: 0.004 }, fov: 44, tall: { fov: 58 } },
      // and there it is: the lens low, and looking up at it
      { t: LIFT.top, frame: ['you'], laid: { in: 'street', from: [0.5, 0.8, 5], look: [11.5, 13.6, -74.5], to: [0.42, 0.95, 4.2], lookTo: [11.5, 12.4, -74.5], sway: 0.004 }, fov: 32, tall: { laid: { from: [-0.16, 0.8, 5], to: [-0.28, 0.95, 4.3] }, fov: 40 } },
    ],
    events: [{ t: LIFT.top + 0.3, do: 'brasscap' }],
  },
  // Main Street: Jim shoots your hat off. You keep the reins; so does everyone else, and nobody moves
  { id: 'hat', length: 14.2, free: true, shots: [], lines: talk(0.4, 0.5, '1.30', '1.31', '1.32'), events: [{ t: lineSecs('1.30') + 0.5, do: 'hat' }] },
  // 2. The rim: a train far below, and what it does not say
  {
    id: 'rim',
    length: until(rim2) + 0.8,
    shots: [
      // from behind the two of them, the canyon in front; the train; the two faces; the one that answers; and back
      { t: 0, frame: ['amos+1.4', 'you+1.4'], laid: { in: 'rim', from: [0.5, 1.75, -4.75], look: [-0.02, 1.02, 0], to: [0.4, 1.7, -4.35], lookTo: [-0.12, 1.02, 0], ease: 'even', sway: 0.004 }, fov: 42, tall: { fov: 56 } },
      { t: until(rim) + 0.2, from: 'lip', frame: ['train+2'], az: 0, el: 0, fov: 18 },
      { t: rim2[0]!.t - 0.3, frame: ['amos+1.5', 'you+1.5'], laid: { in: 'rim', from: [-1.5, 1.5, -0.08], look: [0.56, 1.16, -0.82], to: [-1.42, 1.48, -0.1], sway: 0.004 }, fov: 32, tall: { fov: 44 } },
      { t: rim2[2]!.t - 0.4, frame: ['you+1.5'], laid: { in: 'rim', from: [-1.25, 1.55, 0.7], look: [-0.46, 1.6, -0.72], to: [-1.18, 1.55, 0.6], sway: 0.003 }, fov: 30, focus: 'you+1.6', open: 0.5, tall: { fov: 44 } },
      { t: rim2[3]!.t - 0.1, frame: ['amos+1.4', 'you+1.4'], laid: { in: 'rim', from: [0.42, 1.62, -4.1], look: [-0.12, 1.0, 0], to: [0.8, 2.3, -5.4], lookTo: [0.0, 0.9, 1], sway: 0.004 }, fov: 42, tall: { fov: 56 } },
    ],
    lines: [...rim, ...rim2],
    events: [{ t: until(rim) + 1.2, do: 'whistle_plain' }],
  },
  // 3. It is only a dollar
  {
    id: 'dollar',
    length: until(deal) + 0.7,
    shots: [
      // over Jim's shoulder: his table, two who are losing, and somebody with a coffee pot
      { t: 0, frame: ['jim+1.2', 'amos+1.3', 'you+1.3'], laid: { in: 'porch', from: [4.3, 1.72, 1.62], look: [2.0, 1.0, 1.16], to: [4.14, 1.68, 1.58], sway: 0.004 }, fov: 44, tall: { fov: 62 } },
      { t: dollar[1]!.t - 0.1, frame: ['you+1.2'], laid: { in: 'porch', from: [2.75, 1.12, 0.62], look: [2.28, 1.12, 2.05], sway: 0.003 }, fov: 30, focus: 'face', open: 0.6, tall: { fov: 44 } },
      { t: dollar[2]!.t - 0.1, frame: ['amos+1.5'], laid: { in: 'porch', from: [2.12, 1.38, 1.12], look: [0.8, 1.45, 1.27], sway: 0.004 }, fov: 30, focus: 'amos+1.6', open: 0.5, tall: { fov: 44 } },
      // the hat off its nail, and away down the steps (this side of the post: from the other it stood across his walk)
      { t: dollar[3]!.t - 0.1, frame: ['amos+1.4'], laid: { in: 'porch', from: [1.9, 1.5, 0.5], look: [0.97, 1.4, 2.36], sway: 0.004 }, fov: 42, tall: { fov: 56 } },
      // from Jim's elbow, at the others. The shot is this side of the lens.
      { t: SHOT - 0.95, frame: ['you+1.2'], laid: { in: 'porch', from: [2.92, 1.32, 0.14], look: [2.02, 1.15, 1.92], sway: 0.003 }, fov: 33, focus: 'face', open: 0.4, tall: { fov: 46 } },
      { t: STREET, frame: ['hat'], laid: { in: 'street', from: [0.02, 0.33, -1.4], look: [-0.1, 0.11, 0.2] }, fov: 24, focus: 'hat', open: 0.35, tall: { laid: { from: [0.16, 0.36, -1.35], look: [0.13, 0.13, 0.2] }, fov: 50 } },
      { t: deal[0]!.t - 0.12, frame: ['card'], laid: { in: 'porch', from: [1.86, 1.36, 1.5], look: [3.04, 1.2, 1.16], to: [1.96, 1.34, 1.46], sway: 0.003 }, fov: 44, focus: 'jim+1', open: 0.25, tall: { laid: { look: [3.04, 1.04, 1.16] }, fov: 50 } },
    ],
    lines: [...dollar, ...named, ...deal],
    events: [{ t: SHOT, do: 'amos_shot' }],
  },
  // 3. One boot hangs in the iron. Stay low as the empty saddle runs on.
  {
    id: 'catch', length: 2.34,
    shots: [
      { t: 0, frame: ['foreman'], laid: { in: 'fall', from: [4.3, 0.52, 2.6], look: [0.18, 1.51, 0.22], to: [4.61, 0.43, 3.3], lookTo: [0.82, 1.03, 1.58], sway: 0.012 }, fov: 43, tall: { fov: 70, laid: { lookTo: [0.82, 1.03, 1.23] } } },
      { t: 1.32, frame: ['saddlebag'], laid: { in: 'bag', from: [1.66, 1.15, -0.48], look: [0.35, 1.32, -0.27], to: [1.46, 1.36, -0.95], lookTo: [0.35, 1.33, -0.36], sway: 0.005 }, fov: 33, tall: { fov: 54 } },
    ],
  },
  {
    id: 'deed', length: 1.85,
    shots: [
      { t: 0, frame: ['you+1.3'], laid: { in: 'deed', from: [1.64, 1.56, -0.63], look: [0, 1.39, 0.31], to: [1.46, 1.62, -0.22], lookTo: [0, 1.39, 0.24] }, fov: 36, tall: { fov: 59 } },
    ],
    events: [{ t: 1.1, do: 'paper' }],
  },
  // 5. The Deacon (sets/deacon.ts), counting; a blow ends it
  {
    id: 'deacon',
    length: 6,
    yields: true,
    shots: [
      { t: 0, frame: ['rope'], laid: { in: 'hold', from: [-0.81, 0.079, 1.03], look: [0, 0.16, 0.355], to: [-0.76, 0.045, 1.03], sway: 0.002 }, fov: 51, focus: 'rope', open: 0.5, tall: { fov: 43, laid: { look: [0, 0, 0.355] } } },
      { t: 2.5, frame: ['deacon+1.6'], laid: { in: 'nave', from: [0.24, 1.65, 0.81], look: [-0.09, 1.66, 0.05], to: [0.22, 1.65, 0.77], sway: 0.003 }, fov: 39, focus: 'deacon+1.6', open: 0.5, tall: { fov: 37, laid: { from: [0.46, 1.65, 1.01], look: [0.015, 1.67, 0.05], to: [0.48, 1.65, 0.95], lookTo: [0.078, 1.68, 0.05] } } },
      { t: DEACON.decay, frame: ['you+1.2'], laid: { in: 'nave', from: [-0.38, 1.86, 0.31], look: [7.29, 1.05, 9.56], to: [-0.35, 1.86, 0.33], sway: 0.003 }, fov: 30, tall: { fov: 40 } },
    ],
    lines: [{ t: DEACON.counting, id: '5.20' }],
    events: [{ t: 4.7, do: 'name:The Deacon' }],
  },
  // 5. The bell, and what it was for (sets/bell.ts): nobody speaks
  {
    id: 'ledger',
    length: 14,
    shots: [
      { t: 0, frame: ['bell'], laid: { in: 'cistern', from: [-1.62, 0.5, 1.62], look: [-0.36, 0.4, -0.5], to: [-1.52, 0.46, 1.48], sway: 0.004 }, fov: 40, tall: { fov: 58 } },
      { t: 3, frame: ['wicks+1.5'], laid: { in: 'street', from: [0.56, 1.05, -1.2], look: [-0.05, 1.62, 3], to: [0.5, 1.05, -0.85], ease: 'even', sway: 0.004 }, fov: 40, tall: { fov: 50 } },
      { t: 6, frame: ['larkin+1.5'], laid: { in: 'office', from: [0.3, 1.5, 1.3], look: [0, 1.55, 0], to: [0.28, 1.5, 1.2], sway: 0.003 }, fov: 28, focus: 'larkin+1.6', open: 0.5, tall: { fov: 40 } },
      { t: 8, frame: ['page'], laid: { in: 'desk', from: [0.05, 0.5, 0.27], look: [0.112, 0, 0.0], to: [0.07, 0.42, 0.24], lookTo: [0.115, 0, 0.02], sway: 0.002 }, fov: 38, focus: 'page', open: 0.1, tall: { fov: 54 } },
      { t: 12, frame: ['sold'], laid: { in: 'desk', from: [0.078, 0.34, 0.11], look: [0.078, 0, 0.03], to: [0.082, 0.315, 0.1], lookTo: [0.082, 0, 0.031], ease: 'even' }, fov: 32, focus: 'sold', open: 0.09, tall: { fov: 46 } },
    ],
    events: [{ t: 0, do: 'hush' }],
  },
  // 8. Boiler Bess at her fire (sets/bess.ts); a blow ends it
  {
    id: 'bess',
    length: 5,
    yields: true,
    shots: [
      { t: 0, frame: ['fire'], laid: { in: 'cab', from: [-1.26, 2.78, -1.8], look: [-0.36, 2.62, -1.3], to: [-1.08, 2.74, -1.68], sway: 0.004 }, fov: 40, focus: 'fire', open: 0.4, tall: { fov: 58 } },
      { t: 2, frame: ['bess+1.2'], laid: { in: 'cab', from: [-0.24, 2.19, -1.23], look: [-0.28, 2.81, -3.0], to: [-0.17, 2.48, -1.22], lookTo: [-0.21, 3.08, -3.0], sway: 0.004 }, fov: 55, tall: { fov: 70, laid: { look: [-0.22, 2.68, -3.0], lookTo: [-0.22, 3.04, -3.0] } } },
      { t: 4, frame: ['bess+1.7'], laid: { in: 'cab', from: [0.18, 3.32, -1.96], look: [-0.11, 3.35, -3.0], to: [0.17, 3.33, -2.01], sway: 0.004 }, fov: 37, focus: 'bess+1.8', open: 0.5, tall: { fov: 44, laid: { look: [-0.06, 3.31, -3.0] } } },
    ],
    lines: [{ t: BESS.recognition, id: '8.10' }],
    events: [{ t: 4.15, do: 'name:Boiler Bess' }],
  },
  // 6. Daylight (sets/daylight.ts): the first ride down. Free, as the ride up was
  {
    id: 'daylight',
    length: DAYLIGHT.end,
    free: true,
    shots: [
      // the lens stays, and the cage goes
      { t: 0, frame: ['you+1'], laid: { in: 'rim', from: [-4.5, 2.2, 2.5], look: [0, 0.6, 0.6], to: [-4.2, 2.0, 2.2], lookTo: [0, -24, 0.6], sway: 0.006 }, fov: 46, tall: { fov: 60 } },
      // beside the shaft, looking west along the wall: one small box coming down across the sky (it is 25 m down by now, and 58 at the cut)
      { t: DAYLIGHT.out, frame: ['you+1'], laid: { in: 'rim', from: [20, -50, 6], look: [0, -26, 0], to: [20, -53, 6.5], lookTo: [0, -57, 0], ease: 'even', sway: 0.006 }, fov: 34, tall: { fov: 46 } },
      // and round to where the line comes out of the rock
      { t: DAYLIGHT.train, frame: ['mouth'], laid: { in: 'mouth', from: [8.5, 3.4, 26], look: [0, 2.6, 2], to: [7.6, 2.6, 21], sway: 0.008 }, fov: 40, tall: { fov: 56 } },
    ],
  },
  // 8. The empty chain, and the cord (sets/empty.ts): nobody speaks, and nobody answers
  {
    id: 'cord',
    length: EMPTY.end,
    shots: [
      { t: 0, frame: ['coach'], laid: COACH.laid, fov: COACH.fov, tall: { fov: COACH.tall } },
      { t: EMPTY.door, frame: ['latch'], laid: { in: 'cab', from: [-0.36, 2.76, -3.28], look: [-0.235, 2.63, -2.79], to: [-0.42, 2.76, -2.64], lookTo: [-0.48, 2.67, -2.12], ease: 'in', sway: 0.003 }, fov: 38, tall: { fov: 50 } },
      { t: EMPTY.cuff, frame: ['cuff'], laid: { in: 'cab', from: [-0.24, 2.7, -2.3], look: [-0.24, 2.74, -1.72], sway: 0.002 }, fov: 32, focus: 'cuff', open: 0.6, tall: { fov: 46 } },
      { t: EMPTY.you, frame: ['you+1.5'], laid: { in: 'cab', from: [-0.5, 3.02, -1.4], look: [0.02, 3.14, -2.12], to: [-0.47, 3.03, -1.44], sway: 0.003 }, fov: 34, focus: 'you+1.6', open: 0.6, tall: { fov: 48, laid: { look: [0.12, 3.12, -2.05] } } },
      { t: EMPTY.out, frame: ['hand', 'you+1.5'], laid: { in: 'cab', from: [-3.6, 3.1, -5.2], look: [0.55, 3.3, 1.65], to: [-3.52, 3.13, -4.95], ease: 'even', sway: 0.006 }, fov: 28, tall: { fov: 38 } },
    ],
    events: [{ t: EMPTY.out + EMPTY.call, do: 'whistle' }, { t: EMPTY.out + EMPTY.echo, do: 'echo' }],
  },
  // 9. Ma Hobb at home (sets/hobb.ts); a blow ends it
  {
    id: 'hobb',
    length: 6,
    yields: true,
    shots: [
      { t: 0, frame: ['hobb+1.1'], laid: { in: 'chair', from: [-0.8, 1.16, 5.5], look: [-0.13, 1.1, 0.18], to: [-0.96, 1.25, 4.6], lookTo: [-0.21, 1.08, 0.28], sway: 0.004 }, fov: 12.8, focus: 'face', open: 0.5, tall: { fov: 43, laid: { from: [-0.62, 1.12, 2.04], to: [-0.68, 1.18, 1.68], look: [-0.14, 1.09, 0.18], lookTo: [-0.26, 1.065, 0.33] } } },
      { t: HOBB.hiss, frame: ['spark'], laid: { in: 'wharf', from: [92.45, 3.25, 328.55], look: [94.3, 0.24, 331.55], to: [92.36, 6.7, 330.22], lookTo: [94.43, 0.22, 336.2], sway: 0.004 }, fov: 44, tall: { fov: 60 } },
      { t: HOBB.cage, frame: ['hobb+1.4'], laid: { in: 'bars', from: [0.22, 1.5, 1.75], look: [0.185, 1.53, 0], to: [0.2, 1.5, 1.68], sway: 0.003 }, fov: 35, tall: { fov: 49, laid: { look: [0.185, 1.42, 0] } } },
    ],
    lines: [{ t: HOBB.greeting, id: '9.10' }],
    events: [{ t: 4.75, do: 'name:Ma Hobb' }],
  },
  // the cage, halfway down, in the dark
  {
    id: 'knock',
    length: 12.6,
    shots: [
      { t: 0, frame: ['you+1.4'], laid: { in: 'cage', from: [0.72, 1.18, 2.07], look: [-0.04, 1.51, 0.61], to: [0.51, 1.2, 1.85] }, fov: 40, tall: { fov: 64 } },
      { t: 2.29, frame: ['you+1.6'], laid: { in: 'cage', from: [0.41, 1.55, 1.4], look: [0.093, 1.66, 0.64], to: [0.34, 1.56, 1.32], lookTo: [0.045, 1.65, 0.65] }, fov: 32, tall: { fov: 48 } },
      { t: 6.28, frame: ['you+1.2'], laid: { in: 'cage', from: [-0.61, 1.27, 1.48], look: [-0.21, 1.165, 1.125], to: [-0.58, 1.26, 1.44] }, fov: 41, tall: { fov: 61 } },
      { t: 10.75, frame: ['you+1.6'], laid: { in: 'cage', from: [-0.48, 1.39, 1.59], look: [0, 1.6, 0.62], to: [-0.54, 1.34, 1.76] }, fov: 39, tall: { fov: 54 } },
    ],
    events: [{ t: 0, do: 'dark' }, { t: KNOCK.call, do: 'knock' }, { t: KNOCK.reply, do: 'knock_back' }, { t: 12.2, do: 'light' }],
    tap: { t: 7.6, label: 'Knock back', autoAfter: 6 },
  },
  SCALES, CROWE, WAKES, ABOARD, RISES, FALLS,
  // 13. The train stops at the Halt (sets/count.ts). Sixty names, then yours
  {
    id: 'count',
    length: COUNT.length + COUNT.face + COUNT.nothing + 14,
    shots: [
      // the wheel, and it stops; everybody, in one row; and Ada opens the book
      { t: 0, frame: ['train'], laid: { in: 'engine', from: [-2.4, 0.5, 3.0], look: [-0.95, 1.0, -1.5], sway: 0.003 }, fov: 40, tall: { fov: 56 } },
      { t: 2.3, frame: ['row'], laid: { in: 'halt', from: [-5.7, 3.5, 11.6], look: [-3.5, 1.9, 0], to: [-5.6, 3.3, 10.7], sway: 0.003 }, fov: 44, tall: { fov: 62 } },
      { t: COUNT.first - 1.7, frame: ['larkin+1.5'], laid: { in: 'halt', from: [-4.95, 2.62, 0.2], look: [-7.3, 2.55, -0.6], to: [-5.1, 2.62, 0.1], sway: 0.004 }, fov: 30, focus: 'larkin+1.6', open: 0.5, tall: { fov: 42 } },
      // along the row, as they are called: the lens is in a place of its own that goes with the names (sets/row.ts)
      { t: COUNT.first + 0.8, frame: ['row'], laid: { ...ALONG }, fov: 36, tall: { fov: 48 } },
      { t: COUNT.eyes, frame: ['larkin+1.5'], laid: { in: 'halt', from: [-5.75, 2.66, -1.45], look: [-7.3, 2.62, -0.58], to: [-5.95, 2.66, -1.35], sway: 0.003 }, fov: 30, focus: 'larkin+1.6', open: 0.6, tall: { fov: 42 } },
      // and from here without a cut: the last of the living, and the eleven places
      { t: COUNT.back, frame: ['row'], laid: { ...ALONG }, fov: 36, tall: { fov: 48 } },
      // all eleven at once, and nobody at any of them
      { t: COUNT.four, frame: ['row'], laid: { in: 'halt', from: [-4.65, 1.82, -0.5], look: [-3.55, 1.55, -6], to: [-4.75, 1.9, 0], lookTo: [-3.55, 1.55, -6], sway: 0.002 }, fov: 38, tall: { fov: 54 } },
      // the coin; and, as it goes in the pocket, his face from the side he turns to
      { t: COUNT.sam - 0.1, frame: ['sam+1.5'], laid: { in: 'halt', from: [-4.75, 2.74, -2.92], look: [-6.33, 2.68, -2.17], sway: 0.003 }, fov: 32, focus: 'sam+1.6', open: 0.35, tall: { fov: 46 } },
      { t: COUNT.sam + COUNT.samHere - 0.4, frame: ['sam+1.5'], laid: { in: 'halt', from: [-6.05, 2.76, -3.65], look: [-6.42, 2.74, -2.36], sway: 0.003 }, fov: 30, focus: 'sam+1.6', open: 0.4, tall: { fov: 40 } },
      // the last line in the book; and whose it is
      { t: COUNT.more - 0.1, frame: ['book'], laid: { in: 'page', from: [-0.03, -0.005, -0.34], look: [-0.05, -0.02, 0], to: [-0.045, -0.045, -0.26], lookTo: [-0.055, -0.052, 0], sway: 0.002 }, fov: 32, focus: 'book', open: 0.12, tall: { fov: 46 } },
      { t: COUNT.you, frame: ['you+1.5'], laid: { in: 'halt', from: [-5.95, 2.79, 2.05], look: [-4.8, 2.76, 2.7], to: [-5.76, 2.79, 2.16], sway: 0.003 }, fov: 21, focus: 'you+1.6', open: 1, tall: { fov: 27 } },
      // nothing at all; then up over the edge of the mesa, from where the Halt lies below it, over the last roofs, and there
      // is the street with everybody home: the lens stands over it where the walk down it begins (sets/homecoming.ts)
      { t: COUNT.length + COUNT.face + COUNT.nothing - 0.2, frame: ['train'], laid: { in: 'world', from: [246, 239, 206], look: [234, 246, 120], by: [239, 277, 172], to: [225.8, 262, 130], lookTo: [228.6, 251, 86], ease: 'both' }, fov: 44, tall: { fov: 58 } },
    ],
    lines: [{ t: COUNT.sam + COUNT.samHere, id: '13.46' }, { t: COUNT.more, id: '13.50' }, { t: COUNT.length + 0.1, id: '13.51' }],
    events: [{ t: 0, do: 'hush' }, { t: 0, do: 'roll' }, { t: COUNT.length + COUNT.face, do: 'nothing' }, { t: COUNT.length + COUNT.face + COUNT.nothing, do: 'here' }, { t: COUNT.length + COUNT.face + COUNT.nothing + 0.3, do: 'whistle' }],
    tap: { t: COUNT.length, label: 'Here.' },
  },
  // 13, after Ada has paid: Main Street with everybody home (sets/homecoming.ts). Nobody says anything
  {
    id: 'homecoming',
    length: HOMECOMING.end,
    shots: [
      // (over the flags at z 109 and the lanterns at z 103, all the way: from under them both hung across WELCOME HOME)
      { t: 0, frame: ['you'], laid: { in: 'world', from: [226.8, 256.7, 116.2], look: [228.2, 251.8, 92], to: [227.4, 255.6, 113.8], lookTo: [228.4, 251.5, 90], sway: 0.004 }, fov: 48, tall: { fov: 66 } },
      // (over the hats of the ring, down on the two pairs and the fiddler: from among them it ended on somebody's back)
      { t: HOMECOMING.among, frame: ['you'], laid: { in: 'world', from: [226.7, 254.2, 107.4], look: [229.2, 250.9, 98.2], to: [227.3, 253.4, 104.9], lookTo: [229.4, 251, 97.6], ease: 'both', sway: 0.004 }, fov: 42, tall: { fov: 50, laid: { look: [229.2, 250.3, 98.2], lookTo: [229.4, 250.4, 97.6] } } }, // (tall: the name over the street whole or not at all)
    ],
  },
  // and when they have walked through it: the names, over the street from the roofs (sets/credits.ts)
  {
    id: 'credits',
    length: CREDITS.end,
    shots: [
      { t: 0, frame: ['you'], laid: { in: 'world', from: [225.5, 257, 122], look: [228, 251.5, 88], to: [224, 268, 134], lookTo: [230, 252, 78], ease: 'both', sway: 0.004 }, fov: 46, tall: { fov: 62 } },
    ],
  },
];

const BY_ID: ReadonlyMap<string, SceneDef> = new Map(SCENES.map((s) => [s.id, s]));
export const getScene = (id: string): SceneDef | undefined => BY_ID.get(id);
