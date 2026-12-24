import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { cloudPixels, detailPixels, noisePixels } from './detail-pixels';
import { prepareSurfaces, surface } from './surfaces';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

// The reference bytes are from the three original DataTextures.
it('the surface worker preserves every channel of the sky, rock and fog', () => {
  const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
  expect(hash(cloudPixels())).toBe('f68711206b4b2ba052c8d98e16bba1036da305fafef7d916e1dac3b7df4cab1e');
  expect(hash(detailPixels())).toBe('f1db61cb0deb3f8feb132f474470bff0432646a7b967be3df896ca297b9dbd9a');
  expect(hash(noisePixels())).toBe('5547ab2ea4cf46224721c2fb82f61a6f8a067a024257c8a565f85aef1110d5c8');
});

it('a blocked or stalled worker leaves all textures available to the local builders', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('Worker', class { constructor() { throw Error('blocked'); } });
  await prepareSurfaces();
  const end = vi.fn();
  let late!: { onmessage: (e: { data: unknown }) => void };
  vi.stubGlobal('Worker', class { terminate = end; constructor() { late = this as unknown as typeof late; } });
  const slow = prepareSurfaces();
  await vi.runAllTimersAsync();
  await slow;
  expect(surface).toEqual({});
  // (it was not given up: what comes after all is there for whoever asks then, and the last of it is the end)
  const [cloud, grain] = [new Uint8Array(4), new Uint8Array(8)];
  late.onmessage({ data: { cloud } });
  expect(end).not.toHaveBeenCalled();
  late.onmessage({ data: { grain } });
  expect(surface).toEqual({ cloud, grain });
  expect(end).toHaveBeenCalledOnce();
});
