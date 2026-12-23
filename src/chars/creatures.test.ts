import * as T from 'three';
import { it, expect } from 'vitest';
import { buildCreature, Wyrm } from './creatures';
import { Coyote } from './creaturesCoyote';
const kinds: [string, string, number, number, number][] = [
  ['coyote', 'ghost_coyote', 0.67, 0.62 * 0.42, 6000],
  ['canyon_wyrm', 'river_wyrm', 3.4 * 0.82, 0.34 * 1.25, 9000],
];
for (const [id, rare, height, radius, cap] of kinds)
  it(id + ' keeps its hurt volume, three levels and a distinct rare outline', () => {
    const totals = [];
    for (const name of [id, rare]) {
      const c = buildCreature(name)!;
      expect(c.height).toBeCloseTo(height, 5);
      expect(c.radius).toBeCloseTo(radius, 5);
      const lod = c.root.children.find((o) => o instanceof T.LOD) as T.LOD;
      expect(lod.levels).toHaveLength(3);
      let bytes = c.rig.skeleton.boneMatrices!.byteLength;
      const camera = new T.PerspectiveCamera();
      for (const [i, entry] of lod.levels.entries()) {
        camera.position.z = entry.distance + 0.5;
        camera.updateMatrixWorld();
        lod.update(camera);
        const mesh = entry.object as T.SkinnedMesh;
        expect(mesh.visible).toBe(true);
        expect(lod.children.filter((o) => o.visible)).toHaveLength(1);
        expect(mesh.skeleton).toBe(c.rig.skeleton);
        const g = mesh.geometry;
        expect(g.index!.count / 3).toBeLessThanOrEqual([cap, 2000, 500][i]);
        if (!i) totals.push(g.index!.count);
        bytes += g.index!.array.byteLength;
        for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
      }
      expect(bytes).toBeLessThan(500000);
      c.act('leap', 0.5, 0.6);
      for (let j = 0; j < 160; j++) {
        if (j === 70) c.flinch(1.6);
        if (j === 84) c.die();
        c.update(1 / 60);
      }
      c.root.updateMatrixWorld(true);
      for (const b of c.rig.bones) expect(b.matrixWorld.elements.every(Number.isFinite)).toBe(true);
    }
    expect(totals[0]).not.toBe(totals[1]);
  });

it('the coyote grips through a turn at a walk, trot and run', () => {
  const c = new Coyote(false, 1);
  const p = new T.Vector3(),
    land = Array.from({ length: 4 }, () => new T.Vector3());
  c.turn = 0.55;
  for (const hz of [30, 60])
    for (const speed of [1.8, 4.6, 8]) {
      c.speed = speed;
      let previous = 0,
        seen = 0;
      for (let i = 0; i < hz * 3; i++) {
        c.root.rotation.y += c.turn / hz;
        c.root.translateZ(speed / hz);
        c.update(1 / hz);
        c.root.updateMatrixWorld(true);
        for (let j = 0; j < 4; j++)
          if (c.contacts & (1 << j)) {
            c.rig.bones[11 + 4 * j].getWorldPosition(p);
            if (previous & (1 << j)) expect(p.distanceTo(land[j])).toBeLessThan(0.02);
            else land[j].copy(p);
          }
        previous = c.contacts;
        seen |= previous;
      }
      expect(seen).toBe(15);
    }
});

it('folds the chest before the leap and opens the jaw on release', () => {
  const c = new Coyote(false, 1);
  const p = new T.Vector3();
  const high = c.rig.bones[1].getWorldPosition(p).y;
  c.act('leap', 0.5, 0.6);
  for (let i = 0; i < 29; i++) c.update(1 / 60);
  expect(c.rig.bones[1].getWorldPosition(p).y).toBeLessThan(high - 0.18);
  expect(c.rig.rot[9]).toBeGreaterThan(0.3);
  for (let i = 0; i < 5; i++) c.update(1 / 60);
  expect(c.rig.rot[9]).toBeGreaterThan(0.45);
});

it('raises the warning at the booked spot, keeps the cap buried and opens all four jaws on eruption', () => {
  const c = buildCreature('canyon_wyrm') as Wyrm;
  const spot = new T.Vector3(3, 0, 4),
    p = new T.Vector3();
  c.root.scale.setScalar(1.6);
  c.canyon!.warn(spot, 1);
  for (let i = 0; i < 60; i++) {
    c.root.position.lerpVectors(p.set(0, 0, 0), spot, Math.min(1, i / 30));
    c.root.rotation.y = i / 45;
    c.update(1 / 60);
    c.root.updateMatrixWorld(true);
    expect(c.head(p).y).toBeLessThan(-0.45);
    c.rig.bones[24].getWorldPosition(p);
    expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeLessThan(0.001);
  }
  expect(p.y).toBeGreaterThan(0.08);
  c.sunk = 0;
  c.act('roar', 1, 0.9);
  for (let i = 0; i < 12; i++) c.update(1 / 60);
  c.root.updateMatrixWorld(true);
  expect(c.head(p).y).toBeGreaterThan(2);
  for (const b of c.rig.bones.slice(12, 16)) expect(b.quaternion.angleTo(new T.Quaternion())).toBeGreaterThan(0.68);
});
