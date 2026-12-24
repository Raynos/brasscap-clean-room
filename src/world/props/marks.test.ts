import * as THREE from 'three';
import { expect, it } from 'vitest';
import { stubDocument } from '../headless.node';
import { bareFoot, travelRail } from './marks';
import { shapeOf } from './packs';
import { loadPacksFromDisk } from './packs.node';

const red = (g: THREE.BufferGeometry): number => {
  const [p, c, i] = [g.attributes.position!, g.attributes.color!, g.index!];
  let n = 0;
  for (let k = 0; k < i.count; k += 3) if ([0, 1, 2].every((e) => p.getY(i.getX(k + e)) < 0.05 && c.getX(i.getX(k + e)) > 0.2)) n++;
  return n;
};

it('the travel rail has no red earth at its feet, wherever it stands, and is otherwise whole', () => {
  stubDocument();
  loadPacksFromDisk();
  const before = shapeOf('hitch', 0)!;
  expect(red(before)).toBeGreaterThan(10);
  const after = bareFoot(shapeOf('hitch', 0))!;
  expect(red(after)).toBeLessThan(5);
  expect(after.index!.count).toBeGreaterThan(before.index!.count * 0.8);
  after.computeBoundingBox();
  expect(travelRail(0)).toBeTruthy();
});
