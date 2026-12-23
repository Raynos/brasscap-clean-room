import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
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
  it('places one hard silver highlight on each of the seven plates per station at both distances', () => {
    const q = new QueenBody();
    for (const geo of [q.near, q.far]) {
      const c = geo.attributes.color!;
      let highlights = 0;
      for (let i = 0; i < c.count; i++) if (Math.round(c.getW(i) * 255) === 245) highlights++;
      expect(highlights).toBe(27 * 7);
    }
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
  it('carries a crest down the cars at 0.30 s per joint, then settles when limp', () => {
    const q = new QueenBody(), p = restingPose();
    p.bore = true;
    p.end = 44;
    for (let k = 0; k < 16; k++) {
      p.t = k / 5;
      q.pose(p);
      const at = q.spine[7]!.position.clone();
      p.t += 0.9;
      q.pose(p);
      const next = q.spine[10]!.position;
      expect(next.x).toBeCloseTo(at.x, 5);
      expect(next.y).toBeCloseTo(at.y, 5);
      expect(at.z - next.z).toBeCloseTo(pitch * 3);
    }
    p.bend = 0.016;
    p.limp = 1;
    q.pose(p);
    const tip = q.spine[count - 1]!.position.clone();
    p.t += 1.5;
    q.pose(p);
    expect(tip.distanceTo(q.spine[count - 1]!.position)).toBeLessThan(1e-5);
    expect(tip.x).toBeGreaterThan(12);
    expect(tip.length()).toBeLessThan(65);
    q.dispose();
  });

  it('places the wake on the posed spine and follows the lower jaw through a bite', () => {
    const q = new QueenBody(), p = restingPose();
    q.mesh.position.set(120, 8.2, -230);
    q.mesh.rotation.y = 1.3;
    const east = new Vector3(), west = new Vector3(), center = new Vector3();
    expect(q.wakeAt(east, 8.2, 0)).toBe(false);
    p.raised = 1;
    for (const t of [0, 0.6, 1.5, 2.1]) {
      p.t = t;
      q.pose(p);
      expect(q.wakeAt(east, 8.2, 0)).toBe(true);
      expect(q.wakeAt(west, 8.2, Math.PI)).toBe(true);
      expect(east.y).toBe(8.2);
      expect(east.distanceTo(west)).toBeGreaterThan(5);
      center.lerpVectors(east, west, 0.5);
      expect(q.breach.centre.distanceTo(center)).toBeLessThan(1e-5);
      expect(q.breach.radius).toBeCloseTo(west.distanceTo(center));
      const i = q.spine.findIndex(b => b.position.y < 0);
      const a = q.spine[i - 1]!.position, b = q.spine[i]!.position;
      const crossing = a.clone().lerp(b, a.y / (a.y - b.y));
      expect(q.mesh.localToWorld(crossing).distanceTo(center)).toBeLessThan(1e-5);
    }
    const shut = q.dripAt(new Vector3(), 1);
    p.jaw = 0.85;
    q.pose(p);
    const open = q.dripAt(new Vector3(), 1);
    expect(open.y).toBeLessThan(shut.y - 1.5);
    expect(open.distanceTo(q.dripAt(west, -1))).toBeCloseTo(2.26);
    q.dispose();
  });

  it('switches from foam to rock when the moving coil reaches a bank away from its root', () => {
    const q = new QueenBody(), p = restingPose(), point = new Vector3();
    q.mesh.position.y = 4;
    p.raised = 1;
    q.pose(p);
    for (const y of [4, 18, 4]) {
      let probes = 0;
      expect(q.wakeOn(point, 4, 8.2, 0, {heightAt() { probes++; return y; }})).toBe(true);
      expect(point.y).toBe(Math.max(8.2, y));
      expect(probes).toBeLessThanOrEqual(4);
    }
    q.dispose();
  });

  it('shows fractures at either distance and frees a ledge from the moving spine', () => {
    const q = new QueenBody(), p = restingPose();
    p.raised = 1;
    q.pose(p);
    const plate = q.plates[0]!, hinge = plate.position.clone();
    const whole = q.near.drawRange.count;
    expect(whole).toBeLessThan(q.near.index!.count);
    expect(q.far.drawRange.count).toBeLessThan(q.far.index!.count);
    q.fracture(2);
    p.t = 1;
    q.pose(p);
    for (const geo of [q.near, q.far]) {
      expect(geo.drawRange.count).toBe(geo.index!.count);
      expect(geo.attributes.position.array.every(Number.isFinite)).toBe(true);
    }
    expect(plate.position.equals(hinge)).toBe(true);
    q.fracture(3);
    p.t = 1.41;
    q.pose(p);
    expect(Math.abs(plate.rotation.y)).toBeGreaterThan(0.5);
    p.t += 0.02;
    q.pose(p);
    const start = plate.getWorldPosition(new Vector3());
    q.mesh.position.set(5, 0, 3);
    p.t += 0.04;
    q.pose(p);
    expect(plate.getWorldPosition(new Vector3()).distanceTo(start)).toBeLessThan(0.45);
    expect(q.plates[1]!.scale.x).toBe(1);
    q.fracture(1);
    p.t += 3;
    q.pose(p);
    expect(q.plates.every(b => b.scale.x < 0.001)).toBe(true);
    expect(q.near.drawRange.count).toBeGreaterThan(whole);
    q.dispose();
  });

  it('releases the full length along the river without stretching the skin', () => {
    const q = new QueenBody(), p = restingPose();
    p.raised = 1;
    for (let i = 0; i <= 32; i++) {
      p.limp = i / 32;
      p.t = 0.5 * p.limp;
      q.pose(p);
      for (let k = 1; k < count; k++) expect(q.spine[k]!.position.distanceTo(q.spine[k - 1]!.position)).toBeCloseTo(pitch, 5);
    }
    expect(q.eyeLight.value).toBe(0);
    expect(q.spine[0]!.position.y).toBeLessThan(1);
    expect(Math.abs(q.spine[count - 1]!.position.x)).toBeGreaterThan(45);
    expect(Math.max(...q.spine.map(b => Math.abs(b.position.y)))).toBeLessThan(3);
    q.mesh.position.y = 4;
    q.soak(8.2);
    q.pose(p);
    expect(q.spine[0]!.getWorldPosition(new Vector3()).y).toBeCloseTo(8.35);
    expect(q.spine[count - 1]!.position.z).toBeLessThan(-12);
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
