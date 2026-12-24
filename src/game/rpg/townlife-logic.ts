// A town with hours: the pure half. Named people keep a small work round
// near where their map pin puts them; unnamed townsfolk walk Main Street from
// door to door; named drifters with levels walk or ride the roads between
// places. The bodies, the casts and the culling live in townlife.ts.

import { roadTalk } from '../../story/small-talk';
import { STANDS, during, type Stage, type StandKey } from '../data/town-stages';

export type Act = 'idle' | 'work' | 'lean' | 'talk' | 'interact';

/** One stop on a work round: where, facing which way, doing what, for how long. */
export interface Station {
  x: number;
  z: number;
  yaw: number;
  act: Act;
  /** What they are doing, in words ("minding the counter"). */
  label: string;
  /** Seconds they stay, [min, max]. */
  dwell: [number, number];
}

export interface P {
  x: number;
  z: number;
}

/** A quest giver never goes further than this from their map pin. */
export const LEASH = 25;
/** Walking pace of townspeople, m/s. */
export const WALK = 1.45;
/** Stop and face the drifter inside this; or inside BECKON when they have something for them. */
export const ATTEND = 6;
export const BECKON = 14;

const E = Math.PI / 2;
const W = -Math.PI / 2;
const N = Math.PI;
const S = 0;

type Stop = [x: number, z: number, yaw: number, act: Act, label: string, dmin: number, dmax: number];

/**
 * Work rounds for the people of Brasscap. The first stop is where they stand
 * at home (their TOWN_SPOTS spot); the rest are near it. Out-of-town people
 * get a round made up round their spot by roundFor().
 */
const ROUNDS: Record<string, Stop[]> = {
  larkin: [
    [219.4, 57.2, E, 'lean', 'keeping an eye on the street', 14, 22],
    [224.4, 64.2, W, 'interact', 'pinning up a notice', 8, 12],
    [229.5, 70, S, 'idle', 'walking the street', 6, 9],
  ],
  fitch: [
    [219.3, 88.0, E, 'work', 'at his bench', 14, 20],
    [225.4, 86.2, E, 'interact', 'drawing water at the well', 6, 9],
    [223.8, 93.5, N, 'idle', 'squinting down a barrel', 7, 10],
  ],
  doc: [
    [219.3, 108.5, E, 'lean', 'taking the air', 12, 18],
    [224.6, 112.5, S, 'idle', 'watching the depot', 7, 10],
    [223.6, 101.5, E, 'talk', 'asking after a patient', 8, 12],
  ],
  mags: [
    [236.7, 77.6, W, 'talk', 'calling folk in', 12, 18],
    [235.2, 70.2, W, 'work', 'beating a rug on the rail', 8, 12],
    [231.4, 82.5, N, 'idle', 'looking for the stage', 6, 9],
  ],
  odalys: [
    [236.8, 99.6, W, 'interact', 'minding the counter', 12, 18],
    [232.2, 104.2, W, 'work', 'stacking crates', 9, 13],
    [232.4, 94.4, N, 'idle', 'counting wagons', 6, 9],
  ],
  wicks: [
    [236.8, 53.6, W, 'interact', 'at the key', 14, 20],
    [232.0, 48.6, N, 'idle', 'watching the stage road', 8, 12],
    [233.2, 58.4, W, 'lean', 'waiting on a reply', 8, 12],
  ],
  tobias: [
    [205.2, 106.4, E, 'work', 'shoeing a horse', 14, 20],
    [209.6, 103.2, E, 'idle', 'looking up the lane', 6, 9],
    [210.8, 109.6, S, 'interact', 'checking the tack', 7, 10],
  ],
  // Walt coils a lariat, then carries feed across his yard and back
  kessler: [
    [443.6, 250.2, W, 'idle', 'at his own rail', 12, 18],
    [436.4, 253.4, N, 'work', 'stacking crates', 7, 10],
    [441.0, 244.0, W, 'idle', 'counting his horses', 9, 13],
    [446.8, 246.4, S, 'work', 'stacking crates', 6, 9],
  ],
  // Sam sweeps the platform, then shifts freight along it (whichever way it runs clear: rpg/npcs.ts tries each stop)
  sam: [
    [0, 0, W, 'idle', 'sweeping the platform', 12, 18],
    [-3.6, 3.6, S, 'work', 'stacking crates', 7, 10],
    [-1.8, 1.8, W, 'idle', 'listening for the whistle', 8, 12],
    [-4.6, 4.6, S, 'work', 'stacking crates', 7, 10],
  ],
};

