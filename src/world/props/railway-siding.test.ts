import { describe, expect, it } from 'vitest';
import { spurBank } from './railway-siding';

describe('the bank under the spur at the Halt', () => {
  const wash = (): number => -2.6;
  it('is under every tie, with no hole to fall in', () => {
    for (let z = -11.5; z <= 19; z += 0.5) for (let x = -1.1; x <= 1.4; x += 0.25) expect(spurBank(wash, x, z)).toBeGreaterThan(-0.45);
  });
  it('comes down to the wash at a slope one can walk, and never lies under the land', () => {
    for (let z = -11; z <= 18; z += 0.5) for (let x = 1.45; x < 6; x += 0.1) {
      expect(spurBank(wash, x, z) - spurBank(wash, x + 0.1, z)).toBeLessThan(0.095);
      expect(spurBank(() => 0.4, x, z)).toBe(0.4);
    }
    expect(spurBank(wash, 6, 5)).toBe(-2.6);
  });
});
