import { it, expect } from 'vitest';
import * as T from 'three';
import { SilverVolley, silverBead, riverSpray } from './queenSilver';
import type { Burst } from '../game/vfx';

it('keeps every drop on its shot in one draw and leaves no ghosts on pool reuse', () => {
  const scene = new T.Group(),
    batch = new SilverVolley(scene),
    drop = silverBead();
  const direction = new T.Vector3(3, 1, -4).normalize(),
    mat = new T.Matrix4(),
    p = new T.Vector3();
  for (const n of [SilverVolley.most, 6, 2, 0]) {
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
  const geo = batch.mesh.geometry;
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(p);
  expect(size.y).toBeGreaterThan(2 * Math.max(size.x, size.z));
  expect(geo.index!.count / 3 * SilverVolley.most + drop.geometry.index!.count / 3 + 26928).toBeLessThan(30000);
  expect(batch.mesh.material.transparent).toBe(true);
  expect(batch.mesh.material.depthWrite).toBe(false);
  expect(batch.mesh.material.opacityNode).toBeTruthy();
  expect(geo.attributes.normal!.array.every(Number.isFinite)).toBe(true);
  batch.mesh.dispose();
  for (const m of [drop, batch.mesh]) {
    m.geometry.dispose();
    m.material.dispose();
  }
});

it('trails a drop, then throws spray above the point of impact with a slower mist', () => {
  const at = new T.Vector3(341, 32, 11);
  const bursts: Burst[] = [];
  const fx = { burst(p: T.Vector3, b: Burst) { expect(p).toEqual(at); bursts.push(b); } };
  riverSpray(fx, at, false);
  expect(bursts.pop()).toMatchObject({ shape: 'drop', n: 1 });
  riverSpray(fx, at, true);
  expect(bursts.reduce((sum, b) => sum + b.n, 0)).toBe(13);
  expect(bursts[0]!.shape).toBe('drop');
  expect(bursts[0]!.up).toBeGreaterThan(0);
  expect(bursts[0]!.gravity).toBeGreaterThan(0);
  expect(bursts[1]!.shape).toBeUndefined();
  expect(bursts[1]!.speed[1]).toBeLessThan(bursts[0]!.speed[1]);
  expect(bursts[1]!.life[1]).toBeGreaterThan(bursts[0]!.life[1]);
});