const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const wrapA = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** Pull a point back inside the leash round home. */
export function leash(home: P, p: P, r = LEASH): P {
  const d = dist(home, p);
  if (d <= r) return { x: p.x, z: p.z };
  const k = r / d;
  return { x: home.x + (p.x - home.x) * k, z: home.z + (p.z - home.z) * k };
}

/**
 * Someone's round: 2 to 4 stations, the first at home. Town people have one
 * written for them; anyone else gets two short stops either side of where
 * they stand. Every station is inside the leash.
 */
export function roundFor(id: string, home: { x: number; z: number; yaw: number }): Station[] {
  const own = ROUNDS[id];
  let stops: Stop[];
  if (own) {
    // the written round starts where they stand at home; if home moved, so does the round
    const dx = home.x - own[0]![0];
    const dz = home.z - own[0]![1];
    stops = own.map((s) => [s[0] + dx, s[1] + dz, s[2], s[3], s[4], s[5], s[6]] as Stop);
  } else {
    const fx = Math.sin(home.yaw);
    const fz = Math.cos(home.yaw);
    // their right and left, a couple of steps out
    stops = [
      [home.x, home.z, home.yaw, 'idle', 'at their post', 14, 22],
      [home.x + fz * 4 + fx * 1.5, home.z - fx * 4 + fz * 1.5, home.yaw, 'work', 'seeing to things', 8, 12],
      [home.x - fz * 3.5 + fx * 1, home.z + fx * 3.5 + fz * 1, home.yaw, 'lean', 'taking a breather', 7, 10],
    ];
  }
  return stops.slice(0, 4).map(([x, z, yaw, act, label, a, b]) => {
    const p = leash(home, { x, z });
    return { x: p.x, z: p.z, yaw, act, label, dwell: [a, b] };
  });
}

// ------------------------------------------------------------------ a round, step by step

export type RoundMode = 'dwell' | 'walk' | 'attend' | 'shelter';

export interface RoundState {
  /** Station they are at, or walking to. */
  i: number;
  mode: RoundMode;
  /** Seconds left at this station. */
  t: number;
  /** Mode to go back to when an interruption ends. */
  resume: 'dwell' | 'walk';
}

export interface RoundInput {
  dt: number;
  /** In a conversation with the drifter. */
  talking: boolean;
  /** Distance to the drifter, metres. */
  playerDist: number;
  /** They have a quest marker (! or ?) for the drifter. */
  beckon: boolean;
  /** A fight is close by. */
  fight: boolean;
  /** 0..1 */
  rand: () => number;
}

export interface RoundStep {
  x: number;
  z: number;
  /** Facing when not attending (attending faces the drifter: the caller does that). */
  yaw: number;
  /** m/s along the ground. */
  speed: number;
  /** What the body does: an act at a station, or null while walking / attending. */
  act: Act | null;
}

export function startRound(rand: () => number, stations: readonly Station[]): RoundState {
  const s = stations[0]!;
  return { i: 0, mode: 'dwell', t: s.dwell[0] + rand() * (s.dwell[1] - s.dwell[0]), resume: 'dwell' };
}

/** Is the round held up by the drifter or a fight? */
export function heldUp(inp: RoundInput): 'attend' | 'shelter' | null {
  if (inp.talking || inp.playerDist < ATTEND || (inp.beckon && inp.playerDist < BECKON)) return 'attend';
  if (inp.fight) return 'shelter';
  return null;
}

/**
 * Advance a round by one frame from where the body is. Walking is a straight
 * line between stations (the caller checks those lines are clear when it
 * builds the round). Talk and a quest to give stop them where they are; a
 * fight sends them home and keeps them there.
 */
