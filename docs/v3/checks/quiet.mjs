// The start of the game, timed on a quiet Mac, as one command and one table, so that two
// builds can be laid side by side. About eight minutes, one browser at a time.
//   node docs/v3/checks/lib/serve.mjs      (the built game; leave it running)
//   node docs/v3/checks/quiet.mjs [--runs=3] [--tag=ninth]
// First it proves that the slowing slows; if a worker is not about four times slower it
// stops there. The table goes to the screen and to .shots/checks/quiet-<tag>.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE } from './lib/chrome.mjs';

const OUT = join(HERE, '../../../..', '.shots/checks');
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const RUNS = +opt('runs', 3), TAG = opt('tag', 'now');
const idle = () => execFileSync('sh', ['-c', 'top -l 2 -s 1 -n 0 | grep "CPU usage" | tail -1']).toString().match(/([\d.]+)% idle/)?.[1] ?? '?';
const run = (file, ...a) => { const r = spawnSync('node', [join(HERE, '..', file), ...a], { encoding: 'utf8' }); if (r.status) throw new Error(`${file} ${a.join(' ')}: ${(r.stderr || r.stdout).slice(-400)}`); return r.stdout; };

const proof = run('workers-proof.mjs').trim().split('\n').filter((l) => / worker /.test(l));
const work = (l) => +l.match(/\["object",(\d+)\]/)[1], page = (l) => +l.match(/page (\d+)/)[1];
const avg = (n, f) => { const x = proof.filter((l) => l.startsWith(n)).map(f); return x.reduce((s, v) => s + v, 0) / x.length; };
const by = { page: avg("4x, Chrome's own", page) / avg('1x', page), chrome: avg("4x, Chrome's own", work) / avg('1x', work), held: avg('4x, and answers', work) / avg('1x', work) };
console.log(`busy loop at 4x: page ${by.page.toFixed(1)} times slower, worker ${by.chrome.toFixed(1)}, worker held back ${by.held.toFixed(1)}`);
if (by.held < 3.4 || by.held > 5) { console.log('the worker is not about four times slower: no table'); process.exit(1); }

const CASES = [
  ['4x, no line limit', RUNS, []],
  ['4x, workers slowed too', RUNS, ['--workers']],
  ['1.6 Mbit/s, quick tap', RUNS, ['--net=1.6']],
  ['1.6 Mbit/s, after 15 s', RUNS, ['--net=1.6', '--wait=15']],
  ['1.6 Mbit/s, workers too', 1, ['--net=1.6', '--workers']],
];
const L = ['| Simulated phone         | Wait, ms | Opened | Spread | Runs | Load     | Idle |',
  '|-------------------------|---------:|-------:|-------:|-----:|----------|-----:|'];
let mb = 0;
for (const [i, [name, times, a]] of CASES.entries()) {
  const free = idle(), tag = `quiet_${TAG}_${i}`;
  run('phone.mjs', 'load', `--times=${times}`, `--tag=${tag}`, ...a);
  const r = JSON.parse(readFileSync(join(OUT, 'phone.json'), 'utf8'))['load_' + tag][0], w = r.waits.map((x) => x[0]);
  mb = r.gzipMb;
  const cells = [name.padEnd(23), String(r.middle.waitMs).padStart(8), ((r.middle.playableMs / 1000).toFixed(1) + ' s').padStart(6), String(Math.max(...w) - Math.min(...w)).padStart(6), String(w.length).padStart(4), (r.waits[0][1] + ' to ' + r.waits.at(-1)[2]).padEnd(8), (Math.round(free) + '%').padStart(4)];
  L.push('| ' + cells.join(' | ') + ' |');
  console.log(L.at(-1));
}
const lit = JSON.parse(run('first-lit.mjs').trim().split('\n').at(-1));
L.push('', 'Wait: from the choice of drifter to a playable game, middle of the runs. Opened: the',
  'same moment, counted from opening the page. Spread: slowest less fastest, ms.', `${mb} MB on the line (gzip) by the time it is playable.`,
  `4x, no limit, one run: playable at ${lit.playableMs} ms, black from ${lit.blackFrom}, first dim picture ${lit.dimFrom}, lit ${lit.litFrom} (load ${lit.load.join(' to ')}).`,
  'Simulated. Not proved: heat, real memory pressure, a real iPhone.');
writeFileSync(join(OUT, `quiet-${TAG}.md`), L.join('\n') + '\n');
console.log('\n' + L.join('\n'));
