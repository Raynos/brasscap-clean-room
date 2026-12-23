import { beforeEach, expect, it, vi } from 'vitest';

const packs = {
  packs: {
    steps: { file: 'steps.mp3', rate: 24000, ch: 1, secs: 2, clips: { boot: [[0.2, 0.1], [0.4, 0.1], [0.6, 0.1]] } },
    bed: { file: 'bed.mp3', rate: 16000, ch: 1, secs: 16, clips: { bed: [[0.2, 15]] } },
  },
};
vi.mock('./bank.json', () => ({ default: packs }));

/** A decoder that puts 30 ms of nothing in front of what the file holds. */
class Decoder {
  constructor(_c: number, _l: number, readonly sampleRate: number) {}
  async decodeAudioData(b: ArrayBuffer) {
    const rate = this.sampleRate;
    const d = new Float32Array(Math.round(rate * (b.byteLength === 1 ? 2 : 16)));
    d[Math.round(rate * 0.08)] = 0.9;
    return { sampleRate: rate, length: d.length, numberOfChannels: 1, duration: d.length / rate, getChannelData: () => d };
  }
}

beforeEach(() => void vi.stubGlobal('OfflineAudioContext', Decoder));

async function bank(cap?: number) {
  const { Bank } = await import('./bank');
  const ctx = { currentTime: 0 } as BaseAudioContext & { currentTime: number };
  const asked: string[] = [];
  return { ctx, asked, b: new Bank(ctx, cap, async (u) => (asked.push(u), new ArrayBuffer(u.includes('steps') ? 1 : 2)), '/audio/') };
}

it('asks for a pack once, says no until it is here, and finds the tick', async () => {
  const { b, asked } = await bank();
  expect(b.take('boot')).toBeNull();
  expect(b.take('boot')).toBeNull();
  await b.settled();
  expect(asked).toEqual(['/audio/steps.mp3']);
  expect(b.take('boot', 0)!.at).toBeCloseTo(0.28, 3);
  expect(b.has('nothing')).toBe(false);
});

it('never plays the same take twice running, and plays them all', async () => {
  const { b } = await bank();
  await b.want('steps');
  const got = Array.from({ length: 60 }, () => b.take('boot')!.n);
  for (let i = 1; i < got.length; i++) expect(got[i]).not.toBe(got[i - 1]);
  for (const n of [0, 1, 2]) expect(got.filter((g) => g === n)).toHaveLength(20);
});

it('lets go of the pack left alone longest when it is over its cap', async () => {
  const { b, ctx } = await bank(1.1e6);
  await b.want('steps');
  expect(b.bytes).toBe(192000);
  ctx.currentTime = 60;
  await b.want('bed');
  expect(b.packs).toEqual(['bed']);
  ctx.currentTime = 400;
  b.tidy(400);
  expect(b.bytes).toBe(0);
});

it('leaves a pack it could not fetch for half a minute', async () => {
  const { Bank } = await import('./bank');
  const ctx = { currentTime: 0 } as BaseAudioContext & { currentTime: number };
  let n = 0;
  const b = new Bank(ctx, 1e9, async () => (n++, Promise.reject(new Error('down'))), '/audio/');
  await b.want('steps');
  await b.want('steps');
  expect(n).toBe(1);
  ctx.currentTime = 31;
  await b.want('steps');
  expect(n).toBe(2);
});
