import { expect, it } from 'vitest';
import { CEILING, ceilingCurve } from './mixer';
import { CUES, cutFrames, handOver } from './score';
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

it('hands over on a beat, begins a fight at its beginning and goes on with a walk where it was left', () => {
  const walk = { t0: 10, beat: 0, bpm: 90 };
  const fight = { beat: 0, bpm: 132 };
  // (a beat of the walk is 0.667 s: the next one that leaves time to decode)
  expect(handOver(20, walk, fight, undefined, true).t0).toBeCloseTo(10 + 16 * (60 / 90), 5);
  expect(handOver(20, walk, fight, 33, true).t0).toBeCloseTo(10 + 16 * (60 / 90), 5);
  expect(handOver(20, null, fight, undefined, true).t0).toBeCloseTo(20.35, 5);
  // back to the walk, on a beat of the fight, 33.4 s into its loop: its 50th beat
  const { at, t0 } = handOver(60, { t0: 20, beat: 0, bpm: 132 }, walk, 33.4, false);
  expect(at - t0).toBeCloseTo(50 * (60 / 90), 5);
  expect(at).toBeGreaterThanOrEqual(60.35 - 1e-6);
  expect(at).toBeLessThan(60.35 + 60 / 132);
  expect((((at - 20) / (60 / 132)) % 1 + 1.5) % 1 - 0.5).toBeCloseTo(0, 5);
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
