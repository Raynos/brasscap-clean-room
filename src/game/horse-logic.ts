// The horse's feel as plain numbers: gaits, momentum, turning, stamina,
// jumping, the ground she will and won't take, the hoofbeat clock and the
// rider's post. No three.js and no physics here, so all of it is tested
// (horse.test.ts); horse.ts does the world side.

export const HORSE = {
  /** Gait speeds, m/s. */
  walk: 1.9,
  trot: 4.6,
  canter: 8.6,
  gallop: 13,
  /** A cavalry charge (the sabre skill from the saddle) runs past the gallop. */
  charge: 15.5,
  /** Speeding up, m/s²: brisk off the mark, a long pull to the top end. */
  accelLow: 7.5,
  accelHigh: 3.4,
  /** Easing down to a slower gait. */
  ease: 5.5,
  /** Reins slack: coming to a stand. */
  stop: 7,
  /** Reined in hard from a run: she sits back and skids. */
  skid: 10.5,
  /** Refusing an edge or deep water: everything she has. */
  refuse: 18,
  /** A skid starts above this speed (m/s) and lasts until `skidEnd`. */
  skidFrom: 9,
  skidEnd: 2.5,
  /** Turn rate, rad/s: at a stand, and flat out. */
  turnSlow: 2.5,
  turnFast: 1.1,
  /** Yaw rate per radian still to turn, before the cap. */
  turnGain: 3.2,
  /** How quickly the yaw rate follows the reins, 1/s (the weight in a turn). */
  turnResponse: 7,
  /** Speed bled off in the hardest turn at a full run (fraction). */
  turnBleed: 0.18,
  /** Sideways grip, 1/s: planted at a walk, drifting at a gallop. */
  gripSlow: 14,
  gripFast: 4.5,
  gravity: 24,
  /** Take-off (m/s up) at a stand, plus this per m/s of run. */
  jumpUp: 8.3,
  jumpUpPerSpeed: 0.04,
  /** A standing jump still goes somewhere (m/s forward). */
  jumpMinFwd: 3.5,
  jumpCooldown: 0.45,
  coyote: 0.15,
  /** Stamina 0..1: seconds of flat-out gallop on a full tank. */
  gallopSeconds: 7,
  /** Seconds to refill from empty: moving, and at a walk or a stand. */
  refill: 5,
  refillRest: 3.2,
  /** Once blown, no gallop until stamina is back over this. */
  recover: 0.35,
  /** Drops deeper than this (m) are refused unless she is jumping. */
  cliff: 3,
  /** Water: wading slows from `wade` (m deep); deeper than `deep` is refused. */
  wade: 0.3,
  deep: 1.05,
  /** Ground ahead, rise over run: she labours from `slopeEase`, all but stops at `slopeMax`. */
  slopeEase: 0.3,
  slopeMax: 0.95,
} as const;

export type Gait = 'stand' | 'walk' | 'trot' | 'canter' | 'gallop';

export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Which gait a speed reads as (switching halfway between the gait speeds). */
export function gaitOf(speed: number): Gait {
  if (speed < 0.3) return 'stand';
  if (speed < (HORSE.walk + HORSE.trot) / 2) return 'walk';
  if (speed < (HORSE.trot + HORSE.canter) / 2) return 'trot';
  if (speed < (HORSE.canter + HORSE.gallop) / 2) return 'canter';
  return 'gallop';
}

/** What the reins ask for: stick tilt picks walk / trot / canter; sprint asks for the gallop. */
export function wantedSpeed(mag: number, sprint: boolean, winded: boolean): number {
  if (mag < 0.12) return 0;
  if (sprint && mag > 0.3 && !winded) return HORSE.gallop;
  if (mag < 0.45) return HORSE.walk;
  if (mag < 0.85) return HORSE.trot;
  return HORSE.canter;
}

/** World heading the stick points at, relative to the camera (as the drifter walks). */
export function stickYaw(camYaw: number, mx: number, my: number): number {
  const fx = Math.sin(camYaw);
  const fz = Math.cos(camYaw);
  return Math.atan2(fx * my - fz * mx, fz * my + fx * mx);
}

/** Most she can turn at a speed, rad/s. */
export function turnRate(speed: number): number {
  return lerp(HORSE.turnSlow, HORSE.turnFast, smooth(1, HORSE.gallop, speed));
}

/** The yaw rate after one step of steering toward a heading `dYaw` radians away. */
export function steer(rate: number, dYaw: number, speed: number, dt: number, scale = 1): number {
  const max = turnRate(speed) * scale;
  const want = clamp(dYaw * HORSE.turnGain, -max, max);
  return rate + (want - rate) * (1 - Math.exp(-dt * HORSE.turnResponse));
}

