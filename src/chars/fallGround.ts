// Fit the dead after the normal three-ray slope test. An arm can hang over
// a ledge. Once the body's weight is outside the support it goes over too.
import { Vector3 } from 'three';
import { B } from './skeleton';
import type { Humanoid } from './humanoid';

type Floor = { groundY(x: number, y: number, z: number, drop: number): number };
const belt = new Vector3(), ribs = new Vector3(), point = new Vector3();
const joints = [B.hips,B.chest,B.head,B.foreL,B.foreR,B.handL,B.handR,B.shinL,B.shinR,B.footL,B.footR];

export class FallGround {
  private next = 0;
  private edge = false;
  private dx = 0;
  private dz = 0;
  private bottom = 0;
  private seconds = 0;
  get falling() { return this.edge; }
  get fitted() { return this.blend === 1; }
  constructor(private h: Humanoid) {}
  private ground = new Float64Array(B.footR+1).fill(NaN);
  private blend = 0;

  update(pos: Vector3, ph: Floor, age: number, dt: number) {
    if (age < .24 || age > 5.9) return;
    if (this.edge) {
      this.seconds += dt;
      // Slide far enough for the trailing boot to clear the lip. While the
      // belt is still on top the lower floor must not pull the body through.
      const ds = Math.min(2.9,.8+this.seconds*7) * dt;
      if (this.seconds < .49) {
        pos.x += this.dx*ds;
        pos.z += this.dz*ds;
      }
      // The mob already owns gravity. It takes over when the root
      // crosses the lip, so there is only one fall and one landing.
      if (this.seconds >= .49 && (pos.y <= this.bottom+.02 || this.seconds > 3)) {
        this.edge = false;
        this.next = age;
      }
      return;
    }
    if (age > 1.65 && this.seconds === 0) return;
    if (age < this.next) return;
    this.next = age+.1;
    const b = this.h.rig.bones;
    b[B.hips].getWorldPosition(belt);
    b[B.chest].getWorldPosition(ribs);
    belt.lerp(ribs,.36);
    const dx = belt.x-pos.x, dz = belt.z-pos.z;
    const d = Math.hypot(dx,dz);
    const y = ph.groundY(belt.x,pos.y+.54,belt.z,80);
    if (d>.22 && Number.isFinite(y) && pos.y-y > Math.max(.73,.82*d) && this.seconds === 0) {
      this.edge = true;
      this.bottom = y;
      this.dx = dx/d;
      this.dz = dz/d;
      this.blend = 0;
      return;
    }
    if (age < .5) return;
    // A step or narrow ridge under the middle of the body cannot be
    // approximated by tilting the entire skeleton onto a single plane.
    for (const j of joints) {
      b[j].getWorldPosition(point);
      const height = ph.groundY(point.x,pos.y+.54,point.z,2);
      this.ground[j] = Math.abs(height-pos.y) < .55 ? height-pos.y : NaN;
    }
    this.blend = Math.min(1,(age-.5)*3.5);
    if (age > 1.65) this.next = Infinity;
  }

  // Let the ankle, wrist or toe come down after the bent knee settles.
  // The near end may be on a different tread, so never straighten it by
  // moving the whole body.
  settle(j: number, gap: number) {
    if (!this.blend || !Number.isFinite(this.ground[j])) return 0;
    return -Math.max(0,gap-.003) * this.blend;
  }

  /** Signed correction to the old plane in skeleton metres. */
  lift(j: number, planeY: number, pointY: number, rootY: number, scale: number) {
    const y = this.ground[j];
    if (!this.blend || !Number.isFinite(y)) return 0;
    return this.blend * (planeY + (y+rootY-pointY)/scale);
  }
}
