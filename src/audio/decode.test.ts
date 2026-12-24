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
