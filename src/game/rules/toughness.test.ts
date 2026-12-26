// Foes keep up with the drifter's arms, by a part of what those have gained.
import { describe, expect, it } from 'vitest';
import { getEnemy, WEAPONS } from '../data';
import { wellGeared } from '../data/kit';
import { levelDiffDealt } from './combat';
import { BOSS_LEVELS } from '../data/enemies';
import { levelScale, MAX_LEVEL } from './leveling';
import { armStrength, TOUGH, toughness } from './toughness';

const rustler = getEnemy('rustler')!;
const deacon = getEnemy('boss_deacon')!;
const gun = (id: string) => WEAPONS.find((w) => w.id === id)!;
const kitArms = (level: number) => {
  const k = wellGeared(level);
  return Math.max(...[k.melee, ...k.guns].map((w) => armStrength(w, level, k.stats.power)));
};

describe('toughness', () => {
  it('asks nothing more of whoever has plain arms, or none', () => {
    for (const level of [1, 5, 12, 20]) expect(toughness(rustler, level, armStrength(gun('knife_bowie'), level))).toBe(1);
    expect(toughness(rustler, 3, 0)).toBe(1);
    expect(toughness(rustler, 3, Number.NaN)).toBe(1);
  });

  it('every better gun makes them harder to kill, and still kills them sooner', () => {
    const level = 13;
    let [was, tough] = [0, 0];
    for (const id of ['rev_navy', 'rev_peacemaker', 'rev_schofield', 'rev_nickel']) {
      const arms = armStrength(gun(id), level);
      const t = toughness(rustler, 9, arms);
      expect(arms, id).toBeGreaterThan(was);
      expect(t, id).toBeGreaterThan(tough);
      // (what a round takes of their health)
      if (was) expect(arms / t, id).toBeGreaterThan((was / tough) * 1.01);
      [was, tough] = [arms, t];
    }
  });

  it('each of the three fits at the bench counts', () => {
    const arms = [0, 1, 2, 3].map((n) => toughness(rustler, 10, armStrength(gun('rev_schofield'), 13, 0, n)));
    for (let i = 1; i < 4; i++) expect(arms[i]!).toBeGreaterThan(arms[i - 1]! * 1.02);
  });

  it('a fight at the drifter\'s own level is not half as long again, whatever the story gave them', () => {
    for (let l = 1; l <= MAX_LEVEL; l++) expect(toughness(rustler, l, kitArms(l)), `level ${l}`).toBeLessThan(1.4);
  });

  it('a boss met when the story meets it is the fight it was made', () => {
    for (const [id, level] of Object.entries(BOSS_LEVELS)) if (level < 20) expect(toughness(getEnemy(id)!, level, kitArms(level)), id).toBeLessThan(1.08);
  });

  it('the best arms there are do not make a wall of the least of them, nor a lark', () => {
    const best = Math.max(...WEAPONS.filter((w) => w.slot === 'ranged').map((w) => armStrength(w, 20, 0.2, 3)));
    expect(toughness(rustler, 2, best)).toBe(TOUGH.most);
    expect(toughness(deacon, 8, best)).toBeLessThanOrEqual(TOUGH.mostBoss);
    // (a share of their health a round takes, against a plain gun at their own level)
    expect((best / TOUGH.most / levelScale(2)) * levelDiffDealt(20, 2)).toBeGreaterThan(2);
  });
});
