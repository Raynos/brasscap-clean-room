import { Euler, Quaternion, Vector3 } from 'three';
import { B, type Humanoid } from './humanoid';
import { ease } from './loading';
import { solveLimb } from './rig';

const target = new Vector3(), pole = new Vector3();
const turn = new Quaternion(), world = new Quaternion(), angle = new Euler();

/** In the body's own ground plane. The palm stays back as the weight
 * transfers to the front boot. The trailing toe leaves the dirt last. */
export function supportRise(h: Humanoid, u: number, weight: number, mirror: boolean) {
  const b = h.rig.bones, s = mirror ? -1 : 1;
  const palm = weight * ease((u - .08) / .13) * ease((.535 - u) / .13);
  if (palm) {
    const i = mirror ? B.armR : B.armL;
    h.root.localToWorld(target.set(s * .41, .058, -.82));
    // Brace outward in the ground plane. A pole fixed to the twisting
    // chest drove the elbow into the dirt before the palm took the load.
    h.root.getWorldQuaternion(world);
    const push = ease((u - .19) / .23);
    pole.set(s * (.9 - .4 * push), -.02 - .15 * push, -.4 - .6 * push)
      .applyQuaternion(world).applyQuaternion(b[B.chest].getWorldQuaternion(turn).invert());
    turn.setFromEuler(angle.set(-1.42, 1.03 * s, 0, 'YXZ')).premultiply(world);
    solveLimb(b[B.chest], b[i], b[i + 1], b[i + 2], target, pole, turn, palm);
    b[i].updateMatrixWorld(true);
  }
  const gather = ease((u - .175) / .16);
  const front = weight * gather;
  if (!front) return;
  const i = mirror ? B.thighR : B.thighL;
  h.root.localToWorld(target.set(.139 * s, .07 + .035 * Math.sin(Math.PI * gather), .117));
  turn.copy(h.root.getWorldQuaternion(world));
  solveLimb(b[B.hips], b[i], b[i + 1], b[i + 2], target, pole.set(.32*s, 0, 1), turn, front);
  b[i].updateMatrixWorld(true);

  const back = weight * ease((u - .36) / .18);
  if (!back) return;
  const j = mirror ? B.thighL : B.thighR;
  const step = ease((u - .67) / .265);
  const pitch = 1.21 * (1 - step);
  const y = .07 * Math.cos(pitch) + .16 * Math.sin(pitch) + .066 * Math.sin(Math.PI * step);
  h.root.localToWorld(target.set(-s * (.18 - .07 * step), y, -.546 + .478 * step));
  turn.setFromEuler(angle.set(pitch, 0, 0)).premultiply(world);
  solveLimb(b[B.hips], b[j], b[j + 1], b[j + 2], target, pole.set(-.35*s, 0, 1), turn, back);
  b[j].updateMatrixWorld(true);
}
