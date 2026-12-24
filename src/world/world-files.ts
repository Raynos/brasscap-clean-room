import { fetchPacked } from '../base/unpack';
import { steady } from '../core/steady';
import type { TerrainManifest } from './terrain';
import type { FarManifest } from './farland';
import { MAP_N } from './far';
import { unpackMesh, type Buffers, type Chunk } from './mesh-pack';
import { settle, unpackRock } from './rock-pack';
import { finishSurvey, readSurvey } from './survey-pack';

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
  return steady(url, (response) => {
    if (!response.body) throw new Error(`${url}: empty`);
    return packed ? new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : response.arrayBuffer();
  });
}

/** A part of the bake that the build made for the ride: tools/ride-ground.ts. */
const fetchPart = (part: string): Promise<ArrayBuffer> => fetchPacked(`${import.meta.env.BASE_URL}world/${part}`);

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
  /** Fetch what `track` unpacks, ahead of it. */
  askTrack?: () => Promise<unknown>;
  /** The same for `remainder`. */
  askGround?: () => Promise<unknown>;
  remainder?: () => Promise<Chunk[]>;
}

export async function loadGround(
  packed = typeof DecompressionStream !== 'undefined', opening: boolean | Promise<boolean> = false,
  /** `exact` brings the two fields to the bake's own last bit, where they are: before anything is placed by them for good. */
  onFields?: (manifest: TerrainManifest, height: ArrayBuffer, probe: ArrayBuffer, exact: () => Promise<void>) => void,
  stage = false,
  /** The first of the rock is here, whoever is to ride over it. */
  onRock?: () => void,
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
  const all = manifest.chunks;
  const stream = packed && manifest.stream;
  let exact = async (): Promise<void> => {};
  const maps = (async () => {
    if (stage && stream) {
      try {
        const f = readSurvey(new Uint8Array(await fetchPart('survey')), manifest.height, sizes['probe.bin']);
        buffers['height.bin'] = f.height;
        buffers['probe.bin'] = f.probe;
        exact = async () => {
          try {
            finishSurvey(new Uint8Array(await fetchPart('exact')), f.height, f.probe);
          } catch {
            // (the fields as they were baked, into the memory that is already in use)
            const whole = async (name: 'height.bin' | 'probe.bin', to: ArrayBuffer) =>
              new Uint8Array(to).set(new Uint8Array(await groundFile(name, packed, data => check(name, sizes[name], data))));
            await Promise.all([whole('height.bin', f.height), whole('probe.bin', f.probe)]);
          }
        };
      } catch { /* Missing or older transport. Use the complete baked fields. */ }
    }
    if (!buffers['height.bin']) await Promise.all([read('height.bin'), read('probe.bin')]);
    onFields?.(manifest, buffers['height.bin']!, buffers['probe.bin']!, exact);
  })();
  if (!stream) {
    await Promise.all([maps, ...mesh.map(read)]);
    onRock?.();
    return { manifest, buffers, chunks: all };
  }

  for (const key of mesh) buffers[key] = new ArrayBuffer(sizes[key]);
  const first = new Set(stream.first);
  const near = all.filter((_, i) => first.has(i));
  const away = all.filter((_, i) => !first.has(i));
  /** Corners as the smaller files have them (rock-pack.ts), whichever file they came in: two chunks that meet must agree. */
  const settled = (chunks: Chunk[]) => {
    const pos = new Float32Array(buffers['terrain.pos.bin']!);
    for (const c of chunks) for (let i = c.vo * 3; i < (c.vo + c.v) * 3; i++) pos[i] = settle(pos[i]!);
  };
  // A missing transport file must leave the ordinary bake usable.
  let complete = false;
  const fallback = async () => {
    await Promise.all(mesh.map(read));
    if (stage) settled(all);
    complete = true;
  };
  const load = async (name: string, chunks: Chunk[]) => {
    await unpackMesh(chunks, buffers, new Uint8Array(await fetchWorld(name, true)));
    if (stage) settled(chunks);
  };
  let land: Promise<ArrayBuffer> | undefined;
  const askLand = () => (land ??= fetchPart('land'));
  const askGround = async () => void (stage && !complete && (await askLand().catch(() => {})));
  const remainder = async () => {
    if (complete) return away;
    if (stage) {
      try {
        await unpackRock(away, buffers, new Uint8Array(await askLand()));
        return away;
      } catch { /* The bake's own file of it, below. */ }
    }
    try { await load('country.bin', away); }
    catch { await fallback(); }
    return away;
  };
  const corridor = async () => {
    try { await load('opening.bin', near); }
    catch { await fallback(); }
  };
  const start = async () => {
    if (stage) {
      try {
        const data = new Uint8Array(await fetchPart('outset'));
        const mask = data.subarray(0, near.length);
        if (mask.length !== near.length || !mask.includes(1) || mask.some(b => b > 1)) throw new Error('Invalid ride mask');
        const chunks = near.filter((_, i) => mask[i]);
        const rest = near.filter((_, i) => !mask[i]);
        await unpackRock(chunks, buffers, data.subarray(mask.length));
        let along: Promise<ArrayBuffer> | undefined;
        const ask = () => (along ??= fetchPart('along'));
        const track = async () => {
          try { await unpackRock(rest, buffers, new Uint8Array(await ask())); }
          catch { await corridor(); }
          return rest;
        };
        return { chunks, track, askTrack: () => ask().catch(() => {}) };
      } catch { /* Retry with the intact corridor below. */ }
    }
    await corridor();
    return { chunks: near, track: undefined, askTrack: undefined };
  };
  const [, { chunks, track, askTrack }] = await Promise.all([maps, start()]);
  onRock?.();
  if (complete) return { manifest, buffers, chunks: all };
  if (await opening) return { manifest, buffers, chunks, track, askTrack, askGround, remainder };
  await track?.();
  await remainder();
  return { manifest, buffers, chunks: all };
}

export async function farFile(name: string, bytes: number): Promise<ArrayBuffer> {
  return groundFile(name, typeof DecompressionStream !== 'undefined', data => check(name, bytes, data));
}
