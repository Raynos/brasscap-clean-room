import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { br, gz } from '../../tools/pack-twice';
import { splitOpening } from '../../tools/ride-ground';
import { HeightField } from './heightfield';
import { surveyRail } from './rail-survey';
import { settle } from './rock-pack';
import type { TerrainManifest } from './terrain';
import { loadGround } from './world-files';

let parts: NonNullable<ReturnType<typeof splitOpening>>;
const baked = (name: string) => readFileSync('public/world/' + name);
/** The bake as a player has it: the corners to the nearest 256th of a metre, everything else to the last bit. */
let corners: Float32Array;
beforeAll(() => {
  parts = splitOpening('public/world')!;
  corners = new Float32Array(Uint8Array.from(baked('terrain.pos.bin')).buffer).map(settle);
});
/** An older deployment has only the gzip files. */
let brotliHere = true;
afterEach(() => { vi.unstubAllGlobals(); brotliHere = true; });

function serve(broken = '') {
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const file = url.split('/').pop()!;
    const [part, end] = file.split('.') as [keyof typeof parts, string];
    const data = parts[part];
    // (the ride's own parts by their name, however they are packed)
    requests.push(data ? part : file);
    if (!data) return new Response(Uint8Array.from(readFileSync('public' + url)));
    if (end === 'br' && !brotliHere) return new Response('', { status: 404 });
    const own = part === broken ? Buffer.from('broken') : data;
    return new Response(Uint8Array.from(end === 'br' ? brotliCompressSync(own, { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } }) : gzipSync(own, { level: 1 })));
  });
  return requests;
}

function whole(buffers: Record<string, ArrayBuffer>) {
  for (const [name, data] of Object.entries(buffers)) {
    const want = name === 'terrain.pos.bin' ? Buffer.from(corners.buffer) : baked(name);
    expect(want.equals(new Uint8Array(data)), name).toBe(true);
  }
}

it('is small: what a first ride waits for, and all of it', () => {
  const kb = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(gz(v).length / 1000)]));
  expect(kb.outset!, JSON.stringify(kb)).toBeLessThan(400);
  expect(kb.survey!, JSON.stringify(kb)).toBeLessThan(150);
  expect(kb.along! + kb.land!, JSON.stringify(kb)).toBeLessThan(3300);
  // (and smaller again for a browser that unpacks Brotli)
  expect(br(parts.outset).length).toBeLessThan(gz(parts.outset).length * 0.95);
});

it.each([true, false])('delivers the baked mesh in order, waiting for all of it on Continue (opening %s)', async opening => {
  brotliHere = opening;
  const requests = serve();
  let exact!: () => Promise<void>;
  const result = await loadGround(true, opening, (...a) => { exact = a[3]; }, true);
  const { manifest, chunks, buffers } = result;
  expect(requests.includes('along')).toBe(!opening);
  expect(requests.includes('land')).toBe(!opening);
  const seen = [...chunks];
  if (opening) {
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.length).toBeLessThan(manifest.stream!.first.length);
    seen.push(...await result.track!());
    expect(seen.length).toBe(manifest.stream!.first.length);
    expect(requests).not.toContain('land');
    seen.push(...await result.remainder!());
  } else {
    expect(result.track).toBeUndefined();
    expect(result.remainder).toBeUndefined();
  }
  expect(seen).toHaveLength(manifest.chunks.length);
  expect(new Set(seen).size).toBe(seen.length);
  expect(requests).not.toContain('opening.bin.gz.bin');
  expect(requests).not.toContain('country.bin.gz.bin');
  await exact();
  whole(buffers);
});

it.each(['', 'survey', 'exact'])('places by the very fields that were baked, even with a bad %s', async broken => {
  const requests = serve(broken);
  const [ground, sky] = [baked('height.bin'), baked('probe.bin')];
  let manifest!: TerrainManifest, height!: ArrayBuffer, probe!: ArrayBuffer, exact!: () => Promise<void>;
  await loadGround(true, true, (...a) => { [manifest, height, probe, exact] = a; }, true);
  expect(requests).not.toContain('exact');
  const rough = new Float32Array(height), real = new Float32Array(Uint8Array.from(ground).buffer);
  expect(rough.every((v, i) => Math.abs(v - real[i]!) <= 1 / 8)).toBe(true);
  // (and the line it is laid by is the same line all the way round)
  const spans = (h: Float32Array) => surveyRail(new HeightField(manifest.height, h)).spans;
  expect(spans(rough)).toEqual(spans(real));
  // (in the same memory: the card's texture and whoever holds the heights have them too)
  await exact();
  expect(ground.equals(new Uint8Array(height))).toBe(true);
  expect(sky.equals(new Uint8Array(probe))).toBe(true);
  expect(requests.includes('height.bin.gz.bin')).toBe(!!broken);
});

it.each(['outset', 'along', 'land'])('recovers from a damaged %s without leaving holes, seams or duplicate chunks', async part => {
  const requests = serve(part);
  let exact!: () => Promise<void>;
  const result = await loadGround(true, true, (...a) => { exact = a[3]; }, true);
  const seen = [...result.chunks, ...(await result.track?.() ?? [])];
  expect(requests.includes('opening.bin.gz.bin')).toBe(part !== 'land');
  expect(new Set(seen).size).toBe(result.manifest.stream!.first.length);
  expect(seen.length).toBe(new Set(seen).size);
  await result.remainder!();
  expect(requests.includes('country.bin.gz.bin')).toBe(part === 'land');
  await exact();
  whole(result.buffers);
});
