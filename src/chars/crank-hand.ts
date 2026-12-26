// The off hand of a crank gun: where it is with the drum by its rim (for the
// hands at the eye as for the body's), and a body's own left arm at the work.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { DRUM } from './crank-parts';
import { B, type Humanoid } from './humanoid';
import { solveLimb } from './rig';
import type { WeaponModel } from './weapons';

/** A drum being changed (game/hands-logic.ts `drumPhase` has the beats): 0..1 each. */
export interface DrumPhase {
  /** 0 out of the picture (down by the belt) to 1 at the drum's seat. */
  hand: number;
  /** 0 on the seat to 1 well clear above it. */
  lift: number;
  /** 0 locked to 1 turned free. */
  twist: number;
  /** It is off its seat, in the hand. */
  held: boolean;
  /** The other place that hand can be: 1 on the crank, 0 off it. */
  crank: number;
}

/** The middle of a drum held by its rim, as a full plate is (four fingers under it and the thumb over), from the hand that has it. */
export const PLATE = [0, 0.002, 0.088] as const;
const _m = new Matrix4();
/** In from the left and a little from behind. */
const TURN = new Matrix4().makeRotationY(-Math.PI / 2 + 0.35);
const BACK = new Matrix4().makeTranslation(-PLATE[0], -PLATE[1], -PLATE[2]);
/** That hand in the gun's own space, with the drum lifted and turned so far. */
export function plateHand(lift: number, twist: number, out: Matrix4): Matrix4 {
  return out.makeTranslation(DRUM.x + 0.03 * lift, (DRUM.y + DRUM.top) / 2 + 0.08 * lift, DRUM.z)
    .multiply(_m.makeRotationZ(-0.16 * lift)).multiply(_m.makeRotationY(-0.42 * twist)).multiply(TURN).multiply(BACK);
}
const SEATED = plateHand(0, 0, new Matrix4()).invert();
/** What the drum has moved by, with the hand here (both in the gun's space). */
export function plateMoved(hand: Matrix4, out: Matrix4): Matrix4 {
  return out.multiplyMatrices(hand, SEATED);
}

/** From a hand flat under a plate to the same hand round a grip, and from a fist on the crank to it. */
const FLAT = new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(0.042, -0.008, 0);
const FLAT_BACK = FLAT.clone().invert();
const ROUND = new Matrix4().makeRotationZ(Math.PI / 2);
/** How far below a grip's top the middle of the fist is. */
const PALM = 0.045;

const gun = new Matrix4(), m = new Matrix4(), sock = new Matrix4(), one = new Vector3(1, 1, 1);
const at = new Vector3(), belt = new Vector3(), off = new Vector3(), s = new Vector3();
const q = new Quaternion(), r = new Quaternion(), low = new Quaternion();
const elbow = new Vector3(0.62, -1, -0.3);

/** The left arm of whoever holds it: round with the crank, or off it for a drum (`phase`). */
export function crankHand(h: Humanoid, w: WeaponModel, phase: DrumPhase | null, weight: number): void {
  const b = h.rig.bones, chest = b[B.chest]!, k = h.root.scale.y;
  chest.updateWorldMatrix(true, false);
  w.mesh.updateWorldMatrix(true, false);
  w.mesh.matrixWorld.decompose(at, q, s);
  gun.compose(at, q, one);
  const drum = phase && phase.hand > 0;
  if (drum) m.copy(plateHand(phase.lift, phase.twist, m)).multiply(FLAT);
  else m.copy(ROUND).setPosition(w.support.x - PALM, w.support.y, w.support.z);
  m.decompose(at, q, s);
  at.multiplyScalar(k).applyQuaternion(r.setFromRotationMatrix(gun)).add(off.setFromMatrixPosition(gun));
  q.premultiply(r);
  const there = phase ? (drum ? phase.hand : phase.crank) : 1;
  if (there < 1) {
    belt.set(0.25, -0.34, 0.12).applyMatrix4(chest.matrixWorld);
    at.lerpVectors(belt, at, there);
    chest.getWorldQuaternion(low);
    q.slerp(low, (1 - there) * 0.5);
  }
  const socket = h.sockets.handL;
  q.multiply(r.copy(socket.quaternion).invert());
  at.sub(off.copy(socket.position).multiplyScalar(k).applyQuaternion(q));
  solveLimb(chest, b[B.armL]!, b[B.foreL]!, b[B.handL]!, at, elbow, q, weight);
  if (!phase?.held && !(drum && phase.twist > 0)) return void w.action?.drum(null);
  // the drum is wherever the hand has come to
  b[B.armL]!.updateMatrixWorld(true);
  socket.updateWorldMatrix(true, false);
  socket.matrixWorld.decompose(at, q, s);
  off.setFromMatrixPosition(gun);
  at.sub(off).applyQuaternion(r.setFromRotationMatrix(gun).invert()).divideScalar(k);
  sock.compose(at, q.premultiply(r), one).multiply(FLAT_BACK);
  w.action?.drum(plateMoved(sock, m));
}
