import { describe, expect, it } from 'vitest';
import { CAMP_YARDS, campWays, onWay } from './roads';

describe('the ways trodden in the canyon camps', () => {
  for (const [name, yard] of Object.entries(CAMP_YARDS)) {
    const ways = campWays(yard);
    it(`${name}: one to the gate and one to each tent, all from the fire's ring`, () => {
      expect(ways).toHaveLength(1 + yard.tents.length);
      ways.forEach((w, i) => {
        const [fx, fz] = onWay(yard, w, w.length);
        expect(Math.hypot(fx - yard.x, fz - yard.z)).toBeLessThan(1.6);
        const [ox, oz] = onWay(yard, w, 0);
        const aim = i === 0 ? [yard.x + Math.cos(yard.gate) * (yard.r + 3.5), yard.z + Math.sin(yard.gate) * (yard.r + 3.5)] : yard.tents[i - 1]!;
        expect(Math.hypot(ox - aim[0]!, oz - aim[1]!)).toBeLessThan(2);
      });
    });
    it(`${name}: no way to a tent runs through another tent`, () => {
      ways.forEach((w, i) => {
        for (let t = 0; t <= w.length; t += 0.25) {
          const [x, z] = onWay(yard, w, t);
          yard.tents.forEach(([tx, tz], j) => {
            if (j !== i - 1) expect(Math.hypot(x - tx, z - tz)).toBeGreaterThan(1.6);
          });
        }
      });
    });
  }
});
