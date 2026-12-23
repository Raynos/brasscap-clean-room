// Where a walking body's feet are. The stride is matched to the distance
// covered: a foot that is down stays where it is on the ground while the body
// passes over it, and the other is carried to where the next one must land.
// Pure arithmetic in the body's own frame (x to its left, z ahead, metres at
// its own scale), no three.js: humanAnim.ts turns the result into leg angles.
//
// The cadence is the clock (HumanAnim.phase, cycles per second from the
// speed); the left foot strikes when the phase passes 0.25, the right at
// 0.75. How long a foot stays down (the duty) follows from how far a leg can
// reach: at a walk the feet overlap on the ground, at a run there is a
// flight between them.

export interface Foot {
  /** Where the foot is flat on the ground, body frame, metres (the point under the ankle). */
  x: number;
  z: number;
  /** Lift off the ground, metres. */
  y: number;
  /** Toe down (+) or up (-), radians: the roll from heel to toe. */
  pitch: number;
  /** Toe direction relative to the body. Locked in the world during stance. */
  yaw: number;
  down: boolean;
  /** Swing, 0 at lift-off to 1 at the strike. */
  s: number;
  /** Where it left the ground, and its pitch then. */
  lx: number;
  lz: number;
  lp: number;
  /** Its own phase last update, 0 at its strike. */
  u: number;
}

const foot = (x: number): Foot => ({ x, z: 0, y: 0, pitch: 0, yaw: Math.sign(x) * 0.13, down: true, s: 0, lx: x, lz: 0, lp: 0, u: 0 });
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Cycles per second at a speed (m/s); `sprint` 0..1. */
export function cadence(speed: number, sprint: number): number {
  return 0.86 + 0.13 * Math.min(speed, 7.5) + sprint * 0.12;
}

/** Half the width between the feet's marks when standing, metres. */
const STAND = 0.125;
/** A standing foot further than this from its mark steps back onto it, metres. */
const OFF = 0.09;
/** Seconds a settling step takes, and the one that catches the weight at a stop. */
const SETTLE = 0.25;
const CATCH = 0.14;
/** A foot coming down is where it will stay from this height on, metres: it is set down, it does not skate in. */
const SET = 0.03;
/** A foot this far behind its hip has to come up whatever the clock says, metres. */
const REAR = 0.54;

export const WALKS = {
  regular: { tempo: 1, width: .085, lift: .079, slouch: 0, swing: 1, weight: .035 },
  old: { tempo: 1.16, width: .109, lift: .047, slouch: .16, swing: .53, weight: .044 },
  heavy: { tempo: .94, width: .139, lift: .071, slouch: .055, swing: .72, weight: .065 },
  brisk: { tempo: 1.11, width: .067, lift: .105, slouch: -.02, swing: 1.22, weight: .027 },
  tired: { tempo: .9, width: .094, lift: .052, slouch: .115, swing: .42, weight: .051 },
};
export type Walk = keyof typeof WALKS;

export class Stride {
  readonly feet: [Foot, Foot] = [foot(STAND), foot(-STAND)];
  /** A foot struck the ground this update: 1 left, 2 right. */
  stepped: 0 | 1 | 2 = 0;
  /** A foot is in the air or off its mark: the body has not come to rest. */
  unsettled = false;
  /** Fraction of the cycle a foot is down. */
  duty = 0.6;
  /** On the ground: a body in the air slows without stopping. */
  grounded = true;
  private lastSpeed = 0;
  private brace = -1;
  private hold = 0;
  private landing = false;
  /** How high each foot was when its swing began (a foot caught in the air by a stop starts from there). */
  private from = [0, 0];
  /** Coming down on a place that will not change any more. */
  private set = [false, false];
  /** How far ahead a foot strikes: it lets go of a run slowly, so that the foot in the air at a stop still lands ahead. */
  private ahead = 0;

  /** First contact after a running drop. The trailing leg comes through
   * from its airborne pose instead of starting another full swing. */
  land(heading:number) {
    const [left,right] = this.feet;
    const x=Math.sin(heading), z=Math.cos(heading);
    this.capture(0,.102+.24*x,.24*z);
    left.pitch=-.11; left.yaw=.07; left.u=0;
    this.capture(1,-.095-.26*x,-.26*z);
    right.down=false; right.s=.19; right.u=.5;
    right.lx=right.x; right.lz=right.z; right.y=.145;
    right.lp=right.pitch=.46; right.yaw=-.07;
    this.landing=true;
    this.from[1]=0;
    this.set[1]=false;
    this.stepped=0;
  }

