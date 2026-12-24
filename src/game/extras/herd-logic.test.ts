import { describe, expect, it } from 'vitest';
import { herdGone, herdStep, overRim, WALKS, type HerdEnd } from './herd-logic';

const o = { turn: 0, gait: 0 };
const run = (h: HerdEnd, s: number) => {
  for (let i = 0; i < s * 60; i++) herdStep(h, 1 / 60, o);
};

describe('a herd when the stampede is over', () => {
  it('turned, it wheels about, walks back a way and stands, and is there as long as somebody is', () => {
    const h: HerdEnd = { d: 80, long: 120, speed: 12, won: true, t: 0 };
    run(h, 1);
    expect(o.turn).toBeGreaterThan(0.4);
    expect(h.d).toBeGreaterThan(80);
    run(h, WALKS + 2);
    expect(o).toEqual({ turn: 1, gait: 0 });
    expect(h.d).toBeLessThan(65);
    const at = h.d;
    run(h, 60);
    expect(h.d).toBe(at);
    expect(herdGone(h, 20)).toBe(false);
    expect(herdGone(h, 90)).toBe(true);
  });

  it('not turned, it runs on over the edge and falls, and is then put away', () => {
    const h: HerdEnd = { d: 119.5, long: 120, speed: 12, won: false, t: 0 };
    run(h, 2);
    expect(h.d).toBeGreaterThan(140);
    expect(herdGone(h, 5)).toBe(false);
    run(h, 2.1);
    expect(herdGone(h, 5)).toBe(true);
    expect(overRim(-1, 12, 250, 251)).toBe(251);
    expect(overRim(12, 12, 250, 200)).toBeCloseTo(243, 5);
    expect(overRim(60, 12, 250, 200)).toBe(200);
  });
});
