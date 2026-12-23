import type { V3 } from '../core/events';
import type { Humanoid } from './humanoid';
import { B } from './skeleton';
import { ease } from './loading';

/** A second shot keeps everyone inside. It never sends someone already
 * running back to the beginning of their path. */
export class StreetAlarm {
  age = 0;
  remaining = 0;
  x = 0;
  z = 0;

  shot(at: V3) {
    if (!this.remaining) this.age = 0;
    this.x = at.x;
    this.z = at.z;
    this.remaining = 20;
  }

  tick(dt: number, fight?: V3) {
    if (fight && !this.remaining) this.shot(fight);
    this.age += dt;
    this.remaining = fight ? 20 : Math.max(0,this.remaining-dt);
  }

  // A long skirt gathers around the knees instead of sinking by the
  // full distance of the pelvis. Keep the weight near the waistband.
  hem(h: Humanoid) {
    const {rot:r,off} = h.rig;
    const gather = ease((-off[1]-.075)/.26);
    const knee = Math.max(0,-Math.sin(r[B.thighL*3]),-Math.sin(r[B.thighR*3]));
    const push = ease((knee-.3)/.58);
    for (const j of [B.coatB,B.coatL,B.coatR]) {
      const back = j===B.coatB;
      r[3*j] *= back ? .3 : .035;
      r[3*j+2] *= .12;
      off[3*j] += back ? 0 : (j===B.coatL ? .066 : -.066)*push;
      off[3*j+1] += Math.max(0,-off[1]-.126)*1.045;
      off[3*j+2] += back ? -.18+.2*gather : .041+.337*push;
    }
  }

  pace(seed: number) {
    const variation = Math.abs(Math.sin(seed));
    return (3.82+.95*variation)*ease((this.age-.57-.24*variation)/.26);
  }

  pose(h: Humanoid, seed: number, running: boolean, seated: boolean) {
    const {rot:r,off} = h.rig;
    const t = this.age-.061*Math.abs(Math.sin(seed));
    const side = Math.sin(seed*1.14)>0 ? 1 : -1;
    const start = ease(t/.154);
    const duck = start*ease((.62-t)/.31);
    const watch = ease((t-.22)/.24)*ease((1.07-t)/.39);
    const dash = running ? ease((t-.56)/.34) : 0;
    const peek = running ? 0 : ease((1.36-this.remaining)/.72);
    const w = start*(1-peek*.86);
    const glance = Math.atan2(this.x-h.root.position.x,this.z-h.root.position.z)-h.root.rotation.y;
    const yaw = Math.max(-1.2,Math.min(1.2,Math.atan2(Math.sin(glance),Math.cos(glance))));
    const look = yaw*(watch+.44*dash)+peek*side*ease(this.remaining/.58);
    if (!seated) {
      off[1] -= w*(.247-.168*dash+.116*duck);
      off[2] -= .083*duck;
    }
    r[B.spine*3] += (.28+.17*duck-.19*dash)*w;
    r[B.chest*3] += (.29+.14*duck-.18*dash)*w;
    r[B.chest*3+1] += .29*look;
    r[B.chest*3+2] += side*(.19*duck+.087*w);
    r[B.neck*3+1] += .37*look;
    r[B.head*3+1] += .59*look;
    r[B.head*3] += .31*duck-.43*w+.22*dash;
    if (!running) return;
    // One forearm covers the temple. The other takes up the running swing.
    const shield = side>0 ? B.armL : B.armR;
    const free = side>0 ? B.armR : B.armL;
    const guard = w*(1-.7*ease((t-.92)/.85));
    r[shield*3] += (-1.36-r[shield*3])*guard;
    r[shield*3+2] += (side*.84-r[shield*3+2])*guard;
    r[(shield+1)*3] += (-2.16-r[(shield+1)*3])*guard;
    r[free*3+2] -= side*.64*duck;
    r[(free+1)*3] -= .96*duck;
  }
}
