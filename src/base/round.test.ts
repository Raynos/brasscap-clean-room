import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Round } from './round';

function tree(n: number): THREE.Object3D {
  const all = [new THREE.Object3D()];
  for (let i = 1; i < n; i++) all[Math.floor(i / 3)]!.add((all[i] = new THREE.Object3D()));
  return all[0]!;
}

it('comes by everything once in a round, a like part in each turn', () => {
  const root = tree(30000);
  let met: THREE.Object3D[] = [];
  const r = new Round(root, (o) => met.push(o));
  while (new Set(met).size < 30000) r.go(20);
  met = [];
  const parts = Array.from({ length: 20 }, () => {
    const was = met.length;
    r.go(20);
    return met.length - was;
  });
  expect(met.length).toBe(30000);
  expect(new Set(met).size).toBe(30000);
  expect(Math.max(...parts)).toBeLessThanOrEqual(1500);
  // something new, wherever it is hung, within a round and the one that is on
  const late = new THREE.Object3D();
  root.children[1]!.add(late);
  met = [];
  let turns = 0;
  for (; !met.includes(late); turns++) r.go(20);
  expect(turns).toBeLessThanOrEqual(21);
});

it('takes all of it at once where there is one turn', () => {
  let n = 0;
  new Round(tree(700), () => n++).go(1);
  expect(n).toBe(700);
});
