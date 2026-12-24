import { describe, expect, it } from 'vitest';
import { QUESTS } from '../data/quests';
import { newGame, PlayerState } from '../rules/player-state';
import { QuestLog } from './questlog';

const people = [...new Set(QUESTS.flatMap((q) => [q.giver, q.turnIn, ...q.objectives.flatMap((o) => (o.type === 'talk' ? [o.npc] : []))]))].filter((n) => n !== 'auto' && n !== 'board');

/** Every step of every quest with voiced lines, with the ones before it done. */
function* moments(): Generator<{ name: string; log: QuestLog; state: PlayerState }> {
  for (const q of QUESTS) {
    if (!/^mq/.test(q.id)) continue;
    for (let step = -1; step <= q.objectives.length; step++) {
      const save = newGame();
      save.level = 30;
      for (const b of QUESTS) if (/^mq/.test(b.id) && b.id < q.id) save.quests[b.id] = { state: 'done', objective: 0, count: 0 };
      if (step >= 0) save.quests[q.id] = { state: step === q.objectives.length ? 'ready' : 'active', objective: Math.min(step, q.objectives.length - 1), count: 0 };
      const state = new PlayerState(save);
      yield { name: `${q.id} step ${step}`, log: new QuestLog(state), state };
    }
  }
}

describe('the voices to have at hand before a talk', () => {
  it('are at least the lines the talk then says, and asking changes nothing', () => {
    const missed: string[] = [];
    let spoken = 0;
    for (const { name, log, state } of moments()) {
      for (const npc of people) {
        const before = JSON.stringify(state.save.quests);
        const may = new Set(log.mayTalk(npc));
        // (nothing to do with a quest: one line of small talk, settled as they come close)
        const small = log.maySay(npc);
        if (small) may.add(small);
        expect(JSON.stringify(state.save.quests), `${name} ${npc}`).toBe(before);
        for (const l of log.talk(npc).lines) {
          if (!l.id) continue;
          spoken++;
          if (!may.has(l.id)) missed.push(`${name}: ${npc} says ${l.id}`);
        }
      }
      log.dispose();
    }
    expect(spoken).toBeGreaterThan(100);
    expect(missed).toEqual([]);
  });
});
