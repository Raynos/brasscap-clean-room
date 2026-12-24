// What lies along the main quest's roads, so that nobody walks them for long
// with nothing new (roads.test.ts times every one of them). Each thing is met
// once in a save (flag `road:<id>`; for a choice, what was chosen), and goes
// round the story: `on` names the steps it may begin on, and a chase, a siege,
// a duel or a ride is never one of them. extras/road.ts plays them; what is
// said is in the script (102.xx).
import type { Reward } from './collectibles';

/** Kinds of thing: no two alike follow one another on a road (roads.test.ts). */
export type RoadKind = 'wildlife' | 'wreck' | 'ambush' | 'stranger' | 'view' | 'loot' | 'sound';
export type P2 = readonly [x: number, z: number];
export type P3 = readonly [x: number, y: number, z: number];

export interface RoadChoice {
  label: string;
  /** Kept in the flag. */
  value: string;
  /** Script line in answer. */
  say?: string;
  /** Dollars it costs. */
  cost?: number;
  reward?: Reward;
  /** Flags it sets besides. */
  sets?: readonly string[];
  /** Offered only with this flag in the save. */
  needs?: string;
  /** Words on the screen after it. */
  toast?: string;
  /** Leaves things as they are: it may be chosen again. */
  stays?: boolean;
}

export type RoadPlay =
  /** Horses run by. */
  | { t: 'herd'; path: readonly P2[]; n: number }
  /** Something lies there with a story, and something to take or leave. */
  | { t: 'read'; label: string; title: string; lines: readonly string[]; choices: readonly RoadChoice[] }
  /** Animals at a carcass: they break and run when somebody comes. */
  | { t: 'feed'; def: string; n: number }
  /** `rise`: they have waited behind cover. `dead`: one lies in the road, and gets up. Two more come from wherever nobody looks. */
  | { t: 'ambush'; open: 'rise' | 'dead'; foes: readonly string[]; posts: readonly P2[]; call: string }
  /** Somebody by the road. `lines` by a flag's value, or '' for anybody. */
  | { t: 'stranger'; name: string; look: string; yaw: number; clip: string; hail?: string; lines: Readonly<Record<string, readonly string[]>>; by?: string; choices: readonly RoadChoice[] }
  /** Birds (or bats) break out and away. */
  | { t: 'burst'; from: P3; to: P3; n: number; dark?: boolean }
  /** Something goes by under the ground. */
  | { t: 'under'; path: readonly P2[] }
  /** The rock shakes. */
  | { t: 'rumble'; secs: number; cue: string; dust: boolean }
  /** A row of vistas.ts or containers.ts: they play themselves. */
  | { t: 'view'; vista: string }
  | { t: 'loot'; box: string };

export type RoadProp = readonly [model: 'handcart' | 'crate' | 'sack' | 'keg' | 'carcass' | 'hood' | 'ledger' | 'pails' | 'stones', x: number, z: number, yaw: number];

export interface Roadside {
  id: string;
  kind: RoadKind;
  /** Steps of the main quest it may begin on: `mq02.5`; `.to` is the way to the giver, `.back` to the hand-in. With a `+`: from there on, until it is done. */
  on: readonly string[];
  x: number;
  z: number;
  /** Feet; omitted on the mesa tops. */
  y?: number;
  /** It begins, or is seen, from this near (m). */
  r: number;
  play: RoadPlay;
  /** Stand there from the first day (from `on` with `late`). */
  props?: readonly RoadProp[];
  late?: boolean;
  /** Amos, when he is by: as it begins, and when it is over. He stands `wait` seconds for it. */
  amos?: { say?: string; after?: string; wait: number };
}

const S = 0;
const E = Math.PI / 2;
const W = -Math.PI / 2;

