import { expect, it } from 'vitest';
import { bakeThreads } from '../../tools/bake/threads';

it('shares the machine by default and accepts an explicit worker count', () => {
  expect(bakeThreads('', 1)).toBe(1);
  expect(bakeThreads('', 15)).toBe(7);
  expect(bakeThreads('', 32)).toBe(16);
  expect(bakeThreads('1', 24)).toBe(1);
  expect(bakeThreads('2', 24)).toBe(2);
  for (const bad of ['0', '-2', '1.5', 'two', 'Infinity']) expect(() => bakeThreads(bad, 24)).toThrow('BAKE_THREADS');
});
