import { describe, expect, it } from 'vitest';
import { DAILY_DUNGEONS, dayKey } from '../rpg/daily-logic';
import { shopStock } from '../rules/shop';
import { DUNGEON_SPAWNS } from './dungeon-spawns';
import { GEAR } from './gear';
import { getDef } from './index';
import { bestKit, CONSUMABLE_SHARE, killMoney, kitWorth, progress } from './kit';
import { averageDayPay, clearedBy, dayPay, LATE_DAY_PAY, LATE_TIER, latePrice, saveForTier, type PayMeasure } from './late-tier';
import { QUESTS } from './quests';
import { getWeapon } from './weapons';

/** What one daily run of a dungeon's own foes drops, as the kit model counts loot. */
function runMoney(id: string): number {
  const d = DAILY_DUNGEONS.find((x) => x.id === id)!;
  return DUNGEON_SPAWNS.filter((s) => s.camp && (s.camp === id || s.camp.startsWith(`${id}.`)) && s.unlessFlag === d.story).reduce(
    (n, s) => n + killMoney(s.def),
    0,
  );
}
const MEASURE: PayMeasure = { killMoney, runMoney };
const KEEP = 1 - CONSUMABLE_SHARE;
const FROM = new Date(2026, 11, 3);

describe('late tier', () => {
  it('is a ladder of five, opening at levels 10 to 14, each dearer than the last', () => {
    expect(LATE_TIER.length).toBeGreaterThanOrEqual(4);
    expect(LATE_TIER.length).toBeLessThanOrEqual(6);
    let last = 0;
    for (const r of LATE_TIER) {
      expect(r.level, r.id).toBeGreaterThanOrEqual(10);
      expect(r.level, r.id).toBeLessThanOrEqual(14);
      expect(latePrice(r.id), r.id).toBeGreaterThan(last);
      last = latePrice(r.id);
    }
  });

  it('every rung is on its shop at its level, at its price, and not before', () => {
    for (const r of LATE_TIER) {
      const d = getDef(r.id)!;
      expect(d, r.id).toBeDefined();
      expect(d.price, r.id).toBe(latePrice(r.id));
      const line = shopStock(r.shop, r.level).find((l) => l.id === r.id);
      expect(line?.price, `${r.shop} ${r.id}`).toBe(latePrice(r.id));
      expect(shopStock(r.shop, r.level - 1).some((l) => l.id === r.id), r.id).toBe(false);
      if (d.type !== 'item') expect(d.reqLevel, r.id).toBeLessThanOrEqual(r.level);
    }
  });

  it('draws nothing new: every look is one the game already has', () => {
    for (const r of LATE_TIER) {
      const d = getDef(r.id)!;
      if (d.type === 'gear') expect(GEAR.some((g) => g.id !== d.id && g.look === d.look), r.id).toBe(true);
      if (d.type === 'item') expect(d.icon, r.id).toBe('saddlebag');
      // a weapon is drawn by its class
      if (d.type === 'weapon') expect(getWeapon(r.id)!.cls, r.id).toBeTruthy();
    }
  });

  it('every piece of equipment on it makes a well-geared level-14 drifter at least 5% better', () => {
    const own = progress().owned[14]!;
    const base = kitWorth(bestKit(14, own));
    for (const r of LATE_TIER) {
      if (getDef(r.id)!.type === 'item') continue;
      expect(kitWorth(bestKit(14, [...own, r.id])) / base, r.id).toBeGreaterThanOrEqual(1.05);
    }
  });

  it('is what dailies buy: the story walk alone owns none of it through level 14', () => {
    const tier = new Set(LATE_TIER.map((r) => r.id));
    for (let l = 10; l <= 14; l++) for (const id of progress().owned[l]!) expect(tier.has(id), `L${l} ${id}`).toBe(false);
  });

  it('the dungeons it counts open where the story clears them', () => {
    const flag: Record<string, string> = { mission: 'mission:bell_silenced', hanging_houses: 'houses:cleared', mother_lode: 'queen:wakes' };
    for (const d of DAILY_DUNGEONS) {
      const q = QUESTS.find((x) => x.kind === 'main' && (x.onComplete ?? []).includes(flag[d.id]!))!;
      expect(q, d.id).toBeDefined();
      expect(clearedBy(q.level), d.id).toContain(d.id);
      expect(clearedBy(q.level - 1), d.id).not.toContain(d.id);
    }
  });

  it('a day of dailies is priced right: LATE_DAY_PAY is what a level-12 drifter keeps', () => {
    let kept = 0;
    for (let i = 0; i < 28; i++) {
      const date = new Date(FROM.getFullYear(), FROM.getMonth(), FROM.getDate() + i);
      kept += dayPay(dayKey(date), 12, clearedBy(12), MEASURE).total * KEEP;
    }
    kept /= 28;
    expect(kept).toBeGreaterThan(LATE_DAY_PAY * 0.85);
    expect(kept).toBeLessThan(LATE_DAY_PAY * 1.15);
    // the rewards alone, without the loot, are most of a rung
    expect(averageDayPay(12, clearedBy(12))).toBeGreaterThan(400);
  });

  it('a level-12 drifter saving what dailies pay buys it out in one to two weeks, a rung every day or two', () => {
    const got = saveForTier(FROM, 12, clearedBy(12), { keep: KEEP, measure: MEASURE });
    expect(got.map((b) => b.id)).toEqual(LATE_TIER.map((r) => r.id));
    const last = got[got.length - 1]!.day;
    expect(last).toBeGreaterThanOrEqual(7);
    expect(last).toBeLessThanOrEqual(14);
    let prev = 0;
    for (const b of got) {
      expect(b.day - prev, b.id).toBeLessThanOrEqual(3);
      prev = b.day;
    }
  });

  it('saves nothing, buys nothing; after the story, with the Mother Lode too, it goes in under a week', () => {
    expect(saveForTier(FROM, 12, clearedBy(12), { keep: 0, measure: MEASURE })).toEqual([]);
    const late = saveForTier(FROM, 20, clearedBy(20), { keep: KEEP, measure: MEASURE });
    expect(late.length).toBe(LATE_TIER.length);
    expect(late[late.length - 1]!.day).toBeLessThanOrEqual(7);
  });
});