export function stepRound(st: RoundState, stations: readonly Station[], at: P, inp: RoundInput): RoundStep {
  const hold = heldUp(inp);
  if (hold === 'attend') {
    if (st.mode !== 'attend') {
      if (st.mode !== 'shelter') st.resume = st.mode;
      st.mode = 'attend';
    }
    return { x: at.x, z: at.z, yaw: stations[st.i]!.yaw, speed: 0, act: null };
  }
  if (hold === 'shelter') {
    if (st.mode !== 'shelter') {
      st.mode = 'shelter';
      st.i = 0;
    }
  } else if (st.mode === 'attend' || st.mode === 'shelter') {
    // carry on: walk on if they were walking or are not at their station
    const s = stations[st.i]!;
    st.mode = st.resume === 'walk' || dist(at, s) > 0.3 ? 'walk' : 'dwell';
  }
  const s = stations[st.i]!;
  if (st.mode === 'dwell') {
    st.t -= inp.dt;
    if (st.t <= 0 && stations.length > 1) {
      st.i = (st.i + 1) % stations.length;
      st.mode = 'walk';
      st.resume = 'walk';
    }
    return { x: at.x, z: at.z, yaw: s.yaw, speed: 0, act: s.act };
  }
  // walking (or walking home to shelter)
  const d = dist(at, s);
  const step = WALK * inp.dt;
  if (d <= step) {
    if (st.mode === 'walk') {
      st.mode = 'dwell';
      st.resume = 'dwell';
      st.t = s.dwell[0] + inp.rand() * (s.dwell[1] - s.dwell[0]);
    }
    return { x: s.x, z: s.z, yaw: s.yaw, speed: 0, act: st.mode === 'shelter' ? 'idle' : s.act };
  }
  const k = step / d;
  return { x: at.x + (s.x - at.x) * k, z: at.z + (s.z - at.z) * k, yaw: Math.atan2(s.x - at.x, s.z - at.z), speed: WALK, act: null };
}

/** Turn toward a heading at a steady rate. */
export function turnToward(yaw: number, target: number, rate: number, dt: number): number {
  const d = wrapA(target - yaw);
  const m = rate * dt;
  return wrapA(yaw + (Math.abs(d) <= m ? d : Math.sign(d) * m));
}

// ------------------------------------------------------------------ townsfolk on Main Street

export interface Door extends P {
  /** Facing out of the door, into the street. */
  yaw: number;
  /** The house is shut but while this stands (data/town-stages.ts). */
  open?: StandKey;
}

/** Main Street: the walking lanes either side of the well, and the doorsteps on the boardwalks. */
export const MAIN_STREET = { laneW: 224.8, laneE: 231.2, z0: 50, z1: 124 };

/** The two wagons being loaded stand in the lanes (world/places/brasscap.ts): between `z0` and `z1` one walks at `x`. */
export const ROUND_WAGONS = [
  { lane: MAIN_STREET.laneW, x: 226.9, z0: 96.5, z1: 104.5 },
  { lane: MAIN_STREET.laneE, x: 230.3, z0: 113.6, z1: 120.4 },
] as const;

/** Doorsteps along Main Street (on the boardwalk, in front of each door). */
const HOUSES: Readonly<Record<number, StandKey>> = { 78: 'hotel-open', 61.8: 'bank-open', 109.6: 'assay-open', 121.6: 'depot-open', 45.5: 'lot-house', 34.6: 'bakery' };
export const DOORS: Door[] = [
  ...[58, 78, 89.5, 107, 118.5].map((z) => ({ x: 219.8, z, yaw: E, open: HOUSES[z] })),
  ...[52, 61.8, 75.2, 98, 109.6, 121.6].map((z) => ({ x: 236.2, z, yaw: W, open: HOUSES[z] })),
  ...[45.5, 34.6].map((z) => ({ x: 219.8, z, yaw: E, open: HOUSES[z] })),
];
/** Is a door one that opens, with the street at this stage? */
export const doorOpens = (d: Door, stage: Stage): boolean => !d.open || during(STANDS[d.open], stage);

export const TOWNSFOLK_LOOKS = ['townsman_a', 'townswoman_a', 'townsman_b', 'townswoman_b', 'miner'] as const;
/** How many townsfolk there are, and how many may be out in the street at once. */
export const TOWNSFOLK = 12;
export const TOWNSFOLK_OUT = 8;

/**
 * Door to door: off the boardwalk to the near lane, along it, and up to the
 * other door. Walkers keep to the lane on their own right, so the two
 * directions pass each other.
 */
