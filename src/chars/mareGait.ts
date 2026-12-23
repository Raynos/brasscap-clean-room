import * as THREE from 'three';
import { Stride, gaitAt } from './gait';
import { smooth } from './creature';

// Use the shared beat table. Compare clocks at the same instant, and adjust
// timing only on the return stroke so stance always runs at ground speed.
export class MareStride extends Stride {
  override step(dt: number, speed: number): void {
    const g = gaitAt(speed, this.gait);
    const dc = (dt * speed) / g.stride;
    this.struck = 0;
    for (let i = 0; i < 4; i++) {
      const old = this.hoof[i];
      const error = this.clock - g.offs[i] - old;
      const adjust = THREE.MathUtils.clamp((error - Math.round(error)) * 4, -0.38, 0.42);
      const swing = smooth(g.duty, g.duty + 0.08, this.cycle(i));
      const next = old + dc * (1 + adjust * swing);
      if (speed >= 0.05 && Math.floor(next) !== Math.floor(old)) this.struck |= 1 << i;
      this.hoof[i] = next;
    }
    this.clock += dc;
  }
}

const inv = new THREE.Matrix4();
const down = new THREE.Vector3();
const parentQ = new THREE.Quaternion();
const sole = new THREE.Quaternion();
const origin = new THREE.Vector3();

// The planar knee/hock solver supplies shape. Remember each touchdown in
// world space so changes of speed, banking and yaw cannot drag a load-bearing
// foot. Let the correction unwind into the swing, including the hoof angle.
export class HoofPlant {
  private planted = false;
  private point = new THREE.Vector3();
  private facing = new THREE.Quaternion();
  private release = new THREE.Vector3();
  private last = new THREE.Vector3();
  private relative = new THREE.Quaternion();

  reset() {
    this.planted = false;
    this.release.setScalar(0);
    this.relative.identity();
  }

  solve(root: THREE.Object3D, upper: THREE.Bone, pastern: THREE.Bone, targetZ: number, left: boolean, phase: number, duty: number) {
    const stance = phase < duty;
    const parent = upper.parent!;
    origin.setFromMatrixPosition(root.matrixWorld);
    if (stance) {
      // Model viewers run her on a treadmill. A warp also starts a fresh contact.
      const step = this.last.distanceToSquared(origin);
      if (!this.planted || step < 1e-14 || step > 1) {
        this.point.set(left ? 0.215 : -0.215, 0.15, targetZ).applyMatrix4(root.matrixWorld);
        root.getWorldQuaternion(this.facing);
      }
      this.last.copy(origin);
      inv.copy(parent.matrixWorld).invert();
      down.setFromMatrixPosition(pastern.matrixWorld).applyMatrix4(inv);
      this.release.copy(this.point).applyMatrix4(inv).sub(down);
      pastern.parent!.getWorldQuaternion(parentQ);
      sole.copy(parentQ).invert().multiply(this.facing);
      this.relative.copy(pastern.quaternion).invert().multiply(sole);
    }
    const weight = stance ? 1 : 1 - smooth(0, 0.46, (phase - duty) / (1 - duty));
    if (weight > 0) {
      upper.position.addScaledVector(this.release, weight);
      sole.copy(pastern.quaternion).multiply(this.relative);
      pastern.quaternion.slerp(sole, weight);
    }
    this.planted = stance;
  }
}
