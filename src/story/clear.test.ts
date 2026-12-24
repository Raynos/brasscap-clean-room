import { expect, it } from 'vitest';
import { below } from './clear';

const words = { left: 20, right: 380, top: 132, bottom: 184 };

it('leaves words alone that no card touches', () => {
  expect(below(words, [], 8)).toBe(0);
  expect(below(words, [{ left: 23, right: 283, top: 44, bottom: 120 }], 8)).toBe(0);
  expect(below(words, [{ left: 390, right: 402, top: 100, bottom: 200 }], 8)).toBe(0); // (beside them)
  expect(below(words, [{ left: 23, right: 283, top: 200, bottom: 240 }], 8)).toBe(0); // (under them)
  expect(below(words, [{ left: 0, right: 0, top: 0, bottom: 0 }], 8)).toBe(0); // (not on the page)
});

it('puts a spoken line under an objective of two lines', () => {
  // (the first card on the roof, on a phone 402 wide: its foot was at 136, and the line began at 132)
  expect(below(words, [{ left: 23, right: 283, top: 44, bottom: 136 }], 8)).toBe(12);
});

it('is clear of the second card too, once the first has pushed it down', () => {
  expect(below(words, [{ left: 23, right: 283, top: 190, bottom: 230 }, { left: 23, right: 283, top: 44, bottom: 150 }], 8)).toBe(106);
});
