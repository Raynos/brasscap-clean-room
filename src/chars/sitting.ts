import { Euler, type Object3D, Quaternion, Vector3 } from 'three';
import type { ClipDef, Key } from './humanAnim';
import type { Humanoid } from './humanoid';
import { solveLimb, twoBone } from './rig';
import { B, HUMAN } from './skeleton';

/** Top and centre of the seat above and ahead of the actor's floor mark,
 * in parent metres. The actor's scale changes the legs, never the furniture. */
export interface Seat { y: number; z: number }

export const COACH_POSES = [
  'sit_wall', 'sit_window', 'sit_heavy', 'sit_head', 'sit_straight',
  'sit_door', 'sit_sprawl', 'sit_asleep', 'sit_round',
] as const;

type Posture = {
  torso: number; turn: number; roll: number;
  nod: number; look: number; tilt: number;
  boots: [number, number]; arms?: Key['r'];
};

function posture(torso: number, turn: number, roll: number, nod: number, look: number, tilt: number,
  boots: [number, number], arms?: Key['r']): Posture {
  return { torso, turn, roll, nod, look, tilt, boots, arms };
}

// Each pair of boot marks is measured from the seat centre. The free poses
// are also used after the rescue, when no wrist targets have been supplied.
const poses: Record<string, Posture> = {
  sit: posture(.13, .07, 0, .04, -.17, .03, [.39, .51]),
  sit_lean: posture(.65, -.08, -.06, .28, .17, .03, [.37, .42], {
    armL: [-.14, -.25, .31], armR: [-.17, .23, -.33], foreL: [-1.54, 0, 0], foreR: [-1.35, 0, 0],
  }),
  sit_cards: posture(.33, .19, .03, .31, -.24, -.05, [.36, .48], {
    armL: [-.81, -.56, .28], foreL: [-1.59, 0, 0], armR: [-.54, .16, -.25], foreR: [-.94, 0, 0],
  }),
  sit_stool: posture(.25, -.36, -.04, -.14, -.53, .07, [.107, .138], {
    armR: [-.92, .12, -.37], foreR: [-1.08, 0, 0],
  }),
  sit_wall: posture(-.1, .09, .025, .1, -.39, .04, [.37, .46]),
  sit_window: posture(.39, -.48, -.08, -.57, -.84, .09, [.43, .33]),
  sit_heavy: posture(-.17, -.06, .048, .55, .13, -.09, [.53, .44], {
    armL: [-.24, -.17, .52], foreL: [-1.28, 0, 0],
  }),
  sit_head: posture(.82, .13, -.16, .45, .08, -.25, [.38, .41], {
    armR: [-.38, .37, -.39], foreR: [-2.46, 0, 0], handR: [-.4, 0, 0],
  }),
  sit_straight: posture(.01, -.025, 0, -.09, .08, 0, [.43, .42]),
  sit_door: posture(.45, .56, -.11, -.2, .81, -.06, [.34, .47]),
  sit_sprawl: posture(-.13, .19, -.07, .27, -.43, .08, [.67, .34], {
    armR: [-.31, .11, -.49], foreR: [-1.24, 0, 0],
  }),
  // Local right is -x. A positive roll lowers the right shoulder.
  sit_asleep: posture(.16, .11, .33, .39, -.18, .41, [.52, .49]),
  sit_round: posture(.51, -.18, .095, .43, -.2, .13, [.32, .37]),
};

export const SEAT_CLIPS: Record<string, ClipDef> = {};
for (const [name, p] of Object.entries(poses)) {
  const keys: Key[] = [0, .5, 1].map(t => {
    const breath = t === .5 ? .022 : -.012;
    return { t, r: {
      hips: [0, 0, 0], spine: [.52 * p.torso, .45 * p.turn, .6 * p.roll],
      chest: [.48 * p.torso + breath, .55 * p.turn, .4 * p.roll],
      neck: [p.nod * .31, p.look * .38, p.tilt * .38],
      head: [p.nod * .69 - breath, p.look * .62, p.tilt * .62],
      armL: [-.38, -.29, .23], foreL: [-.97, 0, 0], handL: [.18, 0, 0],
      armR: [-.32, .34, -.22], foreR: [-1.13, 0, 0], handR: [.19, 0, 0],
      ...p.arms,
    } };
  });
  SEAT_CLIPS[name] = { dur: 3.25 + .62 * Math.abs(p.look), loop: true, fadeIn: 0, fadeOut: .25, keys };
}

