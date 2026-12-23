import * as THREE from 'three';
import { Hand, type PoseName } from '../../src/story/props/hand';

const hand = (pose: PoseName, o: ConstructorParameters<typeof Hand>[0]) => () => {
  const g = new THREE.Group();
  g.add(new Hand(o).pose(pose).root);
  return g;
};
const sam = { skin: 0x7a4a2e, sleeve: { col: 0x8a332a, from: 0.13, rolled: true } };
export const SHOW: Record<string, () => THREE.Object3D | Promise<THREE.Object3D>> = {
  'hand-fist': hand('fist', sam),
  'hand-easy': hand('easy', sam),
  'hand-flat': hand('flat', { skin: 0xb0805a, glove: 0x2a201c }),
  'hand-point': hand('point', { skin: 0xb0805a, worn: 1, left: true }),
  'hand-pinch': hand('pinch', { skin: 0x7a4a2e }),
};
import { Chain, cuff, rope } from '../../src/story/props/things';
import { room } from '../../src/story/props/stuff';
room.warm.value.set(3.2, 1.3, 0.35);
room.warmDir.value.set(0.6, -0.1, -0.7).normalize();
room.cool.value.set(0.16, 0.17, 0.3);
/** The board's first picture: the hand on the cord, cuff and chain. */
SHOW.cord = () => {
  const g = new THREE.Group();
  const h = new Hand(sam).pose('fist');
  h.wrist(0.05, -0.55);
  // thumb up, palm away from us, the arm from the lower left
  h.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.25, 0, -1).normalize(), new THREE.Vector3(-1, 0, -0.25).normalize(), new THREE.Vector3(0, 1, 0)));
  g.add(h.root);
  const c = cuff();
  c.position.y = 0.045;
  h.bones[1]!.add(c);
  g.updateMatrixWorld(true);
  const ch = new Chain(9);
  const at = c.localToWorld(new THREE.Vector3(0.05, -0.03, 0.004));
  for (let i = 0; i < 90; i++) ch.update(1 / 60, at);
  g.add(ch.root);
  const r = rope(1.4);
  r.position.copy(h.root.localToWorld(new THREE.Vector3(0.026, -0.104, 0))).setY(0.6);
  g.add(r);
  return g;
};
SHOW.cuff = () => cuff(0.6);
