import { readFileSync } from 'node:fs';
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
  expect(built).toContain('fetch(packed)');
  expect(built).toContain('fetch(rawWasm)');
  expect(built).toContain('instantiateStreaming');
});
