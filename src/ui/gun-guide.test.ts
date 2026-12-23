import { expect, it } from 'vitest';
import { bearing, openingTurn } from './gun-guide';

it('tracks the car underfoot, then the next bend even close to the lift', () => {
  const aim = {x:5, y:3, z:2, last:false, remaining:7};
  expect(openingTurn(1, 1)).toBe(0);
  expect(openingTurn(Math.PI, 0)).toBe(Math.PI);
  expect(openingTurn(0, undefined, 1, aim)).toBeUndefined();
  expect(openingTurn(0, undefined, 2, aim, 3, 2)).toBe(-Math.PI/2);
  expect(openingTurn(0, undefined, 2, {...aim, remaining:2})).toBeUndefined();
});

it('points left or right relative to the camera, wraps at north, and retires at ten metres', () => {
  expect(bearing(0, 135, 0)).toEqual({ metres: 135, turn: 0, side: 'ahead' });
  expect(bearing(135, 0, 0)?.side).toBe('left');
  expect(bearing(135, 0, Math.PI)?.side).toBe('right');
  expect(bearing(-1, -135, Math.PI - .02)?.side).toBe('ahead');
  expect(bearing(6, 8, 0)).toBeUndefined();
});
