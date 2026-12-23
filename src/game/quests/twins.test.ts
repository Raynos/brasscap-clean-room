import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { newGame, PlayerState } from '../rules/player-state';
import { QuestLog } from './questlog';

afterEach(() => bus.clear());

const id = 'bounty_whitlock_twins';
function kill(twin: string) {
  bus.emit('enemy:killed', { defId: 'elite_whitlock_' + twin, uid: twin === 'abel' ? 1 : 2, level: 10,
    pos: { x: 0, y: 0, z: 0 }, rare: false, elite: true, boss: false });
}

it.each([['abel', 'cain'], ['cain', 'abel']])('credits %s then %s through a reload, once', (first, second) => {
  const save = newGame();
  save.quests[id] = { state: 'active', objective: 0, count: 0 };
  const player = new PlayerState(save);
  const start = player.money;
  const log = new QuestLog(player);
  kill(first!);
  kill(first!);
  expect(log.stateOf(id)).toBe('active');
  expect(player.money).toBe(start);
  bus.clear();
  const restored = new PlayerState(structuredClone(save));
  const resumed = new QuestLog(restored);
  kill(second!);
  expect(resumed.stateOf(id)).toBe('done');
  kill(second!);
  expect(restored.money).toBe(start + 140);
});
