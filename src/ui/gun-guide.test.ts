import { expect, it } from 'vitest';
import { bearing } from './gun-guide';

it('points left or right relative to the camera, wraps at north, and retires at ten metres', () => {
  expect(bearing(0, 135, 0)).toEqual({ metres: 135, turn: 0, side: 'ahead' });
  expect(bearing(135, 0, 0)?.side).toBe('left');
  expect(bearing(135, 0, Math.PI)?.side).toBe('right');
  expect(bearing(-1, -135, Math.PI - .02)?.side).toBe('ahead');
  expect(bearing(6, 8, 0)).toBeUndefined();
});
