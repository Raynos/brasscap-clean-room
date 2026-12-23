import { describe, expect, it } from 'vitest';
import { getNpc } from '../game/data/npcs';
import { QUESTS } from '../game/data/quests';
import { COAT_NAME, cleanName, ROSTER, rollOrder } from './roster';
import SECS from './secs.json';
import { lineSecs, SCRIPT, VOICES } from './script';

describe('the book', () => {
  it('holds sixty names: forty-nine alive, eleven of the section crew', () => {
    expect(ROSTER.length).toBe(60);
    expect(ROSTER.filter((r) => !r.dead).length).toBe(49);
    expect(ROSTER.filter((r) => r.coach).length).toBe(9);
    expect(ROSTER.filter((r) => r.aloud).length).toBe(10);
    expect(new Set(ROSTER.map((r) => r.name)).size).toBe(60);
    expect(new Set(ROSTER.map((r) => r.lamp)).size).toBe(60);
    expect(new Set(ROSTER.map((r) => r.line)).size).toBe(60);
    const sam = ROSTER.find((r) => r.name === 'Samuel Reddick')!;
    expect([sam.lamp, sam.owed]).toEqual([212, 40]);
    expect(rollOrder().length).toBe(60);
    expect(rollOrder().at(-1)).toBe(sam);
  });

  it('never leaves the drifter without a name', () => {
    expect(cleanName('   ')).toBe(COAT_NAME);
    expect(cleanName('Bartholomew Longfellow')).toBe('Bartholomew');
    expect(cleanName('<b>Ann</b>').length).toBeLessThanOrEqual(12);
    expect(COAT_NAME.length).toBeLessThanOrEqual(12);
  });
});

describe('the spoken script', () => {
  it('numbers every line once, in order, with a speaker, a mood and a length', () => {
    const ids = SCRIPT.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort((a, b) => Number(a) - Number(b))).toEqual(ids);
    for (const l of SCRIPT) {
      expect(l.who === 'player' || l.who in VOICES || !!getNpc(l.who), `${l.id} ${l.who}`).toBe(true);
      expect(l.mood.length, l.id).toBeGreaterThanOrEqual(3);
      expect(l.id in SECS, `${l.id} is timed: run python3 tools/story/clock.py`).toBe(true);
      expect(lineSecs(l.id), `${l.id} drags`).toBeLessThanOrEqual(8);
    }
  });

  it('never says what the drifter is', () => {
    const said = [...SCRIPT.map((l) => l.text), ...QUESTS.flatMap((q) => [...q.offer, ...q.progress, ...q.complete].map((l) => l.text))];
    for (const t of said) expect(t, t).not.toMatch(/\bmy son\b|\bmister\b|\bma'am\b|\bA man who misses\b/i);
  });

  it('is what quests 1 to 5 say: every line they speak is in the script', () => {
    const ids = new Set(SCRIPT.map((l) => l.id));
    for (const q of QUESTS.filter((x) => ['mq02', 'mq03', 'mq04', 'mq05'].includes(x.id))) {
      for (const l of [...q.offer, ...q.progress, ...q.complete]) expect(l.id && ids.has(l.id), `${q.id}: ${l.text}`).toBeTruthy();
    }
  });
});
