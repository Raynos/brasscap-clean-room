import { expect, it } from 'vitest';
import { bearing, LegTurn, openingTurn, pointing } from './gun-guide';
import { straight } from './map/marker';

it('faces the engine once after a fight and yields permanently to a look', () => {
  const turn = new LegTurn();
  const step = (leg:number, fight = false, drag = false, yaw = 1.6) => turn.follow(leg,yaw,fight,drag,.1);
  expect(step(1)).toBe(false);
  expect(step(1,true)).toBe(false);
  expect(step(1)).toBe(true);
  expect(step(1,false,true)).toBe(false);
  expect(step(1)).toBe(false);
  expect(step(2,false,false,Math.PI*2-.1)).toBe(false);
  expect(step(3)).toBe(true);
  for (let i=0;i<15;i++) step(3);
  expect(step(3)).toBe(false);
  expect(step(4,true)).toBe(false);
  expect(step(4,false,true)).toBe(false);
  expect(step(4)).toBe(false);
});

it('tracks the car underfoot, then the next bend even close to the lift', () => {
  const aim = {x:5, y:3, z:2, last:false, remaining:7};
  expect(openingTurn(1, 1)).toBe(0);
  expect(openingTurn(Math.PI, 0)).toBe(Math.PI);
  expect(openingTurn(0, undefined, 1, aim)).toBeUndefined();
  expect(openingTurn(0, undefined, 2, aim, 3, 2)).toBe(-Math.PI/2);
  expect(openingTurn(0, undefined, 4, aim, 3, 2)).toBe(-Math.PI/2);
  expect(openingTurn(0, undefined, 5, aim, 3, 2)).toBe(-Math.PI/2);
  expect(openingTurn(0, undefined, 2, {...aim, remaining:2})).toBeUndefined();
});

it('points left or right relative to the camera, wraps at north, and retires at ten metres', () => {
  expect(bearing(0, 135, 0)).toEqual({ metres: 135, turn: 0, side: 'ahead' });
  expect(bearing(135, 0, 0)?.side).toBe('left');
  expect(bearing(135, 0, Math.PI)?.side).toBe('right');
  expect(bearing(-1, -135, Math.PI - .02)?.side).toBe('ahead');
  expect(bearing(6, 8, 0)).toBeUndefined();
});

it('the sign points at a goal near by and behind, and at none one stands on', () => {
  const aim = {x:0,y:0,z:-8,last:true,remaining:8};
  expect(Math.abs(pointing(0, aim, 0, 0)!)).toBeCloseTo(Math.PI);
  expect(pointing(0, {...aim, remaining:2}, 0, 0)).toBeUndefined();
  // a bend a step to the left, and the way straight on behind it
  expect(pointing(0, {...aim, x:1, z:0, ahead:{x:0,y:0,z:9}}, 0, 0)).toBeCloseTo(0);
  expect(pointing(0, undefined, 0, 0)).toBeUndefined();
});

it('points straight at a rider who gets away, and at nobody passed by', () => {
  const to = straight({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 40 });
  expect(to).toMatchObject({ x: 0, z: 40, last: true, remaining: 40, pin: undefined });
  expect(pointing(0, to, 0, 0)).toBeCloseTo(0);
  expect(straight({ x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 4 }).pin).toMatchObject({ x: 3, z: 4 });
});
