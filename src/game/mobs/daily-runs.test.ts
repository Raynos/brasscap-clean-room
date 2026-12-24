// The daily dungeons, on the spawner's side: which of the story's put-away
// foes stand again today, and what each day's rule does to the foes inside.
// Each rule is put on a real Mob (the class the game fights) and its blows
// are weighed with the game's own hit formula.
import './wild-all';
import { describe, expect, it } from 'vitest';
import { getEnemy } from '../data';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { SPAWNS } from '../data/spawns';
import { BOSS_LEVELS } from '../data/enemies';
import { enemyBaseHp, enemyHit } from '../rules';
import {
  AS_BUILT,
  claimDungeon,
  DAILY_DUNGEONS,
  DAILY_DAY,
  dailyOpen,
  dungeonOfCamp,
  dungeonPaidKey,
  dungeonPay,
  DUNGEON_RULES,
  reopensToday,
  rollDay,
  ruleOver,
  type DungeonRule,
} from '../rpg/daily-logic';
import { brainFor } from './brains';
import { Mob, type MobHost } from './mob';
import { blindToTrain } from './slots-logic';
import type { PlayerSense } from './types';

type Flags = Record<string, string | number>;

const sense: PlayerSense = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dead: false, mounted: false, rolling: false, aiming: false };
const host = { sense } as unknown as MobHost;

function mob(defId: string, level = BOSS_LEVELS[defId] ?? 8): Mob {
  const def = getEnemy(defId)!;
  return new Mob(def, level, brainFor(def), host, 7);
}

/** The hit a drifter takes from this mob, with the game's formula and a fixed roll. */
function blow(m: Mob): number {
  return enemyHit({ enemyLevel: m.level, dmgMult: m.dmgMult, playerLevel: m.level, armor: 0, attackMult: 1, rng: { next: () => 0.5 } });
}

const rule = (id: string): DungeonRule => DUNGEON_RULES.find((r) => r.id === id)!;
const FOES = ['boss_deacon', 'acolyte', 'boss_ma_hobb', 'tin_bruiser', 'boss_crowe', 'tinplate_guard'];

/** As built against under the rule, for each foe: health and blow ratios. */
function under(id: string): { hp: number; blow: number; pay: number }[] {
  return FOES.map((f) => {
    const a = mob(f);
    const b = mob(f);
    b.underRule(rule(id));
    expect(b.hp, f).toBe(b.maxHp);
    expect(b.rule).toBe(id);
    const d = DAILY_DUNGEONS[0]!;
    return { hp: b.maxHp / a.maxHp, blow: blow(b) / blow(a), pay: dungeonPay(d, rule(id)).money / dungeonPay(d, AS_BUILT).money };
  });
}

describe("the day's rule on a daily dungeon's foes", () => {
  it('Thick Hide: everything inside takes a third more killing, and hits as hard as ever', () => {
    for (const r of under('thick')) {
      expect(r.hp).toBeCloseTo(1.33, 2);
      expect(r.blow).toBe(1);
    }
  });

  it('Mean Drunk: they hit a quarter harder, and take no more killing', () => {
    for (const r of under('mean')) {
      expect(r.hp).toBe(1);
      expect(r.blow).toBeCloseTo(1.25, 1);
      expect(r.blow).toBeGreaterThan(1.15);
    }
  });

  it('Payday: the foes are as built, and the reward is half again', () => {
    for (const r of under('payday')) {
      expect(r.hp).toBe(1);
      expect(r.blow).toBe(1);
      expect(r.pay).toBeCloseTo(1.5, 1);
    }
  });

  it('Glass Jaw: they go down easier, and pay less for it', () => {
    for (const r of under('glass')) {
      expect(r.hp).toBeCloseTo(0.8, 2);
      expect(r.blow).toBe(1);
      expect(r.pay).toBeLessThan(1);
    }
  });

  it('Bad Day: tougher and meaner both, and the reward is doubled', () => {
    for (const r of under('both')) {
      expect(r.hp).toBeCloseTo(1.2, 2);
      expect(r.blow).toBeGreaterThan(1.08);
      expect(r.blow).toBeCloseTo(1.15, 1);
      expect(r.pay).toBeCloseTo(2, 1);
    }
  });

  it('every rule there is has its case above (a new rule needs one)', () => {
    expect(DUNGEON_RULES.map((r) => r.id).sort()).toEqual(['both', 'glass', 'mean', 'payday', 'thick']);
  });

  it('a big Mean Drunk blow is a quarter heavier on the hit formula too, not only the multiplier', () => {
    const a = mob('boss_crowe');
    const b = mob('boss_crowe');
    b.underRule(rule('mean'));
    expect(b.dmgMult).toBeCloseTo(a.def.dmgMult * 1.25, 6);
    // (his plate stops its share of every blow, so he carries that much less)
    expect(a.maxHp).toBe(Math.round(enemyBaseHp(a.level) * a.def.hpMult * (1 - a.plate)));
  });

  it('is on the foes of a dungeon the story has cleared, and only inside it', () => {
    const f: Flags = {};
    for (const d of DAILY_DUNGEONS) {
      expect(ruleOver(`${d.id}.x`, f), d.id).toBeUndefined();
      f[d.story] = 1;
      expect(ruleOver(`${d.id}.x`, f)?.id, d.id).toBe(d.id);
    }
    expect(ruleOver('deep_workings.adit', f)).toBeUndefined();
    expect(ruleOver('stage_road.coyotes', f)).toBeUndefined();
    expect(ruleOver(undefined, f)).toBeUndefined();
  });
});

