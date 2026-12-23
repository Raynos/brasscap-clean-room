import { statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// a page with a finger on it: enough of one for the first tap
let made: FakeContext[] = [];
let inEvent = false;
let letAtOnce = false;
class FakeContext {
  state = 'suspended';
  currentTime = 0;
  sampleRate = 48000;
  destination = {};
  resumedInEvent = false;
  sources: { loop?: boolean; started?: boolean }[] = [];
  addEventListener(): void {}
  constructor() {
    if (letAtOnce) this.state = 'running';
    made.push(this);
  }
  resume(): Promise<void> {
    if (inEvent) {
      this.resumedInEvent = true;
      this.state = 'running';
    }
    return Promise.resolve();
  }
  createBuffer = () => ({});
  createGain = () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} }, connect() {}, disconnect() {} });
  createBufferSource() {
    const s = { loop: false, started: false, stopped: false, connect() {}, disconnect() {}, start: () => void (s.started = true), stop: () => void (s.stopped = true) };
    this.sources.push(s);
    return s;
  }
  decodeAudioData = () => Promise.resolve({});
}
const settle = () => new Promise((ok) => setTimeout(ok, 0));

describe('the first tap', () => {
  let page: EventTarget & { AudioContext?: unknown };
  let fetched: string[];
  let prefs: string | null;
  beforeEach(() => {
    vi.resetModules();
    made = [];
    letAtOnce = false;
    fetched = [];
    prefs = null;
    page = new EventTarget();
    page.AudioContext = FakeContext;
    vi.stubGlobal('window', page);
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('localStorage', { getItem: () => prefs });
    vi.stubGlobal('fetch', (u: string) => (fetched.push(u), Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) })));
  });
  afterEach(() => vi.unstubAllGlobals());
  const tap = (type: string) => {
    inEvent = true;
    page.dispatchEvent(new Event(type));
    inEvent = false;
  };

  it('fetches and starts nothing before it, and has the slow part done', async () => {
    vi.useFakeTimers();
    try {
      const { openDoor, doorContext } = await import('./door');
      openDoor('door.mp3');
      // (the title is painted first)
      expect(made.length).toBe(0);
      vi.advanceTimersByTime(2000);
      expect(made.length).toBe(1);
      expect(made[0]!.state).toBe('suspended');
      expect(made[0]!.sources.length).toBe(0);
      expect(fetched).toEqual([]);
      tap('pointerup');
      expect(made.length).toBe(1);
      expect(made[0]!.resumedInEvent).toBe(true);
      expect(doorContext()).toBe(made[0]);
      expect(fetched).toEqual(['door.mp3']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits for the title to have its picture', async () => {
    vi.stubGlobal('document', { readyState: 'interactive', addEventListener: () => undefined });
    vi.useFakeTimers();
    try {
      const { openDoor } = await import('./door');
      openDoor('door.mp3');
      vi.advanceTimersByTime(5000);
      expect(made.length).toBe(0);
      page.dispatchEvent(new Event('load'));
      vi.advanceTimersByTime(2000);
      expect(made.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves Safari as it was: made inside the tap', async () => {
    vi.stubGlobal('navigator', { vendor: 'Apple Computer, Inc.' });
    vi.useFakeTimers();
    try {
      const { openDoor } = await import('./door');
      openDoor('door.mp3');
      vi.advanceTimersByTime(5000);
      expect(made.length).toBe(0);
      tap('touchend');
      expect(made.length).toBe(1);
      expect(made[0]!.resumedInEvent).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not make a second one for a finger that was quicker', async () => {
    vi.useFakeTimers();
    try {
      const { openDoor } = await import('./door');
      openDoor('door.mp3');
      tap('pointerdown');
      vi.advanceTimersByTime(5000);
      expect(made.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    it(`starts the sound inside a ${type}, once, and plays the theme round`, async () => {
      const { openDoor, doorContext } = await import('./door');
      openDoor('door.mp3');
      tap(type);
      // at once: a moment later and Safari would have none of it
      expect(made.length).toBe(1);
      expect(made[0]!.resumedInEvent).toBe(true);
      await settle();
      await settle();
      tap('click');
      expect(made.length).toBe(1);
      expect(fetched).toEqual(['door.mp3']);
      expect(made[0]!.sources.filter((s) => s.loop && s.started).length).toBe(1);
      expect(doorContext()).toBe(made[0]);
    });
  }

  it('sounds at once on a page loaded by a new game, where the browser allows it', async () => {
    letAtOnce = true;
    const { openDoor } = await import('./door');
    openDoor('door.mp3', true);
    await settle();
    await settle();
    expect(fetched).toEqual(['door.mp3']);
    expect(made[0]!.sources.filter((s) => s.loop && s.started).length).toBe(1);
  });

  it('waits there for a tap where the browser does not', async () => {
    const { openDoor } = await import('./door');
    openDoor('door.mp3', true);
    await settle();
    expect(fetched).toEqual([]);
    tap('touchend');
    await settle();
    await settle();
    expect(made.length).toBe(1);
    expect(made[0]!.resumedInEvent).toBe(true);
    expect(made[0]!.sources.filter((s) => s.loop && s.started).length).toBe(1);
  });

  it('is quiet for a player who turned the music off, and still lets the game sound', async () => {
    prefs = '{"music":0}';
    const { openDoor } = await import('./door');
    openDoor('door.mp3');
    tap('click');
    await settle();
    expect(fetched).toEqual([]);
    expect(made[0]!.state).toBe('running');
  });

  it('does not start the theme once the game has music of its own', async () => {
    const { openDoor, shutDoor } = await import('./door');
    openDoor('door.mp3');
    tap('click');
    shutDoor();
    await settle();
    await settle();
    expect(made[0]!.sources.some((s) => s.loop)).toBe(false);
  });

  it('is a small file: a slow line has it before the ride', () => {
    expect(statSync('public/audio/door.mp3').size).toBeLessThan(150 * 1000);
  });
});
