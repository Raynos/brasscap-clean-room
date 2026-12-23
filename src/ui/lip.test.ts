import { describe, expect, it } from 'vitest';
import { LIP, lipOf, lipText } from './lip-logic';

const at = (x: number, y: number, z: number) => ({ x, y, z });

describe('the mark for a foe under the ledge', () => {
  /** Flat at 10, and at 4 m along x a drop to 6. */
  const cliff = (x: number) => (x < 4 ? 10 : 6);
  it('stands at the lip, on the way to him', () => {
    const p = lipOf(cliff, at(0, 10, 0), at(5, 6, 0), at(0, 0, 0))!;
    expect(p.x).toBeGreaterThan(4 - LIP.step - 1e-9);
    expect(p.x).toBeLessThan(4);
    expect(p.y).toBe(10);
  });
  it('follows ground that only slopes, and stops at a hole nothing is found in', () => {
    const p = lipOf((x) => (x < 3 ? 10 + x * 0.2 : -Infinity), at(0, 10, 0), at(5, 6, 0), at(0, 0, 0))!;
    expect(p.y).toBeCloseTo(10 + p.x * 0.2);
    expect(p.x).toBeLessThan(3);
  });
  it('is none for somebody on his own level, behind a boulder', () => {
    expect(lipOf(cliff, at(0, 10, 0), at(3, 9, 0), at(0, 0, 0))).toBeNull();
    expect(lipOf(cliff, at(0, 6, 0), at(3, 10, 0), at(0, 0, 0))).toBeNull();
  });
  it('is at his own boots with the drop right before them', () => {
    expect(lipOf(() => 0, at(1, 10, 2), at(1, 6, 5), at(0, 0, 0))).toEqual(at(1, 10, 2));
  });
  it('says how far down', () => {
    expect(lipText(at(0, 10, 0), at(0, 6.1, 0))).toBe('4 m down');
  });
});
