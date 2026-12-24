// What a player has in the purse, quest by quest: measured from the data the game pays from (quests, loot
// tables, containers, activities, happenings, sets), for one who keeps to the main road and one who does most
// of what lies beside it. The ladder of things to want (wants.ts) is priced from this, and wants.test.ts holds
// it there; docs/v3/build/money.md has the table (tools/money.ts prints it). Pure, and not part of the game's own
// download: only tests and tools read it.
import type { LootTable, QuestDef, Rarity } from '../defs';
import { earlyMoney, scaledMoney } from '../extras/logic';
import { pickEquipment } from '../rules/loot-roll';
import { sellValue } from '../rules/shop';
import { ACTIVITIES } from './activities';
import { COLLECT_SETS } from './collectibles';
import { CONTAINERS, containerTable } from './containers';
import { getEnemy } from './enemies';
import { getGear } from './gear';
import { HAPPENINGS } from './happenings';
import { bestKit, kitWorth, namedDrops } from './kit';
import { getLootTable, parseToken } from './loot';
import { enemyLevelOf, MAINS, walk } from './progress';
import { RARITIES, RARITY_RANK } from './rarity';
import { SHOPS } from './shops';
import { WANTS } from './wants';
import { getWeapon, STARTER_WEAPON } from './weapons';

/** Of what a player finds and does not wear, this much is sold (the rest is used, kept or left lying). */
export const SOLD = 0.6;
/** Tonics, food and powder: this share of what comes in, as kit.ts has it, but nobody drinks more than so much a quest. */
export const FOOD = 0.25;
const FOOD_MOST = 90;
/** Fights on the way that no quest counts: so many for each main quest, of the kind its own kills are. Set by the runs in public/chapters. */
export const ON_THE_WAY = 9;

// ------------------------------------------------------------------ what a table is worth

const mean = new Map<string, number>();
/** What a shopkeeper pays, on average, for a piece out of `@equip:rare` and its like at a level. */
function tokenWorth(id: string, level: number): number {
  const key = `${id}@${level}`;
  let v = mean.get(key);
  if (v === undefined) {
    const tok = parseToken(id)!;
    const top = tok.orBetter ? 'epic' : tok.rarity;
    v = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      const got = pickEquipment(tok.kind, tok.rarity as Rarity, RARITIES[Math.max(RARITY_RANK[tok.rarity as Rarity], RARITY_RANK[top as Rarity])]!, level, { next: () => (i + 0.5) / N });
      v += (got ? sellValue(got) : 0) / N;
    }
    mean.set(key, v);
  }
  return v;
}

/** Dollars out of a table on average: the silver in it, and what the rest fetches. */
export function tableMoney(t: LootTable | undefined, level: number): { silver: number; goods: number } {
  let silver = 0;
  let goods = 0;
  const of = (id: string, n: number) => {
    if (id === '$') silver += n;
    else goods += n * (parseToken(id) ? tokenWorth(id, level) : sellValue(id));
  };
  for (const e of t?.rolls ?? []) of(e.id, (Math.min(1, e.chance) * (e.min + e.max)) / 2);
  const all = Math.max(1, (t?.oneOf ?? []).reduce((n, e) => n + e.chance, 0));
  for (const e of t?.oneOf ?? []) of(e.id, ((e.chance / all) * (e.min + e.max)) / 2);
  return { silver, goods: goods * SOLD };
}
/** Three runs of the payroll, one at each of its pays (extras/payroll.ts; wants.test.ts holds them equal). */
export const PAYROLL_THRICE = 125 + 245 + 425;
const both = (x: { silver: number; goods: number }) => x.silver + x.goods;

export function killWorth(enemy: string): number {
  const id = enemy.replace('*', '');
  return both(tableMoney(getLootTable(getEnemy(id)?.loot ?? ''), Math.round(enemyLevelOf(id))));
}

// ------------------------------------------------------------------ one player's way through

export type Way = 'road' | 'most';

/** A thing on the ladder, as the purse sees it: its price, and the quest after which it is on show. */
export interface Rung {
  id: string;
  price: number;
  after: string;
  /** On show from `after`, but sold only once this quest is in too. */
  from?: string;
}

