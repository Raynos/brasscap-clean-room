import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { MeshBuilder } from '../chars/build';
import { mergeShared } from './blocks';
import { Retire } from './retire';

it.each([false, true])('retires one piece once, leaving neighbours intact (merged %s)', merged => {
  const r = new Retire();
  const m = new MeshBuilder();
  m.box(10, 2, 0, 1, 1, 1);
  const start = m.count;
  r.record('shutter', m, () => m.box(6, 2, 0, 1, 1, 1));
  const end = m.count;
  m.box(11, 2, 0, 1, 1, 1);
  const mesh = new Mesh(m.geometry());
  r.bind(m, mesh);
  if (merged) mesh.geometry = mergeShared([m.geometry(), mesh.geometry]).parts[1]!;
  const p = mesh.geometry.getAttribute('position');
  const before = p.array.slice();
  const a = ((merged ? m.count : 0) + start) * 3;
  const b = a + (end - start) * 3;
  r.remove('shutter');
  r.remove('shutter');
  expect(p.array.slice(0, a)).toEqual(before.slice(0, a));
  expect(p.array.slice(b)).toEqual(before.slice(b));
  for (let i = a; i < b; i += 3) expect(p.array.slice(i, i + 3)).toEqual(before.slice(a, a + 3));
});
