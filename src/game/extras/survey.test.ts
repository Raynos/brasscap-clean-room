import { Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { collectiblesOf } from '../data/collectibles';
import { QuestLog } from '../quests/questlog';
import { MemoryStorage, newGame, PlayerState, readSave, writeSave } from '../rules';
import { Collect } from './collect';

const caps = collectiblesOf('brass_cap').map(c => c.id);
const survey = 'sq_first_survey';
afterEach(() => bus.clear());

function places(state: PlayerState) {
  return new Collect({ state, gfx: { scene: new Scene() }, terrain: { heightAt: () => 0 },
    vfx: { glitter() {} }, sound: { cue() {} }, hud: { number() {} } } as never);
}

it('repairs a stranded First Survey from saved finds on load with no cap in the bags', () => {
  const s = newGame();
  s.quests[survey] = { state: 'active', objective: 0, count: 0 };
  s.collected = caps.slice(0, 11); // only nine caps still exist
  const storage = new MemoryStorage();
  writeSave(storage, s, 'v3');
  const st = new PlayerState(readSave(storage).data!);
  expect(st.inv.count('brass_cap')).toBe(0);
  const log = new QuestLog(st);
  expect(log.stateOf(survey)).toBe('ready');
  expect(log.turnIn(survey)).toBe(true);
  expect(log.turnIn(survey)).toBe(false);
});

it('counts only unique, real cap IDs at acceptance and advances on the tenth find', () => {
  const s = newGame();
  s.level = 20;
  s.quests.mq07 = { state: 'done', objective: 99, count: 0 };
  s.collected = [...caps.slice(0, 9), caps[0]!, 'brass_cap_87', 'novel_01'];
  const st = new PlayerState(s);
  const log = new QuestLog(st);
  expect(log.accept(survey)).toBe(true);
  expect(s.quests[survey]!.count).toBe(9);
  expect(places(st).take(caps[9]!)).toBe(true);
  expect(log.stateOf(survey)).toBe('ready');
});

it.each(['brass_cap', 'novel'])('leaves a %s where it was if the item will not fit', set => {
  const st = new PlayerState(newGame());
  const collect = places(st);
  const id = collectiblesOf(set)[0]!.id;
  const found = vi.fn();
  bus.on('collectible:found', found);
  st.inv.capacity = st.inv.used;
  expect(collect.take(id)).toBe(false);
  expect(collect.has(id)).toBe(false);
  expect(st.save.collected).not.toContain(id);
  expect(found).not.toHaveBeenCalled();
  st.inv.capacity++;
  expect(collect.take(id)).toBe(true);
  expect(collect.take(id)).toBe(false);
  expect(found).toHaveBeenCalledOnce();
});
