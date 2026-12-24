import { afterEach, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { Nets, NETS, Watch, WATCH } from './nets';

afterEach(() => {
  vi.restoreAllMocks();
  bus.onThrow = null;
  bus.clear();
});

function world() {
  for (const k of ['error', 'warn', 'info'] as const) vi.spyOn(console, k).mockImplementation(() => {});
  let now = 0;
  const save = vi.fn(), back = vi.fn();
  const nets = new Nets({ now: () => now, name: () => 'it', save, back });
  const good = { update: vi.fn() };
  const bad = { sick: true, update: vi.fn(() => { if (bad.sick) throw new Error('broken'); }) };
  const run = (secs: number, list: { update(dt: number): void }[] = [bad, good]) => {
    for (const end = now + secs; now < end - 1e-9;) {
      now += 1 / 60;
      nets.update(list, 1 / 60);
    }
  };
  return { nets, good, bad, save, back, run, step: (s: number) => (now += s) };
}

it('one throw stops nobody else, and is said once', () => {
  const w = world();
  w.run(10 / 60);
  expect(w.good.update).toHaveBeenCalledTimes(10);
  expect(console.error).toHaveBeenCalledTimes(1);
  expect(w.save).not.toHaveBeenCalled();
});

it('one that keeps throwing is set aside, the game saved, and it is tried again', () => {
  const w = world();
  w.run(1);
  expect(w.bad.update).toHaveBeenCalledTimes(NETS.row);
  expect(w.nets.aside).toEqual(['it']);
  expect(w.save).toHaveBeenCalledTimes(1);
  w.bad.sick = false;
  w.run(NETS.rest);
  expect(w.nets.aside).toEqual([]);
  expect(w.bad.update.mock.calls.length).toBeGreaterThan(NETS.row + 10);
  w.run(NETS.healed + 1);
  // (well again for good: the next fault has its half second once more)
  w.bad.sick = true;
  const n = w.bad.update.mock.calls.length;
  w.run(1);
  expect(w.bad.update.mock.calls.length - n).toBe(NETS.row);
  expect(w.back).not.toHaveBeenCalled();
});

it('one that will not mend asks for a fresh page once, and rests longer and longer after that', () => {
  const w = world();
  w.run(1 + NETS.rest * 3 + 1);
  expect(w.back.mock.calls).toEqual([['it', false]]);
  const n = w.bad.update.mock.calls.length;
  w.run(600);
  expect(w.back).toHaveBeenCalledTimes(1);
  expect(w.bad.update.mock.calls.length - n).toBeLessThan(16);
  expect(w.good.update.mock.calls.length).toBeGreaterThan(36_000);
});

it('a throw before the step does not count as well after it', () => {
  const w = world();
  const half = { pre: () => { throw new Error('early'); }, update: vi.fn() };
  for (let i = 0; i < NETS.row; i++) {
    w.step(1 / 60);
    w.nets.pre([half], 1 / 60);
    w.nets.update([half], 1 / 60);
  }
  expect(w.nets.aside).toEqual(['it']);
});

it('what nobody can play without asks for a fresh page after two seconds, not for one bad frame', () => {
  const w = world();
  const hero = {};
  for (let i = 0; i < 60; i++) w.step(1 / 60), w.nets.core(hero, new Error('x'));
  w.step(1 / 60), w.nets.fine(hero);
  for (let i = 0; i < 90; i++) w.step(1 / 60), w.nets.core(hero, new Error('x'));
  expect(w.back).not.toHaveBeenCalled();
  for (let i = 0; i < 40; i++) w.step(1 / 60), w.nets.core(hero, new Error('x'));
  expect(w.back.mock.calls).toEqual([['it', true]]);
});

it('a listener that throws keeps the news from nobody', () => {
  const w = world();
  const after = vi.fn();
  bus.on('player:jump', () => { throw new Error('deaf'); });
  bus.on('player:jump', after);
  // (without a net it is still thrown, so a test sees it)
  expect(() => bus.emit('player:jump', {})).toThrow('deaf');
  bus.onThrow = w.nets.heard;
  for (let i = 0; i < 5; i++) bus.emit('player:jump', {});
  expect(after).toHaveBeenCalledTimes(6);
  expect(console.error).toHaveBeenCalledTimes(1);
});

function looks(w: Watch, n: number, o: { shown?: boolean; frames?: boolean; owes?: boolean; gap?: number }, from = { t: 0, f: 0 }) {
  let hit = 0;
  for (let i = 0; i < n; i++) {
    from.t += o.gap ?? WATCH.every;
    if (o.frames) from.f += 60;
    if (w.look(from.t, o.shown ?? true, from.f, o.owes ?? false)) hit++;
  }
  return hit;
}

it('the watch: silent while pictures come, on a hidden page, after a sleep, and on a clock that is held', () => {
  const w = new Watch(), at = { t: 0, f: 0 };
  expect(looks(w, 7200, { frames: true }, at)).toBe(0);
  expect(looks(w, 7200, { shown: false }, at)).toBe(0);
  expect(looks(w, WATCH.still - 1, {}, at)).toBe(0);
  expect(looks(w, 1, { gap: 8 * 3600_000 }, at)).toBe(0);
  expect(looks(w, WATCH.still - 1, {}, at)).toBe(0);
  expect(looks(w, 1, { frames: true }, at)).toBe(0);
  expect(looks(w, 100, { gap: 0 }, at)).toBe(0);
});

it('the watch: a picture that stands still, or a card that never answers, is found in seconds', () => {
  const a = new Watch(), at = { t: 0, f: 0 };
  looks(a, 5, { frames: true }, at);
  expect(looks(a, WATCH.still, {}, at)).toBe(1);
  const b = new Watch();
  expect(looks(b, WATCH.card + 1, { frames: true, owes: true })).toBe(1);
  // (slow, but it answers now and then)
  const c = new Watch(), now = { t: 0, f: 0 };
  for (let i = 0; i < 50; i++) expect(looks(c, 5, { frames: true, owes: true }, now) + looks(c, 1, { frames: true }, now)).toBe(0);
});

it('the watch: a card that refuses every frame is found, a few complaints are not', () => {
  const w = new Watch();
  for (let i = 1; i <= 21; i++) expect(w.look(i * 1000, true, i * 60, false, i % 3 ? 60 : 0)).toBeNull();
  let at = 0;
  for (let i = 22; !at && i < 40; i++) if (w.look(i * 1000, true, i * 60, false, 120) === 'refused') at = i;
  expect(at).toBe(21 + WATCH.refusing);
});
