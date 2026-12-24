// Every way a stored save can be spoilt, on a real one: it loads as far as it
// can be trusted, falls back to the one before it, or is a new game. It never
// throws, and never hands the game a number that is none.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MemoryStorage, newGame, PlayerState, readSave, SAVE_KEY, writeSave } from './index';
import { titleSlot } from './slot';

const text = readFileSync(new URL('../../../public/chapters/09.json', import.meta.url), 'utf8');
const good = () => JSON.parse(text) as Record<string, unknown>;

function numbers(x: unknown, path: string, out: string[]): string[] {
  if (typeof x === 'number' && !Number.isFinite(x)) out.push(path);
  else if (x === undefined) out.push(path);
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) numbers(v, `${path}.${k}`, out);
  return out;
}

function open(main: string | null, backup: string | null = null) {
  const s = new MemoryStorage();
  if (main !== null) s.setItem(SAVE_KEY, main);
  if (backup !== null) s.setItem(SAVE_KEY + '.bak', backup);
  const title = titleSlot([main, backup]).hasSave;
  const r = readSave(s, undefined, 'w');
  const st = new PlayerState(r.data ?? newGame());
  st.update(1 / 60);
  expect(numbers(st.save, 'save', [])).toEqual([]);
  expect(st.save.level).toBeGreaterThanOrEqual(1);
  expect(st.maxHp).toBeGreaterThan(0);
  // (and it can be written again)
  expect(writeSave(s, st.save, 'w')).toBe(true);
  expect(readSave(s, undefined, 'w').source).toBe('main');
  return { ...r, title };
}

it('cut off anywhere, the one before it is played on; with none, it is a new game', () => {
  for (let i = 0; i < 60; i++) {
    const cut = text.trimEnd().slice(0, Math.floor((text.trimEnd().length - 1) * (i / 60)));
    expect(open(cut, text)).toMatchObject({ source: 'backup', title: true, data: { money: good().money } });
    expect(open(cut)).toMatchObject({ source: 'none', data: null, title: false });
  }
  expect(open(text.slice(0, 900), text.slice(0, 400))).toMatchObject({ source: 'none', data: null });
});

it('whatever stands in any one of its fields, the game begins', () => {
  const junk = [null, -1, -1e300, 1e300, 0.5, '', 'NaN', [], {}, [null], { a: null }, true, [1, 2], [1e9, -1e9, 1e9]];
  // (a version of 1e300 is a newer build's: left alone on purpose, save.test.ts)
  for (const k of Object.keys(good())) for (const j of junk) if (!/^v(ersion)?$/.test(k) || j !== 1e300) open(JSON.stringify({ ...good(), [k]: j }), text);
  for (const k of Object.keys(good())) {
    const s = good();
    delete s[k];
    open(JSON.stringify(s), text);
  }
  // a level down as well
  for (const k of ['quests', 'flags', 'equipped', 'ammo', 'bests', 'bags']) {
    const inside = good()[k] as Record<string, unknown>;
    for (const f of Object.keys(inside)) for (const j of junk) {
      const s = structuredClone(good());
      (s[k] as Record<string, unknown>)[f] = j;
      open(JSON.stringify(s), text);
    }
  }
});

it('a save that is not one at all', () => {
  for (const t of ['', ' ', 'null', '0', '"x"', '[]', '{}', '[[[', '\u0000', '{"v":3}', '{"v":"3"}', '{"v":3,"world":"w"}']) {
    expect(open(t).data).toBeNull();
    expect(open(t, text).source).toBe('backup');
  }
});
