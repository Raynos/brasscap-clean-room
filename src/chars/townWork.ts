import { Euler, Group, Object3D, Quaternion, Vector3 } from 'three';
import type { Humanoid } from './humanoid';
import { B, HUMAN } from './skeleton';
import type { WorkSpot as TownSpot } from '../world/places/spots';
import { solveLimb } from './rig';
import { Steed, STEEDS } from './steed';
import { workTools, type Job, type Task } from './workTools';
import { handStroke, tempo } from './handWork';

/** The studio can also supply an anonymous mark. */
export type WorkSpot = Omit<TownSpot, 'id'> & { id?: string };

const surfaces: Partial<Record<Task,number>> = {
  wipe: 1.02, smoke: 1.07, hammer: 1.038, saw: 1.02, pump: 1.235, cards: .98,
};
export function needsSurface(job: Job): boolean { return job in surfaces; }

const occupations: Record<string, Job> = {
  'keeping an eye on the street': 'smoke', 'pinning up a notice': 'paper',
  'at his bench': 'hammer', 'drawing water at the well': 'pump',
  'squinting down a barrel': 'saw', 'watching the depot': 'cards',
  'calling folk in': 'wipe', 'beating a rug on the rail': 'sweep', 'looking for the stage': 'cards',
  'minding the counter': 'paper', 'stacking crates': 'crate', 'counting wagons': 'sweep',
  'waiting on a reply': 'paper', 'watching the stage road': 'sweep',
  'shoeing a horse': 'horse', 'checking the tack': 'saw', 'taking the air': 'smoke',
};
export const workLabel: Record<Task,string> = {
  write:'writing in a ledger', count:'counting coins', pour:'pouring coffee',
  tack:'mending tack', rope:'coiling a lariat',
  whittle:'whittling a peg', rivet:'hammering a shoe', file:'filing an edge',
  sweep:'sweeping the boards', crate:'carrying a crate', wipe:'wiping the bar',
  smoke:'taking a smoke', paper:'reading the paper', hammer:'hammering a nail',
  saw:'sawing a board', pump:'pumping water', cards:'dealing cards', horse:'brushing a horse',
};
export function occupation(label: string): Job | null {
  return occupations[label] ?? null;
}

const rightPole = new Vector3(-.65,-1,-.65), leftPole = new Vector3(.65,-1,-.65);
const wrist = new Vector3(), offset = new Vector3();
const q = new Quaternion(), rootQ = new Quaternion(), angles = new Euler();
const smooth = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x);

// The mare faces across the worker. Skin each contact point in the same
// two bone frames as her barrel, then map it back to the worker's axes.
const ribs = new Vector3(), loin = new Vector3();
function onFlank(horse: Steed, grip: Vector3, bristles: number) {
  const { bones, rest, index } = horse.rig;
  const body = index.body, chest = index.chest;
  const x = horse.root.position.z - grip.z - bristles;
  const w = smooth((grip.x + .2) / .62);
  loin.set(x, grip.y, grip.x).sub(rest[body]);
  ribs.copy(loin).sub(rest[chest]).applyMatrix4(bones[chest].matrix);
  loin.lerp(ribs, w).applyMatrix4(bones[body].matrix);
  grip.set(loin.z, loin.y, horse.root.position.z - loin.x - bristles);
}

/** A tool drives both hands, never the reverse. Grip points are in body space.
 * Only the mare needs her own transform when the worker walks away. */
export class TownWork {
  readonly group = new Group();
  readonly station = new Group();
  private draw = 0;
  readonly tool: Object3D;
  readonly extra: Object3D;
  readonly left = new Vector3();
  readonly right = new Vector3();
  readonly horse?: Steed;
  phase = 0;
  private pitch = -1.28;
  private yaw = 0;
  private roll = 0;
  private wait: number;
  private pause = -1;
  private duration = 0;
  private nearby = false;
  private turn = 0;
  private rhythm: number;
  private pace = 1;
  private streetLook = -1;
  private nextLook = 0;
  constructor(readonly job: Task, private h: Humanoid, seed = 0) {
    this.rhythm = (Math.abs(seed) * .618034) % 1;
    this.wait = 7 + 9 * this.rhythm;
    const [tool, extra] = workTools(job);
    this.tool = tool;
    this.extra = extra;
    this.group.name = 'work-' + job;
    this.group.add(tool, extra);

    if (job === 'horse') {
      const horse = this.horse = new Steed(STEEDS.horse_wild, 18);
      horse.root.position.set(0,0,.8125);
      horse.root.rotation.y = Math.PI / 2;
      this.station.add(horse.root);
    }
    if (this.station.children.length) this.group.add(this.station);
    h.root.add(this.group);
  }

