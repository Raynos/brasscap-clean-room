// Rapier 0.21.0 ships the identical binary in its compat module and beside it.
// Keep its own JS bindings and streaming initializer. Only the transport changes.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

export function externalizeRapier(code: string, wasm: Buffer, packedUrl: string): string {
  const inline = /[\w$]+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/;
  const match = inline.exec(code);
  if (!match || !wasm.equals(Buffer.from(match[1]!, 'base64'))) throw new Error('Check Rapier bindings against the shipped WASM');
  // Send a real WASM Response so wasm-bindgen can instantiate while the bytes
  // arrive. Keep the ordinary .wasm usable without gzip streams or on a 404.
  return `import rawWasm from './rapier_wasm3d_bg.wasm?url';
async function physicsBinary() {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const r = await fetch(${packedUrl});
      if (r.ok && r.body) return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), {
        headers: { 'Content-Type': 'application/wasm' }
      });
    } catch {}
  }
  return fetch(rawWasm);
}
` + code.replace(inline, 'physicsBinary()');
}

export function rapierAsset(): Plugin {
  return {
    name: 'rapier-stream',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/@dimforge/rapier3d-compat/dist/rapier.mjs')) return;
      const wasm = readFileSync(join(dirname(id), 'rapier_wasm3d_bg.wasm'));
      const ref = this.emitFile({ type: 'asset', name: 'physics.gz.bin', source: gzipSync(wasm) });
      return externalizeRapier(code, wasm, 'import.meta.ROLLUP_FILE_URL_' + ref);
    },
  };
}
