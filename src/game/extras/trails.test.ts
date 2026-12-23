import { expect, it } from 'vitest';
import { newGame } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { TownTalk } from './town-talk';
import { chooseGrey, coachAtHalt, flash, GREY, homecoming, MIRRORS, nextRumour } from './trails';

for (const first of ['north', 'south'] as const) it('starts in town, with the ' + first + ' player first', () => {
  const s = newGame();
  expect(nextRumour(s)).toBeUndefined();
  expect(flash(s, first)).toBe(false);
  expect(chooseGrey(s, 'free')).toBe(false);
  s.quests.mq01 = { state: 'done', objective: 4, count: 0 };
  const t = new TownTalk(s);
  expect(t.street({ s: 1, haltS: 2, speed: 5, length: 100, path: { length: 1000 } }, () => 0)).toContain('Longrope');
  expect(flash(s, first)).toBe(true);
  expect(flash(s, first)).toBe(false);
  const saved = normalizeSave(JSON.parse(JSON.stringify(s)));
  const talk = new TownTalk(saved);
  expect(talk.rumour()).toContain('Lazy K');
  expect(talk.rumour()).toBeUndefined();
  expect(flash(saved, first === 'south' ? 'north' : 'south')).toBe(true);
  expect(saved.flags[MIRRORS]).toBe('both');
  expect(flash(saved, first)).toBe(false);
});

for (const choice of ['tame', 'free'] as const) it('remembers ' + choice + ' at the return of the train', () => {
  const s = newGame();
  s.flags[GREY] = 'heard';
  expect(chooseGrey(s, choice)).toBe(true);
  expect(chooseGrey(s, 'tame')).toBe(false);
  const saved = normalizeSave(JSON.parse(JSON.stringify(s)));
  expect(saved.flags[GREY]).toBe(choice);
  saved.quests.mq13 = { state: 'active', objective: 4, count: 0 };
  expect(homecoming(saved)).toBe(false);
  saved.quests.mq13.objective++;
  expect(homecoming(saved)).toBe(true);
  expect(coachAtHalt(15, 985, 1000, 30)).toBe(0);
  expect(coachAtHalt(990, 8, 1000, 30)).toBe(-48);
});
