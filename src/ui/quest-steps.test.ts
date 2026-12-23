import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { QUESTS } from '../game/data/quests';
import type { ObjectiveView } from '../game/quests/types';
import { stepsShown } from './quest-steps';

const steps = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `step ${i}`, done: false }) as ObjectiveView);

it('an offer lists its first step and none after it', () => {
  for (const state of ['available', 'locked'] as const) expect(stepsShown({ state, current: 0, objectives: steps(3) })).toBe(1);
});

it('a quest under way lists the steps done and the one in hand', () => {
  for (let i = 0; i < 3; i++) expect(stepsShown({ state: 'active', current: i, objectives: steps(3) })).toBe(i + 1);
});

it('a quest that is over lists them all', () => {
  for (const state of ['ready', 'done'] as const) expect(stepsShown({ state, current: 3, objectives: steps(3) })).toBe(3);
});

it('quest 4 does not say that Amos dies before he does', () => {
  const q = QUESTS.find((x) => x.id === 'mq04')!;
  const at = q.objectives.findIndex((o) => /shot Amos dead/.test(o.text));
  expect(at).toBe(2);
  const objectives = q.objectives.map((o) => ({ text: o.text, done: false }) as ObjectiveView);
  expect(stepsShown({ state: 'available', current: 0, objectives })).toBeLessThanOrEqual(at);
  expect(stepsShown({ state: 'active', current: 1, objectives })).toBeLessThanOrEqual(at);
});

it('the card asks this before it lists a step', () => {
  const src = readFileSync('src/ui/panels.ts', 'utf8');
  expect(src.match(/q\.objectives\s*\.slice\(0, stepsShown\(q\)\)\s*\.map/g)).toHaveLength(1);
  expect(src).not.toMatch(/objectives\s*\.map/);
});