export function streetPath(a: Door, b: Door, lanes = MAIN_STREET): P[] {
  // the street runs along z; walking north (-z) your right hand is east (+x)
  const north = b.z < a.z;
  const lane = north ? lanes.laneE : lanes.laneW;
  const w = lanes === MAIN_STREET ? ROUND_WAGONS.find((o) => o.lane === lane) : undefined;
  const at = (z: number): P => ({ x: w && z > w.z0 && z < w.z1 ? w.x : lane, z });
  // (round the wagon that stands in it: they walked over the bed of it, above the heads of the men at work)
  const by: P[] = [];
  if (w) {
    for (const [z, out] of [[w.z0, -1.2], [w.z1, 1.2]] as const) {
      if (z <= Math.min(a.z, b.z) || z >= Math.max(a.z, b.z)) continue;
      by.push({ x: lane, z: z + out }, { x: w.x, z });
    }
    by.sort((p, q) => (north ? q.z - p.z : p.z - q.z));
  }
  const pts: P[] = [{ x: a.x, z: a.z }, at(a.z), ...by, at(b.z), { x: b.x, z: b.z }];
  // drop zero-length legs (a door on the lane's own side)
  return pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]!) > 0.05);
}

/** Another door to walk to: never the one they came out of, and mostly not the one across the street. */
export function pickDoor(doors: readonly Door[], from: number, rand: () => number): number {
  const n = doors.length;
  if (n < 2) return from;
  let j = Math.floor(rand() * (n - 1));
  if (j >= from) j++;
  return j;
}

/** May another one come out? */
export function mayGoOut(out: number, fight: boolean): boolean {
  return !fight && out < TOWNSFOLK_OUT;
}

// ------------------------------------------------------------------ drifters on the roads

export interface DrifterDef {
  id: string;
  name: string;
  /** What they are, under the name. */
  role: string;
  level: number;
  /** A look from src/chars/looks.ts. */
  look: string;
  ride: boolean;
  /** Road ids from src/world/roads.ts, chained end to end. */
  route: string[];
  /** So many points of the far end they never see: the road's line goes on through something there. */
  short?: number;
  /** m/s */
  speed: number;
  /** Where along the route they start, 0..1. */
  phase: number;
  /** Things they say to nobody in particular. */
  idle: string[];
  /** Where they say they are bound. */
  bound: string;
}

// (Eli's road ends in a Needle, and he rode up it; Cass's goes through the well on Main Street, and she stood on its roof)
export const DRIFTERS: DrifterDef[] = [
  { id: 'cass', name: 'Cass Whitlow', role: 'Drifter', level: 4, look: 'townswoman_a', ride: false, route: ['stage_north'], short: 3, speed: 1.5, phase: 0.2, idle: roadTalk(0), bound: 'Fort Mercy' },
  { id: 'eli', name: 'Eli Banner', role: 'Rider', level: 6, look: 'townsman_b', ride: true, route: ['east_lane', 'rim_east'], short: 1, speed: 3.2, phase: 0.6, idle: roadTalk(1), bound: 'the Lazy K' },
  { id: 'hoyt', name: 'Old Hoyt', role: 'Prospector', level: 3, look: 'miner', ride: false, route: ['cross_west', 'draw_road'], speed: 1.2, phase: 0.45, idle: roadTalk(2), bound: 'the hill' },
  { id: 'mercy', name: 'Mercy Vale', role: 'Rider', level: 9, look: 'townswoman_b', ride: true, route: ['coach_road'], speed: 3.0, phase: 0.1, idle: roadTalk(3), bound: 'the Coach Bridge' },
  { id: 'dutch', name: 'Dutch Okafor', role: 'Drifter', level: 7, look: 'townsman_a', ride: false, route: ['pruitt_lane', 'draw_road'], speed: 1.4, phase: 0.7, idle: roadTalk(4), bound: 'the Pruitt place' },
  { id: 'silas', name: 'Silas Crane', role: 'Rider', level: 12, look: 'townsman_b', ride: true, route: ['coach_west', 'boot_hill_road'], speed: 3.4, phase: 0.35, idle: roadTalk(5), bound: 'Boot Hill' },
];

/** How many drifters may have a body at once (the nearest ones), and how near they must be. */
export const DRIFTERS_SHOWN = 4;
export const DRIFTER_RANGE = 130;

/** The line somebody goes to and fro on. */
export function lineFor(d: Pick<DrifterDef, 'route' | 'short'>, roads: readonly { id: string; pts: [number, number][] }[]): P[] {
  const line = chainRoads(d.route, roads);
  return d.short ? line.slice(0, -d.short) : line;
}

/**
 * Chain roads into one line. Each next road joins where it comes nearest an
 * end of the line so far (at one of its own ends or partway along, as a lane
 * leaves a road); the line is turned round if that is its start, and the
 * road is followed from the join along its longer branch. Roads that do not
 * meet are still joined (a jump), so a bad route shows up in the tests.
 */
