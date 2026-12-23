// The hat turns on its cord as the courier comes up. The rim rests
// between the shoulders until the off hand is free to lift it.
import { Euler, Quaternion, Vector3 } from 'three';
import { B, type Humanoid } from './humanoid';
import type { Folk } from './folk/folk';
import { solveLimb } from './rig';
import { ease } from './loading';

const q = new Quaternion(), parent = new Quaternion(), e = new Euler();
const p = new Vector3(), v = new Vector3(), elbow = new Vector3(1,.46,-.19);
export class RollHat {
  static fits(h: Humanoid) {
    const info = (h as Partial<Folk>).file?.info;
    return info?.name==='drifter' && !!info.hat && h.rig.index.hat !== undefined;
  }

  private age = 0;
  private quiet = 0;
  private reach = 0;
  private lift = 0;

  pose(h: Humanoid, dt: number, calm: boolean) {
    this.age += dt;
    if (!calm && this.lift === 1) return false;
    this.quiet = calm ? this.quiet+dt : 0;
    const u = this.quiet-1.5;
    this.reach = ease(u/.32)*ease((1.16-u)/.25);
    this.lift = u<0 ? Math.max(0,this.lift-dt*4) : ease((u-.32)/.53);
    const r = h.rig.rot;
    r[B.chest*3+2] -= .14*this.reach;
    r[B.head*3] += .24*this.reach;
    r[B.head*3+1] += .26*this.reach;
    return u<1.16;
  }

  dress(h: Humanoid) {
    const slip = ease((this.age-.39)/.34);
    if (!slip) return;
    const {bones,rest,index} = h.rig;
    const head = bones[B.head], chest = bones[B.chest], hat = bones[index.hat];
    const off = slip*(1-this.lift);
    const arc = Math.sin(Math.PI*off);
    const t = Math.max(0,this.age-.73);
    const sway = Math.sin(13*t)*Math.exp(-3.6*t);
    // Work from the moving chest and band, so looking or running does
    // not carry the hanging hat with the head.
    head.updateWorldMatrix(true,false);
    p.set(.024*sway,.095+.032*sway,-.235-.032*sway).applyMatrix4(chest.matrixWorld);
    head.worldToLocal(p);
    hat.position.copy(rest[index.hat]).lerp(p,off);
    hat.position.y += (slip < 1 ? .159 : .247)*arc;
    hat.position.z -= .134*arc;
    chest.getWorldQuaternion(parent);
    q.setFromEuler(e.set(-1.49-.19*sway,0,.14*sway,'YXZ')).premultiply(parent);
    hat.quaternion.identity().slerp(q.premultiply(head.getWorldQuaternion(parent).invert()),off);
    if (!this.reach) return;
    // Curl over the upper left brim, with the elbow outside the ear.
    hat.localToWorld(p.set(.237,-.01,.064));
    hat.getWorldQuaternion(parent);
    q.setFromEuler(e.set(-2.26,-1.04,.68,'YXZ')).premultiply(parent);
    p.sub(v.copy(h.sockets.handL.position).multiplyScalar(h.root.scale.y).applyQuaternion(q));
    solveLimb(chest,bones[B.armL],bones[B.foreL],bones[B.handL],p,elbow,q,this.reach);
  }
}
