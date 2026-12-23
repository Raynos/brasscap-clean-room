import * as T from 'three';
import { expect, it } from 'vitest';
import { QueenBody, restingPose } from './queenBody';
import { SilverVolley, silverBead } from './queenSilver';

it('carries one plume from the lips along the moving car, then clears it on interruption or expiry', () => {
  const body = new QueenBody(), p = restingPose();
  p.move = 'breath';
  p.raised = 1;
  p.t = 4;
  body.pose(p);
  const parent = body.mesh;
  parent.position.set(22, 9, -7);
  parent.rotation.y = 1.2;
  const mouth = new T.Vector3(26, 13, -10), roof = new T.Vector3(38, 10, -10);
  expect(parent.getObjectByName('River mist')).toBeUndefined();
  body.exhale(mouth, roof, roof, 0.07);
  const cloud = parent.getObjectByName('River mist') as T.Mesh;
  expect(cloud.visible).toBe(true);
  expect(cloud.localToWorld(new T.Vector3(0, 0, -1)).distanceTo(mouth)).toBeLessThan(1e-5);
  expect(cloud.scale.z * 2).toBeLessThan(3);
  p.t += 0.53;
  body.pose(p);
  expect(cloud.visible).toBe(false);
  body.exhale(mouth, roof, roof, 0.6);
  expect(parent.getObjectByName('River mist')).toBe(cloud);
  expect(cloud.visible).toBe(true);
  expect(cloud.scale.z * 2).toBeGreaterThan(mouth.distanceTo(roof));
  parent.position.z += 4;
  const tail = cloud.localToWorld(new T.Vector3(0, 0, -1));
  const front = cloud.localToWorld(new T.Vector3(0, 0, 1));
  expect(tail.z).toBeCloseTo(mouth.z + 4);
  expect(front.sub(tail).normalize().dot(roof.clone().sub(mouth).normalize())).toBeCloseTo(1);
  p.limp = 0.1;
  body.pose(p);
  expect(cloud.visible).toBe(false);
  body.dispose();
  expect(cloud.parent).toBeNull();
});

it('fits both skins, a full shot pool, the hanging bead and the breath inside the phone allowance together', () => {
  const body = new QueenBody();
  const batch = new SilverVolley(new T.Group());
  const drop = silverBead();
  body.exhale(new T.Vector3(), new T.Vector3(0, 0, 15), new T.Vector3(0, 0, 9), 0.4);
  const cloud = body.mesh.getObjectByName('River mist') as T.Mesh;
  let triangles = 0;
  const buffers = new Set<ArrayBufferLike>([body.mesh.skeleton.boneMatrices!.buffer, batch.mesh.instanceMatrix.array.buffer]);
  const meshes = [body.mesh, body.shadow, batch.mesh, drop, cloud];
  for (const mesh of meshes) {
    const g = mesh.geometry;
    triangles += g.index!.count / 3 * (mesh === batch.mesh ? batch.mesh.instanceMatrix.count : 1);
    buffers.add(g.index!.array.buffer);
    for (const a of Object.values(g.attributes)) buffers.add(a.array.buffer);
  }
  const bytes = [...buffers].reduce((sum, b) => sum + b.byteLength, 0);
  if (process.env.QUEEN) console.log({ bytes, triangles });
  expect(bytes).toBeLessThanOrEqual(700000);
  expect(triangles).toBeLessThanOrEqual(30000);
  expect(meshes.length).toBeLessThanOrEqual(6);
  body.dispose();
  batch.mesh.dispose();
  for (const m of [drop, batch.mesh]) {
    m.geometry.dispose();
    m.material.dispose();
  }
});
