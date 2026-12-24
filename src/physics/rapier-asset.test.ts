import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { externalizeRapier } from '../../tools/rapier-asset';

it('keeps the installed Rapier bindings and verifies their exact binary before splitting', () => {
  const dir = dirname(fileURLToPath(import.meta.resolve('@dimforge/rapier3d-compat')));
  const code = readFileSync(join(dir, 'rapier.mjs'), 'utf8');
  const wasm = readFileSync(join(dir, 'rapier_wasm3d_bg.wasm'));
  expect(() => externalizeRapier(code, wasm.subarray(1), 'url')).toThrow();
  const built = externalizeRapier(code, wasm, 'packed');
  expect(built.includes('AGFzbQ')).toBe(false);
  expect(built).toContain("[packed, 'gzip']");
  expect(built).toContain('fetch(rawWasm)');
  expect(built).toContain('instantiateStreaming');
});

it('accepts only the reviewed trimmed binary and matching glue and streams them under budget', () => {
  const dir = 'vendor/rapier';
  const wasm = readFileSync(join(dir, 'rapier_wasm3d_bg.wasm'));
  const code = readFileSync(join(dir, 'rapier.mjs'), 'utf8');
  const sums = readFileSync(join(dir, 'SHA256SUMS'), 'utf8');
  expect(gzipSync(wasm).byteLength).toBeLessThan(800000);
  expect(() => externalizeRapier(code, wasm.subarray(1), 'packed', sums)).toThrow('Unverified Rapier file');
  expect(() => externalizeRapier(code + ' ', wasm, 'packed', sums)).toThrow('Unverified Rapier file');
  const built = externalizeRapier(code, wasm, 'packed', sums, 'small');
  // (the smaller first, and the other whenever that cannot be had)
  expect(built).toContain("[[small, 'brotli'], [packed, 'gzip']]");
  expect(built).toContain("[packed, 'gzip']");
  expect(built).toContain('fetch(rawWasm)');
  expect(built).toContain('instantiateStreaming');
  expect(built).not.toContain('new URL("rapier_wasm3d_bg.wasm"');
});
