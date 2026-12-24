// Level pacing: a player who follows the main quest and does about half of the
// side work open to them along the way (and kills only what the objectives
// ask) reaches every main quest at or above its level, the Queen (17) as Crowe
// falls, and 20 on the hunts after her; one who does all of it is never far over-levelled. Kills XP as the game pays it
// (rules/leveling.ts killXp at the player's level of the moment, commons at
// the average of their band, elites and bosses at their fixed level); quest
// XP as handed in (questRewardXp: less for a quest you have outgrown). Side
// work opens with the story step at its level (quests.ts requires), so doing
// all of it does not run far ahead. Happenings, collectibles, chests and
// stray kills are left out: they are the slack.
//
// PACING=1 npx vitest run src/game/data/pacing.test.ts prints the table.
import { describe, expect, it } from 'vitest';
import { MAX_LEVEL, questRewardXp, totalXpAt } from '../rules/leveling';
import { buyPrice } from '../rules/shop';
import { getDef } from './index';
import { SHOPS } from './shops';
import { killPay, levelOf, MAINS, walk, type Taste } from './progress';

function table(): string {
  const runs = (['none', 'even', 'odd', 'all'] as Taste[]).map((t) => walk(t));
  const f = (n: number) => n.toFixed(2).padStart(5);
  const rows = MAINS.map((m, i) => `| ${m.id}  | ${String(m.level).padStart(3)} |${runs.map((r) => ` ${f(r.arrive[i]!)} |`).join('')}`);
  return [
    '| quest | lvl |  main | half0 | half1 |   all |',
    '| ----- | --: | ----: | ----: | ----: | ----: |',
    ...rows,
    `| end   |     |${runs.map((r) => ` ${f(r.final)} |`).join('')}`,
  ].join('\n');
}

describe('level pacing', () => {
  it.runIf(!!process.env.PACING)('prints the table (PACING=1)', () => {
    const text = table();
    console.log(text);
    expect(text).toBeTruthy();
  });

  for (const taste of ['even', 'odd'] as const) {
    it(`with the main quest and half the side work (${taste} half), arrives at every main quest at its level`, () => {
      const run = walk(taste);
      const short = MAINS.map((m, i) => ({ m, at: run.arrive[i]! })).filter(({ m, at }) => Math.floor(at + 1e-9) < m.level);
      expect(short.map(({ m, at }) => `${m.id} wants ${m.level}, arrives at ${at.toFixed(2)}`), table()).toEqual([]);
      expect(run.arrive.at(-1)!, 'the cap is still well ahead at mq13').toBeLessThan(MAX_LEVEL - 1);
      expect(Math.floor(run.final), 'level 20 after the hunts').toBe(MAX_LEVEL);
    });
  }

  it('finishing the Mother Lode always gives the Queen her level: she comes up on the spot', () => {
    // the worst case: taken on at the bare floor of its level, and nothing killed but what it asks
    const q = MAINS.find((m) => m.id === 'mq12')!;
    let xp = totalXpAt(q.level);
    for (const o of q.objectives) {
      if (o.type !== 'kill') continue;
      const id = Array.isArray(o.enemy) ? o.enemy[0]! : o.enemy;
      for (let i = 0; i < o.count; i++) xp += killPay(id, levelOf(xp));
    }
    xp += questRewardXp(q.rewards.xp, q.level, levelOf(xp));
    expect(levelOf(xp)).toBeGreaterThanOrEqual(MAINS.at(-1)!.level);
  });

  it('with all the side work, is never more than 1.5 levels over a main quest on arrival', () => {
    const run = walk('all');
    const over = MAINS.map((m, i) => ({ m, at: run.arrive[i]! })).filter(({ m, at }) => m.level < MAX_LEVEL && at > m.level + 1.5);
    expect(over.map(({ m, at }) => `${m.id} is ${m.level}, arrives at ${at.toFixed(2)}`), table()).toEqual([]);
  });
});

describe('what the story pays', () => {
  it('never pays less for a later step than for the one before', () => {
    const pay = MAINS.map((m) => m.rewards.money ?? 0);
    expect(pay).toEqual([...pay].sort((a, b) => a - b));
  });

  it('from the Deacon on, has paid enough by each step for one thing to wear or carry at its level', () => {
    let purse = 0;
    for (const m of MAINS) {
      purse += m.rewards.money ?? 0;
      if (m.level < 6) continue;
      const wares = SHOPS.flatMap((s) => s.stock).filter((l) => (l.level ?? 1) <= m.level && (l.level ?? 1) >= m.level - 2 && (getDef(l.id) as { slot?: string } | undefined)?.slot);
      expect(Math.min(...wares.map((l) => buyPrice(l.id))), `${m.id}: ${purse} dollars`).toBeLessThanOrEqual(purse);
    }
  });
});
