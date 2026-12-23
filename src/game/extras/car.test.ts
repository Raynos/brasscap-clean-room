import { expect, it } from 'vitest';
import { PlayerState } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { railwayCarStage, CAR_STAGES, buyCarStage } from './car';

it('charges for all five stages in order, exactly once, even across reloads', () => {
  let st = new PlayerState();
  st.save.money = CAR_STAGES.reduce((sum, s) => sum + s.price, 0);
  expect(buyCarStage(st, 0)).toBe(false);
  st.setFlag('train_owned', 1);
  for (const [i, stage] of CAR_STAGES.entries()) {
    const before = st.money;
    expect(buyCarStage(st, i + 1)).toBe(false);
    expect(buyCarStage(st, i)).toBe(true);
    st = new PlayerState(normalizeSave(JSON.parse(JSON.stringify(st.save))));
    expect(railwayCarStage(st.save)).toBe(i);
    expect(buyCarStage(st, i)).toBe(false);
    expect(st.money).toBe(before - stage.price);
  }
  expect(st.money).toBe(0);
  st.setFlag('rail:car', 0);
  expect(buyCarStage(st, 1)).toBe(false);
  expect(railwayCarStage(st.save)).toBe(0);
});

it('distinguishes the paid salvage stage from an absent or malformed car', () => {
  expect(railwayCarStage({ flags: {} })).toBe(-1);
  for (const bad of ['0', 3.5, -1, 5]) expect(railwayCarStage({ flags: { 'rail:car': bad } })).toBe(-1);
  for (let stage = 0; stage <= 4; stage++) expect(railwayCarStage({ flags: { 'rail:car': stage } })).toBe(stage);
});
