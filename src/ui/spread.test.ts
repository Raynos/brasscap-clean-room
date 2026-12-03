import { describe, expect, it } from 'vitest';
import { LABEL_GAP, clampLabel, placeNumber, stackPlates, type Rect } from './spread-logic';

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
});
