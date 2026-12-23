import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { SPAWNS } from '../data/spawns';
import { describe, expect, it } from 'vitest';
import { equipWorth, getDef, getEnemy, SHOPS } from '../data';
import { DEAR } from '../data/rarity';
import { shopStock } from '../rules/shop';
import {
  claimDungeon,
  claimPoster,
  countPoster,
  countsFor,
  DAILY_DAY,
  DAILY_DUNGEONS,
  dailyPosters,
  dayKey,
  dungeonPay,
  dungeonRule,
  POSTER_POOL,
  rollDay,
  seeded,
} from './daily-logic';

describe('daily posters', () => {
  it('names the day by the local date', () => {
    expect(dayKey(new Date(2026, 11, 2, 23, 59))).toBe('2026-12-02');
    expect(dayKey(new Date(2027, 0, 9))).toBe('2027-01-09');
  });

  it('gives three different posters a day, the same three all day, new ones the next', () => {
    const a = dailyPosters('2026-12-02', 8);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((p) => p.id)).size).toBe(3);
    expect(dailyPosters('2026-12-02', 8).map((p) => p.id)).toEqual(a.map((p) => p.id));
    // over a fortnight the board does not post the same three every day
    const seen = new Set<string>();
    for (let d = 1; d <= 14; d++) seen.add(dailyPosters(`2026-12-${String(d).padStart(2, '0')}`, 8).map((p) => p.id).join());
    expect(seen.size).toBeGreaterThan(5);
  });

  it('posts work the drifter can stand, their own band first', () => {
    for (const lvl of [1, 5, 8, 11, 14, 20]) {
      const ps = dailyPosters('2026-12-02', lvl);
      expect(ps.length).toBe(3);
      for (const p of ps) expect(p.level).toBeLessThanOrEqual(lvl);
      const top = Math.max(...POSTER_POOL.filter((t) => t.level <= lvl).map((t) => t.level));
      expect(ps[0]!.level).toBe(top);
      expect(ps[0]!.money).toBeGreaterThan(0);
    }
  });

  it('every poster hunts real enemies, and a rare counts for its common', () => {
    for (const t of POSTER_POOL) for (const id of t.targets) expect(getEnemy(id), `${t.id}: ${id}`).toBeDefined();
    const p = POSTER_POOL.find((t) => t.id === 'coyotes')!;
    expect(countsFor(p, 'coyote', undefined, 'stage_road.pack')).toBe(true);
    expect(countsFor(p, 'rare_coyote_x', 'coyote', 'stage_road.pack')).toBe(true);
    expect(countsFor(p, 'rattler', undefined, 'stage_road.pack')).toBe(false);
  });

  it('counts only those in the country it names, and there are enough of them standing there', () => {
    const needles = POSTER_POOL.find((t) => t.id === 'cutthroats')!;
    expect(countsFor(needles, 'tin_gunhand', undefined, 'needles.rim_camp')).toBe(true);
    // a raid on Main Street, and the siege of the Lazy K
    expect(countsFor(needles, 'tin_gunhand', undefined, 'hap:hap_raid')).toBe(false);
    expect(countsFor(needles, 'tin_gunhand', undefined, 'lazy_k.siege_north')).toBe(false);
    expect(countsFor(needles, 'tin_gunhand', undefined, undefined)).toBe(false);
    for (const t of POSTER_POOL) {
      const there = [...SPAWNS, ...DUNGEON_SPAWNS].filter((x) => !x.ifFlag && !x.unlessFlag && x.respawn !== 0 && countsFor(t, x.def, undefined, x.camp ?? x.id));
      expect(there.length, t.id).toBeGreaterThanOrEqual(t.need);
    }
  });

  it('counts kills to the need, pays once, and a new day wipes the slate', () => {
    const flags: Record<string, string | number> = { other: 1 };
    expect(rollDay(flags, '2026-12-02')).toBe(true);
    expect(rollDay(flags, '2026-12-02')).toBe(false);
    const [p] = dailyPosters('2026-12-02', 3);
    for (let i = 0; i < p!.need - 1; i++) countPoster(flags, p!);
    expect(claimPoster(flags, p!)).toBe(false);
    expect(countPoster(flags, p!)).toBe(p!.need);
    expect(countPoster(flags, p!)).toBe(p!.need);
    expect(claimPoster(flags, p!)).toBe(true);
    expect(claimPoster(flags, p!)).toBe(false);
    expect(rollDay(flags, '2026-12-03')).toBe(true);
    expect(claimPoster(flags, p!)).toBe(false);
    expect(flags[DAILY_DAY]).toBe('2026-12-03');
    expect(flags.other).toBe(1);
  });
});

