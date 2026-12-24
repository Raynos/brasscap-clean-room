import { expect, it } from 'vitest';
import { radius } from '../chars/queenShell';
import { OVER, arch, leadAt } from './queen-over';

it('she goes over the roofs and touches nobody: the thickest of her clears the coach, and a hat under her head', () => {
  const thick = Math.max(...Array.from({ length: 28 }, (_, i) => radius(i))) * OVER.size;
  // (a coach is 4.6 with its raised roof, a car is 3.2 m wide; on it nobody is under the thick of her)
  for (const x of [-1.6, 0, 1.6]) expect(arch(x) - thick).toBeGreaterThan(4.9);
  expect(arch(0) - radius(2) * OVER.size).toBeGreaterThan(5.9);
  // (both ends of the arch are in the ground)
  for (const x of [-OVER.far, OVER.far]) expect(arch(x) + thick).toBeLessThan(0);
});

it('her head goes over them, and the rest of her where they can see all of it', () => {
  expect(leadAt(-6)).toBeLessThan(3);
  expect(leadAt(25) - 3.6 * OVER.size).toBeGreaterThan(6);
});
