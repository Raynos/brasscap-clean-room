// The stuck watch (docs/SAVES.md): fed one sample of the drifter a frame, it
// says when he is stuck and how. Pure, so every case has a test.
//
//   nan     a position or velocity that is not a number          -> the post
//   bounds  out of the baked world                                -> last safe spot, else the post
//   fallen  under the floor of the world (through the rock)       -> last safe spot, else the post
//   buried  the body in a solid (rock or prop) for half a second  -> nearest open ground
//   wedged  pushing the stick, unsupported and not moving, 0.6 s  -> nearest open ground
//   crease  unsupported and not moving at all, 1 s (a V-notch
//           between two faces too steep to stand on, a gap
//           between props: hanging where he should be falling)    -> nearest open ground
//
// Unsupported: not standing on walkable ground (grounded by the controller
// and walkable ground under him). Someone pushing into a wall on the street
// is supported, and never stuck. In the air he moves (a jump, a fall): a
// drifter in the air who does not move is held by something.
import { OPEN } from '../physics/open-ground';

export type StuckKind = 'nan' | 'bounds' | 'fallen' | 'buried' | 'wedged' | 'crease' | 'trapped';

export interface StuckSample {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Dead or carried by something (a horse, a ladder, a leap): nothing but nan is judged. */
  owned: boolean;
  /** The controller says he is on the ground... */
  grounded: boolean;
  /** ...and there is walkable ground (or a car's floor) under him. */
  footing: boolean;
  /** How hard the stick is pushed, 0..1. */
  push: number;
  /** The body is in a solid (open-ground.ts `buried`). */
  buried: boolean;
}

export const STUCK = {
  buriedFor: 0.5,
  wedgedFor: 0.6,
  creaseFor: 1,
  /** Moving less than this (m, across) from where it started counts as not moving... */
  still: 0.35,
  /** ...and less than this up or down: held in a V-notch he bobs half a metre; a jump rises 1.5 m. */
  stillY: 0.8,
  /** Pushing at least this hard. */
  push: 0.3,
  /** The baked world starts at y 0; the river bed is the lowest ground (~4 m). */
  killY: -4,
} as const;

export class StuckWatch {
  private buriedT = 0;
  private stillT = 0;
  private pushT = 0;
  private ax = NaN;
  private ay = NaN;
  private az = NaN;

  reset(): void {
    this.buriedT = this.stillT = this.pushT = 0;
    this.ax = this.ay = this.az = NaN;
  }

  feed(s: StuckSample, dt: number): StuckKind | null {
    if (![s.x, s.y, s.z, s.vx, s.vy, s.vz].every(Number.isFinite)) {
      this.reset();
      return 'nan';
    }
    if (s.owned) {
      this.reset();
      return null;
    }
    if (s.x < OPEN.min || s.x > OPEN.max || s.z < OPEN.min || s.z > OPEN.max || s.y > OPEN.maxY) return this.found('bounds');
    if (s.y < STUCK.killY) return this.found('fallen');

    this.buriedT = s.buried ? this.buriedT + dt : 0;
    if (this.buriedT >= STUCK.buriedFor) return this.found('buried');

    const across = Math.hypot(s.x - this.ax, s.z - this.az);
    const upDown = Math.abs(s.y - this.ay);
    if ((s.grounded && s.footing) || !(across <= STUCK.still) || !(upDown <= STUCK.stillY)) {
      this.ax = s.x;
      this.ay = s.y;
      this.az = s.z;
      this.stillT = this.pushT = 0;
      return null;
    }
    this.stillT += dt;
    this.pushT = s.push >= STUCK.push ? this.pushT + dt : 0;
    if (this.pushT >= STUCK.wedgedFor) return this.found('wedged');
    if (this.stillT >= STUCK.creaseFor) return this.found('crease');
    return null;
  }

  private found(k: StuckKind): StuckKind {
    this.reset();
    return k;
  }
}

/**
 * In the saddle. The mare turns off walls and refuses edges by herself, so there is no one frame that says
 * "stuck": pushed this long without getting `region` metres from where it began, it is asked whether there is a
 * way on from here at all (way-on.ts). Against a wall there is, and she is left alone; in a pocket there is none.
 */
export const RIDER = { hold: 2.5, region: 1.5, push: 0.3, again: 4 } as const;
export class RiderWatch {
  private x = NaN;
  private z = NaN;
  private held = 0;

  reset(): void {
    this.x = this.z = NaN;
    this.held = 0;
  }

  /** Time to ask? Asked again every `again` seconds of pushing while she stays. */
  feed(x: number, z: number, push: number, dt: number): boolean {
    if (!(Math.hypot(x - this.x, z - this.z) <= RIDER.region)) {
      this.x = x;
      this.z = z;
      this.held = 0;
      return false;
    }
    if (push >= RIDER.push) this.held += dt;
    if (this.held < RIDER.hold) return false;
    this.held = RIDER.hold - RIDER.again;
    return true;
  }
}

/** Two presses of Unstuck this close together (seconds): the second goes to the post. */
export const UNSTUCK_AGAIN = 10;
