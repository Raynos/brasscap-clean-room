import { expect, it } from 'vitest';
import { newGame, PlayerState } from '../game/rules/player-state';
import { STROLL } from './credits';
import { Story } from './story';

it('the way home begins with the first frame after the homecoming, before a step is counted, and ends with the credits', () => {
  const state = new PlayerState(newGame());
  const flags = state.save.flags;
  const pos = { x: STROLL.street.x, y: 250, z: STROLL.street.z + 20 };
  const s = Object.assign(Object.create(Story.prototype) as object, {
    wantHome: false, fading: false, next: null, director: { scene: null }, strollAt: null,
    g: { player: { pos }, state },
  }) as unknown as Story;
  expect(s.homeward).toBe(false);
  flags['script:scene:homecoming'] = 1;
  expect(s.homeward).toBe(true);
  pos.z += STROLL.street.r;
  expect(s.homeward).toBe(false);
  pos.z -= STROLL.street.r;
  flags['script:scene:credits'] = 1;
  expect(s.homeward).toBe(false);
});
