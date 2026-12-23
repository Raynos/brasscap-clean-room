import { expect, it } from 'vitest';
import { POIS } from '../../world/pois';
import { SPAWNS } from '../data/spawns';
import { newGame } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { downGuard } from './clearance';
import { guardFlag, openFlag, railMask, RAIL_SITES } from './rail-sites';

const reload = (save: ReturnType<typeof newGame>) => normalizeSave(JSON.parse(JSON.stringify(save)));

it.each(RAIL_SITES)('restores $poi once, only after every assigned guard, across saves', site => {
  let save = newGame();
  const guards = SPAWNS.filter(s => s.camp === site.camp).reverse();
  expect(guards.length).toBeGreaterThan(1);
  expect(POIS.some(p => p.id === site.poi)).toBe(true);
  expect(downGuard(save.flags, '')).toBeUndefined();
  for (const [i, guard] of guards.entries()) {
    const last = i === guards.length - 1;
    expect(downGuard(save.flags, guard.id)).toEqual({ site, opened: last });
    save = reload(save);
    expect(downGuard(save.flags, guard.id)).toBeUndefined();
    expect(!!save.flags[openFlag(site)]).toBe(last);
    expect(railMask(save.flags)).toBe(last ? 1 << RAIL_SITES.indexOf(site) : 0);
  }
});

it('keeps fresh saves cold and unrelated camps available', () => {
  const save = newGame();
  expect(railMask(save.flags)).toBe(0);
  expect(downGuard(save.flags, 'sorrow.bend_riders.0')).toBeUndefined();
  expect(save.flags[guardFlag('sorrow.bend_riders.0')]).toBeUndefined();
});
