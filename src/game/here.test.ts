import { describe, expect, it } from 'vitest';
import { bootState } from './front-logic';
import { carries, goesOn, goesWith, newest, readHere, type Here } from './here-logic';
import { Autosave, MemoryStorage, newGame, readKept } from './rules';

const here: Here = { run: 'abc', rev: 7, when: 1000, drifter: 2, at: [228.12, 251, 60.5], yaw: 1.2, look: 1.1, pitch: -0.2 };

describe('where he is, kept in the tab', () => {
  it('is read back whole, and never with a number missing', () => {
    const whole: Here = { ...here, car: { i: 3, at: [0, 3.4, 1], s: 812.5, speed: 14 }, mounted: true };
    expect(readHere(structuredClone({ here: whole }))).toEqual(whole);
    for (const bad of [null, undefined, 3, 'x', {}, { here: null }, { here: 4 }, { here: { ...here, at: [1, 2] } },
      { here: { ...here, at: [1, NaN, 2] } }, { here: { ...here, yaw: null } }, { here: { ...here, run: 5 } }]) expect(readHere(bad)).toBeNull();
    // (a car that is nonsense is no car; the rest stands)
    expect(readHere({ here: { ...here, car: { i: 1, at: [0, 0, Infinity], s: 1, speed: 1 } } })).toEqual(here);
  });
  it('the later of the two places counts, and none without the history entry', () => {
    const late = { ...here, rev: 8, when: 1200 };
    expect(newest({ here }, JSON.stringify(late))).toEqual(late);
    expect(newest({ here: late }, JSON.stringify(here))).toEqual(late);
    expect(newest({ here }, JSON.stringify({ ...late, run: 'other' }))).toEqual(here);
    for (const s of [null, '', '{', 'null', '7']) expect(newest({ here }, s)).toEqual(here);
    expect(newest(null, JSON.stringify(late))).toBeNull();
  });
  it('belongs to one save only', () => {
    expect(goesWith(here, { run: 'abc', rev: 7 })).toBe(true);
    expect(goesWith(here, { run: 'abc', rev: 8 })).toBe(false);
    expect(goesWith(here, { run: 'new', rev: 7 })).toBe(false);
  });
  it('a reload in play goes on playing; any other page begins as ever', () => {
    expect(goesOn('/', '', here, true)).toBe('/?back=1');
    expect(bootState(goesOn('/', '', here, true)!.slice(1))).toBe('play');
    expect(goesOn('/', '?touch', here, true)).toBe('/?back=1&touch');
    expect(goesOn('/', '', null, true)).toBeNull();
    for (const tool of ['?title', '?opening=none', '?lvl=8&gear', '?back=1']) expect(goesOn('/', tool, here, true)).toBeNull();
    // before the first save: the same drifter, from the top
    expect(goesOn('/', '', here, false)).toBe('/?ride&drifter=2');
    expect(bootState('?ride&drifter=2')).toBe('ridein');
  });
  it('carries progress the browser would not store', () => {
    const save = { ...newGame(), money: 137, playSeconds: 60, pos: [228, 251, 60] as [number, number, number] };
    const h = readHere(JSON.parse(JSON.stringify({ here: { ...here, kept: { world: 'w1', save } } })))!;
    expect(goesOn('/', '', h, false)).toBe('/?back=1');
    // the slot stayed behind, or there is none; but never over a game that went on elsewhere
    expect(carries(h, { run: 'abc', rev: 3 })).toBe(h.kept);
    expect(carries(h, { run: '', rev: 0 })).toBe(h.kept);
    expect(carries(h, { run: 'abc', rev: 8 })).toBeUndefined();
    expect(carries(h, { run: 'new', rev: 1 })).toBeUndefined();
    expect(carries(here, { run: 'abc', rev: 7 })).toBeUndefined();
    expect(readKept(h.kept!, 'w1')).toMatchObject({ data: { money: 137 }, spot: [228, 251, 60], stale: false });
    expect(readKept(h.kept!, 'w2')).toMatchObject({ spot: null, stale: true });
    expect(readKept({ world: 'w1', save: { level: 'x' } }, 'w1')).toBeNull();
  });
  it('knows when the browser does not keep the save', () => {
    const map = new Map<string, string>();
    let full = false;
    const storage = { getItem: (k: string) => map.get(k) ?? null, removeItem: (k: string) => void map.delete(k), setItem: (k: string, v: string) => { if (full) throw new Error('quota'); map.set(k, v); } };
    const get = newGame();
    const a = new Autosave({ storage, world: 'w', get: () => get });
    a.flush(true);
    expect(a.unsaved).toBe(false);
    full = true;
    get.money = 137;
    a.flush(true);
    expect(a.unsaved).toBe(true);
    full = false;
    a.flush(true);
    expect(a.unsaved).toBe(false);
    expect(new Autosave({ storage: new MemoryStorage(), world: 'w', get: () => get }).unsaved).toBe(true);
  });
});
