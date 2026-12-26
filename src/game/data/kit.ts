// What a drifter really carries at each level, and how hard it hits. Pure
// numbers: data/balance.test.ts measures fights with it, and the `?gear`
// test kit (game.ts) hands it out so play tests are honest.
//
// The model follows the story walk in data/progress.ts (the main quest and
// every other piece of side work, as data/pacing.test.ts plays it) and keeps
// a purse and a saddlebag along the way. Assumptions:
//
//  - Income: quest money as handed in; the dollars each kill's loot table pays
//    on average; half the listed value of the other things it drops (pelts,
//    badges, ore: the rest is kept, used or left lying). A quarter of all of
//    it goes on tonics, food and powder. Chests, happenings and stray kills
//    are left out (slack).
//  - Equipment: what the walk is handed (onAccept gifts, rewards; a choice
//    goes to whichever option improves the kit more), the named pieces a boss
//    drops at least half the time (a coin-flip between two named pieces counts
//    as the first), and anything in a shop whose line is open and that the
//    purse covers, bought greedily, biggest improvement first. Every common
//    and fine piece in the zone is on some shop's shelf, so the common drops
//    are covered by the shops (and their worth is in the loot money). Random
//    rare and epic drops are luck and are left out.
//  - "Improvement" weighs a blade, a gun and staying alive alike: the
//    geometric mean of melee and gun damage per second, times effective HP.
//  - Careless: the same drifter with every piece two tiers (rarities) lower,
//    as the catalogue would make it (careless() below).
//
// The kit for a level is what is in hand on reaching it, after a trip to the
// shops.

import type { GearDef, GearSlot, QuestDef, Rarity, WeaponClass, WeaponDef } from '../defs';
import { coneLands, emptied } from '../auto-fire';
import { armorReduction, COMBO_CHAIN, falloffFactor, levelDiffDealt, reloadSeconds, TRIGGER_REPEAT, weaponLevelFactor } from '../rules/combat';
import { MAX_LEVEL, playerBaseHp } from '../rules/leveling';
import { armsOf, armStrength } from '../rules/toughness';
import { getEnemy } from './enemies';
import { getGear } from './gear';
import { getItem } from './items';
import { getLootTable, parseToken } from './loot';
import { walk } from './progress';
import { RARITIES, RARITY_DMG, RARITY_RANK, RARITY_STAT } from './rarity';
import { SHOPS } from './shops';
import { getSkill } from './skills';
import { getWeapon, STARTER_WEAPON, WEAPONS } from './weapons';

// ------------------------------------------------------------------ stats

export interface Stats {
  level: number;
  maxHp: number;
  armor: number;
  power: number;
  crit: number;
  /** PlayerState.reloadSpeed: 1 = base. */
  reloadSpeed: number;
}

/** A player's derived stats, as PlayerState works them out. */
export function statsOf(level: number, gear: readonly GearDef[]): Stats {
  const sum = (k: 'armor' | 'maxHp' | 'power' | 'crit' | 'reloadSpeed') => gear.reduce((n, g) => n + (g[k] ?? 0), 0);
  return {
    level,
    maxHp: playerBaseHp(level) + sum('maxHp'),
    armor: sum('armor'),
    power: sum('power'),
    crit: sum('crit'),
    reloadSpeed: Math.max(0.5, 1 + sum('reloadSpeed')),
  };
}

/** HP as if armour were not there: what it takes to put this player down. */
export function effectiveHp(s: Stats): number {
  return s.maxHp / (1 - armorReduction(s.armor, s.level));
}

// ------------------------------------------------------------------ hitting

/** Average damage multiplier from crits at this crit chance. */
export function critAvg(w: WeaponDef, crit: number): number {
  return 1 + Math.min(1, w.critChance + crit) * (w.critMult - 1);
}

/** Average non-crit damage of one hit (one pellet), as rules/combat.playerHit works it out. */
export function hitDamage(w: WeaponDef, s: Stats, targetLevel: number): number {
  return w.damage * weaponLevelFactor(w.reqLevel, s.level) * (1 + s.power) * levelDiffDealt(s.level, targetLevel);
}

