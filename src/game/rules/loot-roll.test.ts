import { describe, expect, it } from 'vitest';
import { Rng } from '../../core/noise';
import { BOSS_LEVELS, ENEMIES, getDef, getEnemy, LOOT, RARITY_RANK } from '../data';
import { rollEnemyLevel } from './enemy-level';
import { pickEquipment, rollEnemyLoot, rollLoot } from './loot-roll';

describe('rollLoot', () => {
  it('is deterministic for a seed', () => {
    for (const t of LOOT) {
      const a = rollLoot(t.id, 10, new Rng(1234));
      const b = rollLoot(t.id, 10, new Rng(1234));
      expect(a, t.id).toEqual(b);
    }
  });

  it('only produces real ids or dollars, with positive counts', () => {
    const rng = new Rng(7);
    for (const t of LOOT) {
      for (let i = 0; i < 50; i++) {
        for (const d of rollLoot(t.id, 1 + (i % 20), rng)) {
          expect(d.id === '$' || getDef(d.id) !== undefined, `${t.id} → ${d.id}`).toBe(true);
          expect(d.count).toBeGreaterThan(0);
        }
      }
    }
  });

  it('every boss drops a rare+ weapon fit for its level', () => {
    const rng = new Rng(99);
    for (const e of ENEMIES.filter((x) => x.boss)) {
      const level = BOSS_LEVELS[e.id]!;
      for (let i = 0; i < 40; i++) {
        const drops = rollEnemyLoot(e, level, rng);
        const weapons = drops.map((d) => getDef(d.id)).filter((d) => d?.type === 'weapon');
        // (Queensbane is the cap's rifle, and she is met two levels short of it: something to climb to)
        const good = weapons.filter((w) => w && RARITY_RANK[w.rarity] >= RARITY_RANK.rare && w.type === 'weapon' && w.reqLevel <= level + 2 && w.reqLevel >= level - 5);
        expect(good.length, `${e.id} roll ${i}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('pays dollars from outlaws at roughly the band rate', () => {
    const rng = new Rng(5);
    let total = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) total += rollLoot('outlaw_1-3', 2, rng).find((d) => d.id === '$')?.count ?? 0;
    const avg = total / n;
    expect(avg).toBeGreaterThan(1);
    expect(avg).toBeLessThan(2.2);
  });

  it('throws on an unknown table', () => {
    expect(() => rollLoot('nope', 1, new Rng(1))).toThrow();
  });
});

describe('pickEquipment', () => {
  it('picks level-appropriate pieces of the asked tier', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 200; i++) {
      const level = 1 + (i % 20);
      const id = pickEquipment('equip', 'fine', 'fine', level, rng);
      expect(id).not.toBeNull();
      const d = getDef(id!)!;
      expect(d.type === 'item').toBe(false);
      if (d.type !== 'item') {
        expect(d.reqLevel).toBeLessThanOrEqual(level);
        expect(d.rarity === 'fine' || RARITY_RANK[d.rarity] < RARITY_RANK.fine).toBe(true);
      }
    }
  });

  it('steps down a tier when nothing fits', () => {
    const id = pickEquipment('weapon', 'epic', 'epic', 3, new Rng(1));
    expect(id).not.toBeNull();
    const d = getDef(id!)!;
    expect(d.type).toBe('weapon');
    if (d.type === 'weapon') expect(d.reqLevel).toBeLessThanOrEqual(3);
  });

  it('never hands out signature pieces at random', () => {
    const rng = new Rng(11);
    for (let i = 0; i < 300; i++) {
      const id = pickEquipment('equip', 'rare', 'epic', 8 + (i % 6), rng);
      expect(id).not.toBe('rev_psalm_and_verse');
      expect(id).not.toBe('charm_bell_clapper');
    }
  });
});

describe('enemy levels', () => {
  it('rolls inside the band, elites above it, bosses fixed', () => {
    const rng = new Rng(8);
    for (let i = 0; i < 100; i++) {
      const l = rollEnemyLevel(getEnemy('coyote')!, rng);
      expect(l).toBeGreaterThanOrEqual(1);
      expect(l).toBeLessThanOrEqual(3);
    }
    expect(rollEnemyLevel(getEnemy('elite_old_scratch')!, rng)).toBe(5);
    expect(rollEnemyLevel(getEnemy('elite_widowmaker')!, rng)).toBe(20);
    expect(rollEnemyLevel(getEnemy('boss_deacon')!, rng)).toBe(8);
    expect(rollEnemyLevel(getEnemy('boss_silver_queen')!, rng)).toBe(18);
  });
});
