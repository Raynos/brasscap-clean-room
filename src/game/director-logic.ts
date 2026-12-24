// The camera director's rules, as numbers: who has the lens, when the thumb
// does, where a set shot stands, how a picture is judged, and how far the arm
// swings to keep a foe out from behind the drifter. No three.js, no DOM.
// director.ts keeps the requests and does the casting; camera.ts is the arm.

/** Who wants the lens, lowest first. The highest asking has it; the rest wait, and are there again when it goes. */
export const RANKS = ['play', 'ride', 'fight', 'boss', 'talk', 'death', 'scene'] as const;
export type Rank = (typeof RANKS)[number];
export const rankOf = (r: Rank): number => RANKS.indexOf(r);

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/**
 * What a system may ask for. It names what the picture is of and how it is
 * framed, never a heading: only the thumb and the director turn the view.
 */
export interface Shot {
  rank: Rank;

  // ---- on the arm behind the drifter: the view stays the player's
  /** Metres behind him. */
  arm?: number;
  /** Metres the point it looks past is raised (over a cab roof). */
  lift?: number;
  /** Kept in the picture beside him: the arm swings round so he does not hide it. */
  second?: P3 | null;
  /**
   * A big `second`: the arm stands at least this far round from the line to it, radians, so he is on one
   * side of the picture and all of its head on the other (+ its head on the left, - on the right).
   */
  round?: number;
  /** How tall `second` is, metres: in a fight the view tilts, and the arm grows, to have all of them in it. */
  tall?: number;
  /** Half how wide `second` is, metres: the arm goes further round a big one. */
  broad?: number;

  // ---- a set shot: the lens is placed. Any of these makes it one
  /** What it is a picture of, usually a face. Read again every frame. */
  subject?: P3;
  /** Metres from it (default 2.2). */
  dist?: number;
  /** Metres the lens stands over it (default 0.1). */
  height?: number;
  /**
   * How far round from the line to `toward`, -1 to 1: 0 looks from there
   * straight at the subject, 0.25 over a shoulder, 1 square on from the side.
   * The other side is tried when this one is blocked.
   */
  side?: number;
  /** Whoever stands on the lens's side of the subject (the other half of a two-shot). Default: the drifter. */
  toward?: P3;
  /**
   * A talk: the subject is a face, turned this way (radians), and it is the picture. The lens goes round it (`side`
   * first, then `FACES`) until the whole of it is free of the drifter's body, of posts and of other people; where no
   * place is, the drifter is left out of the picture, never the one who speaks.
   */
  facing?: number;
  /** A talk: something stands close beside them (a porch over a bench), and is put out at the edge of a wide picture. */
  beside?: boolean;
  /** How much of the way from the subject to `toward` it looks at, 0..1: 0.5 holds both. */
  share?: number;
  /** Or: the lens stands exactly here (a shot laid out by hand). Judged like the rest, unless `fixed`. */
  from?: P3;
  /** It moves as it was laid out (a crane): nothing shifts it, and what blocks it only fades. */
  fixed?: boolean;
  /** Laid out by hand to the last thing in it (a scene): what is near the lens is meant to be, so nothing fades, he least of all. */
  whole?: boolean;
  /** In a scene nobody fades unless it says so here: then whoever stands between the lens and the drifter does. */
  thin?: boolean;
  /** Metres over the subject the lens looks (under: negative), on a wide screen and on a tall one, whose bottom is thumbs and words. */
  aim?: number;
  aimTall?: number;
  /** Upright width of the lens, degrees, on a wide screen and on a tall one (default 34 and 50). */
  fov?: number;
  fovTall?: number;
  /** Seconds to get there; 0 (the default) is a cut. */
  blend?: number;
  /** Seconds to give the view back; 0 (the default) is a cut. */
  out?: number;
  /** Ends the moment the thumb moves (a view he is shown while walking). Set shots under `talk` always do. */
  yields?: boolean;
}

export const isSet = (s: Shot): boolean => s.subject !== undefined || s.from !== undefined;

