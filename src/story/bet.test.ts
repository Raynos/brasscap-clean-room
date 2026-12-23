import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import type { Game } from '../game/game';
import { MemoryStorage, PlayerState, readSave, writeSave } from '../game/rules';
import { Story } from './story';

vi.mock('./page', () => ({ StoryPage: class {} }));
afterEach(() => {
  vi.unstubAllGlobals();
  bus.clear();
});

it.each([1, -1, 0])('saves the bet and the dollar together before the line is said (%i)', delta => {
  vi.stubGlobal('location', { search: '' });
  const state = new PlayerState();
  const cash = state.save.money = delta ? 10 : 0;
  state.save.quests.mq02 = { state: 'active', objective: 3, count: 0 };
  const st = new Story({
    state, hud: {}, uiSystems: [], rpg: { interact: { add() {} }, quests: { markWorld: {} } },
  } as unknown as Game);
  const finish = () => bus.emit('activity:finished', { activityId: 'act_bottles', score: delta > 0 ? 9 : 12, best: true });
  finish();
  const store = new MemoryStorage();
  writeSave(store, state.save, 'world');
  const saved = readSave(store).data!;
  expect(saved.flags['bet:amos']).toBe(delta || undefined);
  expect(saved.money).toBe(cash + delta);
  finish();
  st['advance'](1);
  expect(state.money).toBe(cash + delta);
  expect(st['barks'].map(b => b.id)).toEqual(delta ? [delta > 0 ? '2.20' : '2.21'] : []);
});
