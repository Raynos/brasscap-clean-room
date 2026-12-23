// Save version 2 to 3: the V2 game's quests, moved onto The Count
// (docs/v3/STORY.md). Pure: a save object in, a save object out.
//
// The rule, one line: what was handed in stays handed in and never pays again;
// what was under way carries on at the same place in the new order of steps;
// a quest that is gone and had been taken is closed and paid as V2 paid it.
//
// Quest progress is kept by objective number, so a quest whose steps changed
// needs its old numbers mapped. Those maps are written out here, by hand, and
// checked against saves the V2 build itself wrote (data/fixtures/v2-saves,
// walked on to the end in data/walkthrough.test.ts).
import { MAX_LEVEL, questRewardXp, xpToNext } from './leveling';

type Raw = Record<string, unknown>;
interface Entry {
  state: string;
  objective: number;
  count: number;
}

const READY = 'ready';

/** V2 step → V3 step, for each quest whose steps moved. A quest not here kept its numbers. */
export const STEPS_V3: Readonly<Record<string, readonly (number | typeof READY)[]>> = {
  // V2: reach town, meet Larkin, coyotes. The opening is behind them: Amos and his book next, or back to Larkin
  mq01: [3, 3, READY],
  // three coyotes on the way out come first now
  mq02: [1, 2, 3, 4],
  // the poster table before the duel
  mq04: [0, 2],
  // the knock, between the cage and the drift
  mq10: [0, 1, 3, 4, 5, 6],
  // Sato's tags first
  mq12: [1, 2, 3, 4, 5, 6, 7, 8],
};

/** Steps that ask for something else now under the same number: their count starts again. */
const RECOUNT: Readonly<Record<string, readonly number[]>> = { mq08: [2] };

/** What V2 paid for the quests V3 cut or folded into the story. A choice pays the piece nothing else gives. */
export const CUT_V3: Readonly<Record<string, { level: number; xp: number; money: number; items: readonly [string, number][] }>> = {
  sq_root_cellar: { level: 2, xp: 150, money: 12, items: [['charm_horseshoe_nail', 1]] },
  sq_stingers: { level: 8, xp: 350, money: 50, items: [['tonic', 4], ['oil_hawkeye', 2]] },
  sq_deep_tonic: { level: 16, xp: 780, money: 100, items: [['tonic_great', 3], ['oil_ironhide_strong', 2]] },
  sq_company_business: { level: 14, xp: 650, money: 120, items: [['pick_consolidated', 1]] },
  sq_lost_crew: { level: 17, xp: 850, money: 200, items: [['pick_silvertooth', 1]] },
};

/** Set on a save that came from V2: Continue shows the story so far and asks for a name, once. */
export const RECAP_FLAG = 'story:recap';

const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);

export function toV3(old: Raw): Raw {
  const flags: Raw = isObj(old.flags) ? { ...old.flags } : {};
  const quests: Record<string, Entry> = {};
  if (isObj(old.quests)) {
    for (const [id, e] of Object.entries(old.quests)) {
      if (!isObj(e)) continue;
      quests[id] = { state: String(e.state), objective: Number(e.objective) || 0, count: Number(e.count) || 0 };
    }
  }
  let level = Math.max(1, Math.floor(Number(old.level) || 1));
  let xp = Math.max(0, Number(old.xp) || 0);
  let money = Math.max(0, Number(old.money) || 0);

  // the steps, and the flags kept by step number
  for (const [id, map] of Object.entries(STEPS_V3)) {
    const e = quests[id];
    for (let i = map.length - 1; i >= 0; i--) {
      const k = `quest_ahead:${id}:${i}`;
      if (!(k in flags)) continue;
      const v = flags[k];
      delete flags[k];
      if (map[i] !== READY) flags[`quest_ahead:${id}:${map[i]}`] = v;
    }
    if (e?.state !== 'active') continue;
    const to = map[Math.min(map.length - 1, e.objective)]!;
    if (to === READY) quests[id] = { state: 'ready', objective: 99, count: 0 };
    else e.objective = to;
  }
  for (const [id, steps] of Object.entries(RECOUNT)) {
    const e = quests[id];
    if (e?.state === 'active' && steps.includes(e.objective)) e.count = 0;
  }

  // The Lazy K: with the siege broken the bay is thrown to you, not handed over at the end
  const k = quests.mq03;
  if (k?.state === 'active' && k.objective >= 3) {
    flags.has_horse = 1;
    flags['script:horse:granted'] = 1;
  }

  // Main Street: V2 opened the duel when the quest was taken. Jim already beaten: go and be paid.
  // Not yet asked about him: he is dealing cards, and the duel waits for its hour.
  const s = quests.mq04;
  const duel = 'act_duel_dandy_jim';
  if (s?.state === 'active') {
    if (flags[`duel:done:${duel}`]) quests.mq04 = { state: 'ready', objective: 99, count: 0 };
    else if (s.objective === 0) {
      delete flags[`script:duel:open:${duel}`];
      flags['npc:amos'] = 'amos_porch';
    } else flags['npc:amos'] = 'gone';
  }

  // Underhalt: whoever has Crowe's survey, or had it, finds Sam on the platform (rpg/logic.ts npcPlace)

  // the errands that are gone: one you had taken is closed and paid; one handed in was paid long ago
  for (const [id, pay] of Object.entries(CUT_V3)) {
    const e = quests[id];
    delete quests[id];
    if (e?.state !== 'active' && e?.state !== 'ready') continue;
    money += pay.money;
    xp += questRewardXp(pay.xp, pay.level, level);
    while (level < MAX_LEVEL && xp >= xpToNext(level)) {
      xp -= xpToNext(level);
      level++;
    }
    if (level >= MAX_LEVEL) xp = 0;
    // (held for you: PlayerState.deliverOwed puts it in the bags as soon as there is room)
    for (const [item, n] of pay.items) flags[`owed:${item}`] = (Number(flags[`owed:${item}`]) || 0) + n;
  }

  // The Queen is down but nobody has been told: V3 has an ending there, and it is not paid yet
  if (quests.mq13?.state === 'ready') {
    quests.mq13 = { state: 'active', objective: 5, count: 0 };
    for (const who of ['larkin', 'sam']) flags[`npc:${who}`] = `${who}_halt`;
  }

  flags['script:opening:hand'] = 1;
  if (quests.mq13?.state === 'done') flags['script:scene:count'] = 1;
  if (Object.keys(quests).length) flags[RECAP_FLAG] = 1;
  return { ...old, level, xp, money, quests, flags };
}