/** Melee damage per second of a combo held down (each swing chains in at COMBO_CHAIN of the last). */
export function meleeDps(w: WeaponDef, s: Stats, targetLevel: number): number {
  const times = w.swingTimes ?? [0.4];
  const mults = w.swingMults ?? [1];
  const t = times.reduce((a, b) => a + b, 0) * COMBO_CHAIN;
  const m = mults.reduce((a, b) => a + b, 0);
  return (hitDamage(w, s, targetLevel) * critAvg(w, s.crit) * m) / t;
}

export interface Range {
  /** Metres to the target. */
  distance: number;
  /** Share of a coach gun's pellets that find the target (spread vs body size). */
  pelletHit: number;
  /** Share of single bullets that land on the head (always a crit). */
  headshots: number;
}

export const AT_RANGE: Range = { distance: 10, pelletHit: 0.6, headshots: 0.1 };

/** Share of a running gun's rounds that its own cone lets land (the others are held to one good shot at a time, and the hand's part is the caller's): half of it aimed, the cone most of the way open. */
export function steadyShare(w: WeaponDef, r: Range): number {
  if (!w.auto || (w.pellets ?? 1) > 1) return 1;
  // (what takes nearly every pellet of a coach gun is twice the size of a man)
  return coneLands(((w.spread ?? 2) + (w.spreadAimed ?? 0.5)) / 2 + w.auto.opens * 0.6, r.distance * (r.pelletHit >= 0.85 ? 0.5 : 1));
}

/** Damage of one pull of the trigger (every pellet that lands). */
export function shotDamage(w: WeaponDef, s: Stats, targetLevel: number, r: Range = AT_RANGE): number {
  const pellets = w.pellets ?? 1;
  const hs = pellets > 1 ? 0 : r.headshots;
  const crit = hs + (1 - hs) * Math.min(1, w.critChance + s.crit);
  return hitDamage(w, s, targetLevel) * pellets * (pellets > 1 ? r.pelletHit : steadyShare(w, r)) * falloffFactor(w, r.distance) * (1 + crit * (w.critMult - 1));
}

/**
 * Gun damage per second with the trigger held: revolvers fire at their rate,
 * the rest one TRIGGER_REPEAT after their cooldown; an empty gun starts its
 * reload at once and fires again when both the reload and the cooldown are done.
 * One that runs by itself is timed by its own works (auto-fire.ts); in every
 * `nth` round of it there is more than in the rest.
 */
export function gunDps(w: WeaponDef, s: Stats, targetLevel: number, r: Range = AT_RANGE): number {
  const mag = w.mag ?? 6;
  if (w.auto) {
    const more = w.nth ? (Math.floor(mag / w.nth.n) * (w.nth.mult - 1)) / mag : 0;
    return (shotDamage(w, s, targetLevel, r) * (1 + more) * mag) / (emptied(w.auto, w.rpm ?? 120, mag) + reloadSeconds(w, s.reloadSpeed));
  }
  const auto = w.cls === 'revolvers';
  const interval = 60 / (w.rpm ?? 120) + (auto ? 0 : TRIGGER_REPEAT);
  const cycle = (mag - 1) * interval + Math.max(interval, reloadSeconds(w, s.reloadSpeed));
  return (shotDamage(w, s, targetLevel, r) * mag) / cycle;
}

/**
 * What one use of a weapon skill is worth, in hits of that weapon (pellets for
 * the coach gun), over the plain attack it stands in for. From combat.ts cast().
 */