  /** Start once per worker, not again after conversation. */
  startRound() {
    this.phase = this.rhythm;
    this.streetLook = this.rhythm * 6;
    this.nextLook = 6 + 4 * this.rhythm;
    this.pace = .84 + .32 * ((this.rhythm * 7.13) % 1);
  }

  /** Freeze the station in world space on arrival. Keep it under this actor
   * for culling and cleanup while the worker goes on to their next stop. */
  pin() {
    if (this.station.parent !== this.group) return;
    this.h.root.add(this.station);
    this.h.root.updateWorldMatrix(true, false);
    this.station.matrixWorld.copy(this.h.root.matrixWorld);
    this.station.matrixWorldAutoUpdate = false;
  }

  private spot_: WorkSpot | null = null;
  seat: { y: number; z: number } | null = null;
  get spot() { return this.spot_; }
  set spot(mark: WorkSpot | null) {
    this.spot_ = mark;
    this.seat = this.job === 'cards' && mark && mark.surfaceHeight < .88 ? { y:.4725, z:0 } :
      this.job === 'paper' && mark?.surfaceHeight ? { y:mark.surfaceHeight, z:-.56 } : null;
  }

  // Finish the stroke first. Spend .24 s slowing into the rest key and
  // the same coming out, each covering .12 s of the ordinary stroke.
  private advance(dt: number, rate: number, moving: number, visitor?: Vector3): number {
    this.wait -= dt;
    if (visitor && this.spot && (this.job === 'cards' || this.job === 'paper' || this.job === 'wipe')) {
      const d2 = this.h.root.position.distanceToSquared(visitor);
      if (d2 > 49) this.nearby = false;
      else if (!this.nearby && d2 < 5.8 ** 2) {
        this.nearby = true;
        // A new arrival can bring the next glance forward, once per visit.
        if (this.pause < 0 && (!this.duration || this.wait < 12)) this.wait = 0;
      }
    }
    if (this.pause < 0) {
      const start = (1 - this.phase) / rate - .12;
      if (this.wait > 0 || moving > .05 || start < 0 || start > dt) {
        this.phase = (this.phase + dt * rate) % 1;
        return 0;
      }
      this.pause = -start;
      this.rhythm = (this.rhythm + .618034) % 1;
      this.duration = 1.76 + .62 * this.rhythm;
      this.wait = 16 + 10 * this.rhythm;
      this.turn = this.rhythm < .5 ? -.83 : .83;
      // Pick a point once. Following the camera every tick twists the
      // neck when someone slips behind the chair.
      if (this.nearby && visitor && this.spot) {
        const p = this.h.root.position;
        const a = Math.atan2(visitor.x - p.x, visitor.z - p.z) - this.spot.facing;
        this.turn = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a))));
      }
    }
    const t = this.pause += dt;
    const left = this.duration - t;
    if (left <= 0) {
      this.phase = ((.12 - left) * rate) % 1;
      this.pause = -1;
      return 0;
    }
    this.phase = t < .24 ? 1 - rate * (.24 - t) ** 2 / .48 :
      left < .24 ? rate * (.24 - left) ** 2 / .48 : 0;
    return smooth((t - .12) / .52) * smooth((left - .13) / .54);
  }

  // Once at the end of the body layers, before planting the legs.
  pose(dt: number, moving: number, visitor?: Vector3) {
    const { job, left, right, tool, extra } = this;
    const { rot, off } = this.h.rig;
    const rate = Object.hasOwn(tempo,job) ? tempo[job as keyof typeof tempo] :
      job === 'hammer' ? 1.2 : job === 'smoke' ? .21 : job === 'paper' ? .26 : .64;
    const rest = this.advance(dt, rate * this.pace, moving, visitor);
    const u = this.phase;
    const look = rest ? smooth((this.pause - .12) / .33) * smooth((this.duration - this.pause - .13) / .39) : 0;
    const flick = rest ? Math.sin(Math.PI * smooth((this.pause - .64) / .37)) : 0;
    let turn = this.turn, tilt = 0;
    const wave = Math.sin(u * Math.PI * 2), beat = .5 - .5 * Math.cos(u * Math.PI * 2);
    // Shift the pelvis over the bearing boot. Its side rises and the free knee
    // softens. The arm stroke comes from a hinge at the hip, not a squat.
    let bend = .19, lower = .006, shift = .058 + .014 * wave, twist = .08 * wave, gaze = .29;
    // Keep the two elbows on their own side, away from the handle.
    this.pitch = -1.28;
    this.yaw = .08;
    this.roll = 0;
    switch(job) {
      case 'sweep': {
        // Draw the broom in and rest both hands on the shaft.
        const x = .32 * wave - .18 * rest;
        tool.position.set(x,0,.745 - .07 * beat);

        // The upper grip leads. The broom pivots about its straw foot.
        tool.position.z -= .21 * rest;
        tool.rotation.set(.16 * rest, 0, x * .62);
        right.set(0,1.021,-.278).applyQuaternion(tool.quaternion).add(tool.position);
        left.set(0,1.29,-.365).applyQuaternion(tool.quaternion).add(tool.position);
        shift = .061 + .034 * wave; twist = .26 * wave; bend = .26 + .08 * beat - .22 * rest; gaze -= .34 * look;
        break;
      }
      case 'crate':
        // Retain the walking hips under the load during the delivery.
        tool.position.set(.03 * wave + off[0] * moving,1.074 + .026 * beat + (off[1] + .03) * moving,.373);
        // Hoist the near end and settle it against the ribs.
        tool.position.y += .093 * rest + .033 * flick;
        tool.position.z -= .041 * rest;
        tool.rotation.z = .047 * wave - .15 * rest;
        turn = -.47;
        left.set(.288,0,0).applyQuaternion(tool.quaternion).add(tool.position);
        right.set(-.288,0,0).applyQuaternion(tool.quaternion).add(tool.position);
        lower = .012 - .005 * beat; bend = -.058 - .07 * rest; gaze = .18 - .25 * look; twist *= .4;
        this.roll = 1.15;
        break;
      case 'wipe':
        tool.position.set(-.132 + .206 * wave,1.02,.423 + .085 * beat);
        // A last short polish, palm left flat while greeting a customer.
        tool.position.x += .11 * rest;
        tool.rotation.y = -.41 * wave + .79 * rest;
        right.copy(tool.position).y += .059;
        left.set(.336,1.056,.36);
        bend = .36 + .115 * beat - .135 * rest; gaze -= .43 * look; shift = .068 + .027 * wave; twist = .17 + .15 * wave;
        this.pitch = -.93;
        break;
      case 'smoke': {
        // Elbow above the rail, left palm on it. Two beats to lift and a longer exhale.
        const draw = this.draw = smooth((u-.09)/.17) * (1-smooth((u-.44)/.23));
        left.set(.273,1.105,.416);
        // Tap ash over the rail.
        right.set(-.32 - .055*rest,1.108 + .113*rest - .064*flick,.355 + .154*rest);
        turn = -.54;
        tool.position.copy(right);
        tool.rotation.set(-.27 * (1-draw) + .65*rest + .54*flick,-.32,0);

        bend = .231; shift = .074; twist = -.055; gaze = .036 - .144 * draw + .31 * look;
        this.pitch = -1.16 - 1.16 * draw;
        break;
      }
      case 'paper':
        tool.position.set(0,1.317+.026*wave-.135*rest-(this.seat ? 0 : .065*beat),.461-.047*rest);
        tool.rotation.set(.22+.05*wave+.52*rest,.09*wave,.042*wave-.11*rest);
        left.set(.252,-.104,-.061).applyQuaternion(tool.quaternion).add(tool.position);
        right.set(-.252,-.084,-.061).applyQuaternion(tool.quaternion).add(tool.position);
        if (this.seat) {
          const dy = this.seat.y / this.h.root.scale.y + .127 - HUMAN.hipY;
          const dz = this.seat.z / this.h.root.scale.y;
          tool.position.y += dy; left.y += dy; right.y += dy;
          tool.position.z += dz; left.z += dz; right.z += dz;
        }
        bend = .08 - .109*rest; gaze = .31 + .14 * beat - .44*look; twist = 0; this.roll = .71;
        break;
      case 'hammer': {
        // Flat face of the head is at 1.038 on impact, on top of the nail.
        const lift = smooth(u/.57) * (1-smooth((u-.57)/.135));
        right.set(-.18,1.111+.234*lift,.34-.05*lift);
        tool.position.copy(right);
        tool.rotation.x = -1.07 * lift;
        left.set(.228,1.048,.48);
        bend = .36-.204*lift; lower = .014-.011*lift; twist = .116-.19*lift;
        // Sight down the nail with the face of the hammer still on it.
        turn = -.45; tilt = .27; bend += .18*rest; gaze += .06*look;
        this.pitch = -1.18 - lift*.6;
        break;
      }
      case 'saw':
        tool.position.set(-.14,1.078,.307+.167*beat);
        right.copy(tool.position).z -= .045;
        left.set(.21,1.058,.491);
        // Keep the blade in the kerf and lean across to check the cut.
        turn = -.32; tilt = -.29; gaze += .18*look;
        twist = .16 * wave; lower = .021 + .042 * beat; bend = .34+.17*beat+.18*rest; shift = -.067-.065*rest;
        break;
      case 'pump':
        tool.position.set(0,1.235,.67);
        tool.rotation.x = -.53+.97*beat;
        left.set(.109,0,-.39).applyQuaternion(tool.quaternion).add(tool.position);
        right.set(-.109,0,-.39).applyQuaternion(tool.quaternion).add(tool.position);
        bend = .312-.213*beat; lower = .015-.01*beat; gaze = .19 + .37*look;
        // Peer around the pump while the handle is down.
        turn = .46; tilt = .29; shift += .061*rest;
        break;
      case 'cards': {
        const deal = smooth(u/.52) * (1-smooth((u-.61)/.39));
        left.set(.133,1.199,.349);
        left.y += .068 * rest;
        extra.position.copy(left);
        right.set(.058-.306*deal,1.23-.207*deal,.35+.224*deal);
        // Release at the felt. An empty hand comes back to the pack.
        const slide = smooth((u-.52)/.16);
        tool.position.set(.058-.306*deal,1.228-.245*deal,.35+.224*deal);
        if (u > .52) tool.position.set(-.248-.062*slide,.983,.574+.146*slide);
        right.y += .068 * rest;
        tool.position.y += .068 * rest;
        tool.rotation.y = -.45*deal*(1-slide);
        tool.visible = u < .68;
        bend = .18+.36*deal-.194*rest; gaze -= .45*look; shift = -.055-.023*deal; twist = .066+.11*deal;
        this.pitch = -1.06;
        break;
      }
      case 'horse': {
        // A hand-keyed stroke down the flank. The near wall of the barrel
        // is 31 cm out at the ribs, tapering to 28.5 by the withers.
        const stroke = smooth(u/.65) * (1-smooth((u-.65)/.35));
        const horse = this.horse!;
        horse.update(dt);
        horse.rig.root.updateMatrix();
        horse.rig.bones[horse.rig.index.chest].updateMatrix();
        // Round the upper facet before drawing straight down the broad ribs.
        const reach = .457 - .024 * stroke + .027 * (1 - smooth(stroke / .21));
        right.set(-.168+.182*stroke,1.333-.232*stroke,reach);
        // A short rub toward the withers, the brush stays against the hide.
        left.set(.238+.086*rest,1.259+.106*rest-.058*flick,.516);
        turn = .97;
        onFlank(horse, right, .078);
        onFlank(horse, left, 0);
        tool.position.copy(right);
        tool.rotation.z = -.31+.22*stroke;
        bend = .219+.081*stroke; twist = .115; gaze = .09+.157*stroke-.23*look;
        break;
      }
      default:
        handStroke(job, this, u, wave, beat, rest);
        bend = (job==='rivet' ? .24-.16*beat : .18+.055*wave) - .115*rest;
        twist = job==='whittle' ? -.19+.24*beat : .14*wave;
        gaze = .49+.064*wave-.48*look;
        this.pitch = job==='pour' ? -.74 : -1.19;
        this.roll = job==='write' ? .51 : .23;
    }
    const reference = surfaces[job];
    if (reference && this.spot) {
      // Shift the tool and both grip targets together. Convert the fixed
      // furniture height once to actor space, including a scaled worker.
      const dy = this.spot.surfaceHeight / this.h.root.scale.y - reference;
      left.y += dy;
      right.y += dy;
      tool.position.y += dy;
      if (job === 'cards') extra.position.y += dy;
      if (!this.seat) bend -= dy * .94;
      // Hold the board through the upswing at a low bench.
      if (job === 'hammer' || job === 'saw') {
        bend = Math.max(bend, .23 - 2.45 * dy);
        if (job === 'hammer') lower += .31 * Math.max(0, -.09 - dy);
        left.z += .46 * Math.min(dy, 0);
      }
    }
    const carry = job === 'crate' ? moving : 0;
    off[0] += (shift - off[0]) * (1 - carry);
    off[1] += (-lower - off[1]) * (1 - carry);
    off[2] += (.026 - off[2]) * (1 - carry);
    rot[B.hips*3] = bend*.32;
    rot[B.hips*3+1] = -.28*twist;
    rot[B.hips*3+2] = Math.sign(shift) * .102 * (1 - carry);
    if (this.seat) {
      rot[B.hips*3] = rot[B.hips*3+1] = rot[B.hips*3+2] = 0;
    }
    rot[B.spine*3] = bend * (this.seat ? .77 : .45);
    rot[B.spine*3+2] = -.92*shift;
    rot[B.chest*3] = bend*.23;
    rot[B.chest*3+1] = twist;
    rot[B.chest*3+2] = -.51*shift;
    rot[B.neck*3+1] = .34*twist;
    rot[B.head*3+1] = job==='paper' ? -.14*wave : twist*.21;
    rot[B.head*3] = gaze - bend*.47;
    if (look) {
      rot[B.chest*3+1] += .16 * turn * rest;
      rot[B.neck*3+1] += .32 * turn * look;
      rot[B.head*3+1] += .52 * turn * look;
      rot[B.head*3+2] += tilt * look;
    }
    if(this.streetLook >= 0){
      // Separate from the longer break. Finish the stroke while looking
      // up for two seconds, lifting the brim clear of the eyes.
      this.streetLook += dt;
      if(this.streetLook >= this.nextLook){
        this.streetLook -= this.nextLook;
        this.nextLook = 6 + ((this.nextLook-6 + 2.472136) % 4);
      }
      const up = smooth(this.streetLook/.3) * smooth((2.6-this.streetLook)/.3);
      const near = visitor && visitor.distanceToSquared(this.h.root.position) < 64;
      const face = near ? 0 : this.nextLook < 8 ? -.49 : .49;
      rot[B.head*3] += (-.21-bend-rot[B.head*3])*up;
      rot[B.head*3+1] += (face-rot[B.head*3+1])*up;
      rot[B.neck*3+1] *= 1-up;
    }
  }

  solve() {
    const { root, rig } = this.h;
    rig.bones[B.chest].updateWorldMatrix(true,false);
    root.getWorldQuaternion(rootQ);
    if (this.draw > 0) {
      // At full draw the cigar follows the lips even during a glance.
      const lips = rig.bones[B.head].localToWorld(wrist.set(0,.045,.11));
      root.worldToLocal(lips).add(offset.set(0,0,.061).applyQuaternion(this.tool.quaternion));
      this.right.lerp(lips, this.draw);
      this.tool.position.copy(this.right);
    }
    this.hand(false, this.right);
    this.hand(true, this.left);
  }

  private hand(left: boolean, grip: Vector3) {
    const h = this.h, b = h.rig.bones, arm = left ? B.armL : B.armR;
    const socket = left ? h.sockets.handL : h.sockets.handR;
    const sign = left ? -1 : 1;
    const pitch = left && this.job==='smoke' ? -1.07 : this.pitch;
    q.setFromEuler(angles.set(pitch,sign*this.yaw,sign*this.roll,'YXZ'));
    offset.copy(socket.position).applyQuaternion(q);
    wrist.copy(grip).sub(offset).applyMatrix4(h.root.matrixWorld);
    q.premultiply(rootQ);
    solveLimb(b[B.chest], b[arm], b[arm+1], b[arm+2], wrist, left?leftPole:rightPole, q, 1);
  }
}
