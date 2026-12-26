// Posed from the existing reload clock. The feet, the rounds already home
// and every interrupt stay with the game.
import { Euler, Quaternion, Vector3 } from 'three';
import { B, type Humanoid } from './humanoid';
import { solveLimb } from './rig';
import type { WeaponModel } from './weapons';
import { crankHand, type DrumPhase } from './crank-hand';

const p = new Vector3(), q = new Quaternion(), r = new Quaternion(), offset = new Vector3();
const elbowR = new Vector3(-.8,-1,-.25), elbowL = new Vector3(.84,-1,-.28);
const e = new Euler();
export function ease(t: number) { return t <= 0 ? 0 : t >= 1 ? 1 : t*t*(3-2*t); }

export class Loading {
  weight = 0;
  feed = 0;
  /** A drum changed, not rounds fed: where that hand is instead. */
  drum: DrumPhase | null = null;

  set(seconds: number, open: number, every: number, end: number, close: number) {
    this.weight = ease(seconds/open)*ease((end-seconds)/close);
    const u = Math.max(0,(seconds-open)/every);
    const f = u-Math.floor(u);
    // the thumb seats the round at two thirds, then reaches for another
    this.feed = seconds >= end-close ? 0 : ease((f-.12)/.48)*ease((1-f)/.29);
  }

  pose(h: Humanoid) {
    const {rot,off} = h.rig;
    const w = this.weight;
    rot[B.head*3] += (.42+.064*this.feed)*w;
    rot[B.chest*3] += .17*w;
    rot[B.chest*3+1] -= .23*w;
    off[1] -= .043*w;
  }

  hands(h: Humanoid, weapon: WeaponModel, paired: boolean) {
    const b = h.rig.bones, chest = b[B.chest];
    chest.updateWorldMatrix(true,false);
    const long = weapon.twoHanded;
    if (weapon.cls === 'crank') {
      // level before the belt, its drum up and in reach of the other hand
      p.set(-.1,-.2,.27).applyMatrix4(chest.matrixWorld);
      chest.getWorldQuaternion(r);
      q.setFromEuler(e.set(-.12,.62,-.16,'YXZ')).premultiply(r);
      q.multiply(r.copy(h.sockets.handR.quaternion).invert());
      p.sub(offset.copy(h.sockets.handR.position).multiplyScalar(h.root.scale.y).applyQuaternion(q));
      solveLimb(chest,b[B.armR],b[B.foreR],b[B.handR],p,elbowR,q,this.weight);
      b[B.armR].updateMatrixWorld(true);
      return crankHand(h,weapon,this.drum,1);
    }
    // Keep the breech over the belt, canted out toward the feeding thumb.
    p.set(-.085,-.17+.034*this.feed,long ? .287 : .353).applyMatrix4(chest.matrixWorld);
    chest.getWorldQuaternion(r);
    q.setFromEuler(e.set(long ? -.43 : .47,long ? .78 : .48,-.68,'YXZ')).premultiply(r);
    q.multiply(r.copy(h.sockets.handR.quaternion).invert());
    p.sub(offset.copy(h.sockets.handR.position).multiplyScalar(h.root.scale.y).applyQuaternion(q));
    solveLimb(chest,b[B.armR],b[B.foreR],b[B.handR],p,elbowR,q,this.weight);
    b[B.armR].updateMatrixWorld(true);
    const gate = p.set(long ? .044 : .032,.037,long ? .092 : .046);
    if (weapon.mouth) gate.copy(weapon.mouth).setY(weapon.mouth.y+.035);
    weapon.mesh.localToWorld(gate);
    offset.set(.248,-.31,.138).applyMatrix4(chest.matrixWorld);
    p.lerp(offset,1-this.feed);
    chest.getWorldQuaternion(r);
    q.setFromEuler(e.set(-1.32,-.84,-.71,'YXZ')).premultiply(r);
    if (paired) {
      // Seat the second pistol before freeing the feeding hand.
      const holster = ease((.98-this.weight)/.16);
      offset.set(.124,.012,-.023).applyMatrix4(b[B.thighL].matrixWorld);
      p.lerp(offset,holster);
      h.root.getWorldQuaternion(r);
      q.slerp(r,holster);
    }
    p.sub(offset.copy(h.sockets.handL.position).multiplyScalar(h.root.scale.y).applyQuaternion(q));
    solveLimb(chest,b[B.armL],b[B.foreL],b[B.handL],p,elbowL,q,paired ? ease(this.weight/.77) : this.weight);
    b[B.armL].updateMatrixWorld(true);
  }
}
