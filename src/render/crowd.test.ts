import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Crowd, PLACES, ROW } from './crowd';

const EACH = 3;
/** A body of one triangle on three bones, in the layout tools/people writes, its points far along in a shared set of buffers. */
function body(x: number, at = 5, dyes: string[] = ['coat']) {
  const g = new THREE.BufferGeometry();
  const n = at + 3;
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => i), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n * 4).fill(1), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Int16Array(n * 2), 2, true));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(100), 4, true));
  g.setAttribute('stuff', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(8 + 3), 4, true)); // (the first dye, weave 3)
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(2), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true));
  g.setIndex([at, at + 1, at + 2]);
  const h = { uTint: { value: new THREE.Color(0.5, 1, 1) }, uFlash: { value: 0.25 }, uFlashCol: { value: new THREE.Color() }, uWet: { value: 0 }, uOpacity: { value: 1 }, uKeyDir: { value: new THREE.Vector3(1, 0, 0) }, uKeyCol: { value: new THREE.Color(1, 2, 3) }, dye_coat: { value: new THREE.Vector3(0.5, 1, 9) } };
  const m = Object.assign(new THREE.MeshBasicMaterial(), { crowd: { dyes }, uniforms: h });
  const bones = Array.from({ length: EACH }, () => new THREE.Bone());
  bones.forEach((b, i) => (b.position.set(x, i, 0), b.updateMatrixWorld()));
  const o = new THREE.SkinnedMesh(g, m);
  o.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  return { o, g, m, h };
}
const crowd = () => {
  const rows = Array.from({ length: PLACES * ROW }, () => new THREE.Vector4());
  return { rows, c: new Crowd(new THREE.MeshBasicMaterial(), rows, EACH) };
};

it('draws a far body from its place, with its own points, dyes, bones and numbers', () => {
  const { c, rows } = crowd();
  const [a, b] = [body(1), body(7)];
  c.begin();
  expect(c.add(a.o, a.g, a.m)).toBe(true);
  // one new shape a picture: the other is drawn by itself this once
  expect(c.add(b.o, b.g, b.m)).toBe(false);
  c.begin();
  expect([a, b].map((x) => c.add(x.o, x.g, x.m))).toEqual([true, true]);
  const { runs, geometry: g } = c.mesh;
  expect(runs).toHaveLength(10);
  const [from, count, base] = runs.slice(5) as [number, number, number];
  expect(count).toBe(3);
  const v = base + g.index!.array[from]!;
  expect([0, 1, 2].map((k) => g.attributes.position!.array[v * 3 + k])).toEqual([15, 16, 17]);
  expect(Array.from(g.attributes.color!.array.slice(v * 4, v * 4 + 4))).toEqual([50, 100, 255, 100]);
  expect(g.attributes.stuff!.array[v * 4]).toBe(3);
  // the bone it hangs on is its own body's
  const bone = g.attributes.skinIndex!.array[v * 4]!;
  expect(bone).toBe(EACH + 2);
  c.mesh.skeleton.computeBoneTexture();
  c.mesh.skeleton.update();
  expect(Array.from(c.mesh.skeleton.boneMatrices!.slice(bone * 16 + 12, bone * 16 + 15))).toEqual([7, 2, 0]);
  expect(rows[ROW]!.toArray()).toEqual([0.5, 1, 1, 0.25]);
  expect(rows[ROW + 2]!.toArray()).toEqual([1, 2, 3, 0]);
});

it('leaves by itself who fades, who is not of the kind, and who finds every place taken', () => {
  const { c } = crowd();
  const a = body(0);
  a.h.uOpacity.value = 0.5;
  c.begin();
  expect(c.add(a.o, a.g, a.m)).toBe(false);
  expect(c.add(a.o, a.g, new THREE.MeshBasicMaterial())).toBe(false);
  const all = Array.from({ length: PLACES + 1 }, (_, i) => body(i));
  let got: boolean[] = [];
  for (let k = 0; k < PLACES + 3; k++) {
    c.begin();
    got = all.map((x) => c.add(x.o, x.g, x.m));
  }
  expect(got.filter(Boolean)).toHaveLength(PLACES);
  // somebody has gone: the one without has his place
  for (let k = 0; k < 3; k++) {
    c.begin();
    got = all.slice(1).map((x) => c.add(x.o, x.g, x.m));
  }
  expect(got.every(Boolean)).toBe(true);
});
