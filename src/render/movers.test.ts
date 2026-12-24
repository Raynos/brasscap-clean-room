import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { boundMovers, footprints } from './movers';
import { keepPlaces } from './places';

const body = (x: number) => {
  const root = new THREE.Group();
  const bones = [new THREE.Bone(), new THREE.Bone()];
  bones[0]!.add(bones[1]!);
  bones[1]!.position.y = 1;
  const g = new THREE.BoxGeometry(0.5, 1, 0.5);
  const n = g.attributes.position!.count * 4;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.25), 4));
  const skeleton = new THREE.Skeleton(bones);
  const skins = [0, 1].map(() => Object.assign(new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()), { frustumCulled: false }));
  root.add(bones[0]!, ...skins);
  for (const s of skins) s.bind(skeleton, new THREE.Matrix4());
  root.position.x = x;
  const hat = Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2)), { frustumCulled: false });
  bones[1]!.add(hat);
  return { root, bones, skins, hat };
};
const at = (m: THREE.Mesh) => (m as THREE.SkinnedMesh).boundingSphere!.clone().applyMatrix4(m.matrixWorld).center.toArray().map((v) => +v.toFixed(3));

it('bounds every body and what it wears, whenever and however it comes, and does not go through the whole scene for it', () => {
  const scene = new THREE.Scene();
  const crowd = new THREE.Group();
  const first = body(5);
  crowd.add(first.root);
  scene.add(crowd);
  keepPlaces(scene);
  let frame = 0;
  const pass = (n: number) => {
    for (let i = 0; i < n; i++) {
      scene.updateMatrixWorld();
      boundMovers(scene, ++frame);
    }
  };
  pass(1);
  expect([...first.skins, first.hat].map((m) => m.frustumCulled)).toEqual([true, true, true]);
  expect(at(first.skins[0]!)).toEqual([5, 0.5, 0]);
  expect(at(first.hat)).toEqual([5, 0.5, 0]);
  expect(footprints.length).toBe(10);

  // one hung on a group, put together before it is hung there; and a second hat for the first
  const whole = vi.spyOn(scene, 'traverse');
  const next = body(9);
  const late = new THREE.Group();
  late.add(next.root);
  crowd.add(late);
  const other = Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2)), { frustumCulled: false });
  first.bones[0]!.add(other);
  pass(31);
  expect([next.skins[0]!, next.skins[1]!, next.hat, other].map((m) => m.frustumCulled)).toEqual([true, true, true, true]);
  expect(at(next.hat)).toEqual([9, 0.5, 0]);

  // it moves, and its bounds go with it
  next.root.position.x = 12;
  pass(1);
  expect(at(next.skins[1]!)).toEqual([12, 0.5, 0]);

  // hidden: no shade under it; gone: as it was; back again: bound again
  next.root.visible = false;
  pass(1);
  expect(footprints.length).toBe(10);
  next.root.visible = true;
  late.remove(next.root);
  pass(1);
  expect([next.skins[0]!, next.hat].map((m) => m.frustumCulled)).toEqual([false, false]);
  late.add(next.root);
  pass(31);
  expect([next.skins[0]!, next.hat].map((m) => m.frustumCulled)).toEqual([true, true]);

  // the skin its hat was counted to is taken off, and the other stays
  next.root.remove(next.skins[0]!);
  pass(32);
  expect([next.skins[1]!, next.hat].map((m) => m.frustumCulled)).toEqual([true, true]);
  expect(whole).not.toHaveBeenCalled();
});
