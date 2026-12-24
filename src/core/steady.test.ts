import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NotThere, PAUSES, steady, steadyBytes, waitingForNet } from './steady';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const body = () => new Response(new Uint8Array([1, 2, 3]));

it('asks again after a dropped line, a tired server and a file cut off in the middle', async () => {
  const cut = new Response(new ReadableStream({ start: (c) => { c.enqueue(new Uint8Array(9)); c.error(new TypeError('network error')); } }));
  const get = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(cut).mockResolvedValue(body());
  vi.stubGlobal('fetch', get);
  const p = steadyBytes('/a.bin');
  await vi.advanceTimersByTimeAsync(PAUSES[0] + PAUSES[1] + PAUSES[2]);
  expect((await p).byteLength).toBe(3);
  expect(get).toHaveBeenCalledTimes(4);
});

it('does not ask again for what is not there, and gives up in the end', async () => {
  const get = vi.fn().mockImplementation(async () => new Response('', { status: 404 }));
  vi.stubGlobal('fetch', get);
  await expect(steady('/b', (r) => r.text())).rejects.toBeInstanceOf(NotThere);
  expect(get).toHaveBeenCalledTimes(1);
  get.mockReset().mockRejectedValue(new TypeError('Failed to fetch'));
  const p = expect(steadyBytes('/c')).rejects.toThrow('Failed to fetch');
  await vi.runAllTimersAsync();
  await p;
  expect(get).toHaveBeenCalledTimes(PAUSES.length + 1);
});

it('with no connection it waits for one, however long', async () => {
  const net = new EventTarget(), nav = { onLine: false };
  vi.stubGlobal('navigator', nav);
  vi.stubGlobal('addEventListener', net.addEventListener.bind(net));
  const get = vi.fn(async () => { if (!nav.onLine) throw new TypeError('Failed to fetch'); return body(); });
  vi.stubGlobal('fetch', get);
  const p = steadyBytes('/d');
  await vi.advanceTimersByTimeAsync(3600_000);
  expect(get).toHaveBeenCalledTimes(1);
  expect(waitingForNet()).toBe(1);
  nav.onLine = true;
  net.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(0);
  expect((await p).byteLength).toBe(3);
  expect(waitingForNet()).toBe(0);
});
