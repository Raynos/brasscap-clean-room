import type * as THREE from 'three';
import { expect, it } from 'vitest';
import { stubDocument } from '../headless.node';
import { bareFoot, travelRail } from './marks';
import { shapeOf } from './packs';
import { loadPacksFromDisk } from './packs.node';

/** Triangles that lie wholly on the ground. */
const low = (g: THREE.BufferGeometry): number => {
  const [p, i] = [g.attributes.position!, g.index!];
  let n = 0;
  for (let k = 0; k < i.count; k += 3) if ([0, 1, 2].every((e) => p.getY(i.getX(k + e)) < 0.06)) n++;
  return n;
};

it('the travel rail has no red earth heaped at its feet, near or far, and is otherwise whole', () => {
  stubDocument();
  loadPacksFromDisk();
  for (const lod of [0, 1]) {
    const before = shapeOf('hitch', lod)!;
    const n = low(before);
    expect(n).toBeGreaterThan(40);
    const all = before.index!.count / 3;
    const after = bareFoot(before)!;
    expect(low(after)).toBe(0);
    expect(after.index!.count / 3).toBe(all - n);
    expect(travelRail(lod)).toBeTruthy();
  }
});
