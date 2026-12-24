// The Silver Queen's hunt, as rules: where along the line she can come up,
// where the last stand is made, and how much of her is left after a drive-off.
// No three.js, no DOM.

/** The enemy she is. */
export const QUEEN = 'boss_silver_queen';

/** With this much of her left she goes round and round the train. */
export const QUEEN_LAST = 0.15;

export const HUNT = {
  /** How far out from the rails she runs, m. */
  lateral: 19,
  /** Ground this far over the rail beside the line is a wall, not ground: she stays under. */
  wall: 5,
  /** Ground this far under the rail is a trestle. */
  drop: 8,
  /** Sato's speed through the tunnels with her behind, and when running for the trestle, m/s. */
  run: 24,
  /** Under the rock with her on the roofs behind, m/s: the bore is 40 seconds long, room for six bites. */
  bore: 15,
  /** And in the open, where she can reach the cars: line speed, straight through the Halt, m/s. */
  cruise: 12.8,
  /** The train's brakes, m/s² (game/train.ts slows at this). */
  brake: 2.6,
  /** Off the train this long and she gives up the chase, s. */
  lose: 8,
  /** Off it this long, and not gone far, and they are hauled back up: a fall is a mistake, not the end of the hunt. */
  haul: 1.4,
  /** Farther from every car than this they have gone of their own will (a map ride, a waking at the doctor's), m. */
  gone: 90,
  /** Seconds after she falls before the train moves again. */
  after: 6,
} as const;

/** Under the rock: how she comes up behind the drifter, along the cars. */
export const BORE = {
  /** She comes out of the dark from this far back, m, and lies this far off between bites. */
  far: 46,
  near: 12.5,
  /** How fast she comes up, and drops back, m/s. */
  come: 17,
  leave: 26,
  /** The drifter this far into the tunnel before she comes, and this far from its end when she leaves, m. */
  into: 24,
  out: 60,
  /** Her teeth meet the roof this far short of the middle of the mark, on her side of it, m. */
  short: 1.1,
  /** The share of her health the trestle is owed. */
  keep: 0.12,
  /** The lens under the rock: its arm, m; how far off the middle of the line the timbers leave room for it; how near its own side they come before it goes to the other. */
  arm: 4.8,
  elbow: 2.1,
  cross: 0.6,
  /** Her head is turned this far across the car, radians, so the lens sees the side of it. */
  look: 0.72,
  /** And between bites she lies this far over from the middle of the line, away from the lens, m. */
  lie: 0.8,
} as const;

/** The brass on the cars: she strikes next at the plate that was rung. */
export const BRASS = {
  /** She minds a ring this long: time enough to cross under the train and rear up again, s. */
  minds: 14,
  /** Called, she is there this soon, s; with brass between her teeth she is this long getting free, s. */
  soon: 0.5,
  lodged: 3.6,
  /** A plate stands this far in from the eave, m. */
  eave: 0.16,
} as const;

/**
 * Where a deck's two plates hang: one a side, and a good bite apart along the
 * car, so that whoever stands by the one is clear of her teeth at the other.
 */
export function plateSpots(d: { minX: number; maxX: number; minZ: number; maxZ: number }): { x: number; z: number; side: 1 | -1 }[] {
  const len = d.maxZ - d.minZ;
  return [
    { x: d.maxX - BRASS.eave, z: d.minZ + len * 0.18, side: 1 },
    { x: d.minX + BRASS.eave, z: d.minZ + len * 0.82, side: -1 },
  ];
}

/** Which plate she was last called to, if she still minds it. */
export class Lure {
  private id: number | null = null;
  private at = 0;
  /** How often she has been called in this hunt. */
  rung = 0;

  ring(id: number, time: number): void {
    this.id = id;
    this.at = time;
    this.rung++;
  }

  target(time: number): number | null {
    if (this.id !== null && time - this.at > BRASS.minds) this.id = null;
    return this.id;
  }

  clear(): void {
    this.id = null;
  }
}

/** How far round from the line to her the lens stands, radians, for someone `x` metres off the middle toward its side. */
export function boreRound(x: number): number {
  return Math.min(0.95, Math.asin(Math.min(1, Math.max(0.1, (BORE.elbow - x) / (BORE.arm * 1.08)))));
}

