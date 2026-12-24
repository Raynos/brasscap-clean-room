import { Group, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { SUMP_DRAIN_S, SUMP_DROP, SUMP_MOVERS } from '../../world/places/mines-north';
import { poi } from '../../world/pois';
import { finishWorld } from '../../world/world';
import { pickInteractable, recordWorldScript } from '../rpg/logic';
import { questPostAt } from '../rpg/posts';
import { newGame, PlayerState } from '../rules/player-state';
import { MemoryStorage, readSave, writeSave } from '../rules/save';
import { QuestLog } from './questlog';

// Only the river and the lighting need a renderer. Use the world clock and
// the same three mover transforms that a live world receives from the worker.
vi.mock('../../world/water', () => ({ *buildRiver() { return new Group(); } }));
vi.mock('../../world/places/rooms', () => ({ lightRooms: () => {} }));
afterEach(() => bus.clear());

function sump() {
  const movers = new Map(SUMP_MOVERS.map(({ name }) => [name, new Group()]));
  const dresser = { movers, aprons: [], stock: [], lamps: [], cull() {} };
  const world = finishWorld({} as never, dresser as never, {} as never, new Group(), () => {});
  return { movers, water: movers.get('sump_water')!, tick: (dt: number, running: boolean) => world.update(dt, new Vector3(), running) };
}

it('fitting the wheel drains the Sump before hand-in, including on a fresh load', () => {
  const save = newGame();
  save.quests.mq11 = { state: 'active', objective: 4, count: 0 };
  const st = new PlayerState(save);
  const log = new QuestLog(st);
  bus.on('script', ({ key }) => recordWorldScript(st, key));
  const flag = 'script:pumps:running';
  const wet = sump();
  wet.tick(0, !!st.getFlag(flag));
  expect(wet.water.visible).toBe(true);
  bus.emit('interact', { id: 'main_pump', kind: 'quest' });
  expect(log.objectiveIndex('mq11')).toBe(5);
  expect(st.getFlag(flag)).toBe(1);
  wet.tick(1, !!st.getFlag(flag));
  expect(wet.water.position.y).toBeLessThan(0);
  expect(wet.water.visible).toBe(true);

  const disk = new MemoryStorage();
  writeSave(disk, st.save, 'test');
  const loaded = new PlayerState(readSave(disk).data!);
  expect(loaded.save.quests.mq11?.objective).toBe(5);
  const back = sump();
  back.tick(0, !!loaded.getFlag(flag));
  expect(back.water.visible).toBe(false);
  for (const { name, drop } of SUMP_MOVERS) expect(back.movers.get(name)!.position.y).toBeCloseTo(-drop);
});

it('the crew tags stay in reach from the floor and even from the water surface for the entire drain', () => {
  const id = 'section_crew_tags';
  const { x, y, z } = questPostAt(id, poi('sump'));
  const tag = { id, pos: { x, y: y!, z }, radius: 2.6, label: 'Tags', use() {} };
  const s = sump();
  s.tick(0, false);
  for (let i = 0; i <= SUMP_DRAIN_S * 10; i++) {
    s.tick(i ? 0.1 : 0, true);
    const depth = Math.max(0, SUMP_DROP - 0.14 + s.water.position.y);
    for (const height of [y!, y! + depth]) expect(pickInteractable([tag], x, height, z + 1.5, 0, -1)).toBe(tag);
  }
  expect(s.water.position.y).toBeCloseTo(-SUMP_DROP);
});
