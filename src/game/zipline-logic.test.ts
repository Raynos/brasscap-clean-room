import { describe, expect, it } from 'vitest';
import { ZIP, wireGrade, wireLength, wirePoint, zipSpeed, type Wire } from './zipline-logic';

const LONG: Wire = { top: [376, 263.85, 78], bottom: [436.3, 253.5, 225.7], sag: 2.4 };
const SHORT: Wire = { top: [106.4, 260.1, 59.3], bottom: [154.5, 254.24, 82.1], sag: 1.0 };

/** Ride a wire end to end; returns seconds and the speed at the let-go. */
function ride(w: Wire): { secs: number; v: number; top: number } {
  const len = wireLength(w);
  let s = ZIP.on;
  let v: number = ZIP.push;
  let secs = 0;
  let top = 0;
  const dt = 1 / 60;
  while (s < len - ZIP.off && secs < 120) {
    v = zipSpeed(v, wireGrade(w, s / len), len - ZIP.off - s, dt);
    s += v * dt;
    secs += dt;
    top = Math.max(top, v);
  }
  return { secs, v, top };
}

describe('zipline: the wire', () => {
  it('runs from its top to its bottom with the belly below the line', () => {
    const p: [number, number, number] = [0, 0, 0];
    expect(wirePoint(LONG, 0, p)).toEqual([376, 263.85, 78]);
    wirePoint(LONG, 1, p);
    expect(p[1]).toBeCloseTo(253.5, 6);
    wirePoint(LONG, 0.5, p);
    expect(p[1]).toBeCloseTo((263.85 + 253.5) / 2 - 2.4, 6);
  });

  it('is downhill all the way when the sag is under a quarter of the drop', () => {
    for (const w of [LONG, SHORT]) for (let t = 0; t <= 1; t += 0.05) expect(wireGrade(w, t)).toBeGreaterThanOrEqual(-1e-9);
  });

  it('is about as long as the gap it spans', () => {
    expect(wireLength(LONG)).toBeGreaterThan(159);
    expect(wireLength(LONG)).toBeLessThan(162);
  });
});

describe('zipline: the ride', () => {
  it('is quick, never crawls, and comes in at landing speed', () => {
    for (const w of [LONG, SHORT]) {
      const r = ride(w);
      expect(r.secs).toBeLessThan(wireLength(w) / ZIP.min + 0.1);
      expect(r.top).toBeLessThanOrEqual(ZIP.max);
      expect(r.v).toBeLessThanOrEqual(ZIP.landing + 1.5);
      expect(r.v).toBeGreaterThanOrEqual(ZIP.min - 1e-6);
    }
  });

  it('gets properly fast on the long wire', () => {
    const r = ride(LONG);
    expect(r.top).toBeGreaterThan(13);
    expect(r.secs).toBeGreaterThan(8);
    expect(r.secs).toBeLessThan(18);
  });
});