export const ROADSIDE: readonly Roadside[] = [
  // ---------------------------------------------------------------- quest 2: home by the rim, with Amos
  {
    id: 'amos_horses', kind: 'wildlife', on: ['mq02.5'], x: 149, z: 101, r: 12, amos: { say: '102.01', wait: 5 },
    // up from behind on the rim side, across in front, and away north past the Pruitt place
    play: { t: 'herd', n: 5, path: [[116, 90], [119, 104], [131, 117], [146, 128], [161, 132], [172, 125], [175, 108], [171, 84], [166, 60], [160, 34], [150, 12]] },
  },
  {
    id: 'amos_cart', kind: 'wreck', on: ['mq02.5+'], x: 166.6, z: 128, r: 12, amos: { say: '102.02', after: '102.03', wait: 9 },
    props: [['handcart', 166.6, 128, 0.7], ['crate', 164.1, 126.6, 0.4], ['sack', 168.7, 129.6, 1.1], ['sack', 164.9, 129.8, 2.6]],
    play: {
      t: 'read', label: 'Look over the cart', title: 'A peddler’s handcart',
      lines: [
        'TAPLEY. NOTIONS, PINS AND THREAD. One wheel is off, and the axle was cut, not broken.',
        'The waybill: forty papers of pins, two bolts of calico, one map, NOT FOR SALE. The map is gone.',
      ],
      choices: [
        { label: 'Take what is left', value: 'took', reward: { money: 8, items: [{ id: 'coffee', count: 1 }, { id: 'tonic_small', count: 1 }] } },
        { label: 'Leave it be', value: 'left', reward: { xp: 0.02 } },
      ],
    },
  },
  { id: 'amos_view', kind: 'view', on: ['mq02.5+'], x: 188, z: 136.2, r: 5, amos: { say: '102.04', wait: 5 }, play: { t: 'view', vista: 'draw_from_the_rim' } },
  {
    id: 'amos_rustlers', kind: 'ambush', on: ['mq02.5'], x: 209, z: 142.2, r: 9, amos: { say: '102.05', after: '102.06', wait: 0 },
    play: { t: 'ambush', open: 'rise', foes: ['rustler', 'rustler'], call: '62.12', posts: [[188, 148], [184, 143], [181, 137], [206, 114], [224, 122], [234, 134]] },
  },
  // ---------------------------------------------------------------- quest 3: past the Needles to the Longrope
  {
    id: 'map_seller', kind: 'stranger', on: ['mq03.0+'], x: 285, z: 79.4, r: 13,
    play: {
      t: 'stranger', name: 'A man with a map', look: 'map_seller', yaw: W, clip: 'talk', hail: '102.11', lines: { '': ['102.12'] },
      choices: [
        { label: 'Pay $10', value: 'bought', cost: 10, say: '102.13', sets: ['road:map'], toast: 'The cross is south of the road, by two standing stones.' },
        { label: 'That’s Tapley’s', value: 'shamed', needs: 'road:amos_cart', say: '102.14', sets: ['road:map'], toast: 'He lets go of it. The cross is south of the road, by two standing stones.' },
        { label: 'Not today', value: 'no', say: '102.15', stays: true },
      ],
    },
  },
  {
    id: 'needles_carcass', kind: 'wildlife', on: ['mq03.0', 'mq03.1'], x: 322, z: 69.5, r: 13, props: [['carcass', 322, 69.5, 0.8]],
    play: { t: 'feed', def: 'coyote', n: 3 },
  },
  // (two stones as tall as a man, seen from the road's far side as well)
  { id: 'needles_cache', kind: 'loot', on: ['mq03.0+'], x: 303, z: 92, r: 20, props: [['stones', 304.6, 93.6, 0.5]], play: { t: 'loot', box: 'tapley_cache' } },
  // ---------------------------------------------------------------- quest 5: up through the Mission, and home again
  {
    // (off the hanging tree while all of it is in view, and low along the lip of the draw; in the yard past the arch the vultures would be first)
    id: 'hanging_crows', kind: 'wildlife', on: ['mq05.3'], x: 104, z: 186, r: 9,
    play: { t: 'burst', from: [109.5, 255, 181.5], to: [130, 254, 184], n: 12, dark: true },
  },
  {
    // (under the butte, past the arch: the last of the robbers has let it fall)
    id: 'graves_haul', kind: 'wreck', on: ['mq05.3+'], late: true, x: 136.8, z: 211, r: 9,
    props: [['crate', 136.8, 211, 0.9], ['sack', 137.7, 212.2, 0.3], ['sack', 136.9, 209.6, 2.1]],
    play: {
      t: 'read', label: 'Look in the crate', title: 'What the robbers dug up',
      lines: [
        'Rings, a set of teeth, eleven brass buttons, all tipped in together, with the clay still on them.',
        'A watch, stopped. Inside the lid: AMBROSE. COME HOME FOR SUPPER. YOUR DOT.',
      ],
      choices: [
        { label: 'Bury it again', value: 'buried', reward: { xp: 0.04 }, toast: 'Back in the ground, with a stone on it.' },
        { label: 'Take the rings', value: 'took', reward: { money: 26 } },
      ],
    },
  },
  {
    id: 'mission_book', kind: 'wreck', on: ['mq05.4+'], x: 75.8, z: 242.6, y: 291, r: 8, props: [['ledger', 75.8, 242.6, W]],
    play: {
      t: 'read', label: 'Read the counting book', title: 'The Deacon’s counting book',
      lines: [
        'Names, in one careful hand, and a price by each. A mule. A ring. A house in town, signed over.',
        'The last page: OWED BY THE TOWN OF BRASSCAP, EVERYTHING. Under it somebody small has written: I only came for the soup.',
      ],
      choices: [
        { label: 'Tear out the debts', value: 'torn', reward: { xp: 0.03 }, toast: 'They owe nobody now.' },
        { label: 'Take the coins', value: 'took', reward: { money: 24 } },
      ],
    },
  },
  { id: 'mission_window', kind: 'view', on: ['mq05.4+'], x: 71, z: 234.6, y: 291, r: 2.4, play: { t: 'view', vista: 'mission_window' } },
  {
    id: 'mission_novice', kind: 'stranger', on: ['mq05.4', 'mq05.5'], x: 86.2, z: 243.4, y: 325.7, r: 9,
    play: {
      t: 'stranger', name: 'One of the flock', look: 'novice', yaw: E, clip: 'dazed', hail: '102.21', lines: { '': ['102.22'] },
      choices: [
        { label: 'The way is clear', value: 'freed', say: '102.23' },
        { label: 'I want the key', value: 'key', say: '102.24', sets: ['road:alms_key'], toast: 'You have the key to the alms box.' },
      ],
    },
  },
  { id: 'mission_alms', kind: 'loot', on: ['mq05.4+'], x: 91.6, z: 240.4, y: 325.5, r: 9, play: { t: 'loot', box: 'mission_alms' } },
  {
    id: 'stair_doves', kind: 'wildlife', on: ['mq05.back'], x: 94, z: 213, y: 305.6, r: 5,
    // (off the sill of the north slit, up the stair and over your head)
    play: { t: 'burst', from: [89.5, 305.4, 213.2], to: [101.5, 311.4, 215], n: 14 },
  },
  {
    id: 'mission_hoods', kind: 'wreck', on: ['mq05.back+'], late: true, x: 121, z: 239.4, y: 265, r: 8,
    props: [['hood', 121, 239.4, 0.4], ['hood', 119.6, 236.7, 2.2], ['hood', 123.4, 236.6, 4], ['sack', 122.4, 239.9, 1]],
    play: {
      t: 'read', label: 'Look at what they dropped', title: 'Hoods on the floor',
      lines: ['Nine black hoods, let fall in a hurry, and a plate of the last collection. The flock has gone down the hill bareheaded.'],
      choices: [
        { label: 'Take the plate', value: 'took', reward: { money: 20 } },
        { label: 'Leave the plate', value: 'left', reward: { xp: 0.03 } },
      ],
    },
  },
  {
    id: 'ledge_novice', kind: 'stranger', on: ['mq05.back'], x: 113, z: 185.4, y: 250.2, r: 12, late: true, props: [['sack', 114.2, 186, 0.6]],
    play: {
      t: 'stranger', name: 'One who was of the flock', look: 'novice_bare', yaw: 0.9, clip: 'talk', by: 'road:mission_novice', lines: { freed: ['102.31'], key: ['102.32'], '': ['102.33'] },
      choices: [
        { label: 'The sack?', value: 'gift', needs: 'road:mission_novice=freed', say: '102.34', reward: { money: 45, items: [{ id: 'tonic', count: 2 }] }, sets: ['box:mission_alms'] },
        { label: 'Give $5', value: 'paid', cost: 5, say: '102.35', reward: { xp: 0.04 } },
        { label: 'Go careful', value: 'went' },
      ],
    },
  },
  {
    id: 'road_dead_man', kind: 'ambush', on: ['mq05.back'], x: 151, z: 120, r: 4.5, // (clear of the bridge's deck)
    play: { t: 'ambush', open: 'dead', foes: ['grave_robber', 'grave_robber', 'grave_robber'], call: '102.41', posts: [[132, 112], [138, 104], [164, 138], [168, 132], [150, 98], [172, 120]] },
  },
  // ---------------------------------------------------------------- quest 6: the bench trail and Perdition
  {
    id: 'bench_powder', kind: 'wreck', on: ['mq06.3+'], x: 221.4, z: 277.3, y: 73.6, r: 7, props: [['keg', 220.9, 277.7, 0.2]],
    play: {
      t: 'read', label: 'Read the tag on the keg', title: 'A keg of powder, returned',
      lines: [
        'JUBAL, PERDITION. BLACK POWDER, 1 KEG. Stamped REFUSED by the freight office, three times over.',
        'On the back, in pencil: Carry it up yourself, you old goat. They got it this far.',
      ],
      choices: [
        { label: 'Take the sticks', value: 'took', reward: { items: [{ id: 'dynamite_stick', count: 3 }] } },
        { label: 'Leave it for him', value: 'left', reward: { xp: 0.03 } },
      ],
    },
  },
  { id: 'perdition_under', kind: 'wildlife', on: ['mq06.3', 'mq06.4'], x: 208, z: 277, y: 121.2, r: 7, play: { t: 'under', path: [[205, 285], [194, 283], [182, 280], [170, 280], [158, 284]] } },
  {
    id: 'tower_swifts', kind: 'wildlife', on: ['mq07.to'], x: 222, z: 274, y: 72, r: 7,
    // (up the open side of the tower, beside whoever is climbing)
    play: { t: 'burst', from: [226.6, 68.5, 283], to: [227.2, 76, 262], n: 14 },
  },
  // ---------------------------------------------------------------- quest 9: from Rosa's camp to the Long Drop, dry-shod
  {
    id: 'bend_doves', kind: 'wildlife', on: ['mq09.0'], x: 266, z: 250, y: 17, r: 8,
    // (off the foot of the cliff ahead, and out over the bench toward the river)
    play: { t: 'burst', from: [264.5, 17.8, 239], to: [250, 28, 236], n: 14 },
  },
  // ---------------------------------------------------------------- quest 11: under Candlewick
  {
    id: 'mine_pails', kind: 'wreck', on: ['mq11.4+'], x: 224.4, z: 105.4, y: 60, r: 9, props: [['pails', 224.4, 105.4, 0.2]],
    play: {
      t: 'read', label: 'Look at the dinner pails', title: 'Six dinner pails',
      lines: ['Six pails in a row, lids on, a name scratched in each. The water came up during the shift. Five are full.', 'The sixth is empty, and there is a chalk mark by it: ATE EARLY. GOT OUT. T.'],
      choices: [
        { label: 'Take the empty', value: 'took', reward: { xp: 0.03, items: [{ id: 'canned_peaches', count: 1 }] } },
        { label: 'Tidy the row', value: 'left', reward: { xp: 0.04 } },
      ],
    },
  },
  { id: 'mine_water', kind: 'sound', on: ['mq11.5'], x: 224, z: 103, y: 60, r: 9, play: { t: 'rumble', secs: 5, cue: 'splash', dust: false } },
  { id: 'mine_box', kind: 'loot', on: ['mq11.5+'], x: 142.4, z: 98.4, y: 31, r: 9, play: { t: 'loot', box: 'mine_drained' } },
  { id: 'mine_bats', kind: 'wildlife', on: ['mq11.back'], x: 157, z: 116.6, y: 44.6, r: 6, play: { t: 'burst', from: [165, 50, 116.8], to: [143, 37.5, 109], n: 14, dark: true } },
];