/** The town lane's three saddles (data/tack.ts), which stand between the twenty. */
const RIGS: Record<string, Rung> = {
  pup: { id: 'tack_red', price: 650, after: 'mq05' },
  stake: { id: 'tack_line', price: 2400, after: 'mq08' },
  fireworks: { id: 'tack_home', price: 5500, after: 'mq13' },
};
/** All there is to buy that is not for a fight, in the order it is meant to be bought: the twenty, and the saddles between them. */
export const LADDER: readonly Rung[] = WANTS.flatMap((x): Rung[] => {
  const rig = RIGS[x.id];
  return rig ? [x, rig] : [x];
});

export interface PurseRow {
  /** The main quest just handed in, or 'after'. */
  id: string;
  name: string;
  level: number;
  /** Since the row before. */
  quests: number;
  kills: number;
  found: number;
  pastimes: number;
  /** All told, from the beginning. */
  earned: number;
  food: number;
  gear: number;
  /** Of the ladder, bought by then. */
  bought: string[];
  wants: number;
  /** In the purse after that. */
  left: number;
  /** The next thing on show, and how many side jobs short of it the purse is. */
  next?: Rung;
  short: number;
}

/** What one job beside the road pays by then: a bounty or a side quest with its kills, on average, of those open. */
export function sideJob(level: number): number {
  const near = walk('all').steps.filter((s) => s.quest.kind !== 'main' && s.quest.level <= level + 1 && s.quest.level >= level - 4);
  if (!near.length) return 15;
  return near.reduce((n, s) => n + s.quest.rewards.money + s.kills.reduce((k, id) => k + killWorth(id), 0), 0) / near.length;
}

const cached = new Map<string, PurseRow[]>();
const worn = new Map<string, number>();
/** The worth of the best a player can wear of what they have (asked for the same few hundred kits again and again). */
function worth(level: number, owned: readonly string[]): number {
  const key = level + [...owned].sort().join();
  let v = worn.get(key);
  if (v === undefined) worn.set(key, (v = kitWorth(bestKit(level, [...owned]))));
  return v;
}

