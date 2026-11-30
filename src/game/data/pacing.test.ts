// Level pacing: a player who follows the main quest and does about half of the
// side work open to them along the way (and kills only what the objectives
// ask) reaches every main quest at or above its level, and 20 by mq13; one
// who does all of it is never far over-levelled. Kills XP as the game pays it
// (rules/leveling.ts killXp at the player's level of the moment, commons at
// the average of their band, elites and bosses at their fixed level); quest
// XP as handed in (questRewardXp: less for a quest you have outgrown). Side
// work opens with the story step at its level (quests.ts requires), so doing
// all of it does not run far ahead. Happenings, collectibles, chests and
// stray kills are left out: they are the slack.
//
// PACING=1 npx vitest run src/game/data/pacing.test.ts prints the table.
import { describe, expect, it } from 'vitest';
import type { QuestDef } from '../defs';
import { ELITE_LEVEL_BONUS } from '../rules/enemy-level';
import { bandLevels, killXp, MAX_LEVEL, questRewardXp, totalXpAt, xpToNext } from '../rules/leveling';
import { BOSS_LEVELS, ELITE_LEVELS, getEnemy } from './enemies';
import { QUESTS } from './quests';

const MAINS = QUESTS.filter((q) => q.kind === 'main');
/** Bounties a main quest takes on for you (the same kill pays both). */
const RIDERS = new Map(MAINS.map((m) => [m.id, (m.onAccept ?? []).filter((k) => k.startsWith('accept:')).map((k) => QUESTS.find((q) => q.id === k.slice(7))!)]));
const RIDING = new Set([...RIDERS.values()].flat().map((q) => q.id));
/** The side work: side quests, bounties off the board, activity intros. */
const SIDE = QUESTS.filter((q) => q.kind !== 'main' && !RIDING.has(q.id));

function levelOf(xp: number): number {
  let l = 1;
  while (l < MAX_LEVEL && xp >= totalXpAt(l + 1)) l++;
  return l;
}
/** Level with the fraction of the bar filled (20 at the cap). */
function fracLevel(xp: number): number {
  const l = levelOf(xp);
  return l >= MAX_LEVEL ? MAX_LEVEL : l + (xp - totalXpAt(l)) / xpToNext(l);
}

/** XP for one kill of `id` by a player of `level`, as the game pays it on average. */
function killPay(id: string, level: number): number {
  const d = getEnemy(id.replace('*', ''))!;
  const fixed = BOSS_LEVELS[d.id] ?? ELITE_LEVELS[d.id];
  if (fixed !== undefined) return killXp(fixed, level, d.xpMult);
  const [lo, hi] = bandLevels(d.band);
  if (d.elite) return killXp(Math.min(MAX_LEVEL, hi + ELITE_LEVEL_BONUS), level, d.xpMult);
  let sum = 0;
  for (let l = lo; l <= hi; l++) sum += killXp(l, level, d.xpMult);
  return sum / (hi - lo + 1);
}

const killIds = (q: QuestDef) => q.objectives.flatMap((o) => (o.type === 'kill' ? [Array.isArray(o.enemy) ? o.enemy[0]! : o.enemy] : []));

/** Do one quest: its kills one at a time, then the hand-in. `skipKills` are already paid for. */
function play(xp: number, q: QuestDef, skipKills: string[] = []): number {
  for (const o of q.objectives) {
    if (o.type !== 'kill') continue;
    const id = Array.isArray(o.enemy) ? o.enemy[0]! : o.enemy;
    if (skipKills.includes(id)) continue;
    for (let i = 0; i < o.count; i++) xp += killPay(id, levelOf(xp));
  }
  return xp + questRewardXp(q.rewards.xp, q.level, levelOf(xp));
}

type Taste = 'none' | 'even' | 'odd' | 'all';

interface Run {
  /** Fractional level on arriving at each main quest (before taking it). */
  arrive: number[];
  /** Side quests done before each main quest. */
  sides: number[];
  final: number;
}

/**
 * Walk the main quest. Before each step, look at the side work open right now
 * (unlocked and not over your level): 'all' does every piece, 'even' / 'odd'
 * every other piece in the order it first comes open, 'none' nothing.
 */
function walk(taste: Taste): Run {
  let xp = 0;
  const done = new Set<string>();
  const seen = new Set<string>();
  let nth = 0;
  const run: Run = { arrive: [], sides: [], final: 0 };
  for (const m of MAINS) {
    let did = 0;
    for (let more = true; more; ) {
      more = false;
      for (const q of SIDE) {
        if (seen.has(q.id) || levelOf(xp) < q.level || !q.requires.every((r) => done.has(r))) continue;
        seen.add(q.id);
        const take = taste === 'all' || (taste === 'even' && nth % 2 === 0) || (taste === 'odd' && nth % 2 === 1);
        nth++;
        if (!take) continue;
        xp = play(xp, q);
        done.add(q.id);
        did++;
        more = true;
      }
    }
    run.arrive.push(fracLevel(xp));
    run.sides.push(did);
    xp = play(xp, m);
    for (const b of RIDERS.get(m.id) ?? []) {
      xp = play(xp, b, killIds(m));
      done.add(b.id);
    }
    done.add(m.id);
  }
  run.final = fracLevel(xp);
  return run;
}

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
    console.log(table());
  });

  for (const taste of ['even', 'odd'] as const) {
    it(`with the main quest and half the side work (${taste} half), arrives at every main quest at its level`, () => {
      const run = walk(taste);
      const short = MAINS.map((m, i) => ({ m, at: run.arrive[i]! })).filter(({ m, at }) => Math.floor(at + 1e-9) < m.level);
      expect(short.map(({ m, at }) => `${m.id} wants ${m.level}, arrives at ${at.toFixed(2)}`), table()).toEqual([]);
      expect(Math.floor(run.arrive.at(-1)!), 'level 20 by mq13').toBe(MAX_LEVEL);
    });
  }

  it('with all the side work, is never more than 1.5 levels over a main quest on arrival', () => {
    const run = walk('all');
    const over = MAINS.map((m, i) => ({ m, at: run.arrive[i]! })).filter(({ m, at }) => m.level < MAX_LEVEL && at > m.level + 1.5);
    expect(over.map(({ m, at }) => `${m.id} is ${m.level}, arrives at ${at.toFixed(2)}`), table()).toEqual([]);
  });
});
