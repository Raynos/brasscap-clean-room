// What a new player's line has to carry before the title moves, and before the train can be ridden: read from a build,
// with no browser. `phone.mjs load --wire` says what a page really asked for; when the two disagree, this list is wrong.
//
//   node docs/v3/checks/opening-bytes.mjs [dist] [--max=KB] [--drifter=drifter-h] [--br]
//
// Counted as a browser gets it that unpacks no Brotli itself (Chrome, December 2026), from a host that sends gzip; --br: as
// one that does.
// Ends with 1 if the ride takes more than --max.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const dist = resolve(args.find((a) => !a.startsWith('--')) ?? 'dist');
const who = opt('drifter', 'drifter-h');
const br = args.includes('--br') ? 'br' : 'gz';
const max = Number(opt('max', Infinity));

const text = /\.(js|css|html|svg|json)$/;
const kb = (f) => {
  const b = readFileSync(join(dist, f));
  return (text.test(f) ? gzipSync(b, { level: 6 }).length : b.length) / 1000;
};
const assets = readdirSync(join(dist, 'assets'));
const named = (start, end) => {
  const found = assets.filter((f) => f.startsWith(start + '-') && f.endsWith(end));
  if (found.length !== 1) throw new Error(`${found.length} files like assets/${start}-*${end}`);
  return 'assets/' + found[0];
};
/** A chunk, and all it cannot run without. */
const closure = (file, into = new Set()) => {
  if (into.has(file)) return into;
  into.add(file);
  for (const [, f] of readFileSync(join(dist, file), 'utf8').matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)) closure('assets/' + f, into);
  return into;
};
const styles = (start) => assets.filter((f) => f.startsWith(start + '-') && f.endsWith('.css')).map((f) => 'assets/' + f);

const index = named('index', '.js');
const title = ['index.html', index, ...styles('index'), 'loading-p.jpg'];
const code = new Set([...closure(named('gfx', '.js')), ...closure(named('game', '.js')), ...closure(named('ride-world', '.js')), ...closure(named('folk', '.js')), named('surface-thread', '.js'), named('unlzma-thread', '.js')]);
for (const f of title) code.delete(f);

const parts = {
  'the title': title,
  code: [...code, ...styles('game'), ...styles('lost')],
  physics: [named(br === 'br' ? 'physics.br' : 'physics.lzma', '.bin')],
  ground: ['world/manifest.json.gz.bin', `world/survey.${br}.bin`, `world/outset.${br}.bin`, 'packs/lamps.ride.pack'],
  rider: [`people/${who}.bin`, `people/${who}-color.webp`, `people/${who}-detail.webp`, 'people/locks.ride.bin'],
  bandits: ['people/tin-hand.ride.gang'],
  'the choice': ['title/courier.webp', 'title/spike.webp', 'title/survey.webp', 'audio/door.mp3'],
};
let all = 0;
for (const [name, files] of Object.entries(parts)) {
  const lost = files.filter((f) => !existsSync(join(dist, f)));
  if (lost.length) throw new Error('not in this build: ' + lost.join(', '));
  const sizes = files.map((f) => [f, kb(f)]).sort((a, b) => b[1] - a[1]);
  const sum = sizes.reduce((n, [, s]) => n + s, 0);
  all += sum;
  console.log(name.padEnd(12), String(Math.round(sum)).padStart(6), 'KB ', sizes.slice(0, 5).map(([f, s]) => `${f.split('/').pop()} ${Math.round(s)}`).join(', '));
}
console.log('all'.padEnd(12), String(Math.round(all)).padStart(6), 'KB ', `${(all / 200).toFixed(1)} s of a 1.6 Mbit/s line, carrying nothing else`);
if (all > max) {
  console.error(`over the ${max} KB it may take`);
  process.exit(1);
}
