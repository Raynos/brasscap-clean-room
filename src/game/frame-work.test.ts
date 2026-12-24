import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { Thumbs } from '../ui/thumbs';
import { QueenHunt } from './queen';
import { QuestLog } from './quests/questlog';
import { Tracker, TASK_LAPSE } from './rpg/tracker';
import { newGame, PlayerState } from './rules/player-state';

afterEach(() => { bus.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('the hunt never builds quest views, including after the ending', () => {
  const state = new PlayerState(newGame());
  state.setFlag('script:queen:hunt', 1);
  state.save.quests.mq13 = { state: 'active', objective: 4, count: 0 };
  const quests = new QuestLog(state);
  const list = vi.spyOn(quests, 'list');
  const hunt = Object.assign(Object.create(QueenHunt.prototype), {
    g: { state, rpg: { quests }, train: { vehicles: [] } }, marks: { update() {} }, brass: { update() {} }, said: new Set(), off: 10, fellT: -1,
  });
  for (let frame = 0; frame < 120; frame++) {
    if (frame === 60) state.save.quests.mq13.state = 'done';
    hunt.pre(1 / 60);
  }
  expect(list).not.toHaveBeenCalled();
});

it('a task bypasses tracked quests and an unchanged boss builds the tracker once', () => {
  vi.spyOn(input, 'bindButton').mockReturnValue(() => {});
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  const el = { classList: { add() {} }, innerHTML: '' };
  const log = new QuestLog(new PlayerState(newGame()));
  const tracked = vi.spyOn(log, 'tracked');
  const tracker = new Tracker(el as HTMLElement, log, () => 2, undefined, undefined, () => 'The Queen');
  bus.emit('task', { by: 'hunt', text: 'Ride' });
  for (let i = 0; i < 60; i++) tracker.update();
  expect(el.innerHTML).toContain('Ride');
  expect(tracked).not.toHaveBeenCalled();
  now.mockReturnValue(TASK_LAPSE * 1000 + 1);
  for (let i = 0; i < 60; i++) tracker.update();
  expect(el.innerHTML).toContain('Queen');
  expect(tracked).toHaveBeenCalledOnce();
});

it('the same buttons keep the same set through idle frames and respond to damage', () => {
  const el = { classList: { contains: () => false }, addEventListener() {}, prepend() {}, append() {} } as unknown as HTMLElement;
  vi.stubGlobal('document', { createElement: () => el });
  const buttons = new Thumbs(el, el, new Map(), el);
  Object.assign(buttons, { on: true });
  const state = new PlayerState(newGame());
  const gear = vi.spyOn(state, 'gear');
  const g = { state, player: {}, cam: {} } as never;
  buttons.update(0, g);
  const shown = buttons.shown;
  for (let i = 0; i < 60; i++) buttons.update(1 / 60, g);
  expect(buttons.shown).toBe(shown);
  expect(gear).not.toHaveBeenCalled();
  expect(shown.has('heal')).toBe(false);
  state.save.hp = 1;
  buttons.update(0, g);
  expect(buttons.shown.has('heal')).toBe(true);
});