/** Is there room for her on the roofs: the drifter well inside, and the way out not too near? */
export function boreRoom(tunnels: readonly Span[], s: number, length: number, out = { in: false, left: 0 }) {
  for (const t of tunnels) {
    const p = s < t.s0 ? s + length : s;
    if (p < t.s0 || p > t.s1) continue;
    out.left = t.s1 - p;
    out.in = p - t.s0 > BORE.into && out.left > BORE.out;
    return out;
  }
  out.in = false;
  out.left = 0;
  return out;
}

export interface Span {
  s0: number;
  s1: number;
}

/**
 * The stretches of a closed line where `test` holds, sampled every `step`
 * metres. A stretch that runs through s = 0 comes back as one span with
 * s1 > length.
 */
export function spans(length: number, step: number, test: (s: number) => boolean): Span[] {
  const out: Span[] = [];
  let open: number | null = null;
  for (let s = 0; s < length; s += step) {
    const on = test(s);
    if (on && open === null) open = s;
    if (!on && open !== null) {
      out.push({ s0: open, s1: s });
      open = null;
    }
  }
  if (open !== null) {
    // runs to the end: join it to one that starts at 0
    if (out.length && out[0]!.s0 === 0) {
      const first = out.shift()!;
      out.push({ s0: open, s1: length + first.s1 });
    } else out.push({ s0: open, s1: length });
  }
  return out;
}

/** Is s inside a span (on a closed line of this length)? */
export function inSpan(sp: Span, s: number, length: number): boolean {
  return (s >= sp.s0 && s <= sp.s1) || (s + length >= sp.s0 && s + length <= sp.s1);
}

/** Metres from s forward along the line to `to`. */
export function ahead(s: number, to: number, length: number): number {
  return (((to - s) % length) + length) % length;
}

/**
 * The speed to hold so as to stop at the middle of the next trestle: full
 * running speed until the brakes are needed, then down to nothing.
 */
export function standSpeed(s: number, trestles: Span[], length: number, run: number, out = { speed: 0, on: false }) {
  let best = Infinity;
  for (const t of trestles) {
    const mid = (t.s0 + t.s1) / 2;
    const d = ahead(s, mid, length);
    // just past the middle still counts as there
    const near = d > length - 4 ? 0 : d;
    if (near < best) best = near;
  }
  out.on = best < 1.5;
  out.speed = out.on ? 0 : Math.min(run, Math.sqrt(2 * HUNT.brake * 0.8 * best) + 0.6);
  return out;
}

/** Half as wide as her head, and a drifter's shoulders, m. */
const HEAD_ROOM = 3.6;

/**
 * Her head is down across a car, and somebody is `along` metres up the line
 * from the middle of it: the shove along the roof that carries them just clear
 * (it dies at 6 a second), 0 for whoever is. `ahead` and `behind` are how much
 * roof there is each way: nobody is shoved off the end of it.
 */
export function shoveClear(along: number, ahead: number, behind: number): number {
  if (Math.abs(along) >= HEAD_ROOM) return 0;
  const [on, back] = [HEAD_ROOM - along, HEAD_ROOM + along];
  // the short way, unless the roof ends there
  const fore = on <= back ? ahead > on || behind <= back : ahead > on && behind <= back;
  return Math.min(14, 6 * (fore ? on : back) + 0.6) * (fore ? 1 : -1);
}

/** Is a point in the frame of her skull inside her head, or so near its skin that there is nothing else to see? */
export const inHead = (at: { x: number; y: number; z: number }): boolean => ((at.x / 2.6) ** 2 + ((at.y + 0.3) / 3.1) ** 2 + ((at.z - 2.4) / 4.2) ** 2) < 1;

/** What is left of her when a hunt is picked up again: all, two thirds, or the last third. */
export function healthFor(drivenOff: number): number {
  // a hair under the line, so picking her up again does not drive her off again
  return drivenOff >= 2 ? 0.32 : drivenOff === 1 ? 0.65 : 1;
}

/** Which of her phases that much health is. */
export function phaseFor(frac: number): number {
  return frac < QUEEN_LAST ? 4 : frac < 0.33 ? 3 : frac < 0.66 ? 2 : 1;
}
