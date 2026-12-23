import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { Game } from './game';
import { PlayerState, newGame } from './rules';
import { NpcActors } from './rpg/npcs';
import { npcFlag } from './rpg/logic';
import { besieged } from './siege-logic';

it('reconstructs the household on load, closes the race, then releases both on the eighth kill despite old flags', () => {
  const state = new PlayerState(newGame());
  const game = {
    state,
    player: { pos: new Vector3() },
    terrain: { heightAt: () => 250.6 },
    physics: { groundY: () => 250.6, lineOfSight: () => false },
  } as unknown as Game;
  const ids = ['kessler', 'june'];
  for (const id of ids) state.setFlag(npcFlag(id), id + '_inside');
  for (const objective of [0, 1, 2, 3, 4]) {
    state.save.quests.mq03 = { state: 'active', objective, count: objective === 2 ? 5 : 0 };
    const actors = new NpcActors(game);
    const check = (inside: boolean) => {
      actors.placeAll(() => 'active');
      expect(besieged(state.save.quests.mq03)).toBe(inside);
      for (const [i, id] of ids.entries()) {
        const actor = actors.get(id)!;
        expect(actor.free).toBe(!inside);
        expect(actor.pos.x).toBe(inside ? [448.6, 449.2][i] : [443.6, 412][i]);
        expect(actor.pos.z).toBe(inside ? [251.45, 246.05][i] : [250.2, 258.6][i]);
      }
    };
    check(objective < 3);
    state.save.quests.mq03.objective = 3;
    check(false);
  }
});

it('has June come out of the door after Walt, and walk to her place, when you are there to see it', () => {
  const state = new PlayerState(newGame());
  const game = {
    state,
    player: { pos: new Vector3(436, 250.6, 252) },
    terrain: { heightAt: () => 250.6 },
    physics: { groundY: () => 250.6, lineOfSight: () => false },
  } as unknown as Game;
  state.save.quests.mq03 = { state: 'active', objective: 2, count: 7 };
  const actors = new NpcActors(game);
  actors.placeAll(() => 'active');
  state.save.quests.mq03 = { state: 'active', objective: 3, count: 0 };
  actors.placeAll(() => 'active');
  const [june, walt] = [actors.get('june')!, actors.get('kessler')!];
  // (Walt's own walk is ranch-house.ts's, which does nothing for somebody already led)
  expect(walt.led).toBeNull();
  expect(Math.hypot(june.pos.x - 447.66, june.pos.z - 248.75)).toBeLessThan(0.1);
  expect(june.unseen, 'not in the doorway with Walt').toBeGreaterThan(1);
  let t = 0, near = Infinity;
  for (; june.led && t < 60; t += 1 / 30) {
    // (a word from the chase re-seats nobody)
    if (Math.abs(t - 5) < 0.01) actors.placeAll(() => 'active');
    const s = june.led(1 / 30);
    june.pos.set(s.x, june.pos.y, s.z);
    near = Math.min(near, Math.hypot(s.x - walt.pos.x, s.z - walt.pos.z));
  }
  expect(Math.hypot(june.pos.x - 412, june.pos.z - 258.6)).toBeLessThan(0.1);
  expect(near, 'past Walt, not through him').toBeGreaterThan(1.2);
  expect(t).toBeLessThan(25);
});
