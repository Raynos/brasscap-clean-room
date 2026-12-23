import { afterEach, expect, it, vi } from 'vitest';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { createFarland, type FarManifest } from './farland';
import { farFile, farSizes, groundSizes, loadGround } from './world-files';
import type { TerrainManifest } from './terrain';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const far: FarManifest = { verts: 1, indices: 3, pieces: [], plain: { v: 1, sectors: [] } };
const m = { verts: 2, indices: 3, height: { nx: 2, nz: 1 }, probe: { nx: 1, ny: 2, nz: 1 }, chunks: [], far } as unknown as TerrainManifest;
const ground = groundSizes(m);
const distant = farSizes(far);

it('uses the other copy for every single missing or truncated ground file', async () => {
  const files = new Map<string, Uint8Array>();
  files.set('manifest.json', new TextEncoder().encode(JSON.stringify(m)));
  for (const [name, n] of Object.entries(ground)) files.set(name, new Uint8Array(n).fill(n));
  for (const [name, data] of [...files]) files.set(name + '.gz.bin', gzipSync(data));
  for (const name of files.keys()) {
    const packed = name.endsWith('.gz.bin');
    const get = vi.fn(async (url: string) => {
      const file = url.split('/').pop()!;
      if (file === name) return packed ? new Response(null, { status: 404 }) : new Response('bad');
      return new Response(new Uint8Array(files.get(file)!));
    });
    vi.stubGlobal('fetch', get);
    const { manifest, buffers } = await loadGround(packed);
    expect(manifest).toEqual(m);
    expect(get, name).toHaveBeenCalledTimes(8);
    for (const [file, n] of Object.entries(ground)) expect(new Uint8Array(buffers[file]!)).toEqual(new Uint8Array(n).fill(n));
  }
});

it.each([true, false])('defers country only for the train opening (%s)', async opening => {
  const get = vi.fn(async (url: string) => new Response(new Uint8Array(readFileSync('public' + url))));
  vi.stubGlobal('fetch', get);
  const result = await loadGround(true, opening);
  const countryRequested = () => get.mock.calls.some(([url]) => url.endsWith('/country.bin.gz.bin'));
  expect(countryRequested()).toBe(!opening);
  if (opening) {
    expect(result.chunks.length).toBe(result.manifest.stream!.first.length);
    const rest = await result.remainder!();
    expect(rest.length + result.chunks.length).toEqual(result.manifest.chunks.length);
  } else {
    expect(result.remainder).toBeUndefined();
    expect(result.chunks).toEqual(result.manifest.chunks);
  }
  expect(countryRequested()).toBe(true);
  for (const [name, data] of Object.entries(result.buffers)) expect(readFileSync('public/world/' + name).equals(new Uint8Array(data)), name).toBe(true);
});

it.each([true, false])('prepares fields while waiting for the title, country only after Continue (%s)', async opening => {
  const files: string[] = [];
  let ready = false, choose!: (opening: boolean) => void, release!: () => void;
  const choice = new Promise<boolean>(r => { choose = r; });
  const mesh = new Promise<void>(r => { release = r; });
  vi.stubGlobal('fetch', async (url: string) => {
    files.push(url);
    if (url.endsWith('/opening.bin.gz.bin')) await mesh;
    return new Response(new Uint8Array(readFileSync('public' + url)));
  });
  const pending = loadGround(true, choice, (manifest, heights, sky) => {
    expect(heights.byteLength).toBe(groundSizes(manifest)['height.bin']);
    expect(sky.byteLength).toBe(groundSizes(manifest)['probe.bin']);
    ready = true;
  });
  await vi.waitFor(() => expect(ready).toBe(true), { timeout: 10000 });
  expect(files.some(f => f.includes('country.bin'))).toBe(false);
  release();
  choose(opening);
  const result = await pending;
  expect(!!result.remainder).toBe(opening);
  expect(files.some(f => f.includes('country.bin'))).toBe(!opening);
  expect(files.filter(f => f.includes('height.bin'))).toHaveLength(1);
  expect(files.filter(f => f.includes('probe.bin'))).toHaveLength(1);
});

it('takes the packed horizon first and can still read an old bake', async () => {
  const map = new Uint8Array([31, 4, 25, 8]);
  const get = vi.fn(async (url: string) => new Response(url.endsWith('.gz.bin') ? new Uint8Array(gzipSync(map)) : map));
  vi.stubGlobal('fetch', get);
  expect(new Uint8Array(await farFile('far.map.bin', 4))).toEqual(map);
  expect(get).toHaveBeenCalledTimes(1);
  expect(get.mock.calls[0]![0]).toMatch(/far\.map\.bin\.gz\.bin$/);
  get.mockResolvedValueOnce(new Response(null, { status: 404 }));
  expect(new Uint8Array(await farFile('far.map.bin', 4))).toEqual(map);
  expect(get).toHaveBeenCalledTimes(3);
});

it('omits missing or truncated distant scenery without requesting a second manifest', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const get = vi.fn(async (_url: string) => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', get);
  expect((await createFarland(undefined)).children).toHaveLength(0);
  expect(get).not.toHaveBeenCalled();
  for (const name of Object.keys(distant)) {
    for (const missing of [true, false]) {
      get.mockImplementation(async (url: string) => {
        const file = url.split('/').pop()! as keyof typeof distant;
        if (file === name) return missing ? new Response(null, { status: 404 }) : new Response('bad');
        return new Response(new Uint8Array(distant[file]));
      });
      expect((await createFarland(far)).children, name).toHaveLength(0);
    }
  }
  expect(get.mock.calls.some(([url]) => url.includes('manifest'))).toBe(false);
});
