import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { DRIFTERS } from '../../story/drifters';
import { splitLocks } from '../../../tools/ride-locks';
import { Folk } from './folk';
import { blocks, ridePicture } from './file';

afterEach(() => vi.unstubAllGlobals());

it.each(['color', 'detail'] as const)('shares the restored %s atlas and reads only lower mips initially', async kind => {
  const base = '/nested/people/drifter-h-' + kind;
  const packed = readFileSync('public/people/drifter-h-' + kind + '.ktx2');
  const parts = splitLocks(packed, 1);
  const fetch = vi.fn(async (path: string) => {
    const data = path === base + '.ride.bin' ? parts.ride : path === base + '.detail.bin' ? parts.detail : null;
    if (!data) throw Error(path);
    return new Response(Uint8Array.from(data));
  });
  vi.stubGlobal('fetch', fetch);
  const { texture, upgrade } = await ridePicture(base, kind);
  expect(texture.image).toMatchObject({ width: 258, height: 258 });
  expect(fetch).toHaveBeenCalledTimes(1);
  const full = await upgrade!();
  expect(full.image).toMatchObject({ width: 510, height: 510 });
  expect(full.colorSpace).toBe(texture.colorSpace);
  expect((await ridePicture(base, kind)).texture).toBe(full);
  expect(fetch).toHaveBeenCalledTimes(2);
});

for (const { body } of DRIFTERS) for (const part of ['color', 'detail']) {
  it(`restores every block of ${body}-${part} after a 255 pixel first frame`, () => {
    const packed = readFileSync(`public/people/${body}-${part}.ktx2`);
    const { ride, detail } = splitLocks(packed, 1);
    const low = gunzipSync(ride);
    const small = blocks(Uint8Array.from(low).buffer, part === 'color', 1);
    expect(small.image.width).toBe(258);
    for (const [i, level] of small.mipmaps!.entries()) {
      const mip = level as { width: number; height: number; data: Uint8Array };
      expect(mip.width).toBe(258 >> i);
      expect(mip.data.length).toBe(16 * Math.ceil(mip.width / 6) * Math.ceil(mip.height / 6));
    }
    expect(Buffer.concat([low, gunzipSync(detail)]).equals(gunzipSync(packed))).toBe(true);
    expect(ride.length).toBeLessThan(packed.length / 2);
  });
}

it.each([false, true])('restores the base picture without replacing a live close-up (%s)', async close => {
  const first = { image: { width: 255 }, dispose: vi.fn() }, full = { dispose: vi.fn() };
  const file = { color: first, upgrades: { color: async () => full } };
  const face = { value: close ? 'talk' : first };
  const rider: Folk = Object.assign(Object.create(Folk.prototype), {
    file, nearFile: { ...file }, mats: { flesh: { face, lines: {} } }, big: close ? ['talk', 'lines'] : null,
    gone: false, h: { colorStep: { value: 0 } },
  });
  await rider.finishPictures();
  expect(first.dispose).toHaveBeenCalledTimes(1);
  expect(face.value).toBe(close ? 'talk' : full);
  expect(file.color).toBe(full);
  expect((rider as any).nearFile.color).toBe(full);
  expect(full.dispose).not.toHaveBeenCalled();
  expect(rider.h.colorStep.value).toBe(close ? 0 : 1 / 255);
  if (!close) {
    Object.assign(rider, { root: { visible: false }, near: 'none' });
    const step = () => rider.update(1 / 60, null!);
    step();
    expect(rider.h.colorStep.value).toBeGreaterThan(0);
    expect(rider.h.colorStep.value).toBeLessThan(1 / 255);
    for (let i = 0; i < 20; i++) step();
    expect(rider.h.colorStep.value).toBe(0);
  }
});
