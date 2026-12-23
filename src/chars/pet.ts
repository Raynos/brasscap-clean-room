import { Euler, Quaternion, Vector3 } from 'three';
import { B, type Humanoid } from './humanoid';
import { ease } from './loading';
import { solveLimb } from './rig';

export interface Dog {
  readonly petting: boolean;
  headAt(out: Vector3): Vector3;
}

const p = new Vector3(), wrist = new Vector3(), elbow = new Vector3(-.73,-1,-.14);
const knee = new Vector3(0,0,1);
const q = new Quaternion(), turn = new Quaternion(), e = new Euler();

/** A single interaction. The dog steps in during the kneel, then the palm
 * follows the crown for two seconds. Only bones move, never the player. */
export class Pet {
  private t = 0;
  private facing = 0;
  private reach = 0;
  private down = 0;
  private point = new Vector3();
  private cancelled = false;
  constructor(readonly dog: Dog) {}

  pose(h: Humanoid, dt: number, interrupt: boolean) {
    if (interrupt || !this.dog.petting) this.cancelled = true;
    if (this.cancelled) this.t = Math.max(this.t,3.3-this.t)+dt*3;
    else this.t += dt;
    const t = this.t;
    const down = this.down = ease(t/.56)*ease((3.3-t)/.56);
    this.reach = ease((t-.29)/.36)*ease((3.01-t)/.36);
    if (!down) return 0;
    h.root.worldToLocal(this.dog.headAt(this.point));
    const angle = Math.atan2(this.point.x,this.point.z);
    const diff = angle-this.facing;
    this.facing += Math.atan2(Math.sin(diff),Math.cos(diff));
    const yaw = this.facing;
    const distance = Math.hypot(this.point.x,this.point.z);
    const forward = Math.min(.28,Math.max(.08,distance-.7));
    const {rot:r,off} = h.rig;
    const rub = Math.sin((t-.65)*Math.PI*3);
    const joint = (j:number,x:number,y=0,z=0) => {
      r[3*j] += (x-r[3*j])*down;
      r[3*j+1] += (y-r[3*j+1])*down;
      r[3*j+2] += (z-r[3*j+2])*down;
    };
    off[0] += (Math.sin(yaw)*forward-off[0])*down;
    off[1] += (-.424-off[1])*down;
    off[2] += (Math.cos(yaw)*forward-off[2])*down;
    joint(B.hips,0,yaw);
    joint(B.thighL,-1.505,0,.15);
    joint(B.shinL,1.585);
    joint(B.footL,-.08);
    joint(B.thighR,-.08,0,-.083);
    joint(B.shinR,1.625);
    joint(B.footR,1.54);
    joint(B.spine,.32);
    joint(B.chest,.455+.044*rub,.33,-.1);
    joint(B.neck,.02);
    joint(B.head,-.17-.047*rub,-.25,.09);
    joint(B.armL,.18,0,.38);
    joint(B.foreL,-.94);
    joint(B.armR,-.51,0,-.3);
    joint(B.foreR,-.8);
    // Three short passes through the coat, with the fingers trailing.
    this.point.x += .028*rub*Math.sin(yaw);
    this.point.z += .028*rub*Math.cos(yaw);
    h.root.localToWorld(this.point);
    return down;
  }

  // Linear blends between a standing and a folded leg send the boot
  // through the ground. Roll the rear boot onto its toe on the way down.
  feet(h: Humanoid) {
    const b = h.rig.bones, hips = b[B.hips], w = this.down;
    hips.updateWorldMatrix(true,false);
    for (const rear of [false,true]) {
      const thigh = rear ? B.thighR : B.thighL;
      const x = (rear ? -1 : 1)*(.1+(rear ? .037 : .066)*w);
      const pitch = rear ? 3.085*w : 0;
      const z = (rear ? -.394 : .416)*w;
      const height = Math.max(.073, .068*Math.cos(pitch)+.17*Math.sin(pitch)+.01);
      p.set(x,height-hips.position.y,z).applyMatrix4(hips.matrixWorld);
      h.root.getWorldQuaternion(turn);
      q.setFromEuler(e.set(pitch,this.facing*w,0,'YXZ')).premultiply(turn);
      solveLimb(hips,b[thigh],b[thigh+1],b[thigh+2],p,knee,q,ease(w/.19));
    }
  }

  hand(h: Humanoid) {
    if (!this.reach) return;
    const b = h.rig.bones;
    b[B.chest].updateWorldMatrix(true,false);
    h.root.getWorldQuaternion(turn);
    q.setFromEuler(e.set(-1.36,this.facing+.13,0,'YXZ')).premultiply(turn);
    q.multiply(turn.setFromEuler(e.set(0,1.42,0)));
    p.set(.034,-.065,0).multiplyScalar(h.root.scale.y).applyQuaternion(q);
    wrist.copy(this.point).sub(p);
    solveLimb(b[B.chest],b[B.armR],b[B.foreR],b[B.handR],wrist,elbow,q,this.reach);
  }
}
