import { CompressedTexture } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Folk } from './folk';
import { blocks, ridePicture } from './file';
import { splitLocks } from '../../../tools/ride-locks';

const packed = readFileSync('public/people/locks.ktx2');
const bytes = Uint8Array.from(gunzipSync(packed));
const original = blocks(bytes.buffer, false);
const halves = splitLocks(packed);

it.each([false, true])('publishes once and frees only the private texture (disposed during fetch %s)', async gone => {
  const first = { image: { width: 255 }, dispose: vi.fn() }, full = { dispose: vi.fn() };
  const file = { locks: first, upgrades: { locks: async () => full } };
  const node = { value: first };
  const rider: Folk = Object.assign(Object.create(Folk.prototype), {
    file, h: { locksStep: { value: 0 } }, nearFile: { ...file }, mats: { hair: { locks: node } }, gone: false,
  });
  const pending = rider.finishPictures();
  if (gone) Object.assign(rider, { gone: true });
  await pending;
  await rider.finishPictures();
  expect(node.value).toBe(gone ? first : full);
  expect(first.dispose).toHaveBeenCalledTimes(gone ? 0 : 1);
  expect(full.dispose).not.toHaveBeenCalled();
});
afterEach(() => vi.unstubAllGlobals());

it.each(['', 'ride', 'detail'])('restores the exact hair texture even after a bad %s part', async bad => {
  const calls: string[] = [], url = '/nested/' + bad + '/locks';
  vi.stubGlobal('fetch', async (path: string) => {
    calls.push(path);
    const which = path === url + '.ride.bin' ? 'ride' : path === url + '.detail.bin' ? 'detail' : 'full';
    const raw = which === bad ? gzipSync('bad') : which === 'full' ? packed : halves[which];
    return new Response(Uint8Array.from(raw));
  });
  const { texture: locks, upgrade: fullLocks } = await ridePicture(url, 'locks');
  if (!(locks instanceof CompressedTexture)) throw Error('Expected ASTC hair');
  if (bad !== 'ride') {
    expect(calls).toEqual([url + '.ride.bin']);
    expect(locks.image.width).toBe(Math.ceil(original.image.width / 4 / 6) * 6);
    expect(locks.mipmaps).toHaveLength(original.mipmaps!.length - 2);
    expect(halves.ride.byteLength).toBeLessThan(packed.byteLength / 2);
  }
  const full = await (fullLocks?.() ?? locks);
  if (!(full instanceof CompressedTexture)) throw Error('Expected full ASTC hair');
  expect(full.image.width).toBe(original.image.width);
  expect(full.mipmaps!.length).toBe(original.mipmaps!.length);
  for (const [i, mip] of original.mipmaps!.entries()) {
    expect(Buffer.from((full.mipmaps![i] as any).data).equals(Buffer.from((mip as any).data))).toBe(true);
  }
  expect(calls.includes(url + '.ktx2')).toBe(!!bad);
  if (fullLocks) expect(await fullLocks()).toBe(full);
});
