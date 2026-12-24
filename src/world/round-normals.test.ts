import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { breather, roundedNormals } from './round-normals';
import type { TerrainManifest } from './terrain';

/** As it was first written, over the whole list at once. */
function plainly(pos: Float32Array, idx: Uint16Array, chunks: { vo: number; v: number; io: number; i: number }[]): Int8Array {
  const n = pos.length / 3;
  const acc = new Float32Array(n * 3);
  for (const c of chunks) {
    for (let t = c.io; t < c.io + c.i; t += 3) {
      const a = c.vo + idx[t]!;
      const b = c.vo + idx[t + 1]!;
      const d = c.vo + idx[t + 2]!;
      const ax = pos[a * 3]!, ay = pos[a * 3 + 1]!, az = pos[a * 3 + 2]!;
      const ux = pos[b * 3]! - ax, uy = pos[b * 3 + 1]! - ay, uz = pos[b * 3 + 2]! - az;
      const vx = pos[d * 3]! - ax, vy = pos[d * 3 + 1]! - ay, vz = pos[d * 3 + 2]! - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, d]) {
        acc[k * 3] += nx;
        acc[k * 3 + 1] += ny;
        acc[k * 3 + 2] += nz;
      }
    }
  }
  // pool the sums of vertices that stand at one place (to a sixteenth of a metre)
  const first = new Map<number, number>();
  const rep = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const key = (Math.round(pos[i * 3]! * 16) + 8192) * 1073741824 + (Math.round(pos[i * 3 + 1]! * 16) + 4096) * 32768 + (Math.round(pos[i * 3 + 2]! * 16) + 8192);
    const j = first.get(key);
    if (j === undefined) {
      first.set(key, i);
      rep[i] = i;
    } else {
      rep[i] = j;
      acc[j * 3] += acc[i * 3]!;
      acc[j * 3 + 1] += acc[i * 3 + 1]!;
      acc[j * 3 + 2] += acc[i * 3 + 2]!;
    }
  }
  const out = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const j = rep[i]!;
    const x = acc[j * 3]!, y = acc[j * 3 + 1]!, z = acc[j * 3 + 2]!;
    const l = Math.hypot(x, y, z) || 1;
    out[i * 4] = Math.round((x / l) * 127);
    out[i * 4 + 1] = Math.round((y / l) * 127);
    out[i * 4 + 2] = Math.round((z / l) * 127);
  }
  return out;
}

const read = (name: string) => {
  const b = readFileSync('public/world/' + name);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

describe('the rounded normals of the ground', () => {
  it.skipIf(!existsSync('public/world/terrain.pos.bin'))('are those of the plain sums, to the byte, for each part of the bake', async () => {
    const m: TerrainManifest = JSON.parse(readFileSync('public/world/manifest.json', 'utf8'));
    const pos = new Float32Array(read('terrain.pos.bin'));
    const idx = new Uint16Array(read('terrain.idx.bin'));
    const first = new Set(m.stream!.first);
    let same = 0;
    for (const part of [m.chunks.filter((_, i) => first.has(i)), m.chunks.filter((_, i) => !first.has(i))]) {
      const got = await roundedNormals(pos, idx, [...part].reverse(), breather(Infinity));
      const want = plainly(pos, idx, part);
      for (const c of part) {
        if (Buffer.compare(new Uint8Array(got.buffer, c.vo * 4, c.v * 4), new Uint8Array(want.buffer, c.vo * 4, c.v * 4))) throw new Error(`chunk at ${c.vo} differs`);
        same++;
      }
    }
    expect(same).toBe(m.chunks.length);
    expect(same).toBeGreaterThan(0);
  });

  it('are the same with a frame let through at every step', async () => {
    const pos = new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1]);
    const idx = new Uint16Array([0, 1, 2, 0, 1, 2]);
    const parts = [{ vo: 0, v: 3, io: 0, i: 3 }, { vo: 3, v: 3, io: 3, i: 3 }];
    let waits = 0;
    const got = await roundedNormals(pos, idx, parts, () => (waits++, Promise.resolve()));
    expect(waits).toBe(6);
    expect([...got]).toEqual([...plainly(pos, idx, parts)]);
  });
});
