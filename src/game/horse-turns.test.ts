import { Group, Vector3 } from 'three';
import { afterEach, expect, it } from 'vitest';
import { setTier } from '../base/tier';
import { Horse } from './horse';

afterEach(() => setTier(false));

/** Seconds of standing that she was given in one second, and in how many goes. */
function stands(at: number, o: object = {}): [secs: number, goes: number] {
  let secs = 0, goes = 0;
  const h = Object.assign(Object.create(Horse.prototype), {
    g: { player: { pos: new Vector3() } }, pos: new Vector3(0, 0, at), body: { root: new Group() }, turns: {},
    state: 'idle', speed: 0, grounded: true,
    shy: () => false, idle: () => {}, drive: (dt: number) => { secs += dt; goes++; },
  }, o);
  for (let i = 0; i < 60; i++) h.loose(1 / 60);
  return [secs, goes];
}

it('on a phone she stands about in her turn when far off, and in every frame when near, moving or in the air', () => {
  expect(stands(30)[1]).toBe(60);
  setTier(true);
  const [secs, goes] = stands(30);
  expect(goes).toBeLessThan(13);
  expect(secs).toBeGreaterThan(0.85); // (none of her time is lost)
  expect(stands(8)[1]).toBe(60);
  expect(stands(30, { speed: 2 })[1]).toBe(60);
  expect(stands(30, { grounded: false })[1]).toBe(60);
});
