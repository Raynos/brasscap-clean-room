import * as THREE from 'three';
import { expect, it } from 'vitest';
import { coarsen } from './coarse';

/** Two flat sheets of 8x8 squares side by side, in one list of corners, with the corners between them there twice. */
function sheets(): THREE.Mesh[] {
  const N = 8, pos: number[] = [], idx: number[] = [];
  for (const x0 of [0, N]) {
    const first = pos.length / 3;
    for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) pos.push(x0 + x, 0, z);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const a = first + z * (N + 1) + x;
      idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
    }
  }
  const at = new THREE.BufferAttribute(new Float32Array(pos), 3), index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  return [[0, idx.length, 75], [0, idx.length / 2, 25]].map(([start, count, block]) => {
    const g = new THREE.BufferGeometry().setAttribute('position', at).setIndex(index);
    g.setDrawRange(start!, count!);
    const m = new THREE.Mesh(g);
    m.userData.block = block;
    return m;
  });
}

it('gives a far block fewer triangles over the same ground, and leaves the others', async () => {
  const [far, near] = sheets() as [THREE.Mesh, THREE.Mesh];
  const old = near.geometry.index;
  const saved = await coarsen([far, near], { 75: 0.1 });
  const { index, attributes, drawRange } = far.geometry;
  expect(near.geometry.index).toBe(old);
  expect(near.geometry.drawRange.count).toBe(384);
  expect(index!.count).toBeLessThan(768 / 2);
  expect(saved).toBe((768 - index!.count) / 3);
  expect(drawRange).toEqual({ start: 0, count: Infinity });
  let area = 0;
  const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const p = attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < index!.count; i += 3) {
    a.fromBufferAttribute(p, index!.getX(i)), b.fromBufferAttribute(p, index!.getX(i + 1)), c.fromBufferAttribute(p, index!.getX(i + 2));
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  expect(area).toBeCloseTo(128);
});
