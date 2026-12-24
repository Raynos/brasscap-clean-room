import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { newGame } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { numberOf, TOWN_VOICES } from '../../story/small-talk';
import { AFTER, BEFORE, TALES } from './town-lines';
import { hour, streetLimit, TownTalk } from './town-talk';

const train = { s: 500, haltS: 10, length: 100, speed: 8, path: { length: 1000 } };
const first = () => 0;
afterEach(() => bus.clear());

it('has two distinct sets of forty and no long lines or repeated copy', () => {
  expect(BEFORE).toHaveLength(40);
  expect(AFTER).toHaveLength(40);
  const lines = [...BEFORE, ...AFTER, ...Object.values(TALES)];
  expect(new Set(lines).size).toBe(lines.length);
  for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(54);
});

it('keeps ten minutes of silence for a used remark across speakers, pauses, reload and the story turn', () => {
  let save = newGame();
  const talk = new TownTalk(save);
  const lines = Array.from({ length: 40 }, () => talk.say(BEFORE, first));
  expect(new Set(lines).size).toBe(40);
  save.playSeconds = 599.9;
  save = normalizeSave(JSON.parse(JSON.stringify(save)));
  const back = new TownTalk(save);
  expect(back.say(BEFORE, first)).toBeUndefined();
  expect(back.lines).toBe(BEFORE);
  save.quests.mq07 = { state: 'done', objective: 0, count: 0 };
  expect(back.lines).toBe(AFTER);
  expect(back.street(train, first)).toBe(AFTER[8]);
  save.playSeconds = 600;
  expect(back.say(BEFORE, first)).toBe(BEFORE[0]);
});

it('changes the street by the real head and tail positions across the loop seam', () => {
  const talk = new TownTalk(newGame());
  const due = { ...train, s: 970 };
  const gone = { ...train, s: 130 };
  expect(streetLimit(due)).toBeGreaterThan(streetLimit(train));
  expect(hour({ ...due, speed: 0 })).toBe('quiet');
  expect(hour({ ...train, s: 90 })).toBe('passing');
  expect(talk.street(due, first)).toBe(BEFORE[0]);
  expect(talk.street(gone, first)).toBe(BEFORE[4]);
});

it('gives each speaker the lines that are recorded in their voice, while there are any, and keeps a tale for whoever has it', () => {
  const save = newGame();
  let day = '2026-12-22';
  const talk = new TownTalk(save, () => day);
  for (const v of TOWN_VOICES) {
    const line = talk.street(train, first, v)!;
    expect(numberOf(v, line), `${v}: ${line}`).toBeTruthy();
  }
  // (somebody whose own are all used up says another's: written, and not heard)
  for (let i = 0; i < 40; i++) talk.say(BEFORE, first, 'man');
  expect(talk.say(BEFORE, first, 'man')).toBeUndefined();
  talk.record('raid');
  day = '2026-12-23';
  expect(numberOf('woman', TALES.raid)).toBeNull();
  expect(talk.street(train, first, 'woman')).not.toBe(TALES.raid);
  expect(talk.street(train, first, 'man')).toBe(TALES.raid);
});

it('retells the last deed once on another day, even if another happens before anybody speaks', () => {
  const save = newGame();
  let day = '2026-12-22';
  const t = new TownTalk(save, () => day);
  t.listen();
  t.record('signal');
  bus.emit('activity:finished', { activityId: 'act_horse_race', best: true, score: 32 });
  bus.emit('happening:ended', { id: 'hap_raid', success: false });
  expect(t.street(train, first)).toBe(BEFORE[8]);
  day = '2026-12-23';
  t.record('bounty');
  expect(t.street(train, first)).toBe(TALES.race);
  expect(t.street(train, first)).toBe(BEFORE[9]);
  day = '2026-12-24';
  expect(t.street(train, first)).toBe(TALES.bounty);
});
