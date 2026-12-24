import { expect, it } from 'vitest';
import { ROSTER } from '../../story/roster';
import { homeTalk } from '../../story/small-talk';
import { PARTS } from '../data/town-people';
import { WALK_HOME } from './townlife';

it('at home, whoever walks the street is one of those the train brought who has no place of their own', () => {
  expect(new Set(WALK_HOME).size).toBe(WALK_HOME.length);
  for (const name of WALK_HOME) {
    expect(PARTS.some((p) => p.who === name), name).toBe(false);
    expect(ROSTER.find((r) => r.name === name)?.dead, name).toBeFalsy();
    expect(homeTalk(name), name).toBeTruthy();
  }
  // (all forty-eight, and Sam has a place of his own)
  expect(WALK_HOME.length + PARTS.filter((p) => p.who).length).toBe(48);
});
