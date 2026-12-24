import type { SkinnedMesh } from 'three';
import { expect, it } from 'vitest';
import { Steed, STEEDS } from './steed';

const shapes = (s: Steed): unknown[] => {
  const out: unknown[] = [];
  s.root.traverse((o) => (o as SkinnedMesh).isSkinnedMesh && out.push((o as SkinnedMesh).geometry));
  return out;
};

it('horses of one coat share their shapes, and one that is given a saddle keeps hers to herself', () => {
  const a = new Steed(STEEDS.horse_bay!, 1);
  const b = new Steed(STEEDS.horse_bay!, 2);
  const wild = new Steed(STEEDS.horse_wild!, 3);
  expect(shapes(a)).toHaveLength(3);
  expect(shapes(a)).toEqual(shapes(b));
  expect(shapes(a)[0]).toBe(shapes(b)[0]);
  expect(shapes(wild)[0]).not.toBe(shapes(a)[0]);
  let gone = 0;
  for (const g of shapes(b) as { addEventListener(t: string, f: () => void): void }[]) g.addEventListener('dispose', () => gone++);
  const own = shapes(b);
  a.dress({ ...STEEDS.horse_bay!.tack!, bought: true });
  expect(shapes(b)).toEqual(own);
  expect(shapes(a)[0]).not.toBe(own[0]);
  expect(gone).toBe(0);
});