describe('dungeons under daily rules', () => {
  it('each of the three has a rule for the day that stays all day and changes over days', () => {
    expect(DAILY_DUNGEONS.map((d) => d.id)).toEqual(['mission', 'hanging_houses', 'mother_lode']);
    for (const d of DAILY_DUNGEONS) {
      expect(getEnemy(d.boss)?.boss).toBe(true);
      expect(dungeonRule('2026-12-02', d.id)).toBe(dungeonRule('2026-12-02', d.id));
      const rules = new Set<string>();
      for (let i = 1; i <= 20; i++) rules.add(dungeonRule(`2027-01-${String(i).padStart(2, '0')}`, d.id).id);
      expect(rules.size).toBeGreaterThan(2);
    }
  });

  it('pays once a day, more under a harder rule', () => {
    const flags: Record<string, string | number> = {};
    rollDay(flags, '2026-12-02');
    expect(claimDungeon(flags, 'mission')).toBe(true);
    expect(claimDungeon(flags, 'mission')).toBe(false);
    expect(claimDungeon(flags, 'mother_lode')).toBe(true);
    rollDay(flags, '2026-12-03');
    expect(claimDungeon(flags, 'mission')).toBe(true);
    const d = DAILY_DUNGEONS[0]!;
    const easy = dungeonPay(d, { id: 'g', name: '', text: '', foeHp: 0.8, foeDamage: 1, pay: 0.8 });
    const hard = dungeonPay(d, { id: 'b', name: '', text: '', foeHp: 1.2, foeDamage: 1.15, pay: 2 });
    expect(hard.money).toBeGreaterThan(easy.money);
  });

  it('the stream from a word is steady and spread', () => {
    const a = seeded('x');
    const b = seeded('x');
    const xs = Array.from({ length: 200 }, () => a());
    expect(xs[0]).toBe(b());
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(xs.filter((x) => x < 0.5).length).toBeGreaterThan(70);
  });
});

describe('late stock', () => {
  it('the shops sell equipment up to level 20, and the last pieces dear', () => {
    const lines = SHOPS.flatMap((sh) => sh.stock.map((l) => ({ ...l, def: getDef(l.id)! })));
    const kit = lines.filter((l) => l.def.type !== 'item');
    expect(Math.max(...kit.map((l) => l.level))).toBe(20);
    for (const lvl of [18, 19, 20]) expect(kit.some((l) => l.level === lvl), `Lv ${lvl}`).toBe(true);
    const dear = ['lever_centennial', 'rev_cattle_baron', 'hat_cattle_baron', 'boots_cattle_baron', 'charm_golden_spike'];
    for (const id of dear) {
      const d = getDef(id)!;
      expect(d.type === 'item' ? 0 : d.price, id).toBeGreaterThanOrEqual(equipWorth(d.type === 'item' ? 1 : d.reqLevel, 'epic') * (DEAR - 0.5) * 0.7);
    }
    // a level-20 drifter sees them at the gunsmith; a level-17 one does not yet
    expect(shopStock('shop_gunsmith', 20).map((l) => l.id)).toContain('rev_cattle_baron');
    expect(shopStock('shop_gunsmith', 17).map((l) => l.id)).not.toContain('rev_cattle_baron');
  });
});
