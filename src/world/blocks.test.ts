import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Blocks, mergeInstanced, mergeShared, piece } from './blocks';
import { blockKey, LEVELS, NEAR, settle } from './blocks-logic';

const tri = (x: number, n = 1): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    pos.push(x, 0, i, x + 1, 0, i, x, 1, i);
    col.push(1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1);
    idx.push(i * 3, i * 3 + 1, i * 3 + 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 4));
  g.setIndex(idx);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
};

/** The triangles a geometry draws, as world positions, in order. */
function drawn(g: THREE.BufferGeometry): number[] {
  const p = g.attributes.position!;
  const out: number[] = [];
  const end = Math.min(g.index!.count, g.drawRange.start + g.drawRange.count);
  for (let i = g.drawRange.start; i < end; i++) {
    const v = g.index!.getX(i);
    out.push(p.getX(v), p.getY(v), p.getZ(v));
  }
  return out;
}

describe('far blocks', () => {
  it('draws a block whole only when it is all far and its pieces agree', () => {
    const on = { want: true, sees: true };
    const off = { want: false, sees: true };
    const hid = { want: true, sees: false };
    expect(settle(NEAR - 1, NEAR, [on, on])).toBe('inside');
    expect(settle(NEAR + 1, NEAR, [on, on])).toBe('whole');
    expect(settle(NEAR + 1, NEAR, [off, off])).toBe('none');
    expect(settle(NEAR + 1, NEAR, [on, off])).toBe('inside');
    expect(settle(NEAR + 1, NEAR, [on, hid])).toBe('inside');
    expect(settle(NEAR + 1, NEAR, [hid, hid])).toBe('whole');
  });

  it('keys a piece by the block its centre is in', () => {
    expect(blockKey(10, 10, 200)).toBe('0,0');
    expect(blockKey(199, -1, 200)).toBe('0,-1');
    expect(blockKey(450, 210, 200)).toBe('2,1');
    expect(LEVELS[0]!.size).toBeGreaterThan(LEVELS[1]!.size);
    expect(LEVELS[LEVELS.length - 1]!.near).toBe(NEAR);
  });

  it('merges geometries so each part draws exactly the triangles it did', () => {
    const geos = [tri(0, 2), tri(5, 1), tri(9, 3)];
    const before = geos.map(drawn);
    const boxes = geos.map((g) => g.boundingBox!.clone());
    const { whole, parts } = mergeShared(geos);
    parts.forEach((p, i) => {
      expect(drawn(p)).toEqual(before[i]);
      expect(p.boundingBox!.equals(boxes[i]!)).toBe(true);
      // one set of buffers on the GPU
      expect(p.attributes.position).toBe(whole.attributes.position);
      expect(p.index).toBe(whole.index);
    });
    expect(drawn(whole)).toEqual(before.flat());
    expect(whole.attributes.color!.count).toBe(18);
  });

  it('merges instanced batches with their matrices and tints', () => {
    const g = tri(0);
    const mat = new THREE.MeshBasicMaterial();
    const a = new THREE.InstancedMesh(g, mat, 2);
    const b = new THREE.InstancedMesh(g, mat, 1);
    const m = new THREE.Matrix4();
    a.setMatrixAt(0, m.makeTranslation(1, 0, 0));
    a.setMatrixAt(1, m.makeTranslation(2, 0, 0));
    b.setMatrixAt(0, m.makeTranslation(3, 0, 0));
    a.setColorAt(0, new THREE.Color(1, 0, 0));
    a.setColorAt(1, new THREE.Color(0, 1, 0));
    b.setColorAt(0, new THREE.Color(0, 0, 1));
    const w = mergeInstanced([a, b]);
    expect(w.count).toBe(3);
    const xs = [0, 1, 2].map((i) => (w.getMatrixAt(i, m), m.elements[12]));
    expect(xs).toEqual([1, 2, 3]);
    const c = new THREE.Color();
    w.getColorAt(2, c);
    expect([c.r, c.g, c.b]).toEqual([0, 0, 1]);
  });

  it('swaps a far block for its whole and back as the camera moves', () => {
    const bl = new Blocks();
    const meshes = [tri(0), tri(10)].map((g) => new THREE.Mesh(g));
    for (const m of meshes) bl.add('cell', piece(m, m.geometry.boundingBox!));
    const [whole] = bl.build(() => ({ type: 'mesh' }));
    expect(whole!.visible).toBe(false);
    bl.update(new THREE.Vector3(5, 0, 0));
    expect(meshes.every((m) => m.visible)).toBe(true);
    expect(whole!.visible).toBe(false);
    bl.update(new THREE.Vector3(5, 0, 1000));
    expect(meshes.some((m) => m.visible)).toBe(false);
    expect(whole!.visible).toBe(true);
    bl.update(new THREE.Vector3(5, 0, 0));
    expect(meshes.every((m) => m.visible)).toBe(true);
    expect(whole!.visible).toBe(false);
  });

  it('draws far blocks whole, each triangle once, fewer draws the further off', () => {
    const bl = new Blocks();
    // a row of 50 m pieces from the origin out to 1150 m, and one lone piece far off
    const meshes = Array.from({ length: 24 }, (_, i) => new THREE.Mesh(tri(i * 50 + 10)));
    meshes.push(new THREE.Mesh(tri(5000)));
    const before = meshes.map((m) => drawn(m.geometry));
    for (const m of meshes) bl.add('cell', piece(m, m.geometry.boundingBox!));
    const wholes = bl.build(() => ({ type: 'mesh' }));
    meshes.forEach((m, i) => expect(drawn(m.geometry)).toEqual(before[i]));
    const shown = () => [...meshes, ...wholes].filter((o) => o.visible);
    const tris = () => shown().flatMap((o) => drawn((o as THREE.Mesh).geometry));
    const counts: number[] = [];
    for (const x of [0, 600, -2000]) {
      bl.update(new THREE.Vector3(x, 0, 0));
      expect(tris().sort()).toEqual(before.flat().sort());
      counts.push(shown().length);
    }
    expect(counts[0]).toBeLessThan(meshes.length);
    // from far off: the row in blocks of the biggest size (pieces at 10..1160 m), and the lone piece
    expect(counts[2]).toBe(Math.floor(1160 / LEVELS[0]!.size) + 1 + 1);
    // a piece's own cull still rules it, alone or in a block
    meshes[24]!.visible = true;
    bl.update(new THREE.Vector3(0, 0, 0));
    expect(meshes[24]!.visible).toBe(true);
  });
});