describe('a daily dungeon opens once a calendar day after its story clear', () => {
  it('names the boss that stands in each, gated by the story flag, in a camp inside it', () => {
    for (const d of DAILY_DUNGEONS) {
      const boss = DUNGEON_SPAWNS.filter((s) => s.def === d.boss);
      expect(boss, d.id).toHaveLength(1);
      expect(boss[0]!.unlessFlag, d.id).toBe(d.story);
      expect(boss[0]!.respawn, d.id).toBe(0);
      expect(dungeonOfCamp(boss[0]!.camp)?.id, d.id).toBe(d.id);
      expect(getEnemy(d.boss)?.boss).toBe(true);
    }
  });

  it('brings back the boss and every one the story put away with him, nobody else', () => {
    const f: Flags = {};
    rollDay(f, '2026-12-02');
    for (const d of DAILY_DUNGEONS) f[d.story] = 1;
    const back = [...SPAWNS, ...DUNGEON_SPAWNS].filter((s) => reopensToday(s, f)).map((s) => s.id);
    // the whole flock of the Mission, Ma Hobb's Landing, Crowe and his guard
    expect(back).toContain('mission.deacon');
    expect(back).toContain('mission.stair_low.0');
    expect(back).toContain('mission.nave.1');
    expect(back).toContain('hanging_houses.landing.hobb');
    expect(back).toContain('hanging_houses.landing_b.0');
    // (the Tin Hand on the roofs and the decks with her; their Marshal keeps his own hours)
    expect(DUNGEON_SPAWNS.filter((s) => s.camp?.startsWith('hanging_houses.') && !back.includes(s.id)).map((s) => s.id)).toEqual(['hanging_houses.marshal.0']);
    expect(back).toContain('mother_lode.crowe.0');
    expect(back).toContain('mother_lode.crowe.2');
    expect(back.filter((id) => id.startsWith('mission.')).length).toBe(DUNGEON_SPAWNS.filter((s) => s.camp?.startsWith('mission.')).length);
    // Old Thunder is gone for good when he is gone; outdoor camps are not the dungeons'
    expect(back).not.toContain('high_rim.old_thunder.0');
    for (const id of back) expect(DAILY_DUNGEONS.some((d) => id.startsWith(`${d.id}.`)), id).toBe(true);
  });

  it('opens after the story clear, shuts on the day it is cleared, and opens again the next day', () => {
    const d = DAILY_DUNGEONS.find((x) => x.id === 'mission')!;
    const deacon = DUNGEON_SPAWNS.find((s) => s.def === d.boss)!;
    const f: Flags = {};
    rollDay(f, '2026-12-02');
    // the story run: the boss stands by the old rule (his flag is not set), nothing is reopened
    expect(dailyOpen(f, d)).toBe(false);
    expect(reopensToday(deacon, f)).toBe(false);
    // the story kill pays the day, the hand-in sets the flag: shut for the rest of that day
    expect(claimDungeon(f, d.id)).toBe(true);
    f[d.story] = 1;
    expect(reopensToday(deacon, f)).toBe(false);
    // the next day: open, cleared again, shut
    rollDay(f, '2026-12-03');
    expect(reopensToday(deacon, f)).toBe(true);
    expect(claimDungeon(f, d.id)).toBe(true);
    expect(reopensToday(deacon, f)).toBe(false);
    expect(claimDungeon(f, d.id)).toBe(false);
    rollDay(f, '2026-12-04');
    expect(reopensToday(deacon, f)).toBe(true);
    // the story's flag is never touched by the days
    expect(f[d.story]).toBe(1);
  });

  it('loads a save from before the daily runs: story flags as they were, an old claim from a Bess kill', () => {
    const old: Flags = {
      'script:mission:bell_silenced': 1,
      'script:houses:cleared': 1,
      'script:train:bess_down': 1,
      [DAILY_DAY]: '2026-12-01',
      // the old table paid the Houses on Boiler Bess
      [dungeonPaidKey('hanging_houses')]: 1,
      'quest:mq05': 'done',
    };
    rollDay(old, '2026-12-02');
    const open = DAILY_DUNGEONS.filter((d) => dailyOpen(old, d)).map((d) => d.id);
    expect(open).toEqual(['mission', 'hanging_houses']);
    expect(old['script:mission:bell_silenced']).toBe(1);
    expect(old['quest:mq05']).toBe('done');
    // and one with no daily keys at all
    const older: Flags = { 'script:queen:wakes': 1 };
    rollDay(older, '2026-12-02');
    expect(DAILY_DUNGEONS.filter((d) => dailyOpen(older, d)).map((d) => d.id)).toEqual(['mother_lode']);
  });
});

describe('camps along the line and the train', () => {
  it('a camp on the ground does not see a drifter riding the train past it', () => {
    expect(blindToTrain({ onFrame: false, aboard: true, aggro: false })).toBe(true);
  });
  it('it sees one on foot or mounted, and one it is already fighting', () => {
    expect(blindToTrain({ onFrame: false, aboard: false, aggro: false })).toBe(false);
    expect(blindToTrain({ onFrame: false, aboard: true, aggro: true })).toBe(false);
  });
  it("the train's own crew see whoever is aboard", () => {
    expect(blindToTrain({ onFrame: true, aboard: true, aggro: false })).toBe(false);
  });
});
