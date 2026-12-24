// The recorded music is decoded four seconds at a time. A context for each piece was never let go (docs/v3/checks/
// sound-leak.mjs, `decode`): an evening of play left hundreds.
import { expect, it, vi } from 'vitest';
import { Score } from './score';
import SCORE from './score.json';

it('decodes ten minutes of music with a context for each kind of file, not for each piece', async () => {
  let made = 0;
  let pieces = 0;
  vi.stubGlobal('OfflineAudioContext', class {
    constructor() {
      made++;
    }
    async decodeAudioData() {
      pieces++;
      return { length: 1, numberOfChannels: 1 };
    }
  });
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), connect() {}, disconnect() {}, start() {}, stop() {} });
  const ctx = { currentTime: 0, createGain: node, createBiquadFilter: node, createBufferSource: node };
  const most = Math.max(...Object.values(SCORE.tracks).flatMap((t) => [t.base, (t as { drums?: typeof t.base }).drums]).map((f) => f?.size ?? 0)) * 8000;
  const score = new Score(ctx as unknown as BaseAudioContext, node() as unknown as AudioNode, () => {}, async () => new ArrayBuffer(most), '/');
  for (; ctx.currentTime < 600; ctx.currentTime += 0.5) {
    score.set(ctx.currentTime % 120 < 60 ? 'explore' : 'combat', 1, ctx.currentTime);
    score.update(ctx.currentTime);
    await score.settled();
  }
  expect(pieces).toBeGreaterThan(100);
  expect(made).toBeLessThanOrEqual(2);
});

it('gives each its own when two are read at once, and goes on after one that cannot be', async () => {
  vi.resetModules();
  vi.stubGlobal('OfflineAudioContext', class {
    constructor(_ch: number, _n: number, readonly sampleRate: number) {}
    async decodeAudioData(b: ArrayBuffer) {
      const n = b.byteLength;
      await new Promise((r) => setTimeout(r, 20 - n));
      if (n === 3) throw new Error('not a sound');
      return { duration: n, sampleRate: this.sampleRate };
    }
  });
  const { Lines } = await import('./lines');
  vi.stubGlobal('fetch', async (u: string) => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(Number(u)) }));
  const l = new Lines();
  const got = await Promise.all(['1', '3', '7'].map((u) => l.get(u)));
  expect(got.map((b) => b?.duration ?? null)).toEqual([1, null, 7]);
  expect((await l.get('5'))!.duration).toBe(5);
});
