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
