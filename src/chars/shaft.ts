import { Matrix4, Object3D, Vector3 } from 'three';
import type { Humanoid } from './humanoid';
import { B } from './skeleton';

/** Centre and axis of a 32 mm shaft in the file-backed hand, in socket space. */
export function shaftGrip(marker: Object3D, side: 'L' | 'R'): void {
  const dir = side === 'R' ? 1 : -1;
  marker.position.set(.028 * dir, -.03, -.018);
  marker.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-.04 * dir, 1, .69).normalize());
}

const shaft = new Object3D();
shaftGrip(shaft, 'R');
shaft.rotateY(Math.PI / 2);
shaft.updateMatrix();
const local = new Matrix4(), offset = new Matrix4();

/** The short coat has no back skirt. Its spare bone carries the work hammer
 * at the belt in the bind pose, or in the fist when the hand is free. */
export function carryHammer(h: Humanoid, at: [number, number, number], free: boolean): void {
  const hand = h.sockets.handR;
  hand.userData.hammer = free && !hand.children.length && hand.userData.gripCurl == null;
  const b = h.rig.bones[B.coatB]!;
  if (!hand.userData.hammer) {
    // A chair folds the coat bones over the knees. Leave this one at the belt.
    b.position.copy(h.rig.rest[B.coatB]!);
    b.quaternion.identity();
    return;
  }
  // Let the weight straighten the elbow. Tip the fist, keeping the maul
  // low and outside the holster as the arm swings.
  h.rig.bones[B.armR].rotateZ(h.parts.tails ? -.28 : -.12);
  h.rig.bones[B.foreR].rotateX(.20);
  h.rig.bones[B.handR].rotateX(.93);
  hand.updateWorldMatrix(true, false);
  const bind = h.rig.skeleton.boneInverses[B.coatB]!;
  offset.makeTranslation(-at[0], -at[1], -at[2]).multiply(local.copy(bind).invert());
  local.copy(b.parent!.matrixWorld).invert().multiply(hand.matrixWorld).multiply(shaft.matrix).multiply(offset);
  local.decompose(b.position, b.quaternion, b.scale);
  b.updateWorldMatrix(false, false);
}
