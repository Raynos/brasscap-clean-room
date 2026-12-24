import { expect, it } from 'vitest';
import { ways } from './ways';

it('has each way of laying one layer over another once, and those that were first seen in play among them', () => {
  const all = ways();
  expect(new Set(all.map((w) => JSON.stringify(w))).size).toBe(all.length);
  const has = (w: Partial<(typeof all)[number]>) => all.some((o) => Object.entries(w).every(([k, v]) => o[k as keyof typeof o] === v));
  // (a hint that fades as it slides; a sheet coming in, in tiles; the rider in their frame; a mark with a shadow)
  expect(has({ moving: 'alone', faint: true, cut: '', multiply: false })).toBe(true);
  expect(has({ moving: 'framed', faint: true, cut: 'over', tall: true })).toBe(true);
  expect(has({ moving: '', faint: false, cut: 'even', multiply: true, tall: false })).toBe(true);
  expect(has({ moving: '', faint: false, shadow: true })).toBe(true);
  expect(has({ moving: '', between: true, faint: false, cut: 'over', multiply: false, tall: true })).toBe(true);
});
