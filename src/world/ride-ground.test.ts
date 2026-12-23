import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { gzipSync } from 'node:zlib';
import { splitOpening } from '../../tools/ride-ground';
import { loadGround } from './world-files';

let parts: NonNullable<ReturnType<typeof splitOpening>>;
beforeAll(() => { parts = splitOpening('public/world')!; });
afterEach(() => { vi.unstubAllGlobals(); });

function serve(broken = '') {
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const file = url.split('/').pop()!;
    requests.push(file);
    const data = file === broken ? gzipSync('broken') : file === 'ride.bin.gz.bin' ? parts.ride
      : file === 'track.bin.gz.bin' ? parts.track : readFileSync('public' + url);
    return new Response(Uint8Array.from(data));
  });
  return requests;
}

it.each([true, false])('delivers the real baked mesh in order, waiting for all of it on Continue (opening %s)', async opening => {
  const requests = serve();
  const result = await loadGround(true, opening, undefined, true);
  const { manifest, chunks, buffers } = result;
  expect(requests.includes('track.bin.gz.bin')).toBe(!opening);
  expect(requests.includes('country.bin.gz.bin')).toBe(!opening);
  const seen = [...chunks];
  if (opening) {
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.length).toBeLessThan(manifest.stream!.first.length);
    seen.push(...await result.track!());
    expect(seen.length).toBe(manifest.stream!.first.length);
    expect(requests).not.toContain('country.bin.gz.bin');
    seen.push(...await result.remainder!());
  } else {
    expect(result.track).toBeUndefined();
    expect(result.remainder).toBeUndefined();
  }
  expect(seen).toHaveLength(manifest.chunks.length);
  expect(new Set(seen).size).toBe(seen.length);
  expect(requests).not.toContain('opening.bin.gz.bin');
  for (const [name, data] of Object.entries(buffers))
    expect(readFileSync('public/world/' + name).equals(new Uint8Array(data)), name).toBe(true);
});

it.each(['ride', 'track'])('recovers from a damaged %s without leaving holes or duplicate chunks', async part => {
  const requests = serve(part + '.bin.gz.bin');
  const result = await loadGround(true, true, undefined, true);
  const seen = [...result.chunks, ...(await result.track?.() ?? [])];
  expect(requests).toContain('opening.bin.gz.bin');
  expect(new Set(seen).size).toBe(result.manifest.stream!.first.length);
  expect(seen.length).toBe(new Set(seen).size);
  expect(requests).not.toContain('country.bin.gz.bin');
  await result.remainder!();
  for (const [name, data] of Object.entries(result.buffers))
    expect(readFileSync('public/world/' + name).equals(new Uint8Array(data)), name).toBe(true);
});
