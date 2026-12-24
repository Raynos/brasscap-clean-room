// The title: one answer, no save lost to a stray tap, and nothing heavy behind it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { lineShare } from './title-line';
import { BLURS, PRINTS, TitleLogic, WHO } from './title-logic';

describe('the title', () => {
  it('continues only a save there is, and only once', () => {
    expect(new TitleLogic(false).carryOn()).toBeNull();
    const t = new TitleLogic(true);
    expect(t.carryOn()).toEqual({ what: 'continue' });
    expect(t.carryOn()).toBeNull();
    t.fresh();
    expect(t.page).toBe('gone');
  });

  it('goes straight to the drifters with nothing to lose, and asks twice with a save', () => {
    const none = new TitleLogic(false);
    none.fresh();
    expect(none.page).toBe('who');
    const t = new TitleLogic(true);
    t.fresh();
    expect([t.page, t.armed]).toEqual(['title', true]);
    t.fresh();
    expect(t.page).toBe('who');
  });

  it('takes one drifter, and only from the choice', () => {
    const t = new TitleLogic(false);
    expect(t.pick(1)).toBeNull();
    t.fresh();
    expect(t.pick(3)).toBeNull();
    expect(t.pick(1)).toEqual({ what: 'new', drifter: 1 });
    expect(t.pick(2)).toBeNull();
  });

  it('comes back from the choice with the save still safe behind two presses', () => {
    const t = new TitleLogic(true);
    t.fresh();
    t.fresh();
    t.back();
    expect([t.page, t.armed]).toEqual(['title', false]);
    t.fresh();
    expect(t.page).toBe('title');
  });

  it('says the same of the three as the story does', () => {
    expect(WHO).toEqual(DRIFTERS.map(({ id, name, sub }) => ({ id, name, sub })));
  });

  it('keeps the three evening portraits in save order and under the download limit', () => {
    const faces = new Map([['drifter-h','courier'], ['spike-h','spike'], ['survey-h','survey']]);
    for (const { id, body } of DRIFTERS) {
      expect(PRINTS[id]).toBe(faces.get(body));
      const photo = readFileSync(`public/title/${PRINTS[id]}.webp`);
      expect(photo.toString('ascii',8,12)).toBe('WEBP');
      expect(photo.byteLength).toBeLessThanOrEqual(35000);
    }
  });

  it('has somebody on each card before the prints are here, in a few hundred letters', () => {
    expect(BLURS).toHaveLength(PRINTS.length);
    for (const b of BLURS) {
      expect(Buffer.from(b, 'base64').toString('ascii', 8, 12)).toBe('WEBP');
      expect(b.length).toBeLessThan(400);
    }
  });

  it('moves the bar while the code comes, no faster than the line, and never says it is all here', () => {
    const got = [{ bytes: 100_000, end: 1000 }];
    expect(lineShare([], 0, 5000, 1e6)).toBe(0);
    expect(lineShare(got, 0, 1000, 1e6)).toBeCloseTo(0.1);
    expect(lineShare(got, 0, 3000, 1e6)).toBeCloseTo(0.3);
    expect(lineShare(got, 0, 60_000, 1e6)).toBe(0.97);
    expect(lineShare([...got, { bytes: 500_000, end: 6000 }], 0, 6000, 1e6)).toBeCloseTo(0.6);
  });

  it('imports nothing but its own folder', () => {
    for (const f of ['title.ts', 'title-logic.ts', 'title-line.ts']) {
      const src = readFileSync(new URL(f, import.meta.url), 'utf8');
      const from = [...src.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => m[1]!);
      expect(from.filter((p) => !/^\.\/title/.test(p)), f).toEqual([]);
    }
  });
});
