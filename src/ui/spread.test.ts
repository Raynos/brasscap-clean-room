import { describe, expect, it } from 'vitest';
import { LABEL_GAP, TALLY_GAP, clampLabel, countUp, placeNumber, stackPlates, type Rect, type Tally } from './spread-logic';

const meets = (a: Rect, b: Rect): boolean => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

describe('labels in a fight kept apart', () => {
  it('puts a number at its own point when that is clear', () => {
    expect(placeNumber(400, 300, 30, 20, [], 800, 600)).toEqual({ x: 400, y: 300 });
  });

  it('fans numbers that land at one point out so none lies over another', () => {
    const live: Rect[] = [];
    for (let i = 0; i < 5; i++) {
      const at = placeNumber(400, 300, 30, 20, live, 800, 600);
      const r = { ...at, w: 30, h: 20 };
      for (const o of live) expect(meets(r, o)).toBe(false);
      live.push(r);
    }
  });

  it('keeps a number whole on the screen', () => {
    const at = placeNumber(4, 300, 60, 20, [], 800, 600);
    expect(at.x - 30).toBeGreaterThanOrEqual(6);
    expect(clampLabel(-20, 60, 800)).toBe(36);
    expect(clampLabel(790, 60, 800)).toBe(764);
    expect(clampLabel(400, 60, 800)).toBe(400);
  });

  it('lifts the farther plate above the nearer one it would cover, and leaves apart ones alone', () => {
    const near = { x: 400, y: 300, w: 100, h: 20 };
    const far = { x: 420, y: 305, w: 100, h: 20 };
    const aside = { x: 700, y: 300, w: 100, h: 20 };
    const lift = stackPlates([near, far, aside]);
    expect(lift[0]).toBe(0);
    expect(lift[2]).toBe(0);
    // the far plate's foot is now above the near plate's top
    expect(far.y - lift[1]!).toBeLessThanOrEqual(near.y - near.h - LABEL_GAP + 0.001);
  });

  it('counts a stream up in one number a foe, and starts again on one it had left', () => {
    const he = {};
    const she = {};
    const n: { live: boolean; t: number; tally?: Tally } = { live: true, t: 0.1, tally: { of: he, sum: 26, gold: false } };
    const plain: { live: boolean; t: number; tally?: Tally } = { live: true, t: 0 };
    expect(countUp([plain, n], he, 25, false)).toBe(n);
    expect(n.tally).toEqual({ of: he, sum: 51, gold: false });
    // gold once a critical is in it, and it stays gold
    countUp([n], he, 47, true);
    countUp([n], he, 26, false);
    expect(n.tally).toEqual({ of: he, sum: 124, gold: true });
    // another foe, one left too long and one gone from the glass each want a number of their own
    expect(countUp([plain, n], she, 25, false)).toBeNull();
    n.t = TALLY_GAP;
    expect(countUp([n], he, 25, false)).toBeNull();
    Object.assign(n, { t: 0, live: false });
    expect(countUp([n], he, 25, false)).toBeNull();
    expect(n.tally!.sum).toBe(124);
  });
});
