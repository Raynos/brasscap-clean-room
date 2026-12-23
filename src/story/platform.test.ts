import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { MeshBuilder } from '../chars/build';
import { crossing, traveller } from '../game/boarding-logic';
import type { Game } from '../game/game';
import { NpcActors } from '../game/rpg/npcs';
import { PlayerState } from '../game/rules/player-state';
import { MemoryStorage, readSave, writeSave } from '../game/rules/save';
import { BOXES, clothes, COACH, HELP, SAM, WAITING, WEN } from './passengers';
import { helpers, waitingPlaces } from './platform';
import { passenger } from './props/passenger';
import { ROSTER } from './roster';
import { ABOARD } from './sets/marks';
import { NINE } from './sets/nine';
import { arriving, DECK, RETURN, station } from './underhalt';

it('calls the same forty-nine by name on both sides of the cut', () => {
  const names = ROSTER.filter(p => !p.dead).map(p => p.name).sort();
  expect(names).toHaveLength(49);
  expect(new Set(names).size).toBe(49);
  for (const group of [[...WAITING, ...HELP], [...COACH, ...BOXES.flat()]]) {
    expect([...group, SAM, WEN].map(p => p.name).sort()).toEqual(names);
  }
  expect(COACH).toHaveLength(21);
  expect(BOXES.map(b => b.length)).toEqual([13, 13]);
  for (const [i, p] of NINE.entries()) {
    expect(COACH[i]!.name).toBe(p.name);
    expect(clothes(COACH[i]!)).toBe(p.look);
  }
});

it('leaves the lip and the stairs clear', () => {
  const spots = waitingPlaces();
  expect(spots).toHaveLength(WAITING.length);
  const feet = [...spots.map(m => m.at), ...helpers(), station([-2, 3, DECK])];
  expect(feet).toHaveLength(47);
  for (const [i, a] of feet.entries()) {
    for (const b of feet.slice(i + 1)) expect(a.distanceTo(b)).toBeGreaterThan(0.49);
    expect(a.distanceTo(station(RETURN))).toBeGreaterThan(2.4);
    for (const along of [5.2, 6.2, 7.2]) expect(a.distanceTo(station([along, 7.4, DECK]))).toBeGreaterThan(1.03);
    for (let along = -7; along <= 7; along += 0.5) expect(a.distanceTo(station([along, 2.11, DECK]))).toBeGreaterThan(0.76);
  }
});

it('removes real prompts and colliders even when a save still names the platform', () => {
  const state = new PlayerState();
  const q = state.save.quests.mq13 = { state: 'active', objective: 1, count: 0 };
  const game = {
    state, player: { pos: new Vector3() }, terrain: { heightAt: () => 0 },
    physics: { groundY: () => 0, lineOfSight: () => false },
  } as unknown as Game;
  const npcs = new NpcActors(game);
  const people = ['sam', 'wen', 'sato'].map(id => npcs.get(id)!);
  for (const a of people) state.setFlag('npc:' + a.def.id, a.def.id + '_platform');
  for (const objective of [1, 2, 3, 4, 5]) {
    q.objective = objective;
    npcs.placeAll(() => 'done');
    for (const a of people) {
      expect(a.free).toBe(objective === 1 || objective === 5);
      if (objective === 1) {
        expect(a.isSettled).toBe(true);
        expect(a.place).toBe(a.def.id + '_platform');
      } else expect(a.place.endsWith('_platform')).toBe(false);
      expect(a['collider']).toBeNull();
    }
  }
});

it('keeps every far body below 700 triangles and gives neighbours different clothes', () => {
  const places = waitingPlaces();
  const m = new MeshBuilder();
  const suit = (i: number) => {
    const l = clothes(WAITING[i]!);
    return [l.hat ?? 'none', l.coat === 'none' ? l.shirt : l.coatCol ?? l.shirt];
  };
  for (const [i, p] of WAITING.entries()) {
    const before = m.idx.length;
    passenger(m, p, places[i]!);
    expect((m.idx.length - before) / 3, p.name).toBeLessThanOrEqual(700);
    for (let j = 0; j < i; j++) {
      if (places[i]!.at.distanceTo(places[j]!.at) < 1.12) expect(suit(i), p.name).not.toEqual(suit(j));
    }
  }
  expect(m.pos.every(Number.isFinite)).toBe(true);
  expect(m.idx.length / 3).toBeLessThan(30100);
});

it('moves the engine only towards the coach mark, with one jump behind the cut', () => {
  const at = (t: number) => arriving(t, 787.5, 820.5);
  expect(at(ABOARD.wheels)).toBe(787.5);
  expect(at(ABOARD.brake)).toBe(816);
  expect(at(ABOARD.stop)).toBe(820.5);
  expect(at(ABOARD.end)).toBe(820.5);
  for (let i = 1; i <= 164; i++) {
    const distance = at(i / 10) - at((i - 1) / 10);
    expect(distance).toBeGreaterThanOrEqual(0);
    expect(distance > 0.48).toBe(i === 82);
  }
  expect(station(RETURN).distanceTo(new Vector3(326.8, 20.36, 469.8))).toBeLessThan(0.65);
});

it.each([
  ['mq12', 9, 'active', null], ['mq12', 10, 'active', 'platform'], ['mq12', 11, 'ready', 'platform'],
  ['mq13', 0, 'active', 'platform'], ['mq13', 1, 'active', 'platform'], ['mq13', 2, 'active', 'hand'],
  ['mq13', 3, 'active', 'aboard'], ['mq13', 4, 'active', 'aboard'], ['mq13', 5, 'active', 'halt'],
  ['mq13', 6, 'ready', 'halt'], ['mq13', 6, 'done', 'halt'],
] as const)('%s step %i (%s), now and after a save', (id, objective, state, where) => {
  const { save } = new PlayerState();
  save.quests[id] = { state, objective, count: 0 };
  const disk = new MemoryStorage();
  writeSave(disk, save, 'test');
  for (const q of [save.quests, readSave(disk).data!.quests]) {
    const trip = crossing(q);
    expect(trip).toBe(where);
    expect(traveller('larkin', trip)).toBeUndefined();
    for (const who of ['sam', 'wen', 'sato']) {
      const place = traveller(who, trip);
      if (where === 'platform') expect(place).toBe(who + '_platform');
      else if (where === 'hand' || where === 'aboard') expect(place).toBe('gone');
      else expect(place?.endsWith('_platform')).toBeFalsy();
    }
  }
});
