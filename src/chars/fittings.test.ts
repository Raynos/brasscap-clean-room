import * as THREE from 'three';
import { expect, it } from 'vitest';
import { buildWeapon } from './weapons';

it.each(['lever', 'revolvers', 'coachgun', 'buffalo'] as const)('merges each visible fit into the original %s draw', cls => {
  const base = buildWeapon(cls);
  for (const mask of [1, 2, 4, 7]) {
    const gun = buildWeapon(cls, undefined, mask);
    expect(gun.mesh.children.length).toBe(0);
    expect(gun.mesh.material).toBe(base.mesh.material);
    expect(gun.mesh.geometry.getAttribute('position').count).toBeGreaterThan(base.mesh.geometry.getAttribute('position').count);
    expect(gun.tip).toEqual(base.tip);
    gun.mesh.geometry.dispose();
  }
  base.mesh.geometry.dispose();
});

it.each(['lever', 'revolvers', 'coachgun', 'buffalo'] as const)('%s: the name stands clear of the wood and iron it is let into, on both sides', cls => {
  const [plain, cut] = [buildWeapon(cls), buildWeapon(cls, undefined, 8 | (1 << 4))].map((w) => {
    w.mesh.updateMatrixWorld(true);
    return w.mesh;
  });
  const [a, b] = [plain!.geometry.getAttribute('position'), cut!.geometry.getAttribute('position')];
  const was = new Set(Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)].join()));
  const ray = new THREE.Raycaster();
  let seen = 0, hidden = 0;
  for (let i = 0; i < b.count; i++) {
    if (was.has([b.getX(i), b.getY(i), b.getZ(i)].join())) continue;
    const p = new THREE.Vector3().fromBufferAttribute(b, i), side = Math.sign(p.x);
    ray.set(new THREE.Vector3(side, p.y, p.z), new THREE.Vector3(-side, 0, 0));
    const hit = ray.intersectObject(plain!, false)[0];
    if (hit && Math.abs(hit.point.x) > Math.abs(p.x) && Math.abs(p.x) > 0.0215 - (cls === 'revolvers' ? 0.0085 : 0)) hidden++;
    else seen++;
  }
  expect(seen).toBeGreaterThan(200);
  expect(hidden).toBe(0);
});