function skillHits(id: string, w: WeaponDef, r: Range): number {
  const pellets = w.pellets ?? 1;
  switch (id) {
    case 'rev_fan':
      // the cylinders emptied in under a second at twice the spread (12, seven in
      // ten landing), less what the same seconds and the reload would have done otherwise
      return 12 * (getSkill(id)?.mult ?? 1) * 0.7 - 4.4;
    case 'rev_deadeye':
      // six marks, each at the card's multiple, less the 1.4 s of game time it takes
      return 6 * (getSkill(id)?.mult ?? 1) - 3.3;
    case 'lever_rapid':
      // twice the rate for 4 s: about half the rounds it adds are a gain over the reload they bring on
      return 0.5 * Math.min((w.mag ?? 10) / 2, (4 * (w.rpm ?? 75)) / 60);
    case 'lever_crack':
      return 2.2 * 1.4 - 1;
    case 'buffalo_big_fifty':
      return 2.5 * 1.25 - 1;
    case 'coach_slug':
      // one slug worth 3.5 x 0.6 of the full load, in place of a shell
      return pellets * (2.1 - r.pelletHit);
    case 'crank_reap':
      // twenty-four rounds, one in seven lost between men, less what the same 1.7 s of holding on would have landed
      return 24 * (getSkill(id)?.mult ?? 1) * 0.86 - 1.7 * ((w.rpm ?? 500) / 60);
    case 'crank_dig_in':
      // a third faster for 5 s: half the rounds it adds are a gain over the reload they bring on
      return 0.5 * 0.33 * 5 * ((w.rpm ?? 500) / 60);
    case 'coach_both':
    case 'buffalo_steady':
    case 'dyn_cook':
    case 'dyn_bundle':
    case 'lariat_hogtie':
    case 'lariat_grapple':
      return 0;
    case 'sabre_whirl':
      return 2 * (getSkill(id)?.mult ?? 1);
    case 'hatchet_flurry':
      return 4 * (getSkill(id)?.mult ?? 1);
    default:
      // one blow at the skill's multiple
      return getSkill(id)?.mult ?? 0;
  }
}

/** Share of a skill's cooldowns a player actually uses it on. */
export const SKILL_USE = 0.8;

/** Extra damage per second from using the weapon's skills as they come off cooldown. */
export function skillDps(w: WeaponDef, s: Stats, targetLevel: number, r: Range = AT_RANGE, only?: (id: string) => boolean): number {
  const gun = w.slot === 'ranged';
  const pellets = w.pellets ?? 1;
  const per = gun ? shotDamage(w, s, targetLevel, r) / (pellets > 1 ? pellets * r.pelletHit : 1) : hitDamage(w, s, targetLevel) * critAvg(w, s.crit);
  let dps = 0;
  for (const id of w.skills) {
    if (only && !only(id)) continue;
    const def = getSkill(id);
    if (!def || def.cooldown <= 0) continue;
    dps += (skillHits(id, w, r) * per * SKILL_USE) / def.cooldown;
  }
  return dps;
}

// ------------------------------------------------------------------ a kit

export interface Kit {
  level: number;
  melee: WeaponDef;
  /** Up to two guns, best first. */
  guns: WeaponDef[];
  gear: Partial<Record<GearSlot, GearDef>>;
  thrown?: WeaponDef;
  tool?: WeaponDef;
  stats: Stats;
}

/** Every id the kit has in hand. */
export function kitIds(k: Kit): string[] {
  const ids = [k.melee.id, ...k.guns.map((g) => g.id)];
  for (const g of Object.values(k.gear)) if (g) ids.push(g.id);
  if (k.thrown) ids.push(k.thrown.id);
  if (k.tool) ids.push(k.tool.id);
  return ids;
}

/** The bottle a drifter of this level carries: the best the shops sell by then, short of the Elixir at $120 a pull. */
export function tonicOf(level: number): string {
  let best = 'tonic_small';
  for (const s of SHOPS)
    for (const l of s.stock) {
      const d = getItem(l.id);
      if (l.level <= level && d?.heal && d.cooldown && l.id.startsWith('tonic') && l.id !== 'tonic_great' && d.heal > (getItem(best)?.heal ?? 0)) best = l.id;
    }
  return best;
}

const SLOTS: GearSlot[] = ['hat', 'coat', 'boots', 'charm'];

function meleeTotal(w: WeaponDef, s: Stats): number {
  return meleeDps(w, s, s.level) + skillDps(w, s, s.level);
}
function gunTotal(w: WeaponDef, s: Stats): number {
  return gunDps(w, s, s.level) + skillDps(w, s, s.level);
}

