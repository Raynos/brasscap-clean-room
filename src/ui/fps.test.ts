import { expect, it } from 'vitest';
import { reading } from './fps';

it('counts frames over the time they took, not the mean of their rates', () => {
  // 29 quick frames and one long hitch: half a second and more went by for thirty frames
  expect(reading(30, 29 * 16 + 200, 200)).toEqual({ fps: 45, worst: 200 });
  expect(reading(0, 0, 0)).toEqual({ fps: 0, worst: 0 });
});
