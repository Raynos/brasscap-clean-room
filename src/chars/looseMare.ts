import { Quaternion, Vector3 } from 'three';
import type { Steed } from './steed';
import type { Physics } from '../physics/physics';

export type RunGround = Pick<Physics,'groundY'|'raycast'>;
const up = new Vector3(0,1,0), dir = new Vector3(), probe = new Vector3();
const rotation = new Quaternion();

// The empty saddle runs on under the same scene owner as the fallen rider.
// It has no hit target, steering requests, loot or lifetime of its own.
export class LooseMare {
  readonly at = new Vector3();
  yaw: number;
  private readonly to = new Vector3();
  private called = false;
  private turn = 0;
  private speed: number;
  private check = 0;
  private room = Infinity;

  // `left`: how far she bolts before she stands. Without it she runs on.
  constructor(private horse: Steed, private ground?: RunGround, private left = Infinity) {
    horse.root.getWorldPosition(this.at);
    dir.set(0,0,1).applyQuaternion(horse.root.getWorldQuaternion(rotation));
    this.yaw = Math.atan2(dir.x,dir.z);
    this.speed = horse.speed;
    horse.load(-1);
  }

  // Whistled for: back to where he stands now. Call it again as he moves.
  come(to: Vector3) {
    this.to.copy(to);
    this.called = true;
  }

  // The straightest way to him that is open far enough to be worth taking.
  private home(d: number) {
    const way=Math.atan2(this.to.x-this.at.x,this.to.z-this.at.z);
    let turn=way-this.yaw, best=-1;
    for (const a of [0,.5,-.5,1,-1,1.6,-1.6,2.4,-2.4]) {
      const open=this.ground ? this.clear(way+a) : 8;
      if (open>best) { best=open; turn=way+a-this.yaw; }
      if (open>=Math.min(5,d)) break;
    }
    this.turn=Math.atan2(Math.sin(turn),Math.cos(turn));
  }

  // Look past the nose for walls, fences and drops. Turn while there's
  // still room, and stop short if the only way out is behind her.
  private clear(yaw: number) {
    const ph = this.ground!;
    const {x,y,z} = this.at;
    dir.set(Math.sin(yaw),0,Math.cos(yaw));
    let free = 8;
    for (const side of [-.31,0,.31]) {
      probe.set(x+side*dir.z,y+.86,z-side*dir.x);
      const hit = ph.raycast(probe,dir,free);
      if (hit) free = Math.min(free,hit.dist);
    }
    for (let d=1;d<=free;d+=1.5) {
      const floor=ph.groundY(x+d*dir.x,y+.75+d*.45,z+d*dir.z,1.5+d*.9);
      if (Math.abs(floor-y)>.42+d*.43) return d;
    }
    return free;
  }

  update(dt:number) {
    const h=this.horse, root=h.root, parent=root.parent!;
    const gap=this.called ? Math.max(0,Math.hypot(this.to.x-this.at.x,this.to.z-this.at.z)-1.1) : this.left;
    this.check-=dt;
    if (this.called && this.check<=0) {
      this.check=.16;
      if (this.ground) this.room=this.clear(this.yaw);
      this.home(gap);
    } else if (this.ground && this.check<=0) {
      this.check=.16;
      this.room=this.clear(this.yaw);
      if (this.room<6 && Math.abs(this.turn)<.3) {
        let best=this.room;
        for (const a of [.67,-.67,1.32,-1.32,2.36,-2.36,Math.PI]) {
          const d=this.clear(this.yaw+a);
          if (d>best) { best=d; this.turn=a; }
          if (best>=7) break;
        }
      }
    }
    const dy=Math.sign(this.turn)*Math.min(Math.abs(this.turn),dt*2.5);
    this.yaw+=dy;
    this.turn-=dy;
    // (he stands no nearer than a wall would: the last stride to him is not one)
    const room=this.called ? Math.max(this.room,gap<2 ? 3 : 0) : this.room;
    const v=Math.min(8.3,Math.max(0,room-1.55)*2.3,gap*2.2)*(this.called ? Math.max(.25,Math.cos(this.turn)) : 1);
    this.speed+=Math.max(-18*dt,Math.min(6*dt,v-this.speed));
    const step=Math.min(this.speed*dt,Math.max(0,room-1.5),gap);
    const x=this.at.x+step*Math.sin(this.yaw), z=this.at.z+step*Math.cos(this.yaw);
    const y=this.ground?.groundY(x,this.at.y+.62,z,1.4) ?? this.at.y;
    if (Math.abs(y-this.at.y)<.36) {
      this.at.set(x,y,z);
      this.room-=step;
      this.left-=step;
    } else {
      this.speed=this.room=this.check=0;
    }
    parent.worldToLocal(root.position.copy(this.at));
    root.quaternion.setFromAxisAngle(up,this.yaw).premultiply(parent.getWorldQuaternion(rotation).invert());
    h.speed=this.speed/parent.scale.y;
    h.turn=dt>0?dy/dt:0;
  }
}
