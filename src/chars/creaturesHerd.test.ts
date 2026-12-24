import '../world/props/prints';
import { expect, it } from 'vitest';
import * as T from 'three';
import { Dresser } from '../world/dress';
import { Physics } from '../physics/physics';
import { dressHerd, LonghornHerd, type Stock } from './creaturesHerd';

const steer: Stock = { x: 0, y: 0, z: 0, scale: 1, yaw: 0, pose: 'graze', hide: 0xa65b34, old: false };

it('uses one skin with independent levels and freezes each steer at sixty metres', () => {
  const herd = new LonghornHerd([steer, { ...steer, x: 65, old: true }]);
  const g = herd.mesh.geometry,
    far = g.drawRange.count;
  const eye = new T.Vector3();
  herd.pose(eye, 0);
  const mixed = g.drawRange.count;
  expect(mixed).toBeGreaterThan(far);
  expect(herd.levels.length).toBe(1);
  expect(g.groups.length).toBe(0);
  const [near, distant] = [herd.mesh.skeleton.bones[3], herd.mesh.skeleton.bones[8]];
  const a = near.matrixWorld.clone(),
    b = distant.matrixWorld.clone(),
    revision = g.index!.version;
  herd.pose(eye, 4);
  expect(near.matrixWorld.equals(a)).toBe(false);
  expect(distant.matrixWorld.equals(b)).toBe(true);
  expect(g.index!.version).toBe(revision);
  herd.pose(eye.set(5, 0, 0), 6);
  expect(g.drawRange.count).toBe(mixed);
  herd.pose(eye.set(6, 0, 0), 7);
  expect(g.drawRange.count).toBe(mixed * 2 - far);
  expect(g.drawRange.count / 3).toBeLessThanOrEqual(1800);
  herd.pose(eye.set(130, 0, 0), 9);
  expect(g.drawRange.count).toBe(far);
});

it('crops the grass, then raises the muzzle with the four feet planted', () => {
  const herd = new LonghornHerd([steer]),
    mesh = herd.mesh,
    p = new T.Vector3(),
    eye = new T.Vector3();
  const { position, skinIndex } = mesh.geometry.attributes;
  let low = Infinity,
    high = -Infinity;
  for (let i = 0; i < 56; i++) {
    herd.pose(eye, i * 0.25);
    let chin = Infinity,
      soles = 0;
    for (let k = 0; k < mesh.geometry.drawRange.count; k++) {
      const v = mesh.geometry.index!.getX(k);
      p.fromBufferAttribute(position, v);
      mesh.applyBoneTransform(v, p);
      if (skinIndex.getX(v) === 3) chin = Math.min(chin, p.y);
      if (skinIndex.getX(v) === 0 && Math.abs(p.y) < 0.001) soles |= 1 << ((p.x > 0 ? 1 : 0) + (p.z > 0 ? 2 : 0));
    }
    expect(soles).toBe(15);
    low = Math.min(low, chin);
    high = Math.max(high, chin);
  }
  expect(low).toBeGreaterThan(0);
  expect(low).toBeLessThan(0.08);
  expect(high).toBeGreaterThan(0.95);
});

it('blocks a crossing through the shoulder, flank or head, leaving the ground alongside clear', async () => {
  const ph = await Physics.create();
  try {
    const dresser = new Dresser(ph, { heightAt: () => 0 });
    dressHerd(dresser, [
      { ...steer, yaw: Math.PI / 2 },
      { ...steer, x: 5, pose: 'lie' },
    ]);
    ph.step();
    for (const x of [-0.67, 0, 0.65, 1.04]) expect(ph.lineOfSight(new T.Vector3(x, 0.72, -2), new T.Vector3(x, 0.72, 2))).toBe(false);
    expect(ph.lineOfSight(new T.Vector3(-2, 0.72, 0.6), new T.Vector3(2, 0.72, 0.6))).toBe(true);
    expect(ph.lineOfSight(new T.Vector3(4, 0.4, 0.2), new T.Vector3(6, 0.4, 0.2))).toBe(false);
  } finally {
    ph.world.free();
  }
});

it('keeps a chosen coat at both distances regardless of the order of the cattle', () => {
  const solid = { ...steer, pattern: 0 as const, hide: 0x46251d };
  const pied = { ...solid, pattern: 2 as const };
  const herd = new LonghornHerd([solid, pied, solid]);
  const { color } = herd.mesh.geometry.attributes;
  const size = color.array.length / 3;
  expect(color.array.slice(0, size)).toEqual(color.array.slice(2 * size));
  expect(color.array.slice(0, size)).not.toEqual(color.array.slice(size, size * 2));
});
