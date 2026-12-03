import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Blocks, mergeInstanced, mergeShared, piece } from './blocks';
import { LAYER_SHADOW_FAR } from '../render/shadows';
import { blockKey, drawnRange, LEVELS, NEAR, settle } from './blocks-logic';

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

  it('draws one range, from the first part wanted to the end of the last', () => {
    const r = { base: 6, bands: [{ far: 300, end: 9 }, { far: 200, end: 15 }] };
    expect(drawnRange(r, true, () => true)).toEqual([0, 15]);
    expect(drawnRange(r, true, (b) => b.far > 250)).toEqual([0, 9]);
    // a band between two wanted parts comes along
    expect(drawnRange(r, true, (b) => b.far < 250)).toEqual([0, 15]);
    expect(drawnRange(r, true, () => false)).toEqual([0, 6]);
    // without the base: the bands alone, or nothing
    expect(drawnRange(r, false, (b) => b.far < 250)).toEqual([9, 15]);
    expect(drawnRange(r, false, () => true)).toEqual([6, 15]);
    expect(drawnRange(r, false, () => false)).toEqual([0, 0]);
  });

  it('leaves what is not drawn far out of a piece and a whole once they are further off than it reaches', () => {
    const bl = new Blocks();
    // two cells 50 m apart: two triangles always drawn, then one drawn to 300 m and one to 200 m
    const meshes = [0, 50].map((x) => new THREE.Mesh(tri(x, 4)));
    const all = meshes.map((m) => drawn(m.geometry));
    const box = (m: THREE.Mesh) => m.geometry.boundingBox!.clone();
    for (const m of meshes) {
      const b = box(m);
      bl.add('cell', piece(m, b, { base: 6, bands: [{ far: 300, end: 9, box: b }, { far: 200, end: 12, box: b }], box: b, sphere: b.getBoundingSphere(new THREE.Sphere()) }));
    }
    const [whole] = bl.build(() => ({ type: 'mesh' }));
    // a camera that sees everything, looking down on it from `z`
    const cam = new THREE.OrthographicCamera(-1e4, 1e4, 1e4, -1e4, 1, 1e5);
    const zone = cam.clone();
    zone.layers.set(LAYER_SHADOW_FAR);
    const at = (z: number, c = cam) => {
      cam.position.set(25, 5000, z);
      cam.lookAt(25, 0, z);
      cam.updateMatrixWorld();
      bl.update(new THREE.Vector3(25, 0, z));
      // what each mesh drawn would draw for this camera
      const shown = [...meshes, whole!].filter((o) => o.visible) as THREE.Mesh[];
      for (const o of shown) o.onBeforeRender(null!, null!, c, o.geometry, o.material as THREE.Material, null!);
      return shown.flatMap((o) => drawn(o.geometry));
    };
    // near: the pieces, all of each
    expect(at(1).length / 9).toBe(8);
    expect(meshes.every((m) => m.visible)).toBe(true);
    // far: the whole, less what does not reach
    expect(at(250).length / 9).toBe(6);
    expect(whole!.visible).toBe(true);
    expect(at(1000).length / 9).toBe(4);
    expect(at(150).length / 9).toBe(8);
    // what is left out is the last band of each, never a triangle always drawn
    expect(at(1000).sort()).toEqual(all.flatMap((t) => t.slice(0, 18)).sort());
    // the sun's map of the whole zone takes everything, however far
    expect(at(1000, zone).sort()).toEqual(all.flat().sort());
    // and what is out of the camera's view is left out (here: behind it)
    cam.position.set(25, 5000, 200);
    cam.lookAt(25, 10000, 200);
    cam.updateMatrixWorld();
    whole!.onBeforeRender(null!, null!, cam, (whole as THREE.Mesh).geometry, null!, null!);
    expect(drawn((whole as THREE.Mesh).geometry).length).toBe(0);
  });
});
