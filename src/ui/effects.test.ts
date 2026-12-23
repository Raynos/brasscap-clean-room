import { expect, it } from 'vitest';
import { riderEffects, foeEffects } from './effects';

it('shows the sign and remaining whole seconds of a live effect', () => {
  expect(riderEffects([])).toBe('');
  expect(riderEffects([{ source: 'coffee', stat: 'moveSpeed', remaining: 0.03, amount: 0.2 }])).toBe('Speed ↑ 1s');
});
it('does not leave a stale effect on a new target', () => {
  const m = { dead: false, time: 3, tiedUntil: 3, openT: 1, staggered: true, bleeding: true, sundered: false, invulnerable: false };
  expect(foeEffects(m)).toBe('Exposed · Bleeding');
  expect(foeEffects({ ...m, dead: true })).toBe('');
  expect(foeEffects(null)).toBe('');
});

it('shows flat armour and fractional effects in their own units on a desk', () => {
  expect(riderEffects([
    { source: 'oil', stat: 'armor', amount: 25, remaining: 11.3 },
    { source: 'slow', stat: 'moveSpeed', amount: -.12, remaining: 3 },
    { source: 'expired', stat: 'power', amount: .12, remaining: 0 },
  ], true)).toBe('Armour +25 12s · Speed −12% 3s');
});