/** Speed cap from how hard she is turning (a full-rate turn at a gallop bleeds speed). */
export function turnCap(speed: number, yawRate: number): number {
  const k = Math.min(1, Math.abs(yawRate) / turnRate(speed));
  return 1 - HORSE.turnBleed * k * smooth(6, HORSE.gallop, speed);
}

/**
 * One step of the speed toward what is wanted. Returns the new speed and
 * whether she is skidding (reined in from a run, or refusing).
 */
export function approach(speed: number, want: number, dt: number, skidding: boolean, refusing = false): { speed: number; skid: boolean } {
  if (refusing) {
    const s = Math.max(0, speed - HORSE.refuse * dt);
    return { speed: s, skid: s > HORSE.skidEnd && (skidding || speed > 6) };
  }
  if (want > speed) {
    const a = lerp(HORSE.accelLow, HORSE.accelHigh, smooth(0, HORSE.gallop, speed));
    return { speed: Math.min(want, speed + a * dt), skid: false };
  }
  const slack = want < 0.5;
  const skid = slack && (skidding || speed > HORSE.skidFrom);
  const rate = skid ? HORSE.skid : slack ? HORSE.stop : HORSE.ease;
  const s = Math.max(want, speed - rate * dt);
  return { speed: s, skid: skid && s > HORSE.skidEnd };
}

/** Gallop stamina after a step. */
export function stepStamina(s: number, galloping: boolean, speed: number, dt: number): number {
  if (galloping) return Math.max(0, s - dt / HORSE.gallopSeconds);
  return Math.min(1, s + dt / (speed < HORSE.trot ? HORSE.refillRest : HORSE.refill));
}

/** Blown: hits zero, and stays blown until she has her wind back. */
export function isWinded(s: number, was: boolean): boolean {
  return was ? s < HORSE.recover : s <= 0;
}

export function jumpVelocity(speed: number): number {
  return HORSE.jumpUp + HORSE.jumpUpPerSpeed * Math.max(0, speed);
}

/** Height the feet clear at the top of a jump from this speed (m). */
export function jumpApex(speed: number): number {
  const vy = jumpVelocity(speed);
  return (vy * vy) / (2 * HORSE.gravity);
}

/** Ground covered by a jump from this speed, landing at take-off height (m). */
export function jumpRange(speed: number): number {
  return (Math.max(speed, HORSE.jumpMinFwd) * 2 * jumpVelocity(speed)) / HORSE.gravity;
}

/** Speed cap from the slope ahead (rise over run, + uphill). */
export function slopeScale(rise: number): number {
  if (rise >= 0) return 1 - 0.8 * smooth(HORSE.slopeEase, HORSE.slopeMax, rise);
  return 1 - 0.55 * smooth(0.45, 1.1, -rise);
}

/** A drop she will not take: deeper than a cliff, or no ground found at all. */
export function refusesDrop(hereY: number, aheadY: number): boolean {
  return !(aheadY > -Infinity) || hereY - aheadY > HORSE.cliff;
}

/** Depth of water standing on the ground (0 under rock: the river never runs in the mines). */
export function waterDepth(groundY: number, surfaceY: number, covered: boolean): number {
  return covered ? 0 : Math.max(0, surfaceY - groundY);
}

export function tooDeep(depth: number): boolean {
  return depth > HORSE.deep;
}

/** Speed cap while wading. */
export function wadeScale(depth: number): number {
  return 1 - 0.6 * smooth(HORSE.wade, HORSE.deep, depth);
}

export interface Reins {
  /** Radians to turn (+ = left). */
  dYaw: number;
  /** Speed wanted, m/s. */
  speed: number;
}

/**
 * Read the stick as reins.
 * Riding: the stick points where to go relative to the camera; pulled back
 * toward the camera at speed she reins in before she comes round.
 * Aiming (`cruise` set): she holds the last speed and line; the stick then
 * steers relative to her (left / right turn, forward faster, back slower),
 * so the guns can point anywhere.
 */
export function reins(o: { yaw: number; speed: number; camYaw: number; mx: number; my: number; sprint: boolean; winded: boolean; cruise?: number | null }): Reins {
  const mag = Math.min(1, Math.hypot(o.mx, o.my));
  if (o.cruise !== undefined && o.cruise !== null) {
    if (mag < 0.12) return { dYaw: 0, speed: o.cruise };
    const dYaw = -o.mx * 1.2;
    if (o.my > 0.2) return { dYaw, speed: Math.max(o.cruise, wantedSpeed(o.my, o.sprint, o.winded)) };
    if (o.my < -0.3) return { dYaw, speed: o.my < -0.7 ? 0 : Math.min(o.cruise, HORSE.walk) };
    return { dYaw, speed: Math.max(o.cruise, HORSE.walk) };
  }
  if (mag < 0.12) return { dYaw: 0, speed: 0 };
  const d = wrap(stickYaw(o.camYaw, o.mx, o.my) - o.yaw);
  let want = wantedSpeed(mag, o.sprint, o.winded);
  const ad = Math.abs(d);
  // hauled round toward the camera: rein in first, then come about at a walk
  if (ad > 2.0) want = Math.min(want, o.speed > HORSE.trot ? 0 : HORSE.walk);
  // a sharp turn takes the run out of her
  else if (ad > 1.0) want = Math.min(want, lerp(want, HORSE.trot, ad - 1.0));
  return { dYaw: d, speed: want };
}

