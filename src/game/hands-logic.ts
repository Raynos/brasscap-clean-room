// The hands on a gun, as numbers: the draw by hand keys (the draw test's
// pattern, docs/v3/art/draw-test), where a barrel must point to be on the
// mark, a reload round by round, and a kick the player rides. Pure.
import type { WeaponClass } from './defs';

/** Keys at 60 a second: frame, then any number of channels. */
export type Keys = readonly (readonly number[])[];

/** Shape-preserving cubic between keys: a change of direction gets no slope, so nothing swims past its key. (From the draw test.) */
export function sampleKeys(rows: Keys, f: number, out: number[] = []): number[] {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1]![0]! < f) i++;
  const a = rows[i]!;
  const b = rows[i + 1]!;
  const d = b[0]! - a[0]!;
  const u = Math.min(1, Math.max(0, (f - a[0]!) / d));
  for (let j = 1; j < a.length; j++) {
    const slope = (k: number): number => (rows[k + 1]![j]! - rows[k]![j]!) / (rows[k + 1]![0]! - rows[k]![0]!);
    const tangent = (k: number): number => {
      if (k === 0 || k === rows.length - 1) return 0;
      const l = slope(k - 1);
      const r = slope(k);
      return l * r > 0 ? (2 * l * r) / (l + r) : 0;
    };
    out[j - 1] = a[j]! + (b[j]! - a[j]!) * u * u * (3 - 2 * u) + d * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1));
  }
  return out;
}

const DEG = Math.PI / 180;

/** Frames of a draw: when the hand has the grip, and when it is over. */
export const DRAW = { grip: 8, clear: 15, over: 28, end: 33, fire: 24 } as const;
export const DRAW_SECONDS = DRAW.end / 60;
/** Putting it up: frames from 45, slowing at the mouth of the pouch, seated at 71 and done at 88. Each is the frame of the draw it stands at. */
export const BACK = { from: 45, seat: 71, end: 88 } as const;
const BACK_KEYS: Keys = [
  [45, 33],
  [52, 23],
  [59, 16],
  [62, 14],
  [71, 8],
  [76, 6],
  [88, 0],
];
const _one: number[] = [];
export function backFrame(t: number): number {
  return sampleKeys(BACK_KEYS, Math.min(BACK.end, Math.max(BACK.from, t)), _one)[0]!;
}
/** From here on a trigger pull is obeyed. */
export const DRAW_FIRE = DRAW.fire / 60;

/**
 * The first-person draw, against where the gun comes to rest: frame, right,
 * up, back (m in the hands' own scale), pitch and roll (radians, + muzzle up).
 * Down at the hip, muzzle to the ground; straight up the pouch by 25 cm; then
 * over through low ready, 4.2 degrees high, and settled.
 */
const PISTOL: Keys = [
  [0, 0.06, -0.66, 0.24, -1.5, 0],
  [8, 0.06, -0.62, 0.24, -1.5, 0],
  [15, 0.05, -0.37, 0.18, -1.38, 0.1],
  [18, 0.04, -0.25, 0.11, -0.98, 0.17],
  [21, 0.02, -0.13, 0.02, -0.42, 0.12],
  [25, -0.008, -0.02, -0.045, -0.05, 0.03],
  [28, -0.012, 0.018, -0.05, 4.2 * DEG, 0],
  [33, 0, 0, 0, 0, 0],
];
/** A long gun, off the back over the right shoulder: muzzle up, the fore-end slapped into the other hand, and level. */
const LONG: Keys = [
  [0, 0.34, 0.1, 0.42, 1.45, -0.7],
  [8, 0.3, 0.12, 0.36, 1.4, -0.65],
  [15, 0.17, 0.06, 0.2, 1.0, -0.42],
  [21, 0.05, -0.05, 0.05, 0.36, -0.14],
  [25, 0, -0.045, -0.03, 0.02, 0],
  [28, -0.004, -0.028, -0.04, -2.6 * DEG, 0.01],
  [33, 0, 0, 0, 0, 0],
];
export function drawPose(cls: WeaponClass, seconds: number, out: number[]): number[] {
  return sampleKeys(cls === 'revolvers' ? PISTOL : LONG, Math.min(DRAW.end, Math.max(0, seconds * 60)), out);
}

/**
 * Pitch and yaw (three's XYZ order, looking down -z) that put the line of a
 * bore `rise` over the grip at (x, y, z) through the mark, `far` ahead of the
 * eye on its axis. All in one scale.
 */
export function aimAt(x: number, y: number, z: number, rise: number, far: number, out: [number, number]): [number, number] {
  let a = 0;
  let b = 0;
  for (let i = 0; i < 3; i++) {
    // where the bore is once turned
    const dx = -x;
    const dy = -(y + rise * Math.cos(a));
    const dz = -far - (z + rise * Math.sin(a));
    const l = Math.hypot(dx, dy, dz);
    b = -Math.asin(dx / l);
    a = Math.atan2(dy, -dz);
  }
  out[0] = a;
  out[1] = b;
  return out;
}

// ------------------------------------------------------------------ reload

