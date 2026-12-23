// Rapier js-v0.21.0, Apache-2.0. Use its DIM3 wrappers with the glue
// generated for our WASM. No fallback to a different ABI at run time.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const src = 'tmp/rapier-js/bindings/typescript/src.ts', dst = 'tmp/rapier-min/ts';
const api = readFileSync('tmp/rapier-min/pkg/rapier_wasm3d.js', 'utf8');
const present = new Set([...api.matchAll(/export (?:class|function|const) (\w+)/g)].map(m => m[1]));
const absent = new Set();
for (const path of readdirSync(src, { recursive: true }).sort()) {
  if (!path.endsWith('.ts')) continue;
  const output = join(dst, path);
  mkdirSync(dirname(output), { recursive: true });
  // Same filter as the upstream rapier-compat/gen_src.sh.
  const ts = readFileSync(join(src, path), 'utf8');
  let skip = false;
  const text = ts.split('\n').filter(line => {
    if (line.includes('#if DIM2')) skip = true;
    if (line.includes('#endif')) skip = false;
    return !skip;
  }).join('\n');
  for (const [name] of text.matchAll(/\bRaw[A-Z][a-zA-Z0-9]+\b/g)) if (!present.has(name)) absent.add(name);
  writeFileSync(output, text);
}

// Some unused high-level methods still reference removed classes. Fail
// explicitly if anyone attempts to use those APIs in the trimmed build.
writeFileSync(dst + '/raw.ts', `export * from '../pkg/rapier_wasm3d.js';
function unsupported(name: string) {
  function fail(): never { throw Error(name + ' needs the stock Rapier build'); }
  return new Proxy(fail, { get: fail });
}
` + [...absent].sort().map(k => `export const ${k} = unsupported('${k}');`).join('\n'));
writeFileSync(dst + '/init.ts', `import start from '../pkg/rapier_wasm3d.js';
export async function init(bytes?: BufferSource) { await start({ module_or_path: bytes }); }
`);
await build({
  entryPoints: [dst + '/rapier.ts'], bundle: true, format: 'esm', platform: 'browser',
  outfile: 'tmp/rapier-min/pkg/rapier.mjs', target: 'es2022', minify: true,
  banner: { js: '/*! Rapier js-v0.21.0, Apache-2.0. Modified for Brasscap. See vendor/rapier and tools/rapier. */' },
});
