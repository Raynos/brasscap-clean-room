import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { coarsen, coarser, type Lot } from './coarse';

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

afterEach(() => vi.unstubAllGlobals());

/** A worker that answers as `how` says: it is given the lot's number and its list, and `say`, which hands an answer over. */
function worker(how: (n: number, out: Uint32Array[], say: (n: number, out: Uint32Array[]) => void) => void): void {
  vi.stubGlobal('Worker', class {
    onmessage: ((e: { data: unknown }) => void) | null = null;
    postMessage([n, lot]: [number, Lot]): void {
      void coarser(structuredClone(lot)).then((out) => how(n, out, (m, o) => this.onmessage?.({ data: [m, o] })));
    }
    terminate(): void {}
  });
}
/** Every triangle lies among its own block's corners, and the block's ground is all there. */
function whole(m: THREE.Mesh, x0: number, x1: number): void {
  const { index, attributes: { position: p }, drawRange } = m.geometry;
  const n = Math.min(drawRange.count, index!.count - drawRange.start);
  let area = 0;
  for (let i = drawRange.start; i < drawRange.start + n; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, index!.getX(i + k))) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    for (const v of [a, b, c]) expect(v.x >= x0 && v.x <= x1).toBe(true);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  expect(area).toBeCloseTo((x1 - x0) * 8);
}
/** Two lots of a far block each, the second as far from the first as `x`. */
function twoLots(x: number): [THREE.Mesh, THREE.Mesh] {
  const [a] = sheets() as [THREE.Mesh], [b] = sheets() as [THREE.Mesh];
  const p = b.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + x);
  return [a, b];
}

it('takes each answer once and for its own block, though they come late, twice and out of turn', async () => {
  const [a, b] = twoLots(100);
  let first: Uint32Array[] | null = null;
  worker((n, out, say) => {
    // the other lot's number, then its own, then the first lot's again, and its own once more, spoilt
    say(n + 1, out);
    if (first) say(0, first);
    first ??= out;
    setTimeout(() => {
      say(n, out);
      say(n, [new Uint32Array([0, 0, 0])]);
    }, 5);
  });
  await coarsen([a, b], { 75: 0.1 });
  for (const [m, x] of [[a, 0], [b, 100]] as const) {
    expect(m.geometry.index!.count).toBeLessThan(384);
    expect(m.geometry.index!.count).toBeGreaterThan(3);
    whole(m, x, x + 16);
  }
});

it('leaves a block as it is that was made again, moved or emptied while the worker was at it', async () => {
  for (const change of [
    (g: THREE.BufferGeometry) => g.setAttribute('position', (g.attributes.position as THREE.BufferAttribute).clone()),
    (g: THREE.BufferGeometry) => void (g.attributes.position!.needsUpdate = true),
    (g: THREE.BufferGeometry) => g.setIndex(g.index!.clone()),
    (g: THREE.BufferGeometry) => g.setDrawRange(3, 30),
    (g: THREE.BufferGeometry) => g.deleteAttribute('position'),
  ]) {
    const [a, b] = twoLots(100);
    worker((n, out, say) => {
      if (n === 0) change(a.geometry);
      say(n, out);
    });
    await coarsen([a, b], { 75: 0.1 });
    expect(a.geometry.index!.count).toBe(768);
    expect(a.geometry.drawRange.count).not.toBe(Infinity);
    whole(b, 100, 116);
    expect(b.geometry.index!.count).toBeLessThan(384);
  }
});
