import { describe, expect, it } from 'vitest';
import { QUESTS } from '../game/data/quests';
import { linesAhead } from './ahead';
import { SCENES } from './scenes';
import { SCRIPT } from './script';
import { VOICED } from './voices';

const steps = QUESTS.flatMap((q) => q.objectives.map((_, i) => `${q.id}.${i}`));

describe('lines fetched ahead', () => {
  it('has every recorded line that is said over play at hand before its step can call for it', () => {
    const talked = new Set(QUESTS.flatMap((q) => [...q.offer, ...q.progress, ...q.complete].flatMap((l) => (l.id ? [l.id] : []))));
    const staged = new Set(SCENES.flatMap((s) => (s.lines ?? []).map((l) => l.id)));
    // (nothing goes before the first shout of the raid: it is fetched as it is said)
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
    expect(linesAhead('mq12.7')).toEqual(expect.arrayContaining(['12.34', '12.35', '12.36']));
  });

  it('never asks for more than is kept: a minute of speech', () => {
    for (const s of steps) {
      const secs = linesAhead(s).reduce((n, id) => n + (VOICED[id.replace('.', '_')]?.secs ?? VOICED[`${id.replace('.', '_')}-0`]?.secs ?? 0), 0);
      expect(secs, s).toBeLessThan(45);
    }
  });
});
