import { afterEach, expect, it, vi } from 'vitest';
import { newGame, PlayerState } from '../rules/player-state';
import { Bugle } from './bugle';

afterEach(() => vi.unstubAllGlobals());

it('the newspaper is not dropped over the walk home, and comes when the credits have gone by', () => {
  const made: string[] = [];
  vi.stubGlobal('document', { createElement: (tag: string) => (made.push(tag), { focus() {}, remove() {} }) });
  const story = { hushed: false, opening: { on: false }, director: { scene: null }, homeward: true };
  const g = {
    frames: 100, story, train: {}, rides: { lifts: [] }, state: new PlayerState(newGame()), mobs: {}, duels: {}, hud: { root: { appendChild() {} } },
    player: { pos: { x: 228, y: 250, z: 80 }, grounded: true }, rpg: { panels: {} }, stop: vi.fn(),
  };
  const b = Object.assign(Object.create(Bugle.prototype), { g, tick: 0, latest: 1, wall: 1, pending: 1 });
  g.state.save.flags['bugle:printed'] = 1;
  for (let i = 0; i < 60; i++) b.update(0.5);
  expect(made).toEqual([]);
  expect(g.stop).not.toHaveBeenCalled();
  story.homeward = false;
  b.update(0.5);
  expect(made).toEqual(['button']);
});