/** The one with the lens: the highest rank, and of two the later. Null when nobody asks. */
export function topShot<T extends { shot: Shot; n: number }>(asks: Iterable<T>, want: (s: Shot) => boolean = () => true): T | null {
  let best: T | null = null;
  for (const a of asks) {
    if (!want(a.shot)) continue;
    if (!best || rankOf(a.shot.rank) > rankOf(best.shot.rank) || (a.shot.rank === best.shot.rank && a.n > best.n)) best = a;
  }
  return best;
}

export const THUMB = {
  /** A look this small is a resting thumb, radians a frame. */
  still: 1e-5,
  /** The view is not turned for him until the thumb has been still this long, seconds. */
  quiet: 0.8,
  /** In a talk or a scene the thumb leans the lens round, this far at most, radians across and up... */
  lean: 0.6,
  leanUp: 0.28,
  /** ...and it comes back this long after he lets go, seconds. */
  hold: 1.1,
} as const;

// ------------------------------------------------------------------ judging a picture

export const JUDGE = {
  /** A surface nearer the lens than this is too near, metres... */
  near: 1.0,
  /** ...and this much of the picture may be such, at most. */
  most: 0.15,
  /** Rays across and up a wide picture (a tall one the other way): 24. */
  long: 6,
  short: 4,
  /** Built things this near start to go before they are too near, metres (the lens comes on at five metres a second)... */
  soon: 1.7,
  /** ...once they are this much of the picture. */
  soonMost: 0.08,
  /** How often a standing picture is looked at again, seconds. */
  every: 0.033,
  /** Rock cannot fade: with this much of the picture rock (nearer than `soon`) the arm draws in, to this share of itself at least; and back when less than `rockGone`. */
  rockSoon: 0.1,
  rockGone: 0.05,
  pull: 0.5,
  /** A set shot failing this long is moved, seconds. */
  patience: 0.35,
} as const;

/** What the rays of one picture found. */
export interface Seen {
  /** Share of the picture nearer than `JUDGE.near` that is built (it can fade), and that is rock (it cannot). */
  built: number;
  rock: number;
  /** Share that is built and nearer than `JUDGE.soon`, and that is rock. */
  soon: number;
  rockSoon: number;
  /** Share of the points that matter (faces, chests) in plain sight. */
  sight: number;
  /** The lens is inside something. */
  inside: boolean;
}

export const passes = (s: Seen): boolean => !s.inside && s.built + s.rock <= JUDGE.most && s.sight >= 0.99;

/** The better of two pictures that both fail: sight first, then rock in the way (nothing helps that), then what can fade. Higher is better. */
export const worth = (s: Seen): number => (s.inside ? -10 : 0) + s.sight * 3 - s.rock * 4 - s.built;

