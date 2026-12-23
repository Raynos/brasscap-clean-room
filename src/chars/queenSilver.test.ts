import { it, expect } from 'vitest';
import * as T from 'three';
import { SilverVolley, silverBead } from './queenSilver';

it('keeps every drop on its shot in one draw and leaves no ghosts on pool reuse', () => {
  const scene = new T.Group(),
    batch = new SilverVolley(scene),
    drop = silverBead();
  const direction = new T.Vector3(3, 1, -4).normalize(),
    mat = new T.Matrix4(),
    p = new T.Vector3();
  for (const n of [6, 2, 0]) {
    batch.reset();
    for (let i = 0; i < n; i++) {
      drop.position.set(3, i * 2, 8);
      drop.scale.setScalar(0.75);
      batch.add(drop, direction);
      batch.mesh.getMatrixAt(i, mat);
      expect(p.setFromMatrixPosition(mat).distanceTo(drop.position)).toBeLessThan(0.0001);
      expect(p.set(0, -1, 0).transformDirection(mat).distanceTo(direction)).toBeLessThan(0.0001);
    }
    expect(scene.children).toHaveLength(1);
    expect(batch.mesh.count).toBe(n);
    expect(batch.mesh.visible).toBe(n > 0);
  }
  expect((batch.mesh.geometry.attributes.position!.count / 3) * 24 + 26928).toBeLessThan(30000);
  batch.mesh.dispose();
  for (const m of [drop, batch.mesh]) {
    m.geometry.dispose();
    m.material.dispose();
  }
});