export interface Reload {
  /** Seconds: opening up, each round, closing. */
  open: number;
  each: number;
  close: number;
  /** Rounds to go in, and how many go at a time (a pair of revolvers takes one each, a drum brings them all). */
  rounds: number;
  at: number;
}
/** A reload of `missing` rounds, a full one taking `full` seconds: a man topping up two rounds is not as long as one filling fourteen. */
export function planReload(cls: WeaponClass, missing: number, mag: number, full: number, at = cls === 'revolvers' ? 2 : 1): Reload {
  const open = full * 0.2;
  const close = full * 0.16;
  return { open, close, at, rounds: missing, each: (full - open - close) / Math.ceil(mag / at) };
}
export function reloadLength(r: Reload): number {
  return r.open + r.each * Math.ceil(r.rounds / r.at) + r.close;
}
/** Rounds home by `t` seconds in. Each goes in two thirds of the way through its turn. */
export function roundsIn(r: Reload, t: number): number {
  const n = Math.floor((t - r.open) / r.each + 1 / 3);
  return Math.min(r.rounds, Math.max(0, n) * r.at);
}
/** Where the feeding hand is: -1 when it is not feeding, else 0..1 through the round it is on. */
export function feedPhase(r: Reload, t: number): number {
  const u = (t - r.open) / r.each;
  return u < 0 || u >= Math.ceil(r.rounds / r.at) ? -1 : u - Math.floor(u);
}

/**
 * A drum changed, beat by beat, as shares of the work between opening and
 * closing: the hand on its rim, a turn to free it, up and off, gone from
 * sight, a fresh one over the gun, home (at two thirds, where every round
 * goes home: `roundsIn`), a turn to lock it, and back to the crank.
 */
export const DRUM_BEATS = { on: 0.1, loose: 0.18, clear: 0.29, gone: 0.43, over: 0.57, seat: 2 / 3, locked: 0.75, off: 0.88 } as const;
export interface DrumPhase {
  /** 0 out of the picture (down by the belt) to 1 at the drum's seat. */
  hand: number;
  /** 0 on the seat to 1 well clear above it. */
  lift: number;
  /** 0 locked to 1 turned free. */
  twist: number;
  /** It is in the hand. And: is there one to be seen at all (the old one is gone, the new one not here yet)? */
  held: boolean;
  /** The other place that hand can be: 1 on the crank, 0 off it. */
  crank: number;
  /** The turn it gets when it is shut, 0..1. */
  wind: number;
}
const bump = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export function drumPhase(r: Reload, t: number, out: DrumPhase): DrumPhase {
  const B = DRUM_BEATS;
  const u = (t - r.open) / r.each;
  const end = reloadLength(r);
  const there = t < r.open + r.each * B.on ? bump(r.open * 0.45, r.open + r.each * B.on, t) : 1;
  out.hand = u < B.gone ? Math.min(there, 1 - bump(B.clear * 0.94, B.gone, u)) : u < B.locked ? bump(B.gone, B.over, u) : 1 - bump(B.locked, B.off, u);
  out.lift = u < B.gone ? bump(B.loose, B.clear, u) : 1 - bump(B.over * 0.97, B.seat, u);
  out.twist = u < B.gone ? bump(B.on, B.loose, u) : 1 - bump(B.seat, B.locked, u);
  out.held = u >= B.loose && u < B.seat;
  out.crank = Math.max(1 - bump(0, r.open * 0.6, t), bump(B.off - 0.06, 1, u));
  out.wind = bump(end - r.close, end, t);
  return out;
}

// ------------------------------------------------------------------ recoil

/** Degrees the aim climbs and swings for the nth shot of a string, per degree of the gun's recoil: the same every time, so it can be learned. */
const SWING = [0.05, -0.12, 0.16, 0.2, -0.1, -0.22, -0.14, 0.12];
export function recoilStep(recoil: number, n: number, ads: number): [up: number, side: number] {
  // the first is the clean one; then it builds for three and holds
  const build = 0.7 + 0.15 * Math.min(3, n);
  const k = recoil * (1 - 0.35 * ads);
  return [0.42 * k * build, k * SWING[n % SWING.length]! * build];
}
/** What the gun has thrown the aim off by and not had back, radians; pull against it and there is that much less to come back. */
export class Climb {
  up = 0;
  side = 0;
  private quiet = 9;
  private n = 0;

  /** A shot: how far to move the aim now. */
  shot(recoil: number, ads: number, mult: number): [number, number] {
    if (this.quiet > 0.45) this.n = 0;
    const [u, s] = recoilStep(recoil * mult, this.n++, ads);
    this.quiet = 0;
    this.up += u * DEG;
    this.side += s * DEG;
    return [u * DEG, s * DEG];
  }

  /** The player's own hand moved the aim: against the climb, it pays it off. */
  pull(yaw: number, pitch: number): void {
    if (pitch < 0) this.up = Math.max(0, this.up + pitch);
    if (this.side * yaw < 0) this.side = Math.abs(yaw) >= Math.abs(this.side) ? 0 : this.side + yaw;
  }

  /** What to give back this frame, once the gun is quiet. */
  settle(dt: number): [number, number] {
    this.quiet += dt;
    if (this.quiet < 0.36 || (this.up < 1e-5 && Math.abs(this.side) < 1e-5)) return [0, 0];
    const k = 1 - Math.exp(-dt * 6);
    const u = this.up * k;
    const s = this.side * k;
    this.up -= u;
    this.side -= s;
    return [-u, -s];
  }

  clear(): void {
    this.up = this.side = 0;
  }
}
