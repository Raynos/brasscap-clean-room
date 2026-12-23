import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { getWeapon, WEAPONS } from '../data/weapons';
import { PlayerState } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { buyFit, fittedGun, fittings, FITS } from './fittings';

afterEach(() => bus.clear());

it('a fit is paid once, bound to the gun, and follows it between slots on reload', () => {
  const st = new PlayerState();
  const id = 'rev_navy';
  st.save.equipped.ranged2 = id;
  const base = getWeapon(id)!;
  st.save.money = 380;
  expect(buyFit(st, 'lever_brass', 1)).toBe(false);
  expect(buyFit(st, id, 3)).toBe(false);
  for (const fit of FITS) {
    expect(buyFit(st, id, fit.bit)).toBe(true);
    expect(buyFit(st, id, fit.bit)).toBe(false);
    expect(st.weapon('ranged2')![fit.stat]).toBeCloseTo(base[fit.stat]! * fit.scale);
  }
  expect(st.money).toBe(0);
  const restored = new PlayerState(normalizeSave(JSON.parse(JSON.stringify(st.save))));
  restored.save.equipped.ranged = id;
  expect(fittings(restored.weapon('ranged'))).toBe(7);
  expect(restored.weapon('ranged')).toBe(st.weapon('ranged2'));
  expect(fittings(base)).toBe(0);
});

it('keeps old saves, poor purses and the catalogue intact for every gun', () => {
  const st = new PlayerState();
  for (const w of WEAPONS.filter(w => w.slot === 'ranged')) {
    st.save.equipped.ranged = w.id;
    expect(buyFit(st, w.id, 1)).toBe(false);
    expect(st.weapon('ranged')).toBe(w);
    const fitted = fittedGun(w, { flags: { ['rail:fits:' + w.id]: 7 } })!;
    for (const fit of FITS) expect(fitted[fit.stat]!).toBeLessThan(w[fit.stat]!);
    expect(fitted.damage).toBe(w.damage);
  }
});
