import { describe, expect, it } from 'vitest';
import { QUESTS } from '../data/quests';
import { SPAWNS } from '../data/spawns';
import { quarry, wonGround } from './won-logic';

const q = (id: string) => QUESTS.find((x) => x.id === id)!;

describe('ground a quest has won', () => {
  const mq03 = q('mq03');
  const fight = mq03.objectives.findIndex((o) => o.type === 'kill');
  const siege = SPAWNS.filter((s) => s.id.startsWith('lazy_k.siege_')).map((s) => s.id);

  it('stays clear from the eighth of the siege till Walt has been told, and not before', () => {
    expect(siege.length).toBe(8);
    expect(wonGround([{ objectives: mq03.objectives, at: fight }]).size).toBe(0);
    for (let at = fight + 1; at <= mq03.objectives.length; at++) {
      const held = wonGround([{ objectives: mq03.objectives, at }]);
      for (const id of siege) expect(held.has(id), `${id} at ${at}`).toBe(true);
    }
    expect(wonGround([]).size).toBe(0);
  });

  it('never keeps down anybody a quest under way is still after', () => {
    for (const a of QUESTS)
      for (const b of QUESTS) {
        const held = wonGround([
          { objectives: a.objectives, at: a.objectives.length },
          ...b.objectives.map((_, at) => ({ objectives: b.objectives, at })).slice(0, 1),
        ]);
        const next = b.objectives[0];
        if (next && held.size) for (const s of quarry(next)) expect(held.has(s.id), `${a.id} holds ${s.id} from ${b.id}`).toBe(false);
      }
  });
});
