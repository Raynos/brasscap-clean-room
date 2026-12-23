import { expect, it } from 'vitest';
import { newGame, PlayerState } from '../rules/player-state';
import { DYNAMITE_ITEM } from '../data/weapons';
import { Activities } from './activities';

it('a save at the countdown or mid-throw contains only the rider’s own sticks', () => {
  const save = newGame();
  save.equipped.thrown = 'dyn_blasting';
  const state = new PlayerState(save);
  state.giveItem(DYNAMITE_ITEM, 2);
  const own = state.inv.count(DYNAMITE_ITEM);
  const reload = () => new PlayerState(structuredClone(save)).inv.count(DYNAMITE_ITEM);
  const noop = () => {};
  const range = Object.assign(Object.create(Activities.prototype), {
    g: { state, sound: { cue: noop }, player: { pos: { x: 276, z: 100 } } },
    props: new Map(), busy: () => false, gates: { clear: noop }, beams: { clear: noop },
    hud: { hideResult: noop, showCard: noop, hideCard: noop, countdown: noop },
  });
  expect(range.start('act_dynamite')).toBe(true);
  expect(reload()).toBe(own);
  range.tick(range.run, 4);
  expect(range.powder.sticks).toBe(5);
  range.powder.sticks -= 3;
  expect(reload()).toBe(own);
  range.clearRun();
  expect(range.powder).toBeUndefined();
  expect(state.inv.count(DYNAMITE_ITEM)).toBe(own);
});
