import type { TerrainManifest } from './terrain';
import type { FarManifest } from './farland';
import { MAP_N } from './far';
import { unpackMesh, type Buffers, type Chunk } from './mesh-pack';

/** The bake and the loader agree on byte lengths before making any typed views. */
export function groundSizes(m: TerrainManifest) {
  return {
    'terrain.pos.bin': m.verts * 12,
    'terrain.att.bin': m.verts * 4,
    'terrain.idx.bin': m.indices * 2,
    'height.bin': m.height.nx * m.height.nz * 4,
    'probe.bin': m.probe.nx * m.probe.ny * m.probe.nz * 4,
    'terrain.west.bin': m.verts,
  };
}

export function farSizes(f: FarManifest) {
  return {
    'far.pos.bin': f.verts * 16 + f.plain.v * 12,
    'far.att.bin': f.verts * 4,
    'far.idx.bin': (f.indices + f.plain.sectors.reduce((n, s) => n + s.i, 0)) * 2,
    'far.map.bin': MAP_N * MAP_N * 4,
  };
}

async function fetchWorld(name: string, packed: boolean): Promise<ArrayBuffer> {
  const url = `${import.meta.env.BASE_URL}world/${name}${packed ? '.gz.bin' : ''}`;
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  return packed ? new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : response.arrayBuffer();
}

async function groundFile<T>(name: string, packed: boolean, read: (data: ArrayBuffer) => T): Promise<T> {
  try {
    return read(await fetchWorld(name, packed));
  } catch {
    return read(await fetchWorld(name, !packed));
  }
}

function check(name: string, bytes: number, data: ArrayBuffer): ArrayBuffer {
  if (!bytes || data.byteLength !== bytes) throw new Error(`Wrong length for ${name}`);
  return data;
}

interface Ground {
  manifest: TerrainManifest;
  buffers: Buffers;
  chunks: Chunk[];
  track?: () => Promise<Chunk[]>;
  remainder?: () => Promise<Chunk[]>;
}

export async function loadGround(
  packed = typeof DecompressionStream !== 'undefined', opening: boolean | Promise<boolean> = false,
  onFields?: (manifest: TerrainManifest, height: ArrayBuffer, probe: ArrayBuffer) => void,
  stage = false,
): Promise<Ground> {
  const manifest = await groundFile('manifest.json', packed, (data) => {
    const m = JSON.parse(new TextDecoder().decode(data)) as TerrainManifest;
    if (!Array.isArray(m.chunks) || !Object.values(groundSizes(m)).every(n => n > 0)) throw new Error('Invalid terrain manifest');
    return m;
  });
  const buffers: Buffers = {};
  const sizes = groundSizes(manifest);
  const read = async (name: keyof typeof sizes) => {
    buffers[name] = await groundFile(name, packed, data => check(name, sizes[name], data));
  };
  const mesh = ['terrain.pos.bin', 'terrain.idx.bin', 'terrain.att.bin', 'terrain.west.bin'] as const;
  const maps = Promise.all([read('height.bin'), read('probe.bin')]).then(() =>
    onFields?.(manifest, buffers['height.bin']!, buffers['probe.bin']!));
  const all = manifest.chunks;
  const stream = packed && manifest.stream;
  if (!stream) {
    await Promise.all([maps, ...mesh.map(read)]);
    return { manifest, buffers, chunks: all };
  }

  for (const key of mesh) buffers[key] = new ArrayBuffer(sizes[key]);
  const first = new Set(stream.first);
  const near = all.filter((_, i) => first.has(i));
  const away = all.filter((_, i) => !first.has(i));
  const load = async (name: string, chunks: Chunk[]) => {
    const data = new Uint8Array(await fetchWorld(name, true));
    await unpackMesh(chunks, buffers, data);
  };
  // A missing transport file must leave the ordinary bake usable.
  let complete = false;
  const fallback = async () => {
    await Promise.all(mesh.map(read));
    complete = true;
  };
  const remainder = async () => {
    if (!complete) {
      try { await load('country.bin', away); }
      catch { await fallback(); }
    }
    return away;
  };
  const corridor = async () => {
    try { await load('opening.bin', near); }
    catch { await fallback(); }
  };
  const start = async () => {
    if (stage) {
      try {
        const data = new Uint8Array(await fetchWorld('ride.bin', true));
        const mask = data.subarray(0, near.length);
        if (mask.length !== near.length || !mask.includes(1) || mask.some(b => b > 1)) throw new Error('Invalid ride mask');
        const chunks = near.filter((_, i) => mask[i]);
        const rest = near.filter((_, i) => !mask[i]);
        await unpackMesh(chunks, buffers, data.subarray(mask.length));
        const track = async () => {
          try { await load('track.bin', rest); }
          catch { await corridor(); }
          return rest;
        };
        return { chunks, track };
      } catch { /* Retry with the intact corridor below. */ }
    }
    await corridor();
    return { chunks: near, track: undefined };
  };
  const [, { chunks, track }] = await Promise.all([maps, start()]);
  if (complete) return { manifest, buffers, chunks: all };
  if (await opening) return { manifest, buffers, chunks, track, remainder };
  await track?.();
  await remainder();
  return { manifest, buffers, chunks: all };
}

export async function farFile(name: string, bytes: number): Promise<ArrayBuffer> {
  return groundFile(name, typeof DecompressionStream !== 'undefined', data => check(name, bytes, data));
}
