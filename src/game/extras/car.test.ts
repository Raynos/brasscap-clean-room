import { expect, it } from 'vitest';
import { railwayCarStage } from './car';

it('distinguishes the paid salvage stage from an absent or malformed car', () => {
  expect(railwayCarStage({ flags: {} })).toBe(-1);
  for (const bad of ['0', 3.5, -1, 5]) expect(railwayCarStage({ flags: { 'rail:car': bad } })).toBe(-1);
  for (let stage = 0; stage <= 4; stage++) expect(railwayCarStage({ flags: { 'rail:car': stage } })).toBe(stage);
});
