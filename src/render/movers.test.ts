// What is bounded as a body, and what is not.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Crowd } from './crowd';
import { boundMovers } from './movers';

/** A sheet of flame as the bosses' fires have it: small by its shape, and wherever its copies are. */
const flame = (): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), 8);
  m.frustumCulled = false;
  return m;
};

it('a flame on the scene stays as it was made when the crowd hangs there too, and so does the crowd', () => {
  const scene = new THREE.Scene();
  const fire = flame();
  const crowd = new Crowd(new THREE.MeshBasicMaterial(), [], 30).mesh;
  scene.add(fire, crowd);
  scene.updateMatrixWorld();
  boundMovers(scene, 100);
  expect(fire.frustumCulled).toBe(false);
  expect(fire.boundingSphere).toBeNull();
  expect(crowd.frustumCulled).toBe(false);
});

it('what a body with bones holds still goes with the body', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const bone = new THREE.Bone();
  bone.position.set(40, 1, 0);
  const body = new THREE.SkinnedMesh(new THREE.BoxGeometry(0.5, 1.8, 0.5), new THREE.MeshBasicMaterial());
  body.frustumCulled = false;
  body.add(bone);
  body.bind(new THREE.Skeleton([bone]));
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6), new THREE.MeshBasicMaterial());
  gun.frustumCulled = false;
  bone.add(gun);
  root.add(body);
  scene.add(root);
  scene.updateMatrixWorld();
  boundMovers(scene, 200);
  expect(body.frustumCulled).toBe(true);
  expect(gun.frustumCulled).toBe(true);
  expect((gun as unknown as { boundingSphere: THREE.Sphere }).boundingSphere.clone().applyMatrix4(gun.matrixWorld).center.x).toBeCloseTo(40, 1);
});
