// Late gear to spend on: the last piece of borrow 3, "reasons to ride back".
//
// Once the daily posters and the daily dungeons pay every day, a drifter of
// level 10 to 14 has money piling up and nothing to put it on until the dear
// epics of level 18 to 20. This is a short ladder of five purchases, priced
// in days of dailies: what the three posters and the two dungeons the story
// has cleared by then (the Mission and the Hanging Houses) leave a level-12
// drifter on an average day. The whole ladder is about ten such days.
//
// Pure. The catalogues (items.ts, weapons.ts, gear.ts) take their prices
// from latePrice(), shops.ts stocks the lines, and late-tier.test.ts checks
// the ladder and measures how many real days (the seeded posters and rules
// of daily-logic.ts) buy the tier out.

import { DAILY_DUNGEONS, dailyPosters, dayKey, dungeonPay, dungeonRule, DUNGEON_RULES, POSTER_POOL } from '../rpg/daily-logic';

export interface LateRung {
  id: string;
  /** The shop that stocks it. */
  shop: string;
  /** The player level its shop line opens at. */
  level: number;
  /** Its price in days of a level-12 drifter's dailies. */
  days: number;
}

/**
 * What a level-12 drifter keeps from an average day of dailies, in dollars:
 * three posters and the Mission and the Hanging Houses under the day's rule
 * (about $500), plus what the kills in them drop (about $700: the whole of the
 * Tin Hand is in the Houses on such a day), less the quarter that goes on
 * tonics, food and powder (kit.ts CONSUMABLE_SHARE).
 * late-tier.test.ts checks it against the real numbers.
 */
export const LATE_DAY_PAY = 900;

/** The ladder, cheapest first. Every look is an existing one. */
export const LATE_TIER: readonly LateRung[] = [
  // eight more slots, for the loot a daily run brings home (the Tooled
  // Saddlebags, six slots at level 14 for $600, stay the cheaper rung below it)
  { id: 'saddlebag_cavalry', shop: 'shop_stable', level: 10, days: 1 },
  { id: 'coat_drover', shop: 'shop_general', level: 12, days: 1.5 },
  { id: 'rev_nickel', shop: 'shop_gunsmith', level: 13, days: 2 },
  { id: 'sabre_presentation', shop: 'shop_gunsmith', level: 14, days: 2.5 },
  { id: 'lever_high_rim', shop: 'shop_gunsmith', level: 14, days: 3 },
];

const BY_ID = new Map(LATE_TIER.map((r) => [r.id, r]));

export function lateRung(id: string): LateRung | undefined {
  return BY_ID.get(id);
}

/** A rung's price: its days of dailies, to the nearest $50. */
export function latePrice(id: string): number {
  const r = BY_ID.get(id);
  if (!r) throw new Error(`"${id}" is not on the late tier`);
  return Math.round((r.days * LATE_DAY_PAY) / 50) * 50;
}

// ------------------------------------------------------------------ what a day pays

export interface DayPay {
  day: string;
  posters: number;
  dungeons: number;
  /** What the kills drop, when a measure is given. */
  kills: number;
  total: number;
}

export interface PayMeasure {
  /** Average money one kill of this enemy brings in (kit.ts killMoney). */
  killMoney?: (enemyId: string) => number;
  /** Average money the foes of one daily run of this dungeon bring in. */
  runMoney?: (dungeonId: string) => number;
}

/**
 * What one day of dailies pays a drifter of `level` whose story has cleared
 * the `cleared` dungeons: the three posters of the day, each dungeon's reward
 * under its rule of the day, and (if measured) what the kills drop.
 */
export function dayPay(day: string, level: number, cleared: readonly string[], m: PayMeasure = {}): DayPay {
  let posters = 0;
  let kills = 0;
  for (const p of dailyPosters(day, level)) {
    posters += p.money;
    if (m.killMoney) kills += (p.need * p.targets.reduce((n, t) => n + m.killMoney!(t), 0)) / p.targets.length;
  }
  let dungeons = 0;
  for (const d of DAILY_DUNGEONS) {
    if (!cleared.includes(d.id)) continue;
    dungeons += dungeonPay(d, dungeonRule(day, d.id)).money;
    if (m.runMoney) kills += m.runMoney(d.id);
  }
  return { day, posters, dungeons, kills, total: posters + dungeons + kills };
}

/** The dungeons a drifter's story has cleared by `level`, as the story walk reaches them. */
export function clearedBy(level: number): string[] {
  // the Mission falls in mq05 (level 6), the Houses in mq09 (12), the Mother Lode in mq12 (16)
  const at: Record<string, number> = { mission: 6, hanging_houses: 12, mother_lode: 16 };
  return DAILY_DUNGEONS.filter((d) => level >= (at[d.id] ?? Infinity)).map((d) => d.id);
}

/** The average day over the five rules and every poster draw (no kills): the expectation, not one day. */
export function averageDayPay(level: number, cleared: readonly string[]): number {
  const fit = POSTER_POOL.filter((t) => t.level <= Math.max(1, level));
  let posters = 0;
  // the poster draw: the mean of many days is close enough to the expectation
  for (let i = 0; i < 400; i++) posters += dailyPosters(`avg-${i}`, level).reduce((n, p) => n + p.money, 0);
  posters /= 400;
  let dungeons = 0;
  for (const d of DAILY_DUNGEONS) {
    if (!cleared.includes(d.id)) continue;
    for (const r of DUNGEON_RULES) dungeons += dungeonPay(d, r).money / DUNGEON_RULES.length;
  }
  return fit.length ? posters + dungeons : dungeons;
}

// ------------------------------------------------------------------ saving for it

export interface Bought {
  id: string;
  price: number;
  /** The day of dailies (1 = the first) after which it was bought. */
  day: number;
}

/**
 * Save the day's pay, day after day from `from`, and buy the ladder in order
 * as soon as the purse covers the next rung. `keep` is the share of the pay
 * that is saved (the rest goes on tonics, food and powder); `start` is the
 * money in hand on day one. Stops after `maxDays`.
 */
export function saveForTier(
  from: Date,
  level: number,
  cleared: readonly string[],
  o: { keep?: number; start?: number; maxDays?: number; measure?: PayMeasure } = {},
): Bought[] {
  const keep = o.keep ?? 1;
  let purse = o.start ?? 0;
  const out: Bought[] = [];
  const ladder = [...LATE_TIER].sort((a, b) => latePrice(a.id) - latePrice(b.id));
  let next = 0;
  for (let day = 1; day <= (o.maxDays ?? 60) && next < ladder.length; day++) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + day - 1);
    purse += dayPay(dayKey(date), level, cleared, o.measure).total * keep;
    while (next < ladder.length && purse >= latePrice(ladder[next]!.id)) {
      const id = ladder[next]!.id;
      purse -= latePrice(id);
      out.push({ id, price: latePrice(id), day });
      next++;
    }
  }
  return out;
}
