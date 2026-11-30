import { describe, expect, it } from 'vitest';
import {
  bandLevels,
  bandOf,
  enemyBaseHp,
  enemyBaseXp,
  killXp,
  levelColor,
  MAX_LEVEL,
  playerBaseHp,
  totalXpAt,
  xpToNext,
} from './leveling';

describe('xp curve', () => {
  it('rises every level and stops at the cap', () => {
    for (let l = 1; l < MAX_LEVEL - 1; l++) expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l));
    expect(xpToNext(MAX_LEVEL)).toBe(0);
  });

  it('takes ~16 at-level kills early and ~29 late', () => {
    const kills = (l: number) => xpToNext(l) / killXp(l, l, 1);
    expect(kills(1)).toBeGreaterThanOrEqual(15);
    expect(kills(1)).toBeLessThanOrEqual(17);
    expect(kills(19)).toBeGreaterThanOrEqual(27);
    expect(kills(19)).toBeLessThanOrEqual(31);
  });

  it('takes about 400 at-level kills from 1 to 20 (quests pay a good share of it)', () => {
    let kills = 0;
    for (let l = 1; l < MAX_LEVEL; l++) kills += xpToNext(l) / killXp(l, l, 1);
    expect(kills).toBeGreaterThan(360);
    expect(kills).toBeLessThan(440);
  });

  it('totals add up', () => {
    let sum = 0;
    for (let l = 1; l < MAX_LEVEL; l++) sum += xpToNext(l);
    expect(totalXpAt(MAX_LEVEL)).toBe(sum);
    expect(totalXpAt(1)).toBe(0);
  });
});

describe('kill xp', () => {
  it('pays the baseline at level', () => {
    expect(killXp(7, 7, 1)).toBe(enemyBaseXp(7));
    expect(killXp(7, 7, 6)).toBe(enemyBaseXp(7) * 6);
  });

  it('greys out 5+ levels under', () => {
    expect(killXp(5, 10, 1)).toBe(0);
    expect(killXp(1, 20, 50)).toBe(0);
    expect(killXp(6, 10, 1)).toBeGreaterThan(0);
  });

  it('shrinks below and gives up to +20% above', () => {
    expect(killXp(8, 10)).toBeLessThan(enemyBaseXp(8));
    expect(killXp(12, 10)).toBeGreaterThan(enemyBaseXp(12));
    expect(killXp(18, 10)).toBe(Math.round(enemyBaseXp(18) * 1.2));
  });

  it('colours name plates', () => {
    expect(levelColor(3, 10)).toBe('grey');
    expect(levelColor(10, 10)).toBe('yellow');
    expect(levelColor(13, 10)).toBe('orange');
    expect(levelColor(16, 10)).toBe('red');
  });
});

describe('bands and baselines', () => {
  it('parses bands', () => {
    expect(bandLevels('1-3')).toEqual([1, 3]);
    expect(bandLevels('16-18')).toEqual([16, 18]);
    expect(bandLevels('20')).toEqual([20, 20]);
    expect(bandOf(11)).toBe('10-12');
    expect(bandOf(20)).toBe('20');
  });

  it('grows hp with level', () => {
    expect(enemyBaseHp(1)).toBe(60);
    expect(playerBaseHp(1)).toBe(100);
    expect(enemyBaseHp(20)).toBeGreaterThan(enemyBaseHp(10));
  });
});