export function chainRoads(ids: readonly string[], roads: readonly { id: string; pts: [number, number][] }[]): P[] {
  const byId = new Map(roads.map((r) => [r.id, r]));
  let line: P[] = [];
  for (const id of ids) {
    const r = byId.get(id);
    if (!r) continue;
    const pts = r.pts.map(([x, z]) => ({ x, z }));
    if (!line.length) {
      line = pts;
      continue;
    }
    let best = { d: Infinity, head: false, i: 0 };
    for (const head of [false, true]) {
      const e = head ? line[0]! : line[line.length - 1]!;
      for (let i = 0; i < pts.length; i++) {
        const d = dist(e, pts[i]!);
        if (d < best.d - 1e-9) best = { d, head, i };
      }
    }
    if (best.head) line.reverse();
    const on = pts.slice(best.i);
    const back = pts.slice(0, best.i + 1).reverse();
    const next = lineLength(on) >= lineLength(back) ? on : back;
    line = line.concat(best.d < 0.05 ? next.slice(1) : next);
  }
  return line;
}

/** How near a walker at `from`, with the corners of `line` from `leg` on still to go, will come to `p`. */
export function passesAt(from: P, line: readonly P[], leg: number, p: P): number {
  let near = Math.hypot(from.x - p.x, from.z - p.z);
  let a = from;
  for (const b of line.slice(leg)) {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const k = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    near = Math.min(near, Math.hypot(a.x + dx * k - p.x, a.z + dz * k - p.z));
    a = b;
  }
  return near;
}

export function lineLength(line: readonly P[]): number {
  let L = 0;
  for (let i = 1; i < line.length; i++) L += dist(line[i - 1]!, line[i]!);
  return L;
}

/**
 * Where a traveller is `s` metres into an out-and-back trip along the line
 * (0..2L, wrapping): the position and the heading they face.
 */
export function alongTrip(line: readonly P[], L: number, s: number): { x: number; z: number; yaw: number } {
  const n = line.length;
  if (n < 2 || L <= 0) return { x: line[0]?.x ?? 0, z: line[0]?.z ?? 0, yaw: 0 };
  let u = ((s % (2 * L)) + 2 * L) % (2 * L);
  const back = u > L;
  if (back) u = 2 * L - u;
  for (let i = 1; i < n; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const d = dist(a, b);
    if (u <= d || i === n - 1) {
      const k = d > 0 ? Math.min(1, u / d) : 0;
      const yaw = back ? Math.atan2(a.x - b.x, a.z - b.z) : Math.atan2(b.x - a.x, b.z - a.z);
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw };
    }
    u -= d;
  }
  return { x: line[n - 1]!.x, z: line[n - 1]!.z, yaw: 0 };
}

/** The nearest `max` drifters inside range get bodies; the rest are put away. */
export function drifterShown(dists: readonly number[], max = DRIFTERS_SHOWN, range = DRIFTER_RANGE): boolean[] {
  const order = dists.map((d, i) => [d, i] as const).filter(([d]) => d < range).sort((a, b) => a[0] - b[0]);
  const on = dists.map(() => false);
  for (const [, i] of order.slice(0, max)) on[i] = true;
  return on;
}


/**
 * Passing someone on the road: how far to the side of the line (metres, + is
 * toward the perpendicular (cos yaw, -sin yaw)) a traveller should be, given
 * where the drifter stands relative to them (`ahead` along their way, `lat`
 * to the side) and the offset they already have. Someone ahead and in the way
 * is passed on the other side; otherwise they drift back to the line.
 */
export const PASS_ROOM = 1.9;
export function passBy(ahead: number, lat: number, off: number): number {
  if (ahead < -1.5 || ahead > 9) return 0;
  if (Math.abs(lat - off) >= PASS_ROOM) return off;
  // step to whichever side of them is nearer the line
  const want = lat >= 0 ? lat - PASS_ROOM : lat + PASS_ROOM;
  return Math.max(-2.6, Math.min(2.6, want));
}

/**
 * Spare stations for someone whose written round would not fit where they
 * stand: a ring of spots a few steps out, nearest first. The caller keeps the
 * ones it can walk to.
 */
