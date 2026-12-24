// The packing a slow line gets its physics in.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { lineSpeed } from './slow-line';
import { unlzma } from './unlzma';

const packed = readFileSync('vendor/rapier/physics.lzma');

it('gives back the physics byte for byte, from a quarter less than gzip', () => {
  const wasm = readFileSync('vendor/rapier/rapier_wasm3d_bg.wasm');
  expect(wasm.equals(unlzma(packed))).toBe(true);
  expect(packed.length).toBeLessThan(420_000);
});

it('says so when a file is cut short or is something else', () => {
  expect(() => unlzma(packed.subarray(0, 200_000))).toThrow();
  expect(() => unlzma(new TextEncoder().encode('<!doctype html><title>404</title>'))).toThrow();
});

it('tells a slow line by the largest file that came down it', () => {
  const small = { encodedBodySize: 2000, responseStart: 100, responseEnd: 600 };
  expect(lineSpeed([small])).toBe(Infinity); // (says nothing: it was mostly waiting)
  expect(lineSpeed([small, { encodedBodySize: 106_000, responseStart: 350, responseEnd: 1200 }])).toBeCloseTo(124.7, 0);
  expect(lineSpeed([small, { encodedBodySize: 106_000, responseStart: 0, responseEnd: 1200 }])).toBe(Infinity);
});
