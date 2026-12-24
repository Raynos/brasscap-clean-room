import { describe, expect, it } from 'vitest';
import { playerBaseHp } from '../rules/leveling';
import { getItem } from './items';
import { tonicOf, wellGeared } from './kit';

describe('the test kit', () => {
  it('has a bottle that is worth drinking at its level (it was the 50 kind up to 20)', () => {
    expect([1, 5, 6, 10, 11, 16, 20].map(tonicOf)).toEqual(['tonic_small', 'tonic_small', 'tonic', 'tonic', 'tonic_strong', 'tonic_strong', 'tonic_strong']);
    for (let level = 1; level <= 20; level++) {
      const heals = getItem(tonicOf(level))!.heal!;
      expect(heals, `L${level}`).toBeGreaterThan(playerBaseHp(level) * 0.25);
      expect(wellGeared(level).level).toBe(level);
    }
  });
});
