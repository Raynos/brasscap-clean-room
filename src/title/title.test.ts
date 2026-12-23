// The title: one answer, no save lost to a stray tap, and nothing heavy behind it.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { PRINTS, TitleLogic, WHO } from './title-logic';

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

<<<<<<< HEAD
  it('keeps the three evening portraits in save order and under the download limit', () => {
    const faces = new Map([['drifter-h','courier'], ['spike-h','spike'], ['survey-h','survey']]);
    for (const { id, body } of DRIFTERS) {
      expect(PRINTS[id]).toBe(faces.get(body));
      const photo = readFileSync(`public/title/${PRINTS[id]}.webp`);
      expect(photo.toString('ascii',8,12)).toBe('WEBP');
      expect(photo.byteLength).toBeLessThanOrEqual(35000);
    }
=======
  it('stays light: a portrait for each, under 60 KB, that the page itself never asks for; and every file its head names is there', () => {
    const pub = new URL('../../public/', import.meta.url);
    for (const w of WHO) expect(statSync(new URL(`title/drifter-${w.id + 1}.webp`, pub)).size).toBeLessThan(60 * 1024);
    const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(page).not.toContain('drifter-');
    const named = [...page.matchAll(/(?:href|content)="\/([\w-]+\.(?:png|jpg|webp))"/g)].map((m) => m[1]!);
    expect(named).toContain('share.jpg');
    for (const f of named) expect(statSync(new URL(f, pub)).size, f).toBeGreaterThan(0);
>>>>>>> 35a4027c (WIP, not run: rim, hat, bell, cord, Daylight, lift, title, smoke, bottles)
  });

  it('imports nothing but its own folder', () => {
    for (const f of ['title.ts', 'title-logic.ts']) {
      const src = readFileSync(new URL(f, import.meta.url), 'utf8');
      const from = [...src.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => m[1]!);
      expect(from.filter((p) => !/^\.\/title/.test(p)), f).toEqual([]);
    }
  });
});
