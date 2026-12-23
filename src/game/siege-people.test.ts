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
