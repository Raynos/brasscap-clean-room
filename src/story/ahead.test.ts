import { describe, expect, it } from 'vitest';
import { QUESTS } from '../game/data/quests';
import { linesAhead, TalkAhead } from './ahead';
import { SCENES } from './scenes';
import { SCRIPT } from './script';
import { VOICED } from './voices';

const steps = QUESTS.flatMap((q) => q.objectives.map((_, i) => `${q.id}.${i}`));

describe('lines fetched ahead', () => {
  it('has every recorded line that is said over play at hand before its step can call for it', () => {
    const talked = new Set(QUESTS.flatMap((q) => [...q.offer, ...q.progress, ...q.complete].flatMap((l) => (l.id ? [l.id] : []))));
    const staged = new Set(SCENES.flatMap((s) => (s.lines ?? []).map((l) => l.id)));
    // (the first shout of the raid is fetched by extras/happenings.ts, when one may begin)
    const ahead = new Set(['14.01', ...linesAhead('shout:14.01'), ...steps.flatMap(linesAhead)]);
    const late = SCRIPT.filter((l) => VOICED[l.id.replace('.', '_')] ?? VOICED[`${l.id.replace('.', '_')}-0`])
      .map((l) => l.id)
      .filter((id) => !talked.has(id) && !staged.has(id) && !ahead.has(id));
    expect(late, 'name these in ahead.ts').toEqual([]);
  });

  it('names only steps and lines that are there', () => {
    const ids = new Set(SCRIPT.map((l) => l.id));
    for (const s of steps) for (const id of linesAhead(s)) expect(ids.has(id), `${s}: ${id}`).toBe(true);
    expect(linesAhead('mq02.4')).toEqual(expect.arrayContaining(['2.22', '2.24', '2.28']));
    expect(linesAhead('mq05.4')).toEqual(['5.21', '5.22', '5.23']);
    expect(linesAhead('mq09.3')).toEqual(['9.11', '9.12', '9.15']);
    expect(linesAhead('mq12.7')).toEqual(expect.arrayContaining(['12.34', '12.35', '12.36']));
  });

  it('never asks for more than is kept: a minute of speech', () => {
    for (const s of steps) {
      const secs = linesAhead(s).reduce((n, id) => n + (VOICED[id.replace('.', '_')]?.secs ?? VOICED[`${id.replace('.', '_')}-0`]?.secs ?? 0), 0);
      expect(secs, s).toBeLessThan(45);
    }
  });
});

describe('a talk fetched ahead', () => {
  const town = () => {
    const asked: string[][] = [];
    const ada = { dist: 60, lines: ['3.01', '3.02', '3.03'] }, mags = { dist: 60, lines: ['4.04'] }, idle = { dist: 60, lines: [] as string[] };
    const t = new TalkAhead<typeof ada>((p) => p.lines, (ids) => void asked.push([...ids]));
    return { asked, ada, mags, idle, step: (rev = 1) => t.step([idle, mags, ada], rev) };
  };

  it('has the first lines of the nearest person with something to say from 25 m, and all of theirs from 14 m', () => {
    const w = town();
    w.step();
    expect(w.asked).toEqual([]);
    [w.ada.dist, w.mags.dist, w.idle.dist] = [24, 24.5, 3];
    w.step();
    w.step();
    expect(w.asked).toEqual([['3.01', '3.02']]);
    w.ada.dist = 13;
    w.step();
    w.step();
    expect(w.asked.slice(1)).toEqual([['3.01', '3.02', '3.03']]);
    // she is behind us, and the other is the one ahead
    [w.ada.dist, w.mags.dist] = [22, 20];
    w.step();
    expect(w.asked.slice(2)).toEqual([['4.04']]);
  });

  it('asks again when the quests have moved on, and after a long way off', () => {
    const w = town();
    w.ada.dist = 10;
    w.step(1);
    w.step(2);
    expect(w.asked.length).toBe(2);
    w.ada.dist = 28;
    w.step(2);
    w.ada.dist = 10;
    w.step(2);
    expect(w.asked.length).toBe(2);
    w.ada.dist = 40;
    w.step(2);
    w.ada.dist = 10;
    w.step(2);
    expect(w.asked.length).toBe(3);
  });
});
