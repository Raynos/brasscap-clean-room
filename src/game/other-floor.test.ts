// A new game's first seconds: up on the boxcar, nothing held, the man who stood by the ladder still down on the flatcar.
// The view went half round to him, and forward led away from Sam.
import { afterEach, expect, it } from 'vitest';
import { input } from '../input';
import { FightCam } from './fightcam';
import { otherFloor } from './fightcam-logic';

afterEach(() => input.inject.move(0, 0));

/** Radians the view turns in two seconds for a man `up` metres over the drifter and `d` behind him. */
function turned(up: number, d: number, o: { train?: boolean; rig?: string; boss?: boolean; x?: number } = {}): number {
  const cam = { cine: null, yaw: 0, director: { idle: 9, ask() {}, drop() {}, carry: (by: number) => { cam.yaw += by; } } };
  const g = {
    cam, train: { riding: o.train ? {} : null }, combat: { stance: 'melee' }, state: { dead: false }, rpg: null,
    player: { mode: 'move', yaw: 0, speed: 0, pos: { x: 0, y: 10, z: 0 } },
    mobs: { list: [{ aggro: true, def: { id: 'x', rig: o.rig ?? 'humanoid', boss: o.boss }, busy: false, height: 1.8, radius: 0.4, wpos: { x: o.x ?? 0.3, y: 10 + up, z: -d } }] },
  };
  const f = Object.assign(Object.create(FightCam.prototype) as object, { foe: null, view: null, pair: { rank: 'play' }, stood: 0, g }) as unknown as FightCam;
  for (let i = 0; i < 120; i++) f.update(1 / 60);
  return Math.abs(cam.yaw);
}

it('the view does not turn to a man down on the flatcar from a boxcar roof, near or further along', () => {
  for (const d of [1.5, 3, 6, 10]) expect(turned(-2.6, d, { train: true }), `${d} m`).toBe(0);
});

it('and does to one on the same roof, one on a slope, a vulture and a boss', () => {
  expect(turned(0.3, 3, { train: true })).toBeGreaterThan(1.5);
  expect(turned(0.3, 9, { train: true })).toBe(0);
  expect(turned(0.3, 9)).toBeGreaterThan(1.5);
  expect(turned(2.4, 6)).toBeGreaterThan(1.5);
  expect(turned(4, 3, { rig: 'flyer' })).toBeGreaterThan(1.5);
  expect(turned(5, 4, { boss: true })).toBeGreaterThan(1.5);
});

it('knows a floor from a slope', () => {
  expect(otherFloor(-2.6, 2)).toBe(true);
  expect(otherFloor(3.5, 6)).toBe(false);
});

it('forward held on the train, with a bandit off to the side on the same roof: the view stays', () => {
  // (50 degrees off the way walked, just out of the picture)
  expect(turned(0.2, -3, { train: true, x: 3.6 })).toBeGreaterThan(0.2);
  input.inject.move(0, 1);
  input.beginFrame(1 / 60);
  expect(turned(0.2, -3, { train: true, x: 3.6 })).toBe(0);
});
