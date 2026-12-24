import { expect, it } from 'vitest';
import { footDepth } from './guards';

it('a guard post goes as deep into the ground where the line runs over a dip', () => {
  expect(footDepth(0, 0.3)).toBe(0.3);
  expect(footDepth(-0.4, 0.3)).toBe(0.3);
  for (const drop of [0.1, 0.8, 2.4]) expect(footDepth(drop, 0.3) - drop).toBeCloseTo(0.3);
});

it('and does not reach for the floor of a canyon', () => {
  expect(footDepth(40, 0.3)).toBe(0.3);
});
