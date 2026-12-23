import { expect, it } from 'vitest';
import { CEILING, ceilingCurve } from './mixer';
import { CUES, cutFrames } from './score';
import { MADE_STATES, MUSIC_STATES } from './types';
import { isApplePhone, silentWav } from './wake';

it('cuts any stretch out of a loop by counting frames, round its end too', () => {
  const file = new Uint8Array(5 * 4).map((_, i) => Math.floor(i / 4));
  const ids = (from: number, n: number) => [...cutFrames(file, 4, 5, from, n)].filter((_, i) => i % 4 === 0);
  expect(ids(1, 3)).toEqual([1, 2, 3]);
  expect(ids(3, 5)).toEqual([3, 4, 0, 1, 2]);
  expect(ids(-2, 4)).toEqual([3, 4, 0, 1]);
  expect(ids(4, 12)).toEqual([4, 0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0]);
});

it('has something for every occasion, and keeps the duel and the wins in code', () => {
  for (const s of MUSIC_STATES) expect(MADE_STATES).toContain(CUES[s].made);
  expect(CUES.duel.track).toBeNull();
  expect(CUES.victory.track).toBeNull();
});

it('never lets a sample over the ceiling', () => {
  const c = ceilingCurve();
  expect(Math.max(...c)).toBeLessThanOrEqual(CEILING + 1e-6);
  expect(Math.min(...c)).toBeGreaterThanOrEqual(-CEILING - 1e-6);
  // and touches nothing quiet
  const mid = Math.round((0.3 / 4 + 1) * 0.5 * (c.length - 1));
  expect(c[mid]).toBeCloseTo(0.3, 2);
  for (let i = 1; i < c.length; i++) expect(c[i]!).toBeGreaterThanOrEqual(c[i - 1]!);
});

it('knows an iPhone, and an iPad that says it is a Mac', () => {
  expect(isApplePhone({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_1 like Mac OS X)' })).toBe(true);
  expect(isApplePhone({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
  expect(isApplePhone({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
  expect(silentWav()).toMatch(/^data:audio\/wav;base64,UklGR/);
});