/** How much a kit is worth: blade and gun alike, times staying power. */
function worth(melee: WeaponDef, gun: WeaponDef | undefined, s: Stats): number {
  const m = meleeTotal(melee, s);
  const g = gun ? gunTotal(gun, s) : 0;
  return Math.sqrt(m * Math.max(g, 0.25 * m)) * effectiveHp(s);
}

/** The best kit that can be put together at `level` from what is owned. */
export function bestKit(level: number, owned: Iterable<string>): Kit {
  const weapons: WeaponDef[] = [];
  const gear: GearDef[] = [];
  for (const id of owned) {
    const w = getWeapon(id);
    if (w && w.reqLevel <= level) weapons.push(w);
    const g = getGear(id);
    if (g && g.reqLevel <= level) gear.push(g);
  }
  const pick: Partial<Record<GearSlot, GearDef>> = {};
  const stats = () => statsOf(level, Object.values(pick).filter((g): g is GearDef => !!g));
  const melees = weapons.filter((w) => w.slot === 'melee');
  const guns = weapons.filter((w) => w.slot === 'ranged');
  let melee = melees[0] ?? getWeapon(STARTER_WEAPON)!;
  let gun: WeaponDef | undefined;
  // weapons and gear lean on each other (power, crit, reload): settle them in turns
  for (let pass = 0; pass < 3; pass++) {
    let s = stats();
    melee = melees.reduce((a, b) => (meleeTotal(b, s) > meleeTotal(a, s) ? b : a), melee);
    gun = guns.reduce<WeaponDef | undefined>((a, b) => (!a || gunTotal(b, s) > gunTotal(a, s) ? b : a), undefined);
    for (const slot of SLOTS) {
      let best = pick[slot];
      let bestW = worth(melee, gun, s);
      for (const g of gear) {
        if (g.slot !== slot) continue;
        pick[slot] = g;
        const v = worth(melee, gun, stats());
        if (v > bestW + 1e-9) {
          bestW = v;
          best = g;
        }
      }
      if (best) pick[slot] = best;
      else delete pick[slot];
      s = stats();
    }
  }
  const s = stats();
  const ranked = [...guns].sort((a, b) => gunTotal(b, s) - gunTotal(a, s));
  const second = ranked.find((g) => g !== ranked[0] && g.cls !== ranked[0]?.cls);
  const bestOf = (slot: 'thrown' | 'tool') =>
    weapons.filter((w) => w.slot === slot).sort((a, b) => b.reqLevel + b.damage / 100 - (a.reqLevel + a.damage / 100))[0];
  return {
    level,
    melee,
    guns: [ranked[0], second].filter((g): g is WeaponDef => !!g),
    gear: pick,
    thrown: bestOf('thrown'),
    tool: bestOf('tool'),
    stats: s,
  };
}

/** What its arms are worth, as PlayerState.arms has it (nothing fitted at the bench): what foes are as tough as (rules/toughness.ts). */
export function kitArms(k: Kit): number {
  const s = (w: WeaponDef) => armStrength(w, k.level, k.stats.power);
  return armsOf(s(k.melee), Math.max(0, ...k.guns.map(s)));
}

/** What a kit is worth in a fight: the geometric mean of blade and gun damage per second, times effective HP. */
export function kitWorth(k: Kit): number {
  return worth(k.melee, k.guns[0], k.stats);
}

// ------------------------------------------------------------------ money

/** Share of income that goes on tonics, food and powder. */
export const CONSUMABLE_SHARE = 0.25;
/** Share of a dropped thing's listed value that turns into money. */
export const SOLD_SHARE = 0.5;

/** Average money a kill of this enemy brings in (its loot dollars, half the worth of the rest). */
export function killMoney(enemyId: string): number {
  const d = getEnemy(enemyId);
  const t = d?.loot ? getLootTable(d.loot) : undefined;
  if (!t) return 0;
  let n = 0;
  for (const e of t.rolls) {
    const avg = (e.chance * (e.min + e.max)) / 2;
    if (e.id === '$') n += avg;
    else if (!parseToken(e.id)) n += avg * (getItem(e.id)?.value ?? 0) * SOLD_SHARE;
  }
  return n;
}

