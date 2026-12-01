import { describe, expect, it } from 'vitest';
import type { WeaponClass, WeaponDef } from '../defs';
import { getWeapon, WEAPONS } from '../data';
import {
  armorReduction,
  enemyHit,
  falloffFactor,
  levelDiffDealt,
  levelDiffTaken,
  playerHit,
  reloadSeconds,
  resolveStagger,
} from './combat';
import { armorK, enemyBaseHp, playerBaseHp } from './leveling';

/** A random source that always rolls the middle: no crit, no variance. */
const mid = { next: () => 0.5 };

/** The best non-legendary weapon of a class a player of `level` can hold. */
function atLevel(cls: WeaponClass, level: number): WeaponDef | undefined {
  const cands = WEAPONS.filter((w) => w.cls === cls && w.reqLevel <= level && w.rarity !== 'legendary');
  let best: WeaponDef | undefined;
  let bestHit = 0;
  for (const w of cands) {
    const d = playerHit({ weapon: w, level, targetLevel: level, rng: mid }).damage;
    if (d > bestHit) {
      bestHit = d;
      best = w;
    }
  }
  return best;
}

function hitsToKill(w: WeaponDef, level: number): number {
  const per = playerHit({ weapon: w, level, targetLevel: level, rng: mid }).damage * (w.pellets ?? 1);
  return enemyBaseHp(level) / per;
}

const LEVELS = [1, 5, 10, 15, 20];

describe('damage to kill a standard at-level enemy', () => {
  const bands: [WeaponClass, number, number][] = [
    ['knife', 4, 6.5],
    ['sabre', 3.5, 6],
    ['hatchet', 3.5, 6],
    ['pick', 3.5, 6],
    ['revolvers', 4, 6.5],
    ['lever', 3.5, 6],
    ['maul', 2, 3.6],
    ['buffalo', 1.5, 2.6],
    ['coachgun', 1, 2],
    ['dynamite', 1.4, 2.4],
  ];
  for (const [cls, lo, hi] of bands) {
    it(`${cls}: ${lo}-${hi} hits at levels ${LEVELS.join('/')}`, () => {
      for (const l of LEVELS) {
        const w = atLevel(cls, l);
        if (!w) continue; // class not unlocked yet
        const h = hitsToKill(w, l);
        expect(h, `${w.id} at L${l}`).toBeGreaterThanOrEqual(lo);
        expect(h, `${w.id} at L${l}`).toBeLessThanOrEqual(hi);
      }
    });
  }

  it('legendary tiers are stronger still', () => {
    for (const l of [15, 20]) {
      for (const cls of ['revolvers', 'lever', 'knife'] as WeaponClass[]) {
        const top = WEAPONS.filter((w) => w.cls === cls && w.reqLevel <= l).sort((a, b) => hitsToKill(a, l) - hitsToKill(b, l))[0]!;
        expect(hitsToKill(top, l)).toBeGreaterThanOrEqual(2.8);
        expect(hitsToKill(top, l)).toBeLessThanOrEqual(hitsToKill(atLevel(cls, l)!, l));
      }
    }
  });

  it('old guns fall behind', () => {
    const navy = getWeapon('rev_navy')!;
    expect(hitsToKill(navy, 2)).toBeLessThan(6.5);
    expect(hitsToKill(navy, 20)).toBeGreaterThan(2 * hitsToKill(navy, 2));
  });
});

