// A removable hat stays in the skin. Express the flight in the model's
// frame, then undo the falling head every tick. No loose scene object.
import { Euler, Quaternion, Vector3 } from 'three';
import type { Humanoid } from './humanoid';

const p = new Vector3(), q = new Quaternion(), spin = new Quaternion(), initial = new Quaternion(), e = new Euler();

export class FlyingHat {
  private t = 0;
  private start = new Vector3();
  private attitude = new Quaternion();
  private side: number;
  private back: number;
  private height: number;
  private land: number;

  constructor(h: Humanoid, from: number, seed: number) {
    const hat = h.rig.bones[h.rig.index.hat];
    h.root.worldToLocal(hat.getWorldPosition(this.start));
    h.root.getWorldQuaternion(q).invert();
    hat.getWorldQuaternion(this.attitude).premultiply(q);
    const toss = (seed*7.1)%1;
    this.side = -1.31*Math.sin(from) + (toss>.5 ? .67 : -.67);
    this.back = -1.43*Math.cos(from);
    this.height = 2.46 + .63*toss;
    this.land = (this.height+Math.sqrt(this.height**2+19.62*Math.max(.1,this.start.y-.037)))/9.81;
  }

  update(h: Humanoid, dt: number) {
    const hat = h.rig.bones[h.rig.index.hat];
    const t = this.t += dt, air = Math.min(this.land,t), after = t-air;
    const u = air/this.land;
    const glide = air + .085*(1-Math.exp(-after*7));
    const tilt = 2*Math.PI*u + .37*Math.sin(Math.min(1,after/.26)*Math.PI);
    const brim = .242*Math.abs(Math.sin(tilt));
    const hop = Math.max(0,after*(1.1-4.905*after));
    const y = this.start.y + this.height*air - 4.905*air*air;
    p.set(this.start.x+this.side*glide,Math.max(y,.037+brim)+hop,this.start.z+this.back*glide);
    const parent = hat.parent!;
    parent.worldToLocal(h.root.localToWorld(p));
    hat.position.copy(p);
    spin.setFromEuler(e.set(tilt,glide*3,Math.sin(Math.PI*u)*this.side*.34,'YXZ'));
    h.root.getWorldQuaternion(q);
    hat.quaternion.copy(q).multiply(spin).multiply(initial.identity().slerp(this.attitude,1-u));
    hat.quaternion.premultiply(parent.getWorldQuaternion(q).invert());
  }
}
