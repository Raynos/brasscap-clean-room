// A headless walk through the story for the numbers tests: the main quest in
// order, with a taste of the side work that is open along the way, paying XP
// as the game pays it (rules/leveling.ts). data/pacing.test.ts checks levels
// against it; data/kit.ts follows the same walk to see what the drifter owns
// and can afford at each level.
//
// Kills XP as the game pays it (killXp at the player's level of the moment,
// commons at the average of their band, elites and bosses at their fixed
// level); quest XP as handed in (questRewardXp: less for a quest you have
// outgrown). Side work opens with the story step at its level (quests.ts
// requires). Happenings, collectibles, chests and stray kills are left out:
// they are the slack.

import type { QuestDef } from '../defs';
import { ELITE_LEVEL_BONUS } from '../rules/enemy-level';
import { bandLevels, killXp, MAX_LEVEL, questRewardXp, totalXpAt, xpToNext } from '../rules/leveling';
import { BOSS_LEVELS, ELITE_LEVELS, getEnemy } from './enemies';
import { QUESTS, questScripts } from './quests';

export const MAINS = QUESTS.filter((q) => q.kind === 'main');
/** Bounties a main quest takes on for you (the same kill pays both). */
export const RIDERS = new Map(
  MAINS.map((m) => [m.id, questScripts(m).filter((k) => k.startsWith('accept:')).map((k) => QUESTS.find((q) => q.id === k.slice(7))!)]),
);
const RIDING = new Set([...RIDERS.values()].flat().map((q) => q.id));
/** The side work: side quests, bounties off the board, activity intros. */
export const SIDE = QUESTS.filter((q) => q.kind !== 'main' && !RIDING.has(q.id));

export function levelOf(xp: number): number {
  let l = 1;
  while (l < MAX_LEVEL && xp >= totalXpAt(l + 1)) l++;
  return l;
}

/** Level with the fraction of the bar filled (20 at the cap). */
export function fracLevel(xp: number): number {
  const l = levelOf(xp);
  return l >= MAX_LEVEL ? MAX_LEVEL : l + (xp - totalXpAt(l)) / xpToNext(l);
}

/** The level an enemy of this id stands at on average (bosses and elites are fixed). */
export function enemyLevelOf(id: string): number {
  const d = getEnemy(id.replace('*', ''))!;
  const fixed = BOSS_LEVELS[d.id] ?? ELITE_LEVELS[d.id];
  if (fixed !== undefined) return fixed;
  const [lo, hi] = bandLevels(d.band);
  if (d.elite) return Math.min(MAX_LEVEL, hi + ELITE_LEVEL_BONUS);
  return (lo + hi) / 2;
}

/** XP for one kill of `id` by a player of `level`, as the game pays it on average. */
export function killPay(id: string, level: number): number {
  const d = getEnemy(id.replace('*', ''))!;
  const fixed = BOSS_LEVELS[d.id] ?? ELITE_LEVELS[d.id];
  if (fixed !== undefined) return killXp(fixed, level, d.xpMult);
  const [lo, hi] = bandLevels(d.band);
  if (d.elite) return killXp(Math.min(MAX_LEVEL, hi + ELITE_LEVEL_BONUS), level, d.xpMult);
  let sum = 0;
  for (let l = lo; l <= hi; l++) sum += killXp(l, level, d.xpMult);
  return sum / (hi - lo + 1);
}

export const killIds = (q: QuestDef): string[] =>
  q.objectives.flatMap((o) => (o.type === 'kill' ? [Array.isArray(o.enemy) ? o.enemy[0]! : o.enemy] : []));

/** One quest handed in on the walk. */
export interface Step {
  quest: QuestDef;
  /** Level when it was taken on, and after the hand-in. */
  levelBefore: number;
  levelAfter: number;
  /** Every kill it took (ids, one per kill; `skipKills` already paid for are left out). */
  kills: string[];
}

/** Do one quest: its kills one at a time, then the hand-in. `skipKills` are already paid for. */
function play(xp: number, q: QuestDef, steps: Step[], skipKills: string[] = []): number {
  const levelBefore = levelOf(xp);
  const kills: string[] = [];
  for (const o of q.objectives) {
    if (o.type !== 'kill') continue;
    const id = Array.isArray(o.enemy) ? o.enemy[0]! : o.enemy;
    if (skipKills.includes(id)) continue;
    for (let i = 0; i < o.count; i++) {
      xp += killPay(id, levelOf(xp));
      kills.push(id);
    }
  }
  xp += questRewardXp(q.rewards.xp, q.level, levelOf(xp));
  steps.push({ quest: q, levelBefore, levelAfter: levelOf(xp), kills });
  return xp;
}

export type Taste = 'none' | 'even' | 'odd' | 'all';

export interface Run {
  /** Fractional level on arriving at each main quest (before taking it). */
  arrive: number[];
  /** Side quests done before each main quest. */
  sides: number[];
  final: number;
  /** Every hand-in, in order. */
  steps: Step[];
}

/**
 * Walk the main quest. Before each step, look at the side work open right now
 * (unlocked and not over your level): 'all' does every piece, 'even' / 'odd'
 * every other piece in the order it first comes open, 'none' nothing.
 */
export function walk(taste: Taste): Run {
  let xp = 0;
  const done = new Set<string>();
  const seen = new Set<string>();
  let nth = 0;
  const run: Run = { arrive: [], sides: [], final: 0, steps: [] };
  // (null is the time after the Queen: the hunts)
  for (const m of [...MAINS, null]) {
    let did = 0;
    for (let more = true; more; ) {
      more = false;
      for (const q of SIDE) {
        if (seen.has(q.id) || levelOf(xp) < q.level || !q.requires.every((r) => done.has(r))) continue;
        seen.add(q.id);
        const take = taste === 'all' || (taste === 'even' && nth % 2 === 0) || (taste === 'odd' && nth % 2 === 1);
        nth++;
        if (!take) continue;
        xp = play(xp, q, run.steps);
        done.add(q.id);
        did++;
        more = true;
      }
    }
    if (!m) break;
    run.arrive.push(fracLevel(xp));
    run.sides.push(did);
    xp = play(xp, m, run.steps);
    for (const b of RIDERS.get(m.id) ?? []) {
      xp = play(xp, b, run.steps, killIds(m));
      done.add(b.id);
    }
    done.add(m.id);
  }
  run.final = fracLevel(xp);
  return run;
}
