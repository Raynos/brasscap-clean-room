import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POIS } from '../../world/pois';
import type { QuestDef } from '../defs';
import { bandLevels, killXp, xpToNext } from '../rules/leveling';
import { BOSS_LEVELS, ELITE_LEVELS, ENEMIES, getDef, getEnemy, getItem, getNpc, LOOT } from './index';
import { getQuest, MISSING_ITEMS, QUESTS, QUESTS_BY_ID, questScripts } from './quests';

const design = readFileSync(new URL('../../../docs/DESIGN.md', import.meta.url), 'utf8');
const eventsSrc = readFileSync(new URL('../../core/events.ts', import.meta.url), 'utf8');

/** Event names declared on GameEvents. */
const EVENT_NAMES = new Set([...eventsSrc.matchAll(/^\s+'([a-z:]+)':/gm)].map((m) => m[1]!));
const POI_IDS = new Set(POIS.map((p) => p.id));
const REGIONS = new Set(POIS.map((p) => p.region));
const MISSING = new Set(MISSING_ITEMS.map((m) => m.id));
const DROPPED = new Set(LOOT.flatMap((t) => [...t.rolls, ...(t.oneOf ?? [])].map((e) => e.id)));

const itemExists = (id: string) => getDef(id) !== undefined || MISSING.has(id);
const enemyPatternOk = (p: string) => (p.endsWith('*') ? ENEMIES.some((e) => e.id.startsWith(p.slice(0, -1))) : getEnemy(p) !== undefined);
const enemies = (e: string | string[]) => (Array.isArray(e) ? e : [e]);
const main = QUESTS.filter((q) => q.kind === 'main');

/** Script keys the engine acts on: give/take item, flag, accept quest. */
function scriptArgs(q: QuestDef): { op: string; arg: string }[] {
  return questScripts(q)
    .map((k) => {
      const i = k.indexOf(':');
      return { op: k.slice(0, i), arg: k.slice(i + 1) };
    })
    .filter((s) => ['give', 'take', 'flag', 'accept'].includes(s.op));
}