  constructor(private rest = 0) {
    this.feet[0].z = rest;
    this.feet[1].z = 0 - rest;
  }

  /** The ground goes by under the body, and a foot that is on it, or as good as, goes with it. */
  private ground(f: Foot, cy: number, sy: number, gx: number, gz: number): void {
    const x = f.x;
    const z = f.z;
    f.x = x * cy + z * sy - gx;
    f.z = -x * sy + z * cy - gz;
  }

  /** Put a foot where the pose already has it (while the legs are not planted). */
  capture(i: 0 | 1, x: number, z: number): void {
    const f = this.feet[i];
    f.x = x;
    f.z = z;
    f.y = 0;
    f.pitch = 0;
    f.down = true;
    f.s = 0;
  }

  /**
   * @param phase     the cadence clock, 0..1
   * @param speed     m/s over the ground
   * @param moveAngle direction of travel against the facing, radians (0 ahead, positive to the left)
   * @param dyaw      how far the body turned this update, radians
   * @param turn      how far the hips are turned into the travel, radians
   * @param run       0 walk .. 1 run
   * @param lead      standing: metres ahead of its mark the left foot belongs (a body that leans into a
   *                  blow steps into it)
   */
  update(dt: number, phase: number, speed: number, moveAngle: number, dyaw: number, turn: number, run: number, sprint: number, lead = 0, style = WALKS.regular, skirt = false): void {
    const feet = this.feet;
    const moving = speed > 0.25;
    if (!moving) this.landing=false;
    if (!moving && this.lastSpeed > .8) {
      // Finish the leading swing ahead of the hips. Bring the trailing foot
      // under the body, then collect the bracing foot once the weight is off it.
      this.brace = feet[0].z > feet[1].z ? 0 : 1;
      if (feet[this.brace].down && !feet[1 - this.brace].down) this.brace = 1 - this.brace;
      this.hold = .42;
    }
    if (!moving && this.lastSpeed > .25) {
      // The clock has stopped with a foot in the air. From where it is it goes to where it has to stand; one that
      // is as good as down is let down there.
      for (let i = 0; i < 2; i++) {
        const f = feet[i]!;
        if (f.down) continue;
        this.set[i] ||= f.s > .6 && f.y < .05;
        this.from[i] = f.y;
        f.lx = f.x;
        f.lz = f.z;
        f.lp = f.pitch;
        f.s = 0;
      }
    }
    const slowing = this.grounded && speed < this.lastSpeed - 8 * dt;
    this.lastSpeed = speed;
    this.hold = moving ? 0 : Math.max(0, this.hold - dt);
    const dx = Math.sin(moveAngle);
    const dz = Math.cos(moveAngle);
    const hz = cadence(speed, sprint) * (1 + (style.tempo - 1) * (1 - run));
    // the ground a planted foot can cover under the hip
    // (less at a run: the hips ride lower through the stance and the leg behind has to stay on the ground it has)
    const reach = 0.86 - 0.07 * run;
    const duty = moving ? Math.min(0.62, Math.max(0.2, (reach * hz) / speed)) : 0.6;
    this.duty = duty;
    const S = moving ? (speed * duty) / hz : 0;
    // a walker's heel lands well ahead of the hip, a runner's foot nearly under it
    const strike = (skirt ? .16 : .38 - .165 * run) * S;
    const front = this.ahead = moving ? (slowing ? Math.max(strike, this.ahead * Math.exp(-dt * 3)) : strike) : 0;
    const w = moving ? style.width * (1 - run) + .055 * run : STAND;
    const ch = Math.cos(turn);
    const sh = Math.sin(turn);
    // which way the foot rolls: heel to toe going ahead, toe to heel backing
    const roll = moving ? Math.cos(moveAngle - turn) : 1;
    const toeUp = -0.3 * roll * (1 - 0.6 * run);
    const heelUp = (0.55 + 0.35 * run) * roll;
    // a planted foot stays in the world while the body turns over it (a snap of the facing is not a turn)
    const ry = Math.abs(dyaw) < 0.5 ? -dyaw : 0;
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const T = moving ? (1 - duty) / hz : 0;
    this.stepped = 0;
    let unsettled = false;
    for (let i = 0; i < 2; i++) {
      const f = feet[i]!;
      const o = feet[1 - i]!;
      const side = i === 0 ? 1 : -1;
      const u = (phase - (i === 0 ? 0.25 : 0.75) + 1) % 1;
      const wrapped = u < f.u;
      // its mark under the hip, and where it must strike
      const nx = side * w * ch;
      const bracing = this.hold > 0 && i === this.brace;
      const nz = -side * w * sh + (bracing ? (skirt ? .16 : .31) : moving ? 0 : side * this.rest + (i === 0 ? lead : 0));
      const tx = nx + dx * front;
      const tz = nz + dz * front;
      const yaw = turn + side * (moving ? .07 : .13);
      f.yaw += ry;
      if (f.down) {
        // Travel is expressed in the NEW facing. Rotate the planted mark first.
        this.ground(f, cy, sy, dx * speed * dt, dz * speed * dt);
        const along = (f.x - nx) * dx + (f.z - nz) * dz;
        let lift: boolean;
        // (from a standstill the two do not leave together: one waits for the other to be well through)
        if (i===0 && this.landing) {
          lift=along<-.49 || u>.48;
          if(lift)this.landing=false;
        } else if (moving) lift = (u >= duty && !wrapped && (o.down || o.s > 0.45 || along < -0.5)) || along < -REAR;
        else {
          const far = Math.hypot(f.x - nx, f.z - nz);
          // (the one further from its mark goes first; the other's mark is this one's mirrored)
          lift = far > OFF && o.down && far >= Math.hypot(o.x + nx, o.z - side * w * sh + side * this.rest - (i === 1 ? lead : 0));
          if (Math.abs(f.yaw - yaw) > .55 && o.down) lift = true;
          if (this.hold > 0 && o.down) lift = bracing ? f.z < .15 : o.z >= .15 && far > .035;
          if (lift || far > OFF) unsettled = true;
        }
        if (moving) {
          // heel first, flat under the hip, then up onto the toe as it falls behind
          const up = front > 0.02 ? sat((along - front * 0.45) / (front * 0.55)) : 0;
          const off = sat((-along - 0.1) / 0.36);
          f.pitch = toeUp * up + heelUp * off * off * (3 - 2 * off);
        } else f.pitch *= Math.exp(-dt * 14);
        f.y = 0;
        if (lift) {
          f.down = false;
          f.s = 0;
          f.lx = f.x;
          f.lz = f.z;
          f.lp = f.pitch;
          this.from[i] = 0;
          this.set[i] = false;
        }
      } else {
        unsettled = true;
        // (caught by a stop in its last centimetres it does not jump on to its mark)
        if ((slowing || !moving) && f.s > .6 && f.y < SET) this.set[i] = true;
        if (moving) f.s = wrapped ? 1 : f.s + (1 - f.s) * sat((u - f.u) / Math.max(1e-4, 1 - f.u));
        else f.s += dt / (bracing ? CATCH : this.set[i] ? .07 : SETTLE);
        if (f.s >= 1) {
          f.down = true;
          f.s = 0;
          if (this.set[i]) this.ground(f, cy, sy, dx * speed * dt, dz * speed * dt);
          else {
            f.x = tx;
            f.z = tz;
          }
          this.set[i] = false;
          this.from[i] = 0;
          f.y = 0;
          f.pitch = moving ? toeUp : 0;
          f.yaw = yaw;
          this.stepped = i === 0 ? 1 : 2;
        } else {
          const s = f.s;
          // (standing, it comes up before it goes and is there before it goes down)
          const q = moving ? s : sat((s - .08) / .66);
          const h = q * q * (3 - 2 * q);
          // it leaves the ground still going back with it and lands already coming back to meet it,
          // so neither end of the swing is a jerk
          const m = speed * T * (0.35 * s * (1 - s) * (1 - s) + 0.55 * s * s * (s - 1));
          if (this.set[i]) this.ground(f, cy, sy, dx * speed * dt, dz * speed * dt);
          else {
            f.x = f.lx + (tx - f.lx) * h - dx * m;
            f.z = f.lz + (tz - f.lz) * h - dz * m;
          }
          f.yaw += (yaw - f.yaw) * Math.min(1, dt * (9 + 12 * s));
          // In a closed skirt the boot skims the ground under the hem.
          const H = !moving ? .05 : skirt ? .096 : style.lift * (1-run) + .3*run + .1*sprint;
          const high = this.from[i]!;
          f.y = H * (1 - sat(high / .08)) * Math.sin(Math.PI * Math.pow(s, 0.8)) + high * (1 - s * s * (3 - 2 * s));
          if (s > .6 && f.y < SET && (slowing || !moving)) this.set[i] = true;
          // a runner's heel flicks up behind before the knee comes through
          f.pitch = f.lp + ((moving ? toeUp : 0) - f.lp) * h + 0.5 * run * Math.sin(Math.PI * s) * (1 - s) * roll;
        }
      }
      f.u = u;
    }
    this.unsettled = unsettled;
  }
}