/** Where the rays of a picture go: pairs of -1..1 across and up, evenly spread. */
export function judgeRays(tall: boolean): { x: number; y: number }[] {
  const nx = tall ? JUDGE.short : JUDGE.long;
  const ny = tall ? JUDGE.long : JUDGE.short;
  const out: { x: number; y: number }[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push({ x: ((i + 0.5) / nx) * 2 - 1, y: ((j + 0.5) / ny) * 2 - 1 });
  return out;
}

// ------------------------------------------------------------------ where a set shot stands

/** The spots tried for a set shot, best liked first: turned round the subject by `turn` radians, `k` of the distance, `up` metres higher. */
export const TRIES: readonly { turn: number; mirror: boolean; k: number; up: number }[] = [
  { turn: 0, mirror: false, k: 1, up: 0 },
  { turn: 0, mirror: true, k: 1, up: 0 },
  { turn: 0.22, mirror: false, k: 1, up: 0 },
  { turn: 0.22, mirror: true, k: 1, up: 0 },
  { turn: 0, mirror: false, k: 0.8, up: 0.1 },
  { turn: 0, mirror: true, k: 0.8, up: 0.1 },
  { turn: 0.5, mirror: false, k: 1, up: 0.15 },
  { turn: 0.5, mirror: true, k: 1, up: 0.15 },
  { turn: 0, mirror: false, k: 0.62, up: 0.2 },
  { turn: 0, mirror: true, k: 0.62, up: 0.2 },
];

/** And those of a talk, the most from before the face first: both sides of each, then nearer, then a little from above. */
export const FACES: readonly (typeof TRIES)[number][] = [
  [1, 0],
  [0.8, 0.02],
  [0.9, 0.3],
].flatMap(([k, up]) => [0, 0.2, 0.4, 0.6, 0.75].flatMap((turn) => [false, true].map((mirror) => ({ turn, mirror, k: k!, up: up! }))));

/** What the judge of a talk asks besides: how much of the picture the drifter may fill, how near him the lens stands in his place, metres, how far round the face it goes, radians, and how far to one side of it it looks past a post beside it. */
export const TALKS = { me: 0.34, near: 0.95, round: 1.08, edge: 0.25 } as const;

/** How wide the drifter is `up` metres over the ground, from the middle, metres: coat, neck, and the brim of the hat. */
export const girth = (up: number): number => (up < 0 || up > 2 ? 0 : up < 1.5 ? 0.42 : up < 1.6 ? 0.36 : 0.52);

/** Does the drifter, standing at `me`, cover what lies `far` metres from `eye` along (dx, dy, dz)? */
export function covers(me: P3, eye: P3, dx: number, dy: number, dz: number, far: number): boolean {
  for (let t = 0; t < far; t += 0.05) {
    const r = girth(eye.y + dy * t - me.y);
    const x = eye.x + dx * t - me.x;
    const z = eye.z + dz * t - me.z;
    if (x * x + z * z < r * r) return true;
  }
  return false;
}
/** Is a lens at `eye` so near the drifter that he is gone from the picture (camera-logic.ts `heroAlpha`)? */
export const besideMe = (me: P3, eye: P3): boolean => eye.y > me.y - 0.6 && eye.y < me.y + 2.4 && Math.hypot(eye.x - me.x, eye.z - me.z) < TALKS.near;

/** Where the lens stands for try `t` of a shot of `s` seen from the side of `to`. */
export function shotSpot(s: P3, to: P3, dist: number, height: number, side: number, t: (typeof TRIES)[number], out: P3): P3 {
  const a0 = Math.atan2(to.x - s.x, to.z - s.z);
  const sg = side < 0 ? -1 : 1;
  const round = Math.abs(side) * (Math.PI / 2) + t.turn;
  const a = a0 + (t.mirror ? -sg : sg) * round;
  const d = dist * t.k;
  out.x = s.x + Math.sin(a) * d;
  out.y = s.y + height + t.up;
  out.z = s.z + Math.cos(a) * d;
  return out;
}

// ------------------------------------------------------------------ the arm in a fight

export const SWING = {
  /** The foe's middle is kept this many of the drifter's widths from his, seen from the lens. */
  widths: 1.5,
  /** His width, metres (shoulders and coat). */
  body: 0.62,
  /** A foe no wider than this either side of his middle is a man, metres; what a bigger one has over it is swung clear as well. */
  man: 0.45,
  /** The arm swings round him no further than this, radians (60 degrees). */
  most: 1.05,
  /** Further off than this, metres, a foe stands clear over his shoulder. */
  far: 16,
  /** A foe this far over to the other side of the view, radians, is held on that side instead. */
  hold: 0.35,
  /** Rate it eases at, per second; and when he stands between the lens and the drifter. */
  rate: 3.2,
  hurry: 7,
  /** One at his back is kept this far from the lens, metres, and this much picture (radians) between the two; */
  clear: 1.5,
  gap: 0.04,
  /** past the lens by this, metres, he is behind it and nobody's trouble. */
  past: 1.5,
} as const;

/**
 * The walking view's heading as a talk's shot lets go. His own view is kept if the one he spoke with is ahead in
 * it; looking the other way the lens would come out behind them, two backs before the drifter: then it opens over
 * his shoulder, where the talk was seen from, a little to the side it was on. `to` is the heading from him to them.
 */
export const AFTER_TALK = { most: 1.2, side: 0.4 } as const;
export function afterTalk(yaw: number, to: number): number {
  const off = Math.atan2(Math.sin(yaw - to), Math.cos(yaw - to));
  return Math.abs(off) <= AFTER_TALK.most ? yaw : to + (off < 0 ? -AFTER_TALK.side : AFTER_TALK.side);
}

/** The angle at a lens `arm` metres behind him between him and a foe `dist` metres off, `phi` round from dead ahead. */
export const partAngle = (phi: number, dist: number, arm: number): number => Math.atan2(dist * Math.sin(phi), arm + dist * Math.cos(phi));

/**
 * The swing for a foe `off` radians off the control heading (+ to the left)
 * and `dist` metres away with the arm `arm` metres long; `side` is the side the
 * foe is held on now. The least swing that parts the two by `SWING.widths`.
 */
/**
 * Two in one picture. `sep` is the angle at the lens from him to the foe,
 * signed; `half` half the lens's width: how far from him the middle of the
 * picture goes so both are in it, he never past the edge. A foe too far round
 * to share it (behind the lens) has no claim.
 */
export const PAIR = { edge: 0.075, rate: 3.5 } as const;
export function pairTurn(sep: number, half: number): number {
  const most = Math.max(0, half - PAIR.edge);
  const a = Math.abs(sep);
  const keep = Math.min(1, Math.max(0, (Math.PI * 0.6 - a) / 0.5));
  return Math.sign(sep) * Math.min(a / 2, most) * keep;
}

export function partSwing(off: number, dist: number, arm: number, side: -1 | 1, least = 0, wide = 0): { swing: number; side: -1 | 1 } {
  const more = Math.max(0, wide - SWING.man);
  if (dist > SWING.far && !least) return { swing: 0, side };
  // (held on the side he is on until he is well over to the other: crossing takes the lens right round behind.
  // The same goes for one at his back, between him and the lens)
  let have = off * side;
  let s = side;
  if (have + 2 * Math.PI < Math.PI + SWING.hold) have += 2 * Math.PI;
  else if (have <= -SWING.hold) {
    s = side === 1 ? -1 : 1;
    have = -have;
  }
  const need = (SWING.widths * SWING.body) / arm;
  // how far round he must be for that: the angle grows with phi up to well past square
  let phi = least;
  while (phi < 1.9 && partAngle(phi, dist, arm) < need + moreAngle(phi, dist, arm, more)) phi += 0.02;
  if (have < phi) return { swing: -s * Math.min(SWING.most, phi - have), side: s };
  // and at his back he must be as far off the line, and off the lens: nearer it he is the wider of the two
  if (have < Math.PI / 2 || dist > arm + SWING.past + more) return { swing: 0, side: s };
  let back = Math.PI;
  while (back > Math.PI / 2 && !backClear(back, dist, arm, more)) back -= 0.02;
  if (have <= back) return { swing: 0, side: s };
  return { swing: s * Math.min(SWING.most, have - back), side: s };
}

/** Metres from a lens `arm` behind him to a foe `dist` from him, `phi` round from dead ahead. */
const lensTo = (phi: number, dist: number, arm: number): number => Math.sqrt(arm * arm + dist * dist + 2 * arm * dist * Math.cos(phi));
/** The picture (radians) `more` metres of a foe's side take from there. */
const moreAngle = (phi: number, dist: number, arm: number, more: number): number => (more > 0 ? Math.asin(Math.min(1, more / lensTo(phi, dist, arm))) : 0);

/** Is a foe `dist` behind him, `phi` round from dead ahead, clear of him and of a lens `arm` metres back? */
function backClear(phi: number, dist: number, arm: number, more = 0): boolean {
  const lens = lensTo(phi, dist, arm);
  if (lens < SWING.clear + more) return false;
  const half = Math.asin(Math.min(1, (SWING.body * 0.5 + more) / lens)) + Math.asin(Math.min(1, (SWING.body * 0.5) / arm));
  // (atan2: past the lens's own level the angle goes on growing)
  return partAngle(phi, dist, arm) > half + SWING.gap;
}
