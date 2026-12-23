import * as THREE from 'three';
import { B, type Humanoid } from './humanoid';
import type { HumanAnim } from './humanAnim';
import { smooth } from './creature';
import { solveLimb } from './rig';
import { STEED, type Steed } from './steed';

const aim = new THREE.Vector3();
const position = new THREE.Vector3();
const foot = new THREE.Quaternion();
const ball = new THREE.Vector3();
const orientation = new THREE.Quaternion();
const drape = new THREE.Quaternion();
const knee = new THREE.Vector3();
const euler = new THREE.Euler();
const elbow = new THREE.Vector3(0.68, -0.64, -0.3);
const sides = [1, -1];

// The capsule keeps following Horse's ballistic path. Only the drawn pose
// follows the stirrup and passes over the cantle. Getting down reverses it.
export class MareSeat {
  private elapsed = 0;
  private duration = 0;
  private side = 1;
  private mounting = false;

  begin(mounting: boolean, side: number, seconds: number) {
    this.elapsed = 0;
    this.duration = seconds;
    this.side = side < 0 ? -1 : 1;
    this.mounting = mounting;
  }

  pose(dt: number, mare: Steed, human: Humanoid, anim: HumanAnim, riding: boolean, vaulting: boolean) {
    if (mare.legacy || !mare.seat) return;
    if (riding || (this.mounting && !vaulting)) this.duration = 0;
    if (!riding && !this.duration) return;
    const root = human.root,
      bones = human.rig.bones,
      hips = bones[B.hips];
    const seat = mare.seat;
    // The file-backed courier and the procedural fallback share the same
    // skeleton. Their sole thickness and seated trouser seams differ.
    const courier = 'file' in human;
    const seam = courier ? 0.1365 : 0.125;
    seat.updateWorldMatrix(true, false);
    seat.getWorldQuaternion(orientation);
    this.elapsed += dt;
    const f = this.duration ? Math.min(1, this.elapsed / this.duration) : 1;
    const approach = this.mounting ? Math.max(0, this.duration - 0.42) / (this.duration || 1) : 0;
    const u = riding ? 1 : this.mounting ? Math.max(0, (f - approach) / (1 - approach)) : 1 - f;
    if (f === 1) this.duration = 0;
    const load = smooth(0, 0.14, u);
    const push = smooth(0.22, 0.56, u);
    const across = smooth(0.38, 0.88, u);
    const swing = Math.sin(Math.PI * across);
    if (!riding) {
      // Rise on the near boot, clear the cantle, then settle. The action
      // starts late enough that a long approach can still be seen.
      const settle = (seam - 0.0065 - 0.06) * across;
      position.set(this.side * 0.61 * (1 - across), 0.105 * swing + settle, 0.03 * (1 - u));
      position.applyMatrix4(seat.matrixWorld);
      position.y -= STEED.seatDrop;
      root.position.lerp(position, load);
      // The capsule is already airborne. Keep the outside sole planted
      // until the near boot has taken the rider's weight in the iron.
      root.position.y = THREE.MathUtils.lerp(mare.root.position.y - 0.035, position.y, push);
      // The player's root keeps its pitch and roll between frames. Only
      // turn it in yaw so a slope cannot leave them tilted on foot.
      const yaw = mare.root.rotation.y - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * load;
      bones[B.spine].rotateX(0.32 * load);
      bones[B.chest].rotateY(-this.side * 0.26 * swing);
    } else {
      // The existing ride clip supplies posting and crouch. Ease the pelvis
      // into the tree at walk and carry it forward out of the gallop seat.
      // The centre of the tree is 6.5 mm below the socket. Ride it with
      // the pelvis, leaving the shoulders free for aiming.
      const walk = (1 - smooth(2.5, 3.4, mare.speed)) * smooth(0, 1.5, mare.speed);
      const phase = mare.stride * Math.PI * 2;
      const rise = anim.post + Math.max(0, anim.forward) * 0.035;
      const advance = anim.forward * 0.045;
      position.set(0, rise - 0.0065 + advance * 0.061, advance);
      position.applyMatrix4(seat.matrixWorld);
      root.worldToLocal(position);
      hips.rotateZ(0.045 * walk * Math.sin(phase));
      hips.rotateX(0.04 * walk * Math.cos(phase * 2));
      hips.position.copy(position).sub(aim.set(0, -seam, 0).applyQuaternion(hips.quaternion));
    }
    root.updateMatrixWorld(true);
    if (human.parts.tails) hips.getWorldQuaternion(drape).invert().multiply(orientation);
    for (const side of sides) {
      const thigh = side > 0 ? B.thighL : B.thighR;
      const trailing = side !== this.side;
      const w = riding ? 1 : trailing ? smooth(0, 0.08, u) : load;
      if (!w) continue;
      // Solve for the sole under the ball of the foot, heel down.
      aim.set(side * STEED.stirrup[0], STEED.stirrup[1] - STEED.seat[1], STEED.stirrup[2] - STEED.seat[2]);
      if (!riding && trailing) {
        aim.x += this.side * 1.035 * (1 - across);
        aim.y += 0.65 * swing;
        aim.z -= 0.63 * swing;
      }
      aim.applyMatrix4(seat.matrixWorld);
      if (!riding && trailing) aim.y = THREE.MathUtils.lerp(mare.root.position.y, aim.y, push);
      foot.setFromEuler(euler.set(-0.105, side * 0.18, 0, 'YXZ')).premultiply(orientation);
      aim.sub(ball.set(0, courier ? -0.0555 : -0.07, 0.105).applyQuaternion(foot));
      knee.set(side * 0.64, 0, 1);
      solveLimb(hips, bones[thigh], bones[thigh + 1], bones[thigh + 2], aim, knee, foot, w);
      if (human.parts.tails) {
        const tail = side > 0 ? B.tailL : B.tailR;
        // Drape the first panel over the cantle, then down the croup.
        foot.setFromEuler(euler.set(1.27 - anim.post * 2, -side * 0.22, 0, 'YXZ')).premultiply(drape);
        bones[tail].quaternion.slerp(foot, 0.94 * load);
        foot.setFromEuler(euler.set(-0.39, 0, side * 0.23, 'ZXY'));
        bones[tail + 1].quaternion.slerp(foot, 0.9 * load);
      }
    }
    if (!riding) {
      const arm = this.side > 0 ? B.armL : B.armR;
      aim.set(0, 0.14, 0.27).applyMatrix4(seat.matrixWorld);
      elbow.set(0.68 * this.side, -0.64, -0.3);
      solveLimb(bones[B.chest], bones[arm], bones[arm + 1], bones[arm + 2], aim, elbow, null, load);
    }
    if (riding && !anim.weapon && !anim.isPlaying() && !anim.isPlaying('lasso_spin')) {
      // Bring both palms to the two ends of the reins. The chest is
      // already posed, so posting and banking don't break the grip.
      for (const side of sides) {
        const arm = side > 0 ? B.armL : B.armR;
        const palm = anim.reinPalm(side > 0);
        aim.set(side * (courier ? .076 : .042), .325 + anim.post * .5 - anim.forward * .04, .315 + anim.reinGive + anim.forward * .1);
        aim.applyMatrix4(seat.matrixWorld);
        // The thumb runs along hand +Z. Stand it up and leave daylight between the fists.
        foot.setFromEuler(euler.set(courier ? -1.49 : -1.25, -side * .33, 0, 'YXZ')).premultiply(orientation);
        aim.sub(ball.copy(palm.position).applyQuaternion(foot));
        elbow.set(side * 0.54, -0.83, -0.32);
        solveLimb(bones[B.chest], bones[arm], bones[arm + 1], bones[arm + 2], aim, elbow, foot, anim.reinHold);
        palm.updateWorldMatrix(true, false);
      }
      mare.reinTo(anim.reinPalm(true), root, anim.reinHold, anim.reinPalm(false));
      return;
    }
    const hand = riding && courier ? anim.reinPalm(true) : bones[B.handL];
    hand.updateWorldMatrix(true, false);
    mare.reinTo(hand, root, riding ? anim.reinHold : 0);
  }
}