const MAINS = 13;
/** Where a step stands in the story: `mq05.to` < `mq05.0` < … < `mq05.back`. */
export function orderOf(key: string): number {
  const [q, step] = key.split('.') as [string, string];
  return Number(q.slice(2)) * 100 + (step === 'to' ? 0 : step === 'back' ? 99 : Number(step) + 1);
}

/** The step the main story is on, or `mq14.to` when it is over. */
export function stepNow(q: { stateOf(id: string): string; objectiveIndex(id: string): number }): string {
  for (let i = 1; i <= MAINS; i++) {
    const id = `mq${String(i).padStart(2, '0')}`;
    const st = q.stateOf(id);
    if (st === 'done') continue;
    return `${id}.${st === 'active' ? q.objectiveIndex(id) : st === 'ready' ? 'back' : 'to'}`;
  }
  return 'mq14.to';
}

/** May it begin on this step? */
export function begins(r: Pick<Roadside, 'on'>, step: string): boolean {
  return r.on.some((k) => (k.endsWith('+') ? orderOf(step) >= orderOf(k.slice(0, -1)) : k === step));
}

export const roadFlag = (id: string) => `road:${id}`;

/** `needs`: a flag, or a flag with its value. */
export function has(flags: Readonly<Record<string, unknown>>, needs: string): boolean {
  const [k, v] = needs.split('=') as [string, string?];
  return v === undefined ? !!flags[k] : flags[k] === v;
}
