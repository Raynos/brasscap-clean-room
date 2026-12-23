// The wire changes no number: what the packer wrote is what the game holds.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { splitPack } from '../../../tools/ride-packs';
import { pack, packLength, unpack, type Run } from './pack-bytes';
import { PACK_NAMES, readPack, runsOf } from './packs';
import { packFile } from './packs.node';
import { splitPacks } from './ride-detail';

/** A pack of made-up numbers, all of them possible ones, the widest steps included. */
function madeUp(seed: number): { raw: Uint8Array; runs: Run[] } {
  let s = seed;
  const r = (n: number) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
  const runs: Run[] = [];
  let at = 0;
  for (let l = 0; l < 7; l++) {
    const n = 3 + r(200), k = 3 * (1 + r(150)), i = at + n * 16;
    runs.push([at, n, i, k]);
    at = (i + k * 2 + 3) & ~3;
  }
  const raw = new Uint8Array(at);
  for (const [v, n, i, k] of runs as [number, number, number, number][]) {
    for (let e = 0; e < n; e++) for (let b = 0; b < 14; b++) raw[v + e * 16 + b] = [r(256), 0, 255][r(3)]!;
    for (let b = 0; b < k * 2; b++) raw[i + b] = [r(256), 0, 255][r(3)]!;
  }
  return { raw, runs };
}

it('gives every byte back, whichever way it was written', () => {
  for (let seed = 1; seed < 9; seed++) {
    const { raw, runs } = madeUp(seed);
    expect(packLength(runs)).toBe(raw.length);
    for (const way of [0, 1, 2]) {
      let n = 0;
      const wire = pack(raw, runs, () => (n++ === way ? 0 : 1));
      const back = new Uint8Array(raw.length);
      unpack(wire, runs, back);
      expect(Buffer.compare(back, raw), `seed ${seed}, way ${way}`).toBe(0);
    }
  }
});

it('writes nothing when some of it is missing', () => {
  const { raw, runs } = madeUp(3);
  const wire = pack(raw, runs, (b) => b.length);
  const back = new Uint8Array(raw.length);
  for (const bad of [wire.subarray(0, wire.length - 1), wire.subarray(1), new Uint8Array(0), raw]) expect(() => unpack(bad, runs, back)).toThrow('Short pack');
  expect(back.every((b) => b === 0)).toBe(true);
});

it('is the same pack in one file or in two', () => {
  for (const name of PACK_NAMES) {
    const whole = new Uint8Array(readPack(name, gunzipSync(readFileSync(packFile(name)))));
    // (every level has a corner somewhere and names no corner it has not got)
    for (const [v, n, i, k] of runsOf(name) as [number, number, number, number][]) {
      expect(new Uint8Array(whole.buffer, v, n * 16).some((b) => b > 0)).toBe(true);
      expect(new Uint16Array(whole.buffer, i, k).reduce((m, x) => Math.max(m, x), 0)).toBe(n - 1);
    }
    if (!splitPacks.includes(name)) continue;
    const { ride, detail } = splitPack('public', name);
    const two = new Uint8Array(readPack(name, gunzipSync(ride), 'ride'));
    expect(Buffer.compare(two, whole), name).not.toBe(0);
    unpack(gunzipSync(detail), runsOf(name, 'detail'), two);
    expect(Buffer.compare(two, whole), name).toBe(0);
  }
});
