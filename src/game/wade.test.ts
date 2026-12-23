import { expect, it } from 'vitest';
import { RIVER_Y } from '../world/layout';
import { borne, overWater, WADE, wadePace } from './wade-logic';

const bed = RIVER_Y - 4.2;

it('bears whoever walks in at the chest, wherever the bed is', () => {
  const floor = RIVER_Y - WADE.deep;
  for (let y = floor; y > bed - 0.9; y -= 0.2) expect(borne(y, bed, RIVER_Y)).toBe(floor);
  // on the bank, in the shallows and in the air they are where they are
  for (const y of [RIVER_Y + 3, RIVER_Y, RIVER_Y - 0.8]) expect(borne(y, y, RIVER_Y)).toBe(y);
  expect(borne(RIVER_Y + 6, bed, RIVER_Y)).toBe(RIVER_Y + 6);
});

it('leaves the mines alone: they lie lower than the river, and are dry', () => {
  // Crowe's hall, under the mesa; and a drift under the bed itself
  expect(borne(6, 160, RIVER_Y)).toBe(6);
  expect(borne(bed - 8, bed, RIVER_Y)).toBe(bed - 8);
  expect(wadePace(6, 160, RIVER_Y)).toBe(1);
  expect(overWater(7, 160, RIVER_Y)).toBe(7);
});

it('slows them as it deepens, and keeps the lens dry', () => {
  expect(wadePace(RIVER_Y - 0.2, bed, RIVER_Y)).toBe(1);
  expect(wadePace(RIVER_Y - WADE.deep, bed, RIVER_Y)).toBeCloseTo(1 - WADE.slow);
  expect(overWater(RIVER_Y - 2, bed, RIVER_Y)).toBe(RIVER_Y + WADE.lens);
  expect(overWater(RIVER_Y + 2, bed, RIVER_Y)).toBe(RIVER_Y + 2);
  // (on the bank beside it nothing is lifted)
  expect(overWater(RIVER_Y + 0.1, RIVER_Y + 0.05, RIVER_Y)).toBe(RIVER_Y + 0.1);
});