/** Named equipment a boss (or anyone) drops at least half the time. */
export function namedDrops(enemyId: string): string[] {
  const d = getEnemy(enemyId);
  const t = d?.loot ? getLootTable(d.loot) : undefined;
  if (!t) return [];
  const out = t.rolls.filter((e) => e.chance >= 0.5 && (getWeapon(e.id) || getGear(e.id))).map((e) => e.id);
  const named = (t.oneOf ?? []).filter((e) => getWeapon(e.id) || getGear(e.id));
  if (named.length && named.reduce((n, e) => n + e.chance, 0) >= 0.99) out.push(named[0]!.id);
  return out;
}

/** Equipment a shop line offers at this level, with its price. */
function shelf(level: number): { id: string; price: number }[] {
  const out = new Map<string, number>();
  for (const s of SHOPS) {
    for (const line of s.stock) {
      if (line.level > level) continue;
      const d = getWeapon(line.id) ?? getGear(line.id);
      if (!d || d.reqLevel > level || d.price <= 0) continue;
      out.set(line.id, d.price);
    }
  }
  return [...out].map(([id, price]) => ({ id, price }));
}

// ------------------------------------------------------------------ the walk

export interface Progress {
  /** Kits by level (index = level), on reaching it. */
  kits: Kit[];
  /** Money in hand on reaching each level (after shopping). */
  money: number[];
  /** Owned equipment ids by level. */
  owned: Set<string>[];
  /** Level the walk is at when each main / side quest is taken on. */
  questLevel: Map<string, number>;
}

let cached: Progress | null = null;

/** Follow the story walk and keep the purse and the bags. */
export function progress(): Progress {
  if (cached) return cached;
  const run = walk('even');
  const owned = new Set<string>([STARTER_WEAPON, 'hat_trail_stetson', 'coat_homespun_vest', 'boots_cracked']);
  let money = 5;
  const kits: Kit[] = [];
  const purse: number[] = [];
  const bags: Set<string>[] = [];
  const questLevel = new Map<string, number>();
  let reached = 0;

  const isEquip = (id: string) => !!(getWeapon(id) ?? getGear(id));
  const earn = (n: number) => {
    money += n * (1 - CONSUMABLE_SHARE);
  };
  const choose = (q: QuestDef, level: number) => {
    const opts = (q.rewards.choice ?? []).filter(isEquip);
    if (!opts.length) return;
    let best = opts[0]!;
    let bestV = -1;
    for (const id of opts) {
      const d = getWeapon(id) ?? getGear(id)!;
      const at = Math.max(level, d.reqLevel);
      const v = kitWorth(bestKit(at, [...owned, id])) / kitWorth(bestKit(at, owned));
      if (v > bestV) {
        bestV = v;
        best = id;
      }
    }
    owned.add(best);
  };
  const shop = (level: number) => {
    for (;;) {
      const base = kitWorth(bestKit(level, owned));
      let buy: { id: string; price: number } | null = null;
      let gain = 1.02;
      for (const line of shelf(level)) {
        if (owned.has(line.id) || line.price > money) continue;
        const v = kitWorth(bestKit(level, [...owned, line.id])) / base;
        if (v > gain) {
          gain = v;
          buy = line;
        }
      }
      if (!buy) return;
      owned.add(buy.id);
      money -= buy.price;
    }
  };
  const reach = (level: number) => {
    while (reached < level) {
      reached++;
      shop(reached);
      kits[reached] = bestKit(reached, owned);
      purse[reached] = money;
      bags[reached] = new Set(owned);
    }
  };

  reach(1);
  for (const step of run.steps) {
    const q = step.quest;
    questLevel.set(q.id, step.levelBefore);
    for (const k of q.onAccept ?? []) if (k.startsWith('give:') && isEquip(k.slice(5))) owned.add(k.slice(5));
    for (const id of step.kills) {
      earn(killMoney(id));
      for (const d of namedDrops(id)) owned.add(d);
    }
    earn(q.rewards.money);
    for (const it of q.rewards.items ?? []) if (isEquip(it.id)) owned.add(it.id);
    choose(q, step.levelAfter);
    // a hand-in is a trip to town: shop before the level-up counts
    shop(step.levelAfter);
    reach(step.levelAfter);
  }
  reach(MAX_LEVEL);
  cached = { kits, money: purse, owned: bags, questLevel };
  return cached;
}

