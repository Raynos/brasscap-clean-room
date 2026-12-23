import { describe, expect, it } from 'vitest';
import { getActivity } from '../data/activities';
import { HAPPENINGS } from '../data/happenings';
import {
  alongRoute,
  beats,
  clampLevel,
  collectToast,
  containerReady,
  CourseRun,
  dynamitePoints,
  earnsPay,
  eligibleHappenings,
  formatClock,
  formatScore,
  formatTime,
  galleryPick,
  lootLevel,
  medalFor,
  pickSite,
  rayHitSphere,
  routeLength,
  scaledMoney,
  setProgress,
  weightedPick,
} from './logic';

const seq = (...xs: number[]) => {
  let i = 0;
  return { next: () => xs[i++ % xs.length]! };
};

describe('sets', () => {
  it('counts what is found of a set', () => {
    expect(setProgress(['a', 'b', 'c'], new Set(['b', 'x']))).toEqual({ found: 1, total: 3 });
    expect(collectToast('Brass Survey Cap', 3, 20)).toBe('Brass Survey Cap  3 / 20');
  });
});

describe('time and score', () => {
  it('formats clocks and run times', () => {
    expect(formatClock(102.2)).toBe('1:43');
    expect(formatClock(-3)).toBe('0:00');
    expect(formatTime(12.34)).toBe('12.3 s');
    expect(formatTime(62.36)).toBe('1:02.3');
    expect(formatScore({ score: 'points' }, 340.4)).toBe('340');
  });

  it('gives medals and bests the way the score runs', () => {
    const gal = getActivity('act_gallery')!;
    expect(medalFor(gal, 600)).toBe('gold');
    expect(medalFor(gal, 360)).toBe('silver');
    expect(medalFor(gal, 10)).toBe('');
    const bot = getActivity('act_bottles')!;
    expect(medalFor(bot, 5.2)).toBe('gold');
    expect(medalFor(bot, 15)).toBe('bronze');
    expect(beats(bot, 9, 10)).toBe(true);
    expect(beats(bot, 11, 10)).toBe(false);
    expect(beats(gal, 11, 10)).toBe(true);
    expect(beats(gal, 1, undefined)).toBe(true);
  });
});

describe('targets', () => {
  it('hits a sphere on the ray, not behind or beside it', () => {
    const o = { x: 0, y: 0, z: 0 };
    const d = { x: 0, y: 0, z: 1 };
    expect(rayHitSphere(o, d, { x: 0, y: 0.2, z: 10 }, 0.5)).toBeCloseTo(10 - Math.sqrt(0.25 - 0.04), 5);
    expect(rayHitSphere(o, d, { x: 0, y: 0.6, z: 10 }, 0.5)).toBe(-1);
    expect(rayHitSphere(o, d, { x: 0, y: 0, z: -10 }, 0.5)).toBe(-1);
  });

  it('scores the gallery and the powder range', () => {
    expect(galleryPick(0.01)).toBe('deacon');
    expect(galleryPick(0.3)).toBe('outlaw');
    expect(galleryPick(0.9)).toBe('duck');
    expect(dynamitePoints(1)).toBe(100);
    expect(dynamitePoints(2)).toBe(60);
    expect(dynamitePoints(4)).toBe(30);
    expect(dynamitePoints(6)).toBe(0);
  });
});

describe('courses', () => {
  it('passes gates in order only', () => {
    const c = new CourseRun([
      { x: 0, y: 0, z: 10 },
      { x: 0, y: 0, z: 20 },
    ]);
    expect(c.step(0, 0, 20)).toBe(false);
    expect(c.step(1, 0, 11)).toBe(true);
    expect(c.step(0, 20, 20)).toBe(false); // far above
    expect(c.step(0, 1, 19)).toBe(true);
    expect(c.done).toBe(true);
  });
});

describe('happenings', () => {
  it('starts only what fits the region, the level and the cooldown', () => {
    const at = (region: string, level: number, ready = new Map<string, number>()) => eligibleHappenings(HAPPENINGS, { region, level, now: 100, readyAt: ready }).map((h) => h.id);
    expect(at('brasscap', 5)).toEqual([]);
    expect(at('brasscap', 8)).toEqual(['hap_raid']);
    expect(at('brasscap', 8, new Map([['hap_raid', 200]]))).toEqual([]);
    expect(at('sorrow', 20)).toContain('hap_wyrm_sign');
    expect(at('sorrow', 10)).not.toContain('hap_wyrm_sign');
    expect(at('lazy_k', 4)).toContain('hap_stampede');
  });

  it('picks by weight', () => {
    const list = [
      { id: 'a', weight: 1 },
      { id: 'b', weight: 3 },
    ];
    expect(weightedPick(list, seq(0.1))!.id).toBe('a');
    expect(weightedPick(list, seq(0.5))!.id).toBe('b');
    expect(weightedPick([], seq(0.5))).toBeNull();
  });

  it('picks a site near the player, never on top of them', () => {
    const sites = [
      { x: 5, z: 0 },
      { x: 60, z: 0 },
      { x: 300, z: 0 },
      { x: 0, z: 70, y: 100 },
    ];
    const p = { x: 0, y: 0, z: 0 };
    expect(pickSite(sites, p, 30, 120, seq(0.99), () => 0)).toEqual({ x: 60, z: 0 });
    expect(pickSite(sites, p, 100, 120, seq(0), () => 0)).toBeNull();
    // not beside a living camp
    expect(pickSite(sites, p, 30, 120, seq(0), () => 0, 25, (x) => x === 60)).toBeNull();
  });

  it('walks a route', () => {
    const r = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
    ];
    expect(routeLength(r)).toBe(20);
    const o = { x: 0, z: 0, dx: 0, dz: 0 };
    expect(alongRoute(r, 15, o)).toEqual({ x: 10, z: 5, dx: 0, dz: 1 });
    expect(alongRoute(r, 99, o)).toMatchObject({ x: 10, z: 10 });
  });
});

describe('levels, money, refills', () => {
  it('rolls loot within the band, pays a little more with level', () => {
    expect(lootLevel('4-6', 1)).toBe(4);
    expect(lootLevel('4-6', 15)).toBe(7);
    expect(clampLevel([5, 10], 12)).toBe(10);
    expect(scaledMoney(100, 1)).toBe(100);
    expect(scaledMoney(100, 11)).toBe(220);
  });

  it('opens once unless it refills', () => {
    expect(containerReady(undefined, undefined, 10)).toBe(true);
    expect(containerReady(5, undefined, 1e6)).toBe(false);
    expect(containerReady(5, 100, 50)).toBe(false);
    expect(containerReady(5, 100, 106)).toBe(true);
  });
});

describe('earnsPay', () => {
  it('a points round with nothing hit pays nothing; a clock finish always counts', () => {
    const gallery = getActivity('act_gallery')!;
    expect(earnsPay(gallery, 0)).toBe(false);
    expect(earnsPay(gallery, 10)).toBe(true);
    expect(earnsPay(getActivity('act_bottles')!, 7.4)).toBe(true);
  });
});
