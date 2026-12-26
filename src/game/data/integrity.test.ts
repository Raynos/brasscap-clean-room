import { tackOf } from './tack';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POIS } from '../../world/pois';
import type { WeaponClass } from '../defs';
import {
  BAG_UPGRADE_SLOTS,
  BOSS_LEVELS,
  CLASS_SKILLS,
  ELITE_HOME,
  ENEMIES,
  ENEMY_BY_ID,
  GEAR,
  getDef,
  getLootTable,
  getSkill,
  ITEMS,
  LOOT,
  NO_RANDOM_DROP,
  NPCS,
  parseToken,
  SHOPS,
  SKILLS,
  WEAPONS,
} from './index';

const design = readFileSync(new URL('../../../docs/DESIGN.md', import.meta.url), 'utf8');

function section(from: string, to: string): string {
  const a = design.indexOf(from);
  const b = design.indexOf(to, a + 1);
  expect(a, `DESIGN.md has "${from}"`).toBeGreaterThanOrEqual(0);
  return design.slice(a, b < 0 ? undefined : b);
}

const ticks = (text: string) => [...text.matchAll(/`([a-z0-9_]+)`/g)].map((m) => m[1]!);
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

const REGIONS = new Set(ticks(section('### Regions', '## Story')));

describe('ids', () => {
  it('are unique across everything that can sit in the bags', () => {
    expect(dupes([...WEAPONS, ...GEAR, ...ITEMS].map((d) => d.id))).toEqual([]);
  });

  it('are unique within each catalogue', () => {
    expect(dupes(ENEMIES.map((d) => d.id))).toEqual([]);
    expect(dupes(SKILLS.map((d) => d.id))).toEqual([]);
    expect(dupes(LOOT.map((d) => d.id))).toEqual([]);
    expect(dupes(SHOPS.map((d) => d.id))).toEqual([]);
    expect(dupes(NPCS.map((d) => d.id))).toEqual([]);
  });

  it('never use the money id', () => {
    expect(getDef('$')).toBeUndefined();
  });
});

describe('DESIGN.md coverage', () => {
  it('has every enemy id from the design bible', () => {
    const ids = ticks(section('## Enemies', '## Bounty board')).filter((id) => id !== 'id');
    expect(ids.length).toBeGreaterThan(50);
    const missing = ids.filter((id) => !ENEMY_BY_ID.has(id));
    expect(missing).toEqual([]);
  });

  it('has every NPC from the people table', () => {
    const ids = ticks(section('## People', '## Enemies'));
    expect(ids.length).toBeGreaterThan(10);
    const have = new Set(NPCS.map((n) => n.id));
    expect(ids.filter((id) => !have.has(id))).toEqual([]);
  });

  it('has an elite or boss for every bounty poster', () => {
    const names = [
      'Dandy Jim Pettibone',
      'Three-Finger Hale',
      'Coyote Kate',
      'One-Eyed Ezra',
      'Whitlock',
      'Sawbones McCready',
      'Lariat Lou',
      'Deacon',
      'Boiler Bess',
      'Ma Hobb',
      'Tinplate Crowe',
      'Gentleman Ash',
    ];
    const wanted = ENEMIES.filter((e) => e.elite || e.boss);
    for (const n of names) expect(wanted.some((e) => e.name.includes(n)), n).toBe(true);
  });

  it('has every weapon class with 3+ tiers and a skill pair', () => {
    const classes = Object.keys(CLASS_SKILLS) as WeaponClass[];
    expect(classes.length).toBe(12);
    for (const c of classes) {
      expect(WEAPONS.filter((w) => w.cls === c).length, c).toBeGreaterThanOrEqual(3);
    }
    expect(WEAPONS.length).toBeGreaterThanOrEqual(40);
  });
});