const knee = { root: 0, mid: 0 };
const mix = (v: number, goal: number, w: number) => v + (goal - v) * w;
export function sitOn(h: Humanoid, name: string, seat: Seat | null, w: number) {
  const { rot, off } = h.rig;
  const scale = h.root.scale.y;
  const top = (seat?.y ?? (name === 'sit_stool' ? .74 : .46)) / scale;
  const z = (seat?.z ?? 0) / scale;
  const cushion = .127;
  const hip = top + cushion;
  off[0] *= 1 - w;
  off[1] = mix(off[1], hip - HUMAN.hipY, w);
  off[2] = mix(off[2], z + .035, w);
  for (let i = 0; i < 2; i++) {
    const th = (i ? B.thighR : B.thighL) * 3;
    const dz = poses[name].boots[i] - .035;
    const dy = hip - .03 - .07 - (name === 'sit_stool' ? top * .34 : 0);
    twoBone(HUMAN.thigh, HUMAN.shin, Math.hypot(dy, dz), knee);
    const thigh = -Math.atan2(dz, dy) - knee.root;
    const yaw = (i ? -1 : 1) * (name === 'sit_heavy' ? .25 : .116);
    rot[th] = mix(rot[th], thigh, w);
    rot[th+1] *= 1 - w;
    rot[th+2] *= 1 - w;
    rot[th+3] = mix(rot[th+3], knee.mid, w);
    rot[th+6] = mix(rot[th+6], -thigh - knee.mid, w);
    rot[th+7] = mix(rot[th+7], yaw, w);
  }
}

/** Lay the upper panels along the thighs before dropping the hems over
 * the front edge. These bones share the pelvis, independent of spine sway. */
export function seatCloth(h: Humanoid, w: number, stool: boolean) {
  const { rot, off } = h.rig;
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1;
    const tail = (i ? B.tailR : B.tailL) * 3;
    const front = (i ? B.coatR : B.coatL) * 3;
    // The stool has no back. Let the tails clear the drum and fall plumb.
    rot[tail] = mix(rot[tail], stool ? .18 : -1.58, w);
    rot[tail+2] = mix(rot[tail+2], .075 * side, w);
    rot[tail+3] = mix(rot[tail+3], stool ? -.18 : 1.46, w);
    rot[tail+5] *= 1 - w;
    // The repainted courier's waist seam now holds more of the pelvis.
    // Lift the fold at the seat, giving the same amount back at the knee.
    off[tail+1] += (stool ? .012 : .329) * w;
    if (!stool) off[tail+5] -= .196 * w;
    off[tail+2] += (stool ? -.16 : .245) * w;
    // Closed skirts use increasing panel weights from waist to hem. Bring
    // the pleats forward as a tube. A rigid 90-degree rotation sends the
    // whole skirt straight out in front of the knees.
    const dress = h.look.coat === 'dress';
    rot[front] = mix(rot[front], dress ? -.075 : -1.38, w);
    if (dress) {
      off[front+1] += .51 * w;
      off[front+2] += .425 * w;
    }
    rot[front+2] = mix(rot[front+2], .12 * side, w);
  }
  const back = B.coatB * 3;
  if (h.look.coat === 'dress') {
    rot[back] = mix(rot[back], -.06, w);
    off[back+1] += .429 * w;
    off[back+2] += .66 * w;
  } else rot[back] = mix(rot[back], -1.54, w);
}

/** The sling's local bore has 1.1 radians of elevation. Rest its centre
 * across the lap in pelvis space without detaching the gun or changing hands. */
