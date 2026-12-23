import { MathUtils, Object3D, Quaternion, Vector3 } from 'three';
import type { VehicleKind } from '../world/props/rolling';
import type { Humanoid } from './humanoid';
import { ease } from './loading';
import { solveLimb } from './rig';
import { shaftGrip } from './shaft';
import { holdPoint } from './sitting';
import { B } from './skeleton';

// Top bar and pitch in car space, from rolling-coach.ts and rolling.ts.
// The opposite end is a half-turn about the car's centre.
const ladders = {
  coach:   {x:1.018, z:5.245, y:3.73, push:4*.33, lip:.022},
  boxcar:  {x:.97,   z:5.06,  y:3.72, push:3*.36, lip:.02},
  caboose: {x:.95,   z:3.30,  y:3.17, push:3*.36, lip:.02},
};
const handle = new Object3D(), marker = new Object3D();
shaftGrip(marker, 'L');
const palm = { point:new Vector3(), wrist:false, grip:{ handle, marker, roll:0 } };
const here = new Vector3(), target = new Vector3(), offset = new Vector3(), pole = new Vector3();
const facing = new Quaternion(), turn = new Quaternion(), up = new Vector3(0,1,0);
const tangent = new Quaternion().setFromAxisAngle(new Vector3(0,0,1), Math.PI/2);

export function trainClimb(car: Object3D, kind: VehicleKind, end: number, duration: number) {
  if (kind !== 'coach' && kind !== 'boxcar' && kind !== 'caboose') return;
  return new TrainClimb(car, ladders[kind], end < 0 ? -1 : 1, duration);
}

/** The committed jump up a boxcar end. Stay on the outside until the
 * boots clear the roof, including on bends. The deck point may be scratch. */
export function boxcarRise(car: Object3D, feet: Vector3, deck: Vector3, duration: number) {
  const start = car.worldToLocal(feet.clone()), end = deck.clone(), next = new Vector3();
  const s = Math.sign(end.z), bar = ladders.boxcar;
  if (s*start.z < bar.z-.11) return; // boarding through a side, not an end
  const lined = ease((.56-Math.abs(start.x-s*bar.x))/.34);
  const stand = bar.z + .68 - .18*lined;
  const approach = Math.max(.10,Math.abs(start.z-s*stand)/9);
  let age = 0;
  return (dt: number) => {
    age += dt;
    // Close the coupling gap without crossing the wall. A wider approach
    // stays back to make room for the free knee instead of snapping sideways.
    const z = MathUtils.lerp(start.z,s*stand,ease(age/approach));
    const u = MathUtils.clamp((age/duration-.40)/.60,0,1);
    return car.localToWorld(next.set(start.x,0,z).lerp(end,u*u*(2-u)));
  };
}

/** One pull and two steps on a moving ladder. Only the skeleton turns.
 * Height, not elapsed time, puts the weight on the bars as they pass. */
export class TrainClimb {
  private age = 0;
  private closed = false;
  pulled = false;
  constructor(private car: Object3D, private bar: typeof ladders.coach, private sign: number, private duration: number) {}

  pose(h: Humanoid, dt: number, interrupted: boolean): boolean {
    const {car, bar, sign:s} = this;
    this.age += dt;
    const hand = h.sockets.handL.userData;
    if (this.closed && hand.gripCurl === .48) delete hand.gripCurl;
    this.closed = false;
    if (interrupted || this.age >= this.duration) return false;
    car.worldToLocal(h.root.getWorldPosition(here));
    const y = bar.y - here.y, ahead = s*here.z-bar.z;
    // Remember a real pull until the apex so the generic leap can't reach up again.
    if (y < -.16 || ahead < -.08) return this.pulled;
    // A long hop from the next car can sail right past the ladder.
    const near = ease((.80-Math.abs(s*here.x-bar.x))/.34) * ease((.87-ahead)/.28)
      * ease((ahead+.08)/.17) * ease(this.age/.055) * ease((y+.16)/.37);
    if (!near) return true;
    const b = h.rig.bones, hips = b[B.hips];
    car.getWorldQuaternion(facing);
    if (s > 0) facing.multiply(turn.setFromAxisAngle(up, Math.PI));
    pole.set(0,0,1).applyQuaternion(facing).applyQuaternion(h.root.getWorldQuaternion(turn).invert());
    const yaw = MathUtils.clamp(Math.atan2(pole.x,pole.z),-1.15,1.15);
    hips.quaternion.premultiply(turn.setFromAxisAngle(up, near*yaw));
    hips.updateWorldMatrix(true,false);
    const scale = h.root.matrixWorld.getMaxScaleOnAxis();
    // Blade stays outside in the right hand. Wrap the left around the crossbar.
    const pull = near * ease((2.26-y)/.45) * ease((y-.78)/.39);
    if (pull) {
      car.localToWorld(handle.position.set(s*(bar.x-.115),bar.y,s*bar.z));
      handle.quaternion.copy(facing).multiply(tangent);
      const reach = b[B.armL].getWorldPosition(offset).distanceTo(handle.position)/scale;
      const grip = pull * ease((.8-reach)/.17);
      if (grip > .45 && hand.gripCurl == null) {
        this.pulled = this.closed = true;
        hand.gripCurl = .48;
      }
      if (grip) holdPoint(h,'L',palm,grip);
    }
    // Push higher on the wider-spaced freight bars. Step over the fist with the other foot.
    for (const left of [false,true]) {
      const height = left ? bar.y : bar.y-bar.push;
      const rise = height-here.y;
      const step = near * ease((.96-rise)/.43) * ease((rise+.17)/.26);
      if (!step) continue;
      const i = left ? B.thighL : B.thighR, side = left ? 1 : -1;
      // Clear the riser with the toe before laying the sole on the bar.
      const lift = bar === ladders.boxcar ? (left ? .28 : .17)*Math.sin(Math.PI*step) : 0;
      car.localToWorld(target.set(s*(bar.x-side*.115),height+bar.lip,s*(bar.z+lift)));
      target.sub(offset.set(0,-.0555,.105).multiplyScalar(scale).applyQuaternion(facing));
      const reach = b[i].getWorldPosition(offset).distanceTo(target)/scale;
      solveLimb(hips,b[i],b[i+1],b[i+2],target,pole.set(side*.7,0,1),facing,step*ease((1.03-reach)/.16));
    }
    return true;
  }
}
