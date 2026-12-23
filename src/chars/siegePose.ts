import { Euler, Quaternion, Vector3 } from 'three';
import type { WeaponModel } from './weapons';
import { solveLimb } from './rig';
import { B, type Humanoid } from './humanoid';
import { ease, Loading } from './loading';

const q = new Quaternion(), root = new Quaternion(), e = new Euler();
const p = new Vector3(), offset = new Vector3(), pole = new Vector3();

/** The siege owns the clock. Zero is the report, -1 is waiting in cover. */
export class SiegePose {
  phase = -1;
  cover: number | 'window' = 1.2;
  readonly load = new Loading();
  aim = 0;

  pose(h: Humanoid) {
    const t = this.phase, window = this.cover === 'window';
    const low = typeof this.cover === 'number' && this.cover < .9;
    const up = ease((t+.4)/.34) * (1-ease((t-.16)/.35));
    const kick = ease(t/.06) * (1-ease((t-.06)/.16));
    const down = 1-up;
    const {rot:r,off} = h.rig;
    this.aim = ease((t+.37)/.27)*(1-ease((t-.14)/.24));
    off[1] = -(window ? .41 : low ? .66 : .47)*down - (window ? .065 : .035)*up;
    off[2] = window ? -.16 + .34*up - .09*kick : -.12*down + .068*up - .07*kick;
    off[0] = window ? -.16*down+.09*up : -.045*down + .04*up;
    r[B.hips*3] = (window ? .05 : low ? .57 : .38)*down;
    r[B.spine*3] = (window ? .1 : .42)*down+(window ? .31 : .115)*up - .12*kick;
    r[B.chest*3] = (window ? .15 : .28)*down + .1*up - .1*kick;
    r[B.chest*3+1] = -.31*down;
    r[B.chest*3+2] = window ? -.27*up : .14*down;
    r[B.neck*3] = -.34*down;
    r[B.head*3] = -.6*down - (window ? .32 : .12)*up;
    r[B.head*3+1] = .19*down;
    r[B.armR*3] = -.37-.79*up;
    r[B.armR*3+2] = -.37-.15*up;
    r[B.foreR*3] = -1.27;
    r[B.armL*3] = -.45-.6*up;
    r[B.armL*3+2] = .39;
    r[B.foreL*3] = -1.32;
    this.load.set(t-.25,.12,.21,.45,.12);
    if (this.load.weight) this.load.pose(h);
  }

  // While crouched the chest can be nearly horizontal. Keep the barrel
  // above the dirt and across the body, with the gate next to the thumb.
  hands(h: Humanoid, weapon: WeaponModel) {
    const w = 1 - this.aim;
    if (!w) return;
    const b=h.rig.bones, chest=b[B.chest], long=weapon.twoHanded;
    chest.updateWorldMatrix(true,false);
    h.root.getWorldQuaternion(root);
    const reload=this.load.weight, feed=this.load.feed*reload;
    q.setFromEuler(e.set(-.38+.17*reload,1.14+.19*reload,-.54*reload,'YXZ')).premultiply(root);
    q.multiply(root.copy(h.sockets.handR.quaternion).invert());
    p.set(-.11,h.rig.off[1]+1.17+.044*feed,.405);
    h.root.localToWorld(p);
    p.sub(offset.copy(h.sockets.handR.position).multiplyScalar(h.root.scale.y).applyQuaternion(q));
    solveLimb(chest,b[B.armR],b[B.foreR],b[B.handR],p,pole.set(-.78,-.78,-.17),q,w);
    b[B.armR].updateMatrixWorld(true);
    p.set(.04,.04,long ? .094 : .04);
    weapon.mesh.localToWorld(p);
    h.root.localToWorld(offset.set(.23,h.rig.off[1]+.99,.27));
    p.lerp(offset,1-feed);
    if(long) p.lerp(weapon.mesh.localToWorld(offset.copy(weapon.support)),1-reload);
    solveLimb(chest,b[B.armL],b[B.foreL],b[B.handL],p,pole.set(.73,-.86,-.26),null,w);
  }
}

export function glanceBack(h: Humanoid, t: number) {
  const body = ease((t-.31)/.32)*(1-ease((t-.87)/.38));
  const eyes = ease((t-.18)/.28)*(1-ease((t-.9)/.24));
  const r=h.rig.rot;
  r[B.chest*3+1]-=.68*body;
  r[B.spine*3+1]-=.33*body;
  r[B.chest*3+2]+=.19*body;
  r[B.neck*3+1]-=.43*eyes;
  r[B.head*3+1]-=.96*eyes;
  r[B.head*3]-=.14*eyes;
  r[B.armR*3+2]-=.42*body;
}