export function ringStations(home: { x: number; z: number; yaw: number }): Station[] {
  const out: Station[] = [];
  const acts: [Act, string][] = [
    ['work', 'seeing to things'],
    ['lean', 'taking a breather'],
    ['idle', 'looking about'],
  ];
  let k = 0;
  for (const r of [3, 5, 7]) {
    for (let i = 0; i < 8; i++) {
      const a = home.yaw + (i * Math.PI) / 4 + (r === 5 ? Math.PI / 8 : 0);
      const [act, label] = acts[k++ % acts.length]!;
      const p = leash(home, { x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r });
      out.push({ x: p.x, z: p.z, yaw: a, act, label, dwell: [8, 13] });
    }
  }
  return out;
}

/** Last resort: the same spot, turned a quarter and busy with something else. */
export function turnStation(home: { x: number; z: number; yaw: number }): Station {
  return { x: home.x, z: home.z, yaw: home.yaw + Math.PI / 2, act: 'work', label: 'seeing to things', dwell: [8, 13] };
}

/** How wide a berth a walker on Main Street gives the drifter (metres, side to side), and how far ahead they look. */
export const BERTH = { room: 1.3, ahead: 4, stop: 0.75 } as const;

/**
 * A walker's way past the drifter (or, `room` wider, past a talk: the drifter
 * and whoever he is talking to, taken as one, so nobody walks between them
 * through the close shot). `tx, tz` is the unit way to where they are
 * going, `px, pz` the drifter from them. Someone standing in the way is walked
 * round on the side away from him, more sharply the nearer he is, so nobody
 * walks up and stops nose to nose; only right on top of him do they wait.
 * Returns a unit direction and whether to wait.
 */
export function giveWay(tx: number, tz: number, px: number, pz: number, room: number = BERTH.room): { x: number; z: number; wait: boolean } {
  const ahead = px * tx + pz * tz;
  // + is toward (tz, -tx), the walker's right
  const lat = px * tz - pz * tx;
  const d = Math.hypot(px, pz);
  const look = BERTH.ahead + room - BERTH.room;
  if (ahead < -0.3 || ahead > look || Math.abs(lat) >= room) return { x: tx, z: tz, wait: false };
  if (d < BERTH.stop + room - BERTH.room && ahead > 0) return { x: tx, z: tz, wait: true };
  const side = lat >= 0 ? -1 : 1;
  // the nearer and the more square in the way, the harder the turn
  const k = (1 - Math.abs(lat) / room) * (1.6 - Math.max(0, ahead) / look);
  const x = tx + side * tz * k;
  const z = tz - side * tx * k;
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l, wait: false };
}

/**
 * Whoever has waited nose to nose with somebody who does not move steps out
 * sideways, on the side they already lean to. (Two of them stood inside each
 * other behind a drifter for a minute.)
 */
export function stepAside(tx: number, tz: number, px: number, pz: number): ReturnType<typeof giveWay> {
  const side = px * tz - pz * tx >= 0 ? -1 : 1;
  return { x: side * tz, z: -side * tx, wait: false };
}

/** Metres between two walkers' middles, and how fast they make that room (m/s). */
export const ELBOWS = { room: 0.72, speed: 0.8 } as const;

/**
 * Two of the street in the same place make room, whether they walk or wait: how far to move `i` in this step. (Held up by one drifter,
 * or come out of two doors at once, they stood one inside the other.) Right on top of each other, they part by their numbers.
 */
export function apart(all: readonly P[], i: number, dt: number): P {
  const me = all[i]!;
  let x = 0, z = 0;
  for (let j = 0; j < all.length; j++) {
    if (j === i) continue;
    const dx = me.x - all[j]!.x, dz = me.z - all[j]!.z;
    const d = Math.hypot(dx, dz);
    if (d >= ELBOWS.room) continue;
    const k = 1 - d / ELBOWS.room;
    if (d > 0.02) {
      x += (dx / d) * k;
      z += (dz / d) * k;
    } else x += i < j ? -k : k;
  }
  const l = Math.hypot(x, z);
  if (l < 1e-4) return { x: 0, z: 0 };
  // (never further than the room that is wanting)
  const step = Math.min(ELBOWS.speed * dt * Math.min(1, 3 * l), (l * ELBOWS.room) / 2);
  return { x: (x / l) * step, z: (z / l) * step };
}

/** Pass the kneeling pair together. Otherwise allow a shorter step round the dog. */
export function passDog(way: ReturnType<typeof giveWay>, at: P, dog: P): ReturnType<typeof giveWay> {
  const x = dog.x - at.x, z = dog.z - at.z;
  if (way.wait || x * x + z * z > 16) return way;
  return giveWay(way.x, way.z, x, z, 1.05);
}
