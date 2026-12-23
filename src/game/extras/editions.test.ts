import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { getQuest } from '../data/quests';
import { newGame } from '../rules/player-state';
import { BUGLE, cutUrl, due, issues } from './editions';

it('keeps the paper behind the story, including the two ends of the opening and finale', () => {
  const save = newGame();
  save.quests = {};
  BUGLE.forEach((e,i) => {
    expect(due(save,e)).toBe(false);
    const q = getQuest(e.after)!;
    if (e.next) expect(getQuest(e.next)).toBeTruthy();
    expect(e.headline.length).toBeLessThan(40);
    const png = readFileSync('public' + cutUrl(e));
    expect(png.length).toBeLessThan(25000);
    expect(png[24]).toBe(1);
    save.quests[e.after] = { state: e.step ? 'active' : 'done', count: 0, objective: e.step ?? q.objectives.length };
    expect(due(save,e)).toBe(true);
    expect(issues(save)).not.toContain(i);
    if (e.cut !== 'queen') save.flags['bugle:printed'] = i;
  });
  expect(issues(save)).toEqual([8,7,6,5,4,3,2,1,0]);
});