/** What a well-geared drifter has in hand on reaching `level`. */
export function wellGeared(level: number): Kit {
  return progress().kits[Math.max(1, Math.min(MAX_LEVEL, Math.round(level)))]!;
}

/** Tiers a careless drifter's kit sits under the well-geared one. */
export const CARELESS_TIERS = 2;

/** This weapon as the catalogue would make it at another tier (weapons.ts w(): damage, crit, reload, skills). */
export function weaponAtTier(w: WeaponDef, rarity: Rarity, reqLevel = w.reqLevel): WeaponDef {
  const from = RARITY_RANK[w.rarity];
  const to = RARITY_RANK[rarity];
  const reload = w.reload === undefined ? undefined : (w.reload * (1 - 0.04 * to)) / (1 - 0.04 * from);
  return {
    ...w,
    id: `${w.id}@${rarity}`,
    rarity,
    reqLevel,
    damage: (w.damage * RARITY_DMG[rarity]) / RARITY_DMG[w.rarity],
    critChance: w.critChance > 0 ? Math.max(0, w.critChance + 0.01 * (to - from)) : 0,
    ...(reload !== undefined ? { reload } : {}),
    skills: to === 0 && w.cls !== 'lariat' ? w.skills.slice(0, 1) : w.skills,
  };
}

/** A class's plainest weapon (its first in the catalogue) made at one tier and level, to set classes side by side. */
export function classAtTier(cls: WeaponClass, rarity: Rarity, reqLevel: number): WeaponDef {
  const plain = WEAPONS.find((w) => w.cls === cls)!;
  return weaponAtTier(plain, rarity, reqLevel);
}

/** This weapon `by` tiers lower, commons staying common. */
export function weaponTiersDown(w: WeaponDef, by = CARELESS_TIERS): WeaponDef {
  return weaponAtTier(w, RARITIES[Math.max(0, RARITY_RANK[w.rarity] - by)]!);
}

/** This piece as the catalogue would make it `by` tiers lower (gear.ts g(): armour and health scale with the tier). */
export function gearTiersDown(g: GearDef, by = CARELESS_TIERS): GearDef {
  const to = RARITIES[Math.max(0, RARITY_RANK[g.rarity] - by)]!;
  const k = RARITY_STAT[to] / RARITY_STAT[g.rarity];
  const out: GearDef = { ...g, id: `${g.id}-${RARITY_RANK[g.rarity] - RARITY_RANK[to]}`, rarity: to };
  if (g.armor) out.armor = Math.round(g.armor * k);
  if (g.maxHp) out.maxHp = Math.round(g.maxHp * k);
  return out;
}

/**
 * The same drifter, careless: every piece two tiers (rarities) under what the
 * well-geared one has at this level, commons staying common. A player who
 * takes what comes to hand and never chases the better roll.
 */
export function careless(level: number): Kit {
  const k = wellGeared(level);
  const gear: Partial<Record<GearSlot, GearDef>> = {};
  for (const slot of SLOTS) {
    const g = k.gear[slot];
    if (g) gear[slot] = gearTiersDown(g);
  }
  return {
    level: k.level,
    melee: weaponTiersDown(k.melee),
    guns: k.guns.map((g) => weaponTiersDown(g)),
    gear,
    thrown: k.thrown,
    tool: k.tool,
    stats: statsOf(k.level, Object.values(gear).filter((g): g is GearDef => !!g)),
  };
}
