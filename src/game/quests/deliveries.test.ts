import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { newGame, PlayerState } from '../rules/player-state';
import { sell } from '../rules/shop';
import { QuestLog } from './questlog';

afterEach(() => bus.clear());

it('Jubal takes three teeth, including after a sale or a reload while ready', () => {
  const id = 'sq_wyrm_weather';
  const save = newGame();
  save.level = 12;
  save.quests[id] = { state: 'active', objective: 2, count: 0 };
  const player = new PlayerState(save);
  const log = new QuestLog(player);
  player.giveItem('wyrm_tooth', 3);
  expect(log.stateOf(id)).toBe('ready');
  expect(sell(player, 'wyrm_tooth', 3).ok).toBe(true);
  const balance = player.money;
  expect(log.turnIn(id)).toBe(false);
  expect(player.money).toBe(balance);
  expect(log.view(id)).toMatchObject({ state: 'active', current: 2 });
  expect(log.talk('jubal').turnIns.some(q => q.id === id)).toBe(false);

  // A save from before the fix can say ready even with no teeth.
  bus.clear();
  save.quests[id] = { state: 'ready', objective: 3, count: 0 };
  const resumed = new QuestLog(player);
  expect(resumed.stateOf(id)).toBe('active');
  player.giveItem('wyrm_tooth', 4);
  expect(resumed.turnIn(id)).toBe(true);
  expect(player.inv.count('wyrm_tooth')).toBe(1);
  expect(player.inv.count('charm_wyrm_tooth')).toBe(1);
  expect(player.money).toBe(balance + 80);
  expect(resumed.turnIn(id)).toBe(false);
});