describe('references resolve', () => {
  it('weapons: skills exist and belong to the class', () => {
    for (const w of WEAPONS) {
      expect(w.skills.length, w.id).toBeLessThanOrEqual(2);
      for (const s of w.skills) {
        expect(getSkill(s), `${w.id} → ${s}`).toBeDefined();
        expect(CLASS_SKILLS[w.cls], `${w.id} → ${s}`).toContain(s);
      }
    }
    expect(getSkill('dodge')).toBeDefined();
    expect(getSkill('heal_tonic')).toBeDefined();
  });

  it('weapons: numbers fit the class', () => {
    for (const w of WEAPONS) {
      expect(w.damage, w.id).toBeGreaterThan(0);
      expect(w.reqLevel, w.id).toBeGreaterThanOrEqual(1);
      expect(w.reqLevel, w.id).toBeLessThanOrEqual(20);
      if (w.slot === 'melee') {
        expect(w.swingTimes?.length, w.id).toBe(w.swingMults?.length);
        expect(w.reach, w.id).toBeGreaterThan(0);
      }
      if (w.slot === 'ranged') {
        expect(w.rpm && w.mag && w.reload && w.falloff, w.id).toBeTruthy();
      }
      if (w.cls === 'coachgun') expect(w.pellets, w.id).toBeGreaterThanOrEqual(8);
      if (w.cls === 'buffalo') {
        expect(w.zoom, w.id).toBe(0.35);
        expect(w.pierce, w.id).toBeGreaterThanOrEqual(1);
      }
      if (w.cls === 'dynamite') expect(w.fuse && w.radius, w.id).toBeTruthy();
      if (w.rarity === 'legendary') {
        expect(w.reqLevel, w.id).toBeGreaterThanOrEqual(18);
        expect(w.price, w.id).toBe(0);
      }
    }
    const bowie = WEAPONS.find((w) => w.id === 'knife_bowie')!;
    expect(bowie).toMatchObject({ rarity: 'common', reqLevel: 1, cls: 'knife' });
    const firstGun = WEAPONS.filter((w) => w.cls === 'revolvers').sort((a, b) => a.reqLevel - b.reqLevel)[0]!;
    expect(firstGun.reqLevel).toBe(2);
  });

  it('gear uses known looks', () => {
    const looks: Record<string, string[]> = {
      hat: ['hat_stetson', 'hat_gambler', 'hat_bowler', 'hat_cavalry', 'hat_sombrero', 'hat_miner', 'hat_none'],
      coat: ['coat_duster', 'coat_poncho', 'coat_vest', 'coat_cavalry', 'coat_tinplate', 'coat_miner'],
      boots: ['boots_plain', 'boots_spurs'],
      charm: ['charm'],
    };
    for (const g of GEAR) expect(looks[g.slot], g.id).toContain(g.look);
  });

  it('enemies: loot tables, rare parents and levels', () => {
    for (const e of ENEMIES) {
      expect(getLootTable(e.loot), `${e.id} loot ${e.loot}`).toBeDefined();
      if (e.rareOf) {
        const parent = ENEMY_BY_ID.get(e.rareOf);
        expect(parent, `${e.id} rareOf ${e.rareOf}`).toBeDefined();
        expect(parent!.rareOf, `${e.id} parent is common`).toBeUndefined();
        expect(e.rareChance, e.id).toBeGreaterThan(0);
        expect(e.look).toBe(parent!.look);
      }
      if (e.boss) {
        expect(e.brain).toBe('boss');
        expect(BOSS_LEVELS[e.id], e.id).toBeDefined();
        // the dungeon bosses are a minute or two with the kit of their level,
        // Old Thunder the longest fight in the game (data/balance.test.ts). The Deacon has less
        // health than the rest: 90 to 120 s is wanted with a person's hands, and 24 of those go on the way down the well)
        expect(e.hpMult, e.id).toBeGreaterThanOrEqual(10);
        expect(e.hpMult, e.id).toBeLessThanOrEqual(75);
      }
      if (e.elite) {
        expect(e.id.startsWith('elite_'), e.id).toBe(true);
        expect(REGIONS.has(ELITE_HOME[e.id]!), `${e.id} home`).toBe(true);
      }
    }
    const commons = ENEMIES.filter((e) => !e.rareOf && !e.elite && !e.boss);
    for (const c of commons) expect(ENEMIES.some((e) => e.rareOf === c.id), `${c.id} has a rare`).toBe(true);
    expect(ENEMIES.filter((e) => e.elite).length).toBeGreaterThanOrEqual(10);
  });

  it('loot entries resolve', () => {
    for (const t of LOOT) {
      for (const e of [...t.rolls, ...(t.oneOf ?? [])]) {
        const ok = e.id === '$' || parseToken(e.id) !== null || getDef(e.id) !== undefined;
        expect(ok, `${t.id} → ${e.id}`).toBe(true);
        expect(e.min, `${t.id} → ${e.id}`).toBeLessThanOrEqual(e.max);
        expect(e.chance, `${t.id} → ${e.id}`).toBeGreaterThanOrEqual(0);
      }
    }
    const bands = ['1-3', '4-6', '7-9', '10-12', '13-15', '16-18'];
    for (const b of bands) expect(getLootTable(`chest_${b}`), b).toBeDefined();
    expect(getLootTable('chest_rich')).toBeDefined();
    for (const id of NO_RANDOM_DROP) expect(getDef(id), id).toBeDefined();
  });

  it('shops sell real things that have a price', () => {
    for (const s of SHOPS) {
      for (const line of s.stock) {
        const d = getDef(line.id);
        expect(d, `${s.id} → ${line.id}`).toBeDefined();
        expect(d!.price, `${s.id} → ${line.id} price`).toBeGreaterThan(0);
        if (d!.type !== 'item') expect(line.level, `${s.id} → ${line.id} level`).toBeGreaterThanOrEqual(d!.reqLevel);
      }
    }
    expect(SHOPS.find((s) => s.id === 'shop_gunsmith')!.stock).toContainEqual({ id: 'rev_navy', level: 2 });
  });

  it('npcs stand at real places and trade at real shops', () => {
    const pois = new Set(POIS.map((p) => p.id));
    const shops = new Set(SHOPS.map((s) => s.id));
    for (const n of NPCS) {
      expect(pois.has(n.poi), `${n.id} poi ${n.poi}`).toBe(true);
      if (n.shop) expect(shops.has(n.shop), `${n.id} shop ${n.shop}`).toBe(true);
      expect(n.idle.length, n.id).toBeGreaterThanOrEqual(3);
      expect(n.idle.length, n.id).toBeLessThanOrEqual(5);
    }
    for (const s of SHOPS) expect(NPCS.some((n) => n.shop === s.id), `${s.id} has a keeper`).toBe(true);
  });

  it('items: bag upgrades and consumables are usable', () => {
    for (const id of Object.keys(BAG_UPGRADE_SLOTS)) expect(getDef(id)?.type, id).toBe('item');
    for (const i of ITEMS) {
      expect(i.stack, i.id).toBeGreaterThanOrEqual(1);
      if (i.kind === 'consumable' && !(i.id in BAG_UPGRADE_SLOTS) && !tackOf(i.id)) {
        expect(i.heal || i.healOverTime || i.stamina || i.buff, i.id).toBeTruthy();
      }
    }
    expect(getDef('dynamite_stick')?.type).toBe('item');
    expect(getDef('brass_cap')?.type).toBe('item');
  });
});
