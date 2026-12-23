import type { TerrainManifest } from './terrain';
import type { FarManifest } from './farland';
import { MAP_N } from './far';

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

export async function loadGround(packed = typeof DecompressionStream !== 'undefined') {
  const manifest = await groundFile('manifest.json', packed, (data) => {
    const m = JSON.parse(new TextDecoder().decode(data)) as TerrainManifest;
    if (!Array.isArray(m.chunks) || !Object.values(groundSizes(m)).every(n => n > 0)) throw new Error('Invalid terrain manifest');
    return m;
  });
  const buffers: Record<string, ArrayBuffer> = {};
  await Promise.all(Object.entries(groundSizes(manifest)).map(async ([name, bytes]) => {
    buffers[name] = await groundFile(name, packed, data => check(name, bytes, data));
  }));
  return { manifest, buffers };
}

export async function farFile(name: string, bytes: number): Promise<ArrayBuffer> {
  return groundFile(name, typeof DecompressionStream !== 'undefined', data => check(name, bytes, data));
}
