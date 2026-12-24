import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { part } from './voiced-parts';

const all = JSON.parse(readFileSync('src/story/voiced.json', 'utf8')) as Record<string, unknown>;

it('leaves no recording out of the two parts, and none in both', () => {
  const [first, rest] = [part(all, false), part(all, true)];
  expect({ ...first, ...rest }).toEqual(all);
  expect(Object.keys(first).length + Object.keys(rest).length).toBe(Object.keys(all).length);
});

it('has every line of the ride in the first part: whatever the opening says before the bank', () => {
  const first = part(all, false);
  const said = [...readFileSync('src/story/opening.ts', 'utf8').matchAll(/'(\d+\.\d+)'/g)].map((m) => m[1]!.replace('.', '_'));
  expect(said.length).toBeGreaterThan(2);
  for (const id of said) if (id in all || `${id}-0` in all) expect(id in first || `${id}-0` in first, id).toBe(true);
});
