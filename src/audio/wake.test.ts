import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Waker } from './wake';

type Handler = () => void;

/** A page and a phone, as far as the waker can tell. */
function phone(session: { type: string } | null, ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)') {
  const on = new Map<string, Handler>();
  const listen = { addEventListener: (n: string, f: Handler) => void on.set(n, f) };
  const songs: { paused: boolean; loop?: boolean; src?: string }[] = [];
  const doc = {
    hidden: false,
    ...listen,
    createElement: () => {
      const s = { paused: true, setAttribute() {}, play() { s.paused = false; return Promise.resolve(); }, pause() { s.paused = true; } };
      songs.push(s);
      return s;
    },
  };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', listen);
  vi.stubGlobal('navigator', { userAgent: ua, ...(session ? { audioSession: session } : {}) });
  const ctx = {
    state: 'suspended', currentTime: 0, sampleRate: 48000, destination: {}, asked: 0,
    resume() { ctx.asked++; ctx.state = 'running'; return Promise.resolve(); },
    suspend() { ctx.state = 'suspended'; return Promise.resolve(); },
    createBuffer: () => ({}),
    createBufferSource: () => ({ connect() {}, disconnect() {}, start() {} }),
  };
  const curtains: boolean[] = [];
  const w = new Waker(ctx as unknown as AudioContext, (up) => curtains.push(up));
  return { ctx, doc, on, songs, curtains, w, hide: (h: boolean) => { doc.hidden = h; on.get('visibilitychange')!(); } };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('says it is something being played, so that the ring switch leaves it alone', () => {
  const s = { type: 'auto' };
  const p = phone(s);
  p.w.gesture();
  expect(s.type).toBe('playback');
  expect(p.ctx.state).toBe('running');
  expect(p.songs).toHaveLength(0);
});

it('plays a silent song instead on a phone too old to be told', () => {
  const p = phone(null);
  p.w.gesture();
  expect(p.songs).toHaveLength(1);
  expect(p.songs[0]).toMatchObject({ paused: false, loop: true });
  p.hide(true);
  vi.advanceTimersByTime(300);
  expect(p.songs[0]!.paused).toBe(true);
});

it('does not do that on a desktop', () => {
  const p = phone(null, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
  p.w.gesture();
  expect(p.songs).toHaveLength(0);
});

it('fades and stops when the tab is put away, and comes back', () => {
  const s = { type: 'auto' };
  const p = phone(s);
  p.w.gesture();
  p.hide(true);
  expect(p.curtains).toEqual([false]);
  expect(p.ctx.state).toBe('running');
  vi.advanceTimersByTime(300);
  expect(p.ctx.state).toBe('suspended');
  expect(s.type).toBe('auto');
  p.w.tick();
  expect(p.ctx.state).toBe('suspended');
  p.hide(false);
  expect(p.ctx.state).toBe('running');
  expect(p.curtains).toEqual([false, true]);
  expect(s.type).toBe('playback');
});

it('a quick look away and back never stops it', () => {
  const p = phone({ type: 'auto' });
  p.w.gesture();
  p.hide(true);
  vi.advanceTimersByTime(60);
  p.hide(false);
  vi.advanceTimersByTime(1000);
  expect(p.ctx.state).toBe('running');
});

it('asks again when a call takes the sound away, and kicks a clock that stands still', async () => {
  let t = 0;
  vi.stubGlobal('performance', { now: () => t });
  const p = phone({ type: 'auto' });
  p.w.gesture();
  p.ctx.state = 'interrupted';
  t = 2500;
  p.w.tick();
  expect(p.ctx.state).toBe('running');
  const asked = p.ctx.asked;
  for (t = 3000; t < 6000; t += 16) p.w.tick();
  await Promise.resolve();
  expect(p.ctx.asked).toBeGreaterThan(asked);
});
