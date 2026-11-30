import { describe, expect, it } from 'vitest';
import { LADDERS } from '../world/houses';
import { CLIMB, slideSpeed } from './ladders-logic';

describe('ladders', () => {
  it('every ladder goes up, and its ends are where it ends', () => {
    const ids = new Set<string>();
    for (const l of LADDERS) {
      expect(ids.has(l.id)).toBe(false);
      ids.add(l.id);
      expect(l.y1 - l.y0).toBeGreaterThan(3);
      expect(l.bottom[1]).toBeCloseTo(l.y0, 5);
      expect(l.top[1]).toBeCloseTo(l.y1, 5);
      // a step, not a leap, on and off
      expect(Math.hypot(l.bottom[0] - l.x, l.bottom[2] - l.z)).toBeLessThan(1.8);
      expect(Math.hypot(l.top[0] - l.x, l.top[2] - l.z)).toBeLessThan(2.6);
    }
  });

  it('one ladder ends where the next begins: rim to the lowest deck', () => {
    for (let i = 0; i + 1 < LADDERS.length; i++) expect(LADDERS[i + 1]!.y1).toBeCloseTo(LADDERS[i]!.y0, 5);
  });

  it('a slide builds fast and pulls up before the bottom', () => {
    let v = 0;
    let y = 12;
    let t = 0;
    let top = 0;
    while (y > 0.02 && t < 10) {
      v = slideSpeed(v, y, 1 / 60);
      top = Math.max(top, v);
      y -= v / 60;
      t += 1 / 60;
    }
    expect(top).toBeCloseTo(CLIMB.slide, 1);
    expect(t).toBeLessThan(2);
    expect(v).toBeLessThan(4);
  });
});
