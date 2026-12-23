import * as T from 'three';
import { Base, smooth } from './creature';
import { solveLimb } from './rig';
import { sides } from './creaturesLod';

// Plant in world space through the support phase. A release runs to the
// next predicted touchdown in local space, even when the body has turned.
const ankle = new T.Vector3(),
  pole = new T.Vector3(),
  axis = new T.Vector3(1, 0, 0);
const bend = new T.Quaternion(),
  orientation = new T.Quaternion();
export abstract class PawRig extends Base {
  private land = Array.from({ length: 4 }, () => new T.Vector3());
  contacts = 0;
  private released = 0;
  protected plant({
    x,
    z,
    hz,
    move,
    run,
    down,
    fall,
    acting,
    reach = 0,
    sit = 0,
    swipe = 0,
    air = Number(this.airborne),
    catching = 0,
  }: {
    x: number;
    z: number;
    hz: number;
    move: number;
    run: number;
    down: number;
    fall: number;
    acting: boolean;
    reach?: number;
    sit?: number;
    swipe?: number;
    air?: number;
    catching?: number;
  }) {
    const r = this.rig;
    this.root.updateWorldMatrix(true, true);
    this.root.getWorldQuaternion(orientation);
    const duty = 0.56 - 0.34 * run;
    const span = Math.min(0.19, (this.speed / hz) * duty * 0.5) * move;
    let contact = 0;
    for (let i = 0; i < 4; i++) {
      const hind = i >= 2,
        d = sides[i % 2],
        a = 8 + 4 * i;
      const time = (this.phase + [0, 0.5, 0.5, 0][i] + run * [0, -0.36, 0.01, 0.66][i]) % 1;
      const swing = Math.max(0, (time - duty) / (1 - duty));
      const stride = swing ? -Math.cos(swing * Math.PI) : 1 - (2 * time) / duty;
      const offset = (hind ? -0.057 : 0.027) * (1 - move);
      const lift = Math.sin(Math.PI * swing) * move;
      const strideZ = (hind ? -z : z) + offset + stride * span + d * 0.077 * (1 - move) + (hind ? -0.09 : 0.234) * down;
      const y = 0.032 + (0.083 + 0.061 * run) * lift + 0.13 * air;
      // As a cat descends, bring the back feet under its hips while the
      // front pair stretch down. One forepaw reaches ahead for a swipe.
      ankle.set(
        d * x,
        y + (i === 0 ? 0.22 * swipe : 0) + (hind ? 0.055 : -0.098) * catching,
        strideZ +
          (hind ? 0.173 : -0.09) * sit +
          (hind ? -0.24 : 0.28) * reach +
          (i === 0 ? 0.215 * swipe : 0) +
          (hind ? 0.37 : -0.11) * catching,
      );

      // A sudden change of gait can put the new support phase on top
      // of the old one. Lift an overextended paw, and let it swing
      // before it can plant again instead of dragging it under the ribs.
      const bit = 1 << i;
      if (time >= duty || !move) this.released &= ~bit;
      if (this.contacts & bit) {
        this.root.worldToLocal(pole.copy(this.land[i]));
        if (pole.z < (hind ? -z : z) - 0.262) this.released |= bit;
      }
      if (this.released & bit) ankle.y += 0.04;
      if (time < duty && !(this.released & bit) && this.speed > 0.1 && !this.dead && !this.airborne && down < 0.05 && !acting) {
        contact |= 1 << i;
        if (this.contacts & (1 << i)) this.root.worldToLocal(ankle.copy(this.land[i]));
        else this.root.localToWorld(this.land[i].copy(ankle));
      }
      if (fall) ankle.lerp(pole.set(0.31 + d * 0.043, 0.041, (hind ? -0.36 : 0.43) + d * 0.12), fall);
      const len = hind ? 0.14 : 0.083;
      // Straighten the pastern before asking the shoulder for more reach.
      const joint = r.bones[a];
      joint.getWorldPosition(pole);
      this.root.worldToLocal(pole);
      const dist = ankle.distanceTo(pole);
      const straight = smooth(hind ? 0.437 : 0.398, hind ? 0.537 : 0.472, dist);
      const pitch = T.MathUtils.lerp(
        (hind ? -0.69 - sit * 0.64 : -0.08) + 0.67 * lift - (hind ? 0.32 : 0.67) * down,
        -Math.atan2(ankle.z - pole.z, pole.y - ankle.y),
        straight,
      );
      ankle.y += len * Math.cos(pitch);
      ankle.z += len * Math.sin(pitch);
      ankle.applyMatrix4(this.root.matrixWorld);
      const parent = r.bones[hind ? 0 : 1];
      parent.worldToLocal(pole.copy(ankle)).sub(joint.position);
      const max = hind ? 0.413 : 0.398;
      if (pole.length() > max) joint.position.addScaledVector(pole, Math.min(0.09, pole.length() - max) / pole.length());
      bend.setFromAxisAngle(axis, pitch).premultiply(orientation);
      pole.set(d * 0.16, 0, hind ? 1 : -1);
      solveLimb(r.bones[hind ? 0 : 1], r.bones[a], r.bones[a + 1], r.bones[a + 2], ankle, pole, bend, 1);
      r.bones[a + 3].rotation.x = -pitch + 0.61 * lift + reach * 0.35;
    }
    this.contacts = contact;
  }
}
