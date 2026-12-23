// The one human skeleton: bone indices, rest offsets and the lengths the
// animation and the game lean on. Every part of a body (head, hands, coats,
// plate) is modelled in this rest pose and skinned to these bones.
import type { BoneDef } from './rig';

export const B = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  armL: 5,
  foreL: 6,
  handL: 7,
  armR: 8,
  foreR: 9,
  handR: 10,
  thighL: 11,
  shinL: 12,
  footL: 13,
  thighR: 14,
  shinR: 15,
  footR: 16,
  coatB: 17,
  coatL: 18,
  coatR: 19,
  // the split tail of a duster: two panels, two joints each
  tailL: 20,
  tailL2: 21,
  tailR: 22,
  tailR2: 23,
  // the revolvers riding in the holsters (scaled away when they are in the hand)
  gunL: 24,
  gunR: 25,
  // loose ends of a neckerchief
  scarf: 26,
  // the whole of a hat, about the middle of its band: a clip can lift it off the head (V3 bodies: Folk sets where it sits)
  hat: 27,
} as const;

export const HUMAN = {
  hipY: 0.98,
  thigh: 0.45,
  shin: 0.43,
  upperArm: 0.29,
  foreArm: 0.26,
  shoulderX: 0.215,
  shoulderY: 1.47,
  hipX: 0.1,
  eyeY: 1.72,
};

export const BONES: BoneDef[] = [
  { name: 'hips', parent: -1, pos: [0, HUMAN.hipY, 0] },
  { name: 'spine', parent: 0, pos: [0, 0.11, 0] },
  { name: 'chest', parent: 1, pos: [0, 0.19, 0] },
  { name: 'neck', parent: 2, pos: [0, 0.25, 0] },
  { name: 'head', parent: 3, pos: [0, 0.08, 0] },
  { name: 'armL', parent: 2, pos: [HUMAN.shoulderX, 0.19, 0] },
  { name: 'foreL', parent: 5, pos: [0, -HUMAN.upperArm, 0] },
  { name: 'handL', parent: 6, pos: [0, -HUMAN.foreArm, 0] },
  { name: 'armR', parent: 2, pos: [-HUMAN.shoulderX, 0.19, 0] },
  { name: 'foreR', parent: 8, pos: [0, -HUMAN.upperArm, 0] },
  { name: 'handR', parent: 9, pos: [0, -HUMAN.foreArm, 0] },
  { name: 'thighL', parent: 0, pos: [HUMAN.hipX, -0.03, 0] },
  { name: 'shinL', parent: 11, pos: [0, -HUMAN.thigh, 0] },
  { name: 'footL', parent: 12, pos: [0, -HUMAN.shin, 0] },
  { name: 'thighR', parent: 0, pos: [-HUMAN.hipX, -0.03, 0] },
  { name: 'shinR', parent: 14, pos: [0, -HUMAN.thigh, 0] },
  { name: 'footR', parent: 15, pos: [0, -HUMAN.shin, 0] },
  { name: 'coatB', parent: 0, pos: [0, 0.04, -0.1] },
  { name: 'coatL', parent: 0, pos: [0.15, 0.04, 0.02] },
  { name: 'coatR', parent: 0, pos: [-0.15, 0.04, 0.02] },
  { name: 'tailL', parent: 0, pos: [0.1, -0.02, -0.08] },
  { name: 'tailL2', parent: 20, pos: [0, -0.3, -0.03] },
  { name: 'tailR', parent: 0, pos: [-0.1, -0.02, -0.08] },
  { name: 'tailR2', parent: 22, pos: [0, -0.3, -0.03] },
  { name: 'gunL', parent: 11, pos: [0.15, -0.1, 0] },
  { name: 'gunR', parent: 14, pos: [-0.15, -0.1, 0] },
  { name: 'scarf', parent: 2, pos: [-0.035, 0.32, -0.12] },
  { name: 'hat', parent: 4, pos: [0, 0.15, 0.01] },
];

/** Rest heights of the joints (metres at height 1), for modelling against. */
export const REST = {
  shoulderY: 1.47,
  elbowY: 1.47 - HUMAN.upperArm,
  wristY: 1.47 - HUMAN.upperArm - HUMAN.foreArm,
  hipJointY: HUMAN.hipY - 0.03,
  kneeY: HUMAN.hipY - 0.03 - HUMAN.thigh,
  ankleY: HUMAN.hipY - 0.03 - HUMAN.thigh - HUMAN.shin,
};