/** Speed for running up to someone and stopping `stopAt` metres short. */
export function arriveSpeed(dist: number, stopAt: number): number {
  const d = dist - stopAt;
  if (d <= 0) return 0;
  const brake = Math.sqrt(2 * HORSE.stop * 0.8 * d);
  const gait = d > 30 ? HORSE.gallop : d > 12 ? HORSE.canter : d > 4 ? HORSE.trot : HORSE.walk;
  return Math.min(gait, brake);
}

/** Velocity that carries a body along a ballistic arc by `d` in `T` seconds. */
export function arc(dx: number, dy: number, dz: number, T: number, gravity: number): { vx: number; vy: number; vz: number } {
  return { vx: dx / T, vy: dy / T + 0.5 * gravity * T, vz: dz / T };
}

/** Dismount side: the near (left) side by habit, the off side if that is blocked, else behind. */
export function pickSide(leftFree: boolean, rightFree: boolean, backFree: boolean): 1 | -1 | 0 | null {
  if (leftFree) return 1;
  if (rightFree) return -1;
  if (backFree) return 0;
  return null;
}

/**
 * Places to bring the horse in from: rings around the drifter, behind the
 * camera first (out of view), swinging round to the sides.
 */
export function spotsBehind(px: number, pz: number, camYaw: number, radii: readonly number[], swingDeg: readonly number[] = [0, 25, -25, 50, -50, 75, -75, 100, -100]): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  const back = camYaw + Math.PI;
  for (const r of radii) {
    for (const s of swingDeg) {
      const a = back + (s * Math.PI) / 180;
      out.push({ x: px + Math.sin(a) * r, z: pz + Math.cos(a) * r });
    }
  }
  return out;
}

// ------------------------------------------------------------------ hoofbeats
//
// The same clock as the Quadruped's legs (chars/creatures.ts), so every
// hoofbeat lands when a hoof does: a stride of `legLen * lerp(1.5, 3.4, run)`
// metres, four legs offset from a trot (diagonal pairs) melting into a
// gallop, and a hoof touching down as its phase crosses a quarter turn.

/** How far into the run gait the legs are, 0..1 (as the Quadruped reckons it). */
export function quadRun(speed: number, top = HORSE.gallop): number {
  return smooth(top * 0.34, top * 0.8, speed);
}

export function legOffsets(run: number): [number, number, number, number] {
  return [0, lerp(Math.PI, 0.7, run), lerp(Math.PI, Math.PI + 0.3, run), lerp(0, Math.PI + 1.0, run)];
}

/**
 * Advance the leg clock. Returns the new phase and a bit per hoof that hit
 * the ground this step (1 near fore, 2 off fore, 4 near hind, 8 off hind).
 * `seed` is the Quadruped's seed (its phase is offset by seed * 1.7).
 */
export function hoofStep(phase: number, dt: number, speed: number, legLen: number, seed = 1): { phase: number; struck: number } {
  const run = quadRun(speed);
  const stride = legLen * lerp(1.5, 3.4, run);
  const next = phase + (dt * speed * Math.PI * 2) / Math.max(0.3, stride);
  if (speed < 0.05) return { phase: next, struck: 0 };
  const offs = legOffsets(run);
  const TAU = Math.PI * 2;
  let struck = 0;
  for (let i = 0; i < 4; i++) {
    const a0 = phase + seed * 1.7 + offs[i]! - Math.PI / 2;
    const a1 = next + seed * 1.7 + offs[i]! - Math.PI / 2;
    if (Math.floor(a0 / TAU) !== Math.floor(a1 / TAU)) struck |= 1 << i;
  }
  return { phase: next, struck };
}

/** The rider's rise out of the saddle (m): posting the trot, standing in the stirrups at a gallop. */
export function riderPost(speed: number, phase: number): number {
  const trot = smooth(2.6, 4.4, speed) * (1 - smooth(6, 8.5, speed));
  const gallop = smooth(9, 12.5, speed);
  return trot * 0.055 * Math.max(0, Math.sin(phase)) + gallop * 0.045;
}