export class LapSling {
  private position = new Vector3();
  private rotation = new Quaternion();
  private active = false;

  update(h: Humanoid, sitting: boolean) {
    const back = h.sockets.back;
    if (!sitting || !back.children.length) {
      if (this.active) {
        back.position.copy(this.position);
        back.quaternion.copy(this.rotation);
        this.active = false;
      }
      return;
    }
    if (!this.active) {
      this.position.copy(back.position);
      this.rotation.copy(back.quaternion);
      this.active = true;
    }
    const hips = h.rig.bones[B.hips], chest = back.parent!;
    hips.localToWorld(back.position.set(0, .113, .288));
    chest.worldToLocal(back.position);
    chest.getWorldQuaternion(back.quaternion).invert();
    hips.getWorldQuaternion(facing);
    back.quaternion.multiply(facing).multiply(orientation.setFromEuler(angles.set(0, 0, -1.1)));
  }
}

export type HandSide = 'L' | 'R';
export interface Contact {
  point: Vector3;
  wrist: boolean;
  grip?: { handle: Object3D; marker: Object3D; roll: number };
}
const shaft = new Vector3(), axis = new Vector3(), tilt = new Quaternion();
const target = new Vector3(), offset = new Vector3();
const temple = new Vector3();
const cradle = { point: temple, wrist: false };
const elbowL = new Vector3(.74, -1, -.6), elbowR = new Vector3(-.74, -1, -.6);
const orientation = new Quaternion(), angles = new Euler(), facing = new Quaternion();

/** The supplied point remains live, including when its train car moves. */
export function holdPoint(h: Humanoid, side: HandSide, contact: Contact, weight = 1) {
  const b = h.rig.bones;
  const left = side === 'L', arm = left ? B.armL : B.armR;
  const socket = left ? h.sockets.handL : h.sockets.handR;
  b[B.chest].updateWorldMatrix(true, false);
  h.root.getWorldQuaternion(facing);
  orientation.setFromEuler(angles.set(-1.32, left ? -.38 : .38, 0, 'YXZ')).premultiply(facing);
  if (contact.grip) {
    const { handle, marker } = contact.grip;
    handle.getWorldPosition(contact.point);
    // The shaft can turn freely in the fist. Apply only the swing from
    // the natural hand axis so a twist of the prop never rolls the wrist.
    shaft.set(0,1,0).transformDirection(handle.matrixWorld);
    axis.set(0,1,0).applyQuaternion(marker.quaternion).applyQuaternion(socket.quaternion).applyQuaternion(orientation);
    orientation.premultiply(tilt.setFromUnitVectors(axis, shaft));
    if (contact.grip.roll) orientation.premultiply(tilt.setFromAxisAngle(shaft, contact.grip.roll));
  }
  target.copy(contact.point);
  if (!contact.wrist) {
    offset.copy(socket.position);
    if (contact.grip) offset.add(axis.copy(contact.grip.marker.position).applyQuaternion(socket.quaternion));
    offset.multiplyScalar(h.root.matrixWorld.getMaxScaleOnAxis()).applyQuaternion(orientation);
    target.sub(offset);
  }
  // Protract the shoulder by at most five centimetres for a distant cuff.
  // The skeleton is rebuilt at the next tick, so this never accumulates.
  const shoulder = b[arm].position;
  b[B.chest].worldToLocal(offset.copy(target)).sub(shoulder);
  const length = offset.length();
  const slack = length - (HUMAN.upperArm + HUMAN.foreArm - .002);
  if (slack > 0) shoulder.addScaledVector(offset, weight * Math.min(slack, .05) / length);
  solveLimb(b[B.chest], b[arm], b[arm+1], b[arm+2], target, left ? elbowL : elbowR, orientation, weight);
}

export function cradleHead(h: Humanoid) {
  h.rig.bones[B.head].localToWorld(temple.set(-.106, .078, .047));
  holdPoint(h, 'R', cradle);
}