describe('quest catalogue', () => {
  it('has unique ids and a working lookup', () => {
    const ids = QUESTS.map((q) => q.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(QUESTS_BY_ID.size).toBe(QUESTS.length);
    expect(getQuest('mq01')?.name).toBe('End of the Line');
    expect(getQuest('nope')).toBeUndefined();
  });

  it('has the thirteen main quests of DESIGN.md, in order, levels rising to the Queen at 17', () => {
    const ids = main.map((q) => q.id);
    expect(ids).toEqual(Array.from({ length: 13 }, (_, i) => `mq${String(i + 1).padStart(2, '0')}`));
    for (const q of main) {
      const m = new RegExp(`\\*\\*${q.id} ([^*]+)\\*\\* \\(L(\\d+)\\)`).exec(design);
      expect(m, q.id).not.toBeNull();
      expect(q.name, q.id).toBe(m![1]);
      expect(q.level, q.id).toBe(Number(m![2]));
    }
    for (let i = 1; i < main.length; i++) {
      expect(main[i]!.level).toBeGreaterThanOrEqual(main[i - 1]!.level);
      expect(main[i]!.requires).toContain(main[i - 1]!.id);
    }
    // the Queen comes up as Crowe falls; the climb to 20 is the hunts after her
    expect(main.at(-1)!.level).toBe(17);
    expect(main.at(-1)!.giver).toBe('auto');
    for (const id of ['sq_widowmaker', 'sq_old_thunder', 'sq_hanged_judge', 'bounty_gentleman_ash']) expect(getQuest(id)!.requires, id).toContain('mq13');
  });

  it('runs the story through the three dungeons, a duel, a train capture and the Queen', () => {
    const kills = (id: string) => getQuest(id)!.objectives.flatMap((o) => (o.type === 'kill' ? enemies(o.enemy) : []));
    const events = (id: string) => getQuest(id)!.objectives.flatMap((o) => (o.type === 'event' ? [o.event] : []));
    expect(kills('mq05')).toContain('boss_deacon');
    expect(kills('mq09')).toContain('boss_ma_hobb');
    expect(kills('mq12')).toContain('boss_crowe');
    expect(kills('mq08')).toContain('boss_bess');
    expect(events('mq04')).toContain('duel:finished');
    expect(events('mq08')).toContain('train:captured');
    expect(kills('mq13')).toContain('boss_silver_queen');
    expect(events('mq13')).toContain('train:boarded');
  });

  it('sends the player through every region and every way of travelling', () => {
    const seen = new Set<string>();
    const keys = new Set<string>();
    for (const q of QUESTS) {
      for (const o of q.objectives) {
        if (o.type === 'reach') seen.add(POIS.find((p) => p.id === o.poi)!.region);
        if (o.type === 'kill' && o.region) seen.add(o.region);
        if ('where' in o && o.where) seen.add(POIS.find((p) => p.id === o.where)!.region);
        if (o.type === 'talk') seen.add(POIS.find((p) => p.id === getNpc(o.npc)!.poi)!.region);
        if (o.type === 'event') keys.add(`${o.event}/${o.key ?? ''}`);
      }
    }
    const designRegions = [...design.slice(design.indexOf('### Regions'), design.indexOf('## Story')).matchAll(/\| `([a-z_]+)` \|/g)].map((m) => m[1]!);
    expect(designRegions.length).toBeGreaterThanOrEqual(17);
    expect(designRegions.filter((r) => !seen.has(r))).toEqual([]);
    for (const k of [
      'ride:ended/long_drop', // cliff lift
      'ride:ended/consolidated_cage', // mine lift
      'ride:ended/zipline',
      'ride:ended/ore_cart',
      'train:boarded/',
      'activity:finished/act_handcar',
      'activity:finished/act_horse_race',
    ]) {
      expect(keys.has(k), k).toBe(true);
    }
    expect(getQuest('mq03')!.onComplete).toContain('flag:has_horse');
  });

  it('has an intro for every activity and a bounty for every poster', () => {
    const acts = [...design.slice(design.indexOf('## Activities'), design.indexOf('## Happenings')).matchAll(/`(act_[a-z_]+)`/g)].map((m) => m[1]!);
    expect(acts.length, 'activities named in DESIGN.md').toBeGreaterThanOrEqual(5);
    const keys = new Set(QUESTS.flatMap((q) => q.objectives.flatMap((o) => (o.type === 'event' && o.key ? [o.key] : []))));
    const scripts = new Set(QUESTS.flatMap((q) => questScripts(q)));
    for (const a of acts) expect(keys.has(a) || [...scripts].some((s) => s.includes(a)), a).toBe(true);

    const bounties = QUESTS.filter((q) => q.kind === 'bounty');
    expect(bounties.length).toBe(12);
    const posters = ['Dandy Jim', 'Three-Finger Hale', 'Coyote Kate', 'One-Eyed Ezra', 'Whitlock', 'Sawbones McCready', 'Lariat Lou', 'Deacon', 'Boiler Bess', 'Ma Hobb', 'Tinplate Crowe', 'Gentleman Ash'];
    for (const p of posters) expect(bounties.some((b) => b.name.includes(p)), p).toBe(true);
    for (const b of bounties) {
      expect(b.giver, b.id).toBe('board');
      expect(b.turnIn, b.id).toBe('auto');
      for (const o of b.objectives) {
        expect(o.type, b.id).toBe('kill');
        if (o.type === 'kill') for (const e of enemies(o.enemy)) expect(getEnemy(e)!.elite || getEnemy(e)!.boss, `${b.id} ${e}`).toBe(true);
      }
    }
    // Main-quest bosses: the main quest takes the poster too, so the kill is never wasted.
    for (const [mq, b] of [['mq04', 'bounty_dandy_jim'], ['mq05', 'bounty_deacon'], ['mq08', 'bounty_bess'], ['mq09', 'bounty_ma_hobb'], ['mq12', 'bounty_crowe']]) {
      expect(questScripts(getQuest(mq!)!), mq).toContain(`accept:${b}`);
    }
  });

  it('has side quests across every band and all three worlds', () => {
    const side = QUESTS.filter((q) => q.kind === 'side');
    expect(side.length).toBeGreaterThanOrEqual(15);
    expect(side.length).toBeLessThanOrEqual(24);
    for (const [lo, hi] of [[1, 3], [4, 6], [7, 9], [10, 12], [13, 15], [16, 18], [19, 20]]) {
      expect(side.some((q) => q.level >= lo! && q.level <= hi!), `${lo}-${hi}`).toBe(true);
    }
    const worldOf = (poi: string) => {
      const p = POIS.find((x) => x.id === poi)!;
      if (p.y === undefined || p.y >= 200) return 'mesa';
      return ['hollow', 'consolidated', 'underhalt', 'deep_workings', 'mother_lode'].includes(p.region) ? 'mines' : 'canyon';
    };
    const worlds = new Set<string>();
    for (const q of side) for (const o of q.objectives) if ('where' in o && o.where) worlds.add(worldOf(o.where));
    expect([...worlds].sort()).toEqual(['canyon', 'mesa', 'mines']);
  });
});

describe('quest references resolve', () => {
  it('givers, turn-ins and speakers are real NPCs', () => {
    for (const q of QUESTS) {
      expect(q.giver === 'auto' || q.giver === 'board' || getNpc(q.giver), `${q.id} giver ${q.giver}`).toBeTruthy();
      expect(q.turnIn === 'auto' || getNpc(q.turnIn), `${q.id} turnIn ${q.turnIn}`).toBeTruthy();
      for (const l of [...q.offer, ...q.progress, ...q.complete]) {
        expect(l.who === 'player' || l.who === 'board' || getNpc(l.who), `${q.id} speaker ${l.who}`).toBeTruthy();
        expect(l.text.trim().length, q.id).toBeGreaterThan(0);
      }
      if (q.giver !== 'auto') expect(q.offer.length, `${q.id} offer`).toBeGreaterThan(0);
      if (q.turnIn !== 'auto') {
        expect(q.complete.length, `${q.id} complete`).toBeGreaterThanOrEqual(1);
        expect(q.complete.length, q.id).toBeLessThanOrEqual(q.kind === 'main' ? 7 : 5);
      }
      expect(q.offer.length, `${q.id} offer`).toBeLessThanOrEqual(5);
      expect(q.summary.length, q.id).toBeGreaterThan(20);
    }
  });

  it('objectives point at real enemies, items, NPCs, places and events', () => {
    for (const q of QUESTS) {
      expect(q.objectives.length, q.id).toBeGreaterThan(0);
      for (const o of q.objectives) {
        const at = `${q.id}: ${o.text}`;
        expect(o.text.trim().length, q.id).toBeGreaterThan(0);
        if ('where' in o && o.where !== undefined) expect(POI_IDS.has(o.where), `${at} where ${o.where}`).toBe(true);
        switch (o.type) {
          case 'kill':
            for (const e of enemies(o.enemy)) expect(enemyPatternOk(e), `${at} enemy ${e}`).toBe(true);
            if (o.region) expect(REGIONS.has(o.region), `${at} region ${o.region}`).toBe(true);
            expect(o.count, at).toBeGreaterThanOrEqual(1);
            expect(o.count, at).toBeLessThanOrEqual(10);
            break;
          case 'collect':
            expect(itemExists(o.item), `${at} item ${o.item}`).toBe(true);
            expect(o.count, at).toBeGreaterThanOrEqual(1);
            break;
          case 'talk':
            expect(getNpc(o.npc), `${at} npc ${o.npc}`).toBeDefined();
            break;
          case 'reach':
            expect(POI_IDS.has(o.poi), `${at} poi ${o.poi}`).toBe(true);
            break;
          case 'interact':
            expect(o.id.length, at).toBeGreaterThan(0);
            break;
          case 'event':
            expect(EVENT_NAMES.has(o.event), `${at} event ${o.event}`).toBe(true);
            break;
        }
      }
    }
  });

  it('every quest item that is collected can actually be got', () => {
    const given = new Map<string, string[]>();
    for (const q of QUESTS) {
      for (const s of scriptArgs(q)) if (s.op === 'give') given.set(s.arg.split(':')[0]!, [...(given.get(s.arg.split(':')[0]!) ?? []), q.id]);
      for (const r of [...(q.rewards.items ?? []).map((i) => i.id), ...(q.rewards.choice ?? [])]) given.set(r, [...(given.get(r) ?? []), q.id]);
    }
    for (const q of QUESTS) {
      for (const o of q.objectives) {
        if (o.type !== 'collect') continue;
        const def = getItem(o.item);
        const ok = DROPPED.has(o.item) || !!o.where || given.has(o.item) || def?.kind === 'collectible';
        expect(ok, `${q.id} collects ${o.item}: no drop, pickup or giver`).toBe(true);
      }
    }
  });

  it('script keys the engine acts on are well formed', () => {
    for (const q of QUESTS) {
      for (const { op, arg } of scriptArgs(q)) {
        if (op === 'give' || op === 'take') expect(itemExists(arg.replace(/:\d+$/, '')), `${q.id} ${op}:${arg}`).toBe(true);
        if (op === 'accept') expect(getQuest(arg), `${q.id} accept:${arg}`).toBeDefined();
        if (op === 'flag') expect(arg.length, q.id).toBeGreaterThan(0);
      }
    }
  });

  it('rewards are real and paid', () => {
    for (const q of QUESTS) {
      expect(q.rewards.xp, q.id).toBeGreaterThan(0);
      expect(q.rewards.money, q.id).toBeGreaterThanOrEqual(0);
      for (const i of q.rewards.items ?? []) {
        expect(getDef(i.id), `${q.id} reward ${i.id}`).toBeDefined();
        expect(i.count, q.id).toBeGreaterThanOrEqual(1);
      }
      for (const c of q.rewards.choice ?? []) expect(getDef(c), `${q.id} choice ${c}`).toBeDefined();
    }
  });

  it('only declares missing items that are really missing', () => {
    // (none are declared today: the list is compared whole, so that is looked at too)
    expect(MISSING_ITEMS.filter((m) => getDef(m.id) || !m.name || !m.desc).map((m) => m.id)).toEqual([]);
  });
});

describe('requires chains', () => {
  it('reference real quests, are acyclic, and every quest is reachable', () => {
    for (const q of QUESTS) for (const r of q.requires) expect(getQuest(r), `${q.id} requires ${r}`).toBeDefined();
    const done = new Set<string>();
    let progress = true;
    while (progress) {
      progress = false;
      for (const q of QUESTS) {
        if (!done.has(q.id) && q.requires.every((r) => done.has(r))) {
          done.add(q.id);
          progress = true;
        }
      }
    }
    expect(QUESTS.filter((q) => !done.has(q.id)).map((q) => q.id)).toEqual([]);
  });

  it('never needs a quest of a higher level first', () => {
    for (const q of QUESTS) for (const r of q.requires) expect(getQuest(r)!.level, `${q.id} ← ${r}`).toBeLessThanOrEqual(q.level);
  });
});

describe('pacing', () => {
  /**
   * Play every quest in level order (main first), killing exactly what the
   * objectives ask for at a fair level, and see where the player stands. A
   * named elite or boss is only killed once (bounties share main-quest kills).
   */
  function simulate() {
    let level = 1;
    let xp = 0;
    const gain = (n: number) => {
      xp += n;
      while (level < 20 && xp >= xpToNext(level)) {
        xp -= xpToNext(level);
        level++;
      }
    };
    const done = new Set<string>();
    const named = new Set<string>();
    const at = new Map<string, number>();
    const left = [...QUESTS];
    while (left.length) {
      const q = left
        .filter((x) => x.requires.every((r) => done.has(r)))
        .sort((a, b) => a.level - b.level || (a.kind === 'main' ? 0 : 1) - (b.kind === 'main' ? 0 : 1))[0]!;
      left.splice(left.indexOf(q), 1);
      at.set(q.id, level);
      for (const o of q.objectives) {
        if (o.type !== 'kill') continue;
        const id = enemies(o.enemy)[0]!;
        const e = getEnemy(id)!;
        if (e.boss || e.elite) {
          if (named.has(id)) continue;
          named.add(id);
        }
        const [lo, hi] = bandLevels(e.band);
        const el = BOSS_LEVELS[id] ?? ELITE_LEVELS[id] ?? (e.elite ? Math.min(20, hi + 2) : Math.max(lo, Math.min(hi, q.level)));
        for (let i = 0; i < o.count; i++) gain(killXp(el, level, e.xpMult));
      }
      gain(q.rewards.xp);
      done.add(q.id);
    }
    return at;
  }

  it('keeps a quest-only player near each main quest level and needs roaming for the cap', () => {
    const at = simulate();
    for (const q of main) {
      const l = at.get(q.id)!;
      expect(l, `${q.id} (L${q.level}) reached at L${l}`).toBeGreaterThanOrEqual(q.level - 1);
      if (q.level < 20) expect(l, `${q.id} (L${q.level}) reached at L${l}`).toBeLessThanOrEqual(q.level + 4);
    }
  });

  it('pays side work as a kicker, and a main step never more than the climb to the next one', () => {
    for (const q of QUESTS) {
      if (q.level >= 20) continue;
      if (q.kind !== 'main') {
        expect(q.rewards.xp, q.id).toBeLessThanOrEqual(xpToNext(q.level) * 0.3);
        continue;
      }
      // the levels between this step and the next (mq12 → the Queen is four)
      const next = main[main.indexOf(q) + 1]!;
      expect(q.rewards.xp, `${q.id} → ${next?.id}`).toBeLessThanOrEqual(xpToNext(q.level) * Math.max(1, (next?.level ?? 20) - q.level));
    }
  });
});
