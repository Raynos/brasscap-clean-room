import { describe, expect, it } from 'vitest';
import { LAYER_SHADOW_MOVE } from '../render/shadows';
import { QueenBody, restingPose } from './queenBody';
import { count, jaw, loosePlates, pitch } from './queenShell';

describe('the silver skin', () => {
  it('keeps a single rig and spends the close triangles on the head', () => {
    const q = new QueenBody();
    const { mesh, near, far, shadow } = q;
    expect(mesh.skeleton).toBe(shadow.skeleton);
    expect(shadow.geometry).toBe(far);
    expect(mesh.skeleton.bones[jaw]).toBe(q.mandible);
    expect(q.mandible.parent).toBe(q.spine[0]);
    expect(q.spine).toHaveLength(count);
    expect(q.spine.map((b) => b.name)).toEqual(Array.from({ length: count }, (_, i) => (i ? 'queen-spine-' + i : 'queen-skull')));
    expect(q.mandible.name).toBe('queen-jaw');
    expect(near.userData.headTriangles).toBeGreaterThan(10500);
    expect(near.userData.headTriangles).toBeLessThanOrEqual(12000);
    mesh.layers.enable(LAYER_SHADOW_MOVE);
    q.pose(restingPose());
    expect(mesh.layers.isEnabled(LAYER_SHADOW_MOVE)).toBe(false);
    expect(shadow.layers.isEnabled(0)).toBe(false);
    expect(shadow.layers.isEnabled(LAYER_SHADOW_MOVE)).toBe(true);
    expect((near.index!.count + far.index!.count) / 3).toBeLessThanOrEqual(30000);
    const buffers = new Set<ArrayBufferLike>();
    for (const geo of [near, far]) {
      buffers.add(geo.index!.array.buffer);
      for (const a of Object.values(geo.attributes)) buffers.add(a.array.buffer);
    }
    const bytes = [...buffers].reduce((sum, b) => sum + b.byteLength, 0);
    expect(bytes + mesh.skeleton.boneMatrices!.byteLength).toBeLessThan(700000);
    q.lod(50);
    expect(mesh.geometry).toBe(far);
    q.lod(45);
    expect(mesh.geometry).toBe(far);
    q.lod(40);
    expect(mesh.geometry).toBe(near);
    q.dispose();
  });
  it('hinges the loose ledges without pulling their roots away and dries the wet film', () => {
    const q = new QueenBody(),
      p = restingPose();
    const roots = q.plates.map((b) => b.position.clone());
    p.raised = 1;
    q.pose(p);
    const quiet = q.plates.map((b) => Math.abs(b.rotation.y));
    q.soak();
    p.snap = 1;
    p.t = 1;
    q.pose(p);
    expect(q.wet.value).toBeCloseTo(1 - 1 / 4.5);
    for (let j = 0; j < loosePlates.length; j++) {
      const b = q.plates[j]!;
      expect(b.parent).toBe(q.spine[loosePlates[j]![0]]);
      expect(b.position.distanceTo(roots[j]!)).toBeLessThan(1e-6);
      expect(Math.abs(b.rotation.y)).toBeGreaterThan(quiet[j]! + 0.09);
      for (const g of [q.near, q.far]) {
        const a = g.attributes.skinIndex!;
        let attached = 0;
        for (let k = 0; k < a.count; k++) if (a.getX(k) === jaw + j + 1) attached++;
        expect(attached).toBeGreaterThan(4);
      }
    }
    p.t = 5;
    q.pose(p);
    expect(q.wet.value).toBe(0);
    q.dispose();
  });
  it('keeps a pair of amber eyes, hinged teeth and a dark throat at either distance', () => {
    const q = new QueenBody();
    for (const g of [q.near, q.far]) {
      const a = g.attributes,
        eye = new Set<number>(),
        teeth = new Set<number>();
      let throat = 0;
      for (let i = 0; i < a.position!.count; i++) {
        const c = a.color!,
          p = a.position!,
          b = a.skinIndex!.getX(i);
        if (c.getW(i) > 0.97) {
          expect(b).toBe(0);
          expect(c.getX(i)).toBeGreaterThan(c.getY(i));
          eye.add(Math.sign(p.getX(i)));
        }
        if (c.getX(i) > 0.65 && c.getY(i) > 0.55 && p.getZ(i) > 2 && Math.abs(c.getW(i) - 0.39) < 0.005) teeth.add(b);
        if (Math.abs(c.getW(i) - 0.47) < 0.004 && p.getZ(i) < 0) throat++;
        expect(b).toBeLessThanOrEqual(jaw + loosePlates.length);
      }
      expect(eye).toEqual(new Set([-1, 1]));
      expect(teeth).toEqual(new Set([0, jaw]));
      expect(throat).toBeGreaterThan(0);
    }
    const p = restingPose();
    p.raised = 1;
    for (const gape of [0, 0.25, 0.58, 1.1]) {
      p.jaw = gape;
      q.pose(p);
      for (let i = 1; i < count; i++) expect(q.spine[i]!.position.distanceTo(q.spine[i - 1]!.position)).toBeCloseTo(pitch, 5);
    }
    q.dispose();
  });
});
