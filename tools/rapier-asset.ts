// Both Rapier builds stream a separate binary with their own matching glue.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { unlzma } from '../src/base/unlzma';
import { br, gz } from './pack-twice';

export function externalizeRapier(code: string, wasm: Buffer, packedUrl: string, sums?: string, smallUrl?: string, smallestUrl?: string): string {
  const inline = /[\w$]+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/;
  const url = 'new URL("rapier_wasm3d_bg.wasm",import.meta.url)';
  if (sums) {
    for (const [file, data] of [['rapier.mjs', code], ['rapier_wasm3d_bg.wasm', wasm]] as const) {
      const hash = createHash('sha256').update(data).digest('hex');
      if (!sums.split(/\r?\n/).includes(hash + '  ' + file)) throw Error('Unverified Rapier file ' + file);
    }
    if (!code.includes(url)) throw Error('Check generated Rapier initializer');
  } else {
    const match = inline.exec(code);
    if (!match || !wasm.equals(Buffer.from(match[1]!, 'base64'))) throw Error('Check Rapier bindings against the shipped WASM');
  }
  // Send a real WASM Response so wasm-bindgen can instantiate while the bytes
  // arrive. Keep the ordinary .wasm usable without gzip streams or on a 404.
  return `import rawWasm from './rapier_wasm3d_bg.wasm?url';
${smallestUrl ? `import { fetchSmall, slowLine } from '../../src/base/slow-line';\nimport { brotli } from '../../src/base/unpack';\n` : ''}async function physicsBinary() {
${smallestUrl ? `  // (a slow line, and a browser that would take gzip: a quarter less, unpacked in a thread of our own)
  if (!brotli && slowLine()) {
    const data = await fetchSmall(${smallestUrl});
    if (data) return new Response(data, { headers: { 'Content-Type': 'application/wasm' } });
  }
` : ''}  if (typeof DecompressionStream !== 'undefined') {
    // (Brotli is a fifth smaller, where the browser unpacks it itself: src/base/unpack.ts)
    for (const [url, format] of [${smallUrl ? `[${smallUrl}, 'brotli'], ` : ''}[${packedUrl}, 'gzip']]) {
      try {
        const unpack = new DecompressionStream(format);
        const r = await fetch(url);
        if (r.ok && r.body) return new Response(r.body.pipeThrough(unpack), {
          headers: { 'Content-Type': 'application/wasm' }
        });
      } catch {}
    }
  }
  return fetch(rawWasm);
}
` + code.replace(sums ? url : inline, 'physicsBinary()');
}

export function rapierAsset(): Plugin {
  const stock = process.env.VITE_STOCK_RAPIER === '1';
  const dir = resolve('vendor/rapier');
  return {
    name: 'rapier-stream',
    apply: 'build',
    enforce: 'pre',
    config() {
      if (!stock) return { resolve: { alias: { '@dimforge/rapier3d-compat': join(dir, 'rapier.mjs') } } };
    },
    buildStart() {
      if (stock) return;
      const source = ['LICENSE-RAPIER', 'LICENSE', 'THIRD-PARTY.txt'].map(f => readFileSync(join(dir, f), 'utf8')).join('\n');
      this.emitFile({ type: 'asset', fileName: 'rapier-LICENSE.txt', source });
    },
    transform(code, id) {
      if (stock ? !id.endsWith('/@dimforge/rapier3d-compat/dist/rapier.mjs') : id !== join(dir, 'rapier.mjs')) return;
      const sums = stock ? undefined : readFileSync(join(dir, 'SHA256SUMS'), 'utf8');
      const wasm = readFileSync(join(dirname(id), 'rapier_wasm3d_bg.wasm'));
      const ref = this.emitFile({ type: 'asset', name: 'physics.gz.bin', source: gz(wasm) });
      const small = this.emitFile({ type: 'asset', name: 'physics.br.bin', source: br(wasm) });
      let smallest: string | undefined;
      if (!stock) {
        const source = readFileSync(join(dir, 'physics.lzma'));
        if (!wasm.equals(unlzma(source))) throw Error('vendor/rapier/physics.lzma is of another binary: python3 tools/pack-lzma.py');
        smallest = 'import.meta.ROLLUP_FILE_URL_' + this.emitFile({ type: 'asset', name: 'physics.lzma.bin', source });
      }
      return externalizeRapier(code, wasm, 'import.meta.ROLLUP_FILE_URL_' + ref, sums, 'import.meta.ROLLUP_FILE_URL_' + small, smallest);
    },
  };
}
