import { afterEach, expect, it, vi } from 'vitest';
import { Scene, Vector3 } from 'three';
import { bus } from '../core/events';
import type { Game } from '../game/game';
import { QuestLog } from '../game/quests/questlog';
import { PlayerState } from '../game/rules/player-state';
import { MemoryStorage, readSave, writeSave } from '../game/rules/save';
import { Chase } from './chase';
import { getScene } from './scenes';
import { CatchSet } from './sets/catch';
import type { Story } from './story';

afterEach(() => bus.clear());

function ranch(state: PlayerState) {
  const log = new QuestLog(state);
  const player = { pos: new Vector3(420, 250, 299), vel: new Vector3(), iframes: 0 };
  const muzzle = vi.fn();
  const game = {
    state, player, gfx: { scene: new Scene() }, terrain: { heightAt: () => 250 },
    horse: { mounted: true }, cam: {}, physics: { shot: () => null }, vfx: { muzzle, tracer: vi.fn() },
  };
  const st = { step: () => state.save.quests.mq03!.objective, page: { hint: vi.fn() }, bark: vi.fn() };
  const chase = new Chase(game as unknown as Game, st as unknown as Story);
  log.markWorld.running = () => chase.at;
  return { state, log, chase, player, muzzle };
}

function reload(state: PlayerState) {
  const disk = new MemoryStorage();
  expect(writeSave(disk, state.save, 'range')).toBe(true);
  bus.clear();
  return ranch(new PlayerState(readSave(disk).data!));
}

function start(objective: number) {
  const state = new PlayerState();
  state.save.quests.mq03 = { state: 'active', objective, count: 0 };
  state.setFlag('script:horse:granted', 1);
  return state;
}

it('restores the pursuit, a half-finished throw and the empty saddle before taking the deed', () => {
  const initial = start(3);
  initial.setFlag('chase:s', 56);
  initial.setFlag('chase:time', 5.9);
  const a = ranch(initial);
  for (let i = 0; i < 100; i++) a.chase.update(1 / 60);
  expect(a.muzzle).toHaveBeenCalledOnce();
  const b = reload(initial);
  b.chase.update(1 / 60);
  expect(b.chase.pos.distanceTo(a.chase.pos)).toBeLessThan(0.2);
  expect(b.state.getFlag('script:horse:granted')).toBe(1);
  for (let i = 0; i < 45; i++) {
    b.player.pos.copy(b.chase.pos);
    b.chase.update(1 / 60);
  }
  expect(b.chase.caught).toBe(true);
  b.chase.advanceFall(0.44);
  const c = reload(b.state);
  c.chase.update(1 / 60);
  expect(c.chase.caught).toBe(true);
  const clearSaddle = vi.fn((p: Vector3) => p.clone());
  const cut = new CatchSet({ horse: { clearSaddle } } as unknown as Game, { chase: c.chase } as Story, getScene('catch')!);
  cut.strike();
  cut.strike();
  expect(clearSaddle).toHaveBeenCalledOnce();
  expect(clearSaddle.mock.results[0]!.value).toEqual(c.chase.at);
  bus.emit('script', { key: 'foreman:caught' });
  expect(c.state.save.quests.mq03!.objective).toBe(4);
  expect(c.state.inv.has('lazy_k_deed')).toBe(false);
  const d = reload(c.state);
  d.chase.update(1 / 60);
  expect(d.chase.at!.distanceTo(c.chase.at!)).toBeLessThan(0.01);
  const mark = d.log.waypoints().find(w => w.questId === 'mq03')!;
  expect(mark.x).toBeCloseTo(d.chase.at!.x);
  expect(mark.z).toBeCloseTo(d.chase.at!.z);
  for (let i = 0; i < 80; i++) d.chase.update(0.1);
  expect(d.state.inv.has('lazy_k_deed')).toBe(false);
  d.chase.takePaper = () => d.state.giveItem('lazy_k_deed', 1);
  d.chase.receive();
  d.chase.receive();
  expect(d.state.inv.count('lazy_k_deed')).toBe(1);
  expect(d.state.save.quests.mq03!.state).toBe('ready');
  for (const stage of [a, b, c, d]) stage.chase.body?.dispose();
});

it('parks a horse for a legacy collect save without a saved run', () => {
  const { chase, state } = reload(start(4));
  chase.update(1 / 60);
  expect(chase.at?.y).toBeGreaterThan(251);
  expect(state.inv.has('lazy_k_deed')).toBe(false);
  chase.body?.dispose();
});
