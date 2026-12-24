import { expect, it } from 'vitest';
import { ROSTER } from '../../story/roster';
import { clothes } from '../../story/passengers';
import { homeTalk } from '../../story/small-talk';
import { PARTS } from '../data/town-people';
import { Home, WALK_HOME } from './townlife';

it('at home, whoever walks the street is one of those the train brought who has no place of their own', () => {
  expect(new Set(WALK_HOME).size).toBe(WALK_HOME.length);
  for (const name of WALK_HOME) {
    expect(PARTS.some((p) => p.who === name), name).toBe(false);
    expect(ROSTER.find((r) => r.name === name)?.dead, name).toBeFalsy();
    expect(homeTalk(name), name).toBeTruthy();
  }
  // (forty-eight, with Sam and Wen, who have places of their own)
  expect(WALK_HOME.length + PARTS.filter((p) => p.who).length + 1).toBe(48);
});

it('has clothes for each of them', () => {
  for (const name of [...WALK_HOME, ...PARTS.flatMap((p) => p.who ?? [])]) expect(clothes(ROSTER.find((r) => r.name === name)!).shirt, name).toBeDefined();
});

it('sends the ones not heard yet out again, and nobody twice at once', () => {
  const home = new Home(WALK_HOME);
  const out = Array.from({ length: 12 }, () => home.next(undefined, false)!);
  const heard = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const k = i % 12;
    // (one in five walks past the drifter)
    const met = i % 5 === 0;
    if (met) heard.add(out[k]!);
    out[k] = home.next(out[k], met)!;
    expect(new Set(out).size).toBe(12);
  }
  expect(heard.size).toBe(WALK_HOME.length);
});
