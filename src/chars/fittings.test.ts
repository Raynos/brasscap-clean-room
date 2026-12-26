import * as THREE from 'three';
import { expect, it } from 'vitest';
import { buildWeapon } from './weapons';

it.each(['lever', 'revolvers', 'coachgun', 'buffalo', 'crank'] as const)('merges each visible fit into the original %s draw', cls => {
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

it.each([['lever', 0.5], ['coachgun', 0.5], ['buffalo', 0.5], ['crank', 0.5], ['revolvers', 0]] as const)('%s: whoever holds it reads every letter of the name', (cls, up) => {
  const [plain, cut] = [buildWeapon(cls), buildWeapon(cls, undefined, 8 | (1 << 4))].map((w) => {
    w.mesh.updateMatrixWorld(true);
    return w.mesh;
  });
  const [a, b, c] = [plain!.geometry.getAttribute('position'), cut!.geometry.getAttribute('position'), cut!.geometry.getAttribute('color')];
  const was = new Set(Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)].join()));
  // from the eye the gun is seen from its left (+x) and, a long one, from above
  const to = new THREE.Vector3(1, up * 2, 0).normalize();
  const ray = new THREE.Raycaster();
  let read = 0, hidden = 0;
  for (let i = 0; i < b.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(b, i);
    if (p.x <= 0 || c.getX(i) > 0.05 || was.has(p.toArray().join())) continue;
    ray.set(p.clone().addScaledVector(to, 1), to.clone().negate());
    const hit = ray.intersectObject(plain!, false)[0];
    if (hit && hit.distance < 1) hidden++;
    else read++;
  }
  expect(read).toBeGreaterThan(60);
  expect(hidden).toBe(0);
});
