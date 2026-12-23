import { describe, expect, it } from 'vitest';
import { swingTime } from './humanAnim';

describe('a blow timed to land', () => {
  it('is at the contact pose when it lands, never runs backwards, and strikes at its own pace', () => {
    const hit = 0.17;
    for (const land of [0.1, 0.45, 1, 1.4]) {
      expect(swingTime(land, land, hit)).toBeCloseTo(hit, 6);
      let last = 0;
      for (let t = 0; t < land + 0.3; t += 1 / 60) {
        const c = swingTime(t, land, hit);
        expect(c).toBeGreaterThanOrEqual(last - 1e-9);
        // (however long the wait, the last of it is never a jump)
        if (land > hit) expect(c - last).toBeLessThan(1 / 60 + 0.012);
        last = c;
      }
    }
    // held back while it waits, and across in the last twentieth of a second
    expect(swingTime(0.9, 1, hit)).toBeLessThan(hit * 0.7);
  });
});