describe('player survival', () => {
  it('an unarmoured player takes ~9 at-level standard hits', () => {
    for (const l of LEVELS) {
      const per = enemyHit({ enemyLevel: l, dmgMult: 1, playerLevel: l, armor: 0, rng: mid });
      const hits = playerBaseHp(l) / per;
      expect(hits, `L${l}`).toBeGreaterThanOrEqual(8.5);
      expect(hits, `L${l}`).toBeLessThanOrEqual(10.5);
    }
  });

  it('armour helps with diminishing returns and a cap', () => {
    const k = armorK(10);
    expect(armorReduction(0, 10)).toBe(0);
    expect(armorReduction(k, 10)).toBeCloseTo(0.5);
    const a = armorReduction(k * 0.5, 10);
    const b = armorReduction(k, 10);
    const c = armorReduction(k * 1.5, 10);
    expect(b - a).toBeGreaterThan(c - b);
    expect(armorReduction(k * 100, 10)).toBe(0.75);
    const bare = enemyHit({ enemyLevel: 10, dmgMult: 1, playerLevel: 10, armor: 0, rng: mid });
    const armored = enemyHit({ enemyLevel: 10, dmgMult: 1, playerLevel: 10, armor: k, rng: mid });
    expect(armored).toBeLessThan(bare * 0.6);
  });
});

describe('level difference', () => {
  it('±3 levels shifts damage noticeably both ways', () => {
    expect(levelDiffDealt(10, 13)).toBeLessThan(0.8);
    expect(levelDiffDealt(10, 7)).toBeGreaterThan(1.1);
    expect(levelDiffTaken(13, 10)).toBeGreaterThan(1.2);
    expect(levelDiffTaken(7, 10)).toBeLessThan(0.85);
    const w = getWeapon('lever_brass')!;
    const even = playerHit({ weapon: w, level: 10, targetLevel: 10, rng: mid }).damage;
    const up = playerHit({ weapon: w, level: 10, targetLevel: 13, rng: mid }).damage;
    expect(up).toBeLessThan(even);
  });
});

describe('hits', () => {
  it('head shots always crit', () => {
    const w = getWeapon('buffalo_big_fifty')!;
    const never = { next: () => 0.99 };
    const body = playerHit({ weapon: w, level: 8, targetLevel: 8, rng: never });
    const head = playerHit({ weapon: w, level: 8, targetLevel: 8, headshot: true, rng: never });
    expect(body.crit).toBe(false);
    expect(head.crit).toBe(true);
    expect(head.damage).toBeGreaterThan(body.damage * 2);
  });

  it('falls off with distance', () => {
    const w = getWeapon('rev_navy')!;
    expect(falloffFactor(w, 5)).toBe(1);
    expect(falloffFactor(w, 1000)).toBe(0);
    const near = playerHit({ weapon: w, level: 2, targetLevel: 2, distance: 5, rng: mid }).damage;
    const far = playerHit({ weapon: w, level: 2, targetLevel: 2, distance: 40, rng: mid }).damage;
    const gone = playerHit({ weapon: w, level: 2, targetLevel: 2, distance: 500, rng: mid }).damage;
    expect(far).toBeLessThan(near);
    expect(gone).toBe(0);
  });

  it('reloads take the weapon time at base speed, less with reload gear', () => {
    const w = getWeapon('rev_navy')!;
    expect(reloadSeconds(w, 1)).toBeCloseTo(w.reload!);
    expect(reloadSeconds(w, 1.25)).toBeCloseTo(w.reload! / 1.25);
  });

  it('power and swing multipliers scale damage', () => {
    const w = getWeapon('sabre_cavalry')!;
    const base = playerHit({ weapon: w, level: 4, targetLevel: 4, rng: mid }).damage;
    const strong = playerHit({ weapon: w, level: 4, targetLevel: 4, power: 0.5, swingMult: 2, rng: mid }).damage;
    expect(strong).toBeGreaterThanOrEqual(base * 3 - 1);
  });
});

describe('stagger', () => {
  it('poise shrugs it off, heavy hits knock down', () => {
    expect(resolveStagger({ stagger: 0.15, poise: 0.9 }).flinch).toBe(false);
    expect(resolveStagger({ stagger: 0.3, poise: 0.2 }).flinch).toBe(true);
    expect(resolveStagger({ stagger: 0.8, poise: 0.1 }).knockdown).toBe(true);
    expect(resolveStagger({ stagger: 0.8, poise: 0.85 }).knockdown).toBe(false);
    expect(resolveStagger({ stagger: 1, poise: 0.6, mult: 2 }).knockdown).toBe(true);
  });
});