/** One player's purse, who buys the ladder's things in order as soon as one can be paid (none, without a ladder). */
export function purse(way: Way, ladder: readonly Rung[] = []): PurseRow[] {
  const key = `${way}|${ladder.map((r) => `${r.id}${r.price}${r.after}${r.from ?? ''}`).join()}`;
  const had = cached.get(key);
  if (had) return had;
  const run = walk(way === 'road' ? 'none' : 'all');
  const owned = new Set<string>([STARTER_WEAPON, 'hat_trail_stetson', 'coat_homespun_vest', 'boots_cracked']);
  const isEquip = (id: string) => !!(getWeapon(id) ?? getGear(id));
  const rows: PurseRow[] = [];
  let [earned, food, gear, money] = [5, 0, 0, 5];
  const part = { quests: 0, kills: 0, found: 0, pastimes: 0 };
  let since = 0;
  let wants = 0;
  const all: string[] = [];
  const rest = [...ladder];
  const shown = new Set<string>();
  const pay = (kind: keyof typeof part, n: number) => {
    part[kind] += n;
    earned += n;
    money += n;
    since += n;
  };
  const chests = way === 'most' ? CONTAINERS.map((c) => ({ c, open: false })) : [];
  const fun = way === 'most' ? ACTIVITIES.map((a) => ({ a, done: false })) : [];
  const playedAt: Record<string, number> = { act_handcar: 10, act_ore_cart: 13, act_train_roof: 10, act_train_bottles: 10, act_horse_race: 5, act_zipline: 7, act_staircase: 6 };
  const chosen = (q: QuestDef, level: number) => {
    let best = '';
    let bestV = -1;
    for (const id of (q.rewards.choice ?? []).filter(isEquip)) {
      const v = worth(Math.max(level, (getWeapon(id) ?? getGear(id))!.reqLevel), [...owned, id]);
      if (v > bestV) [bestV, best] = [v, id];
    }
    if (best) owned.add(best);
  };
  const shop = (level: number) => {
    for (;;) {
      const base = worth(level, [...owned]);
      let buy: { id: string; price: number } | null = null;
      // (a player buys what they can feel: a tenth better at the least)
      let gain = 1.1;
      for (const s of SHOPS) for (const line of s.stock) {
        const d = getWeapon(line.id) ?? getGear(line.id);
        if (!d || line.level > level || d.reqLevel > level || d.price <= 0 || d.price > money * 0.8 || owned.has(line.id)) continue;
        const v = worth(level, [...owned, line.id]) / base;
        if (v > gain) [gain, buy] = [v, { id: line.id, price: d.price }];
      }
      if (!buy) return;
      owned.add(buy.id);
      money -= buy.price;
      gear += buy.price;
    }
  };
  const row = (id: string, name: string, level: number) => {
    const eaten = Math.min(FOOD_MOST, since * FOOD);
    food += eaten;
    money -= eaten;
    since = 0;
    shop(level);
    shown.add(id);
    for (let i = 0; i < rest.length; ) {
      const r = rest[i]!;
      if (!shown.has(r.after)) { i++; continue; }
      if (r.price > money || (r.from && !shown.has(r.from))) break;
      money -= r.price;
      wants += r.price;
      all.push(r.id);
      rest.splice(i, 1);
    }
    const next = rest.find((r) => shown.has(r.after));
    rows.push({ id, name, level, ...part, earned, food, gear, bought: [...all], wants, left: money, next, short: next ? (next.price - money) / sideJob(level) : 0 });
    part.quests = part.kills = part.found = part.pastimes = 0;
  };
  let level = 1;
  for (const step of run.steps) {
    const q = step.quest;
    level = step.levelAfter;
    for (const k of q.onAccept ?? []) if (k.startsWith('give:') && isEquip(k.slice(5))) owned.add(k.slice(5));
    for (const id of step.kills) {
      pay('kills', killWorth(id));
      for (const d of namedDrops(id)) owned.add(d);
    }
    pay('quests', q.rewards.money);
    for (const it of q.rewards.items ?? []) if (isEquip(it.id)) owned.add(it.id);
    chosen(q, level);
    if (q.kind !== 'main') continue;
    const nth = MAINS.findIndex((m) => m.id === q.id);
    // the fights on the way there and back
    const common = step.kills.filter((id) => !getEnemy(id.replace('*', ''))?.boss && !getEnemy(id.replace('*', ''))?.elite);
    const each = common.length ? common.reduce((n, id) => n + killWorth(id), 0) / common.length : killWorth(q.level > 14 ? 'tinplate_guard' : q.level > 9 ? 'tin_bruiser' : q.level > 6 ? 'tin_rifleman' : q.level > 3 ? 'tin_cutthroat' : 'rustler');
    pay('kills', each * ON_THE_WAY * (way === 'most' ? 1.5 : 1));
    for (const x of chests) {
      const from = Number(x.c.band.split('-')[0]);
      if (x.open || from > level || (x.c.pending && nth < 9)) continue;
      x.open = true;
      // (one in four is walked past)
      pay('found', both(tableMoney(getLootTable(containerTable(x.c)), level)) * 0.75);
    }
    for (const x of fun) {
      if (x.done || level < (playedAt[x.a.id] ?? 2)) continue;
      x.done = true;
      pay('pastimes', q.id < 'mq03' ? earlyMoney(x.a.reward.money ?? 0) : scaledMoney(x.a.reward.money ?? 0, level));
    }
    if (way === 'most') {
      const open = HAPPENINGS.filter((h) => h.auto && h.minLevel <= level);
      // one or two of these come by in the time a quest takes
      const avg = open.length ? open.reduce((n, h) => n + (q.id < 'mq03' ? earlyMoney(h.reward.money ?? 0) : scaledMoney(h.reward.money ?? 0, level)), 0) / open.length : 0;
      pay('pastimes', avg * 1.5);
      // and two of the five sets are found whole by the end of it
      if (q.id === 'mq10') pay('found', COLLECT_SETS.filter((s) => s.id !== 'brass_cap').slice(0, 1).reduce((n, s) => n + scaledMoney(s.reward.money ?? 0, level), 0));
      if (q.id === 'mq13') pay('found', scaledMoney(COLLECT_SETS.find((s) => s.id === 'brass_cap')?.reward.money ?? 0, level));
    }
    row(q.id, q.name, level);
  }
  if (way === 'most') {
    // after the ending: the hunts just handed in, and three runs of the payroll
    pay('pastimes', PAYROLL_THRICE);
    row('after', 'The hunts, and the payroll thrice', level);
  }
  cached.set(key, rows);
  return rows;
}
