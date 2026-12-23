// Does the slowing of `phone.mjs load --workers` do what it says? The same busy loop on
// the page and in a worker, at 1x and 4x, first with Chrome's slowing alone, then with
// lib/workers.js holding the answer back; then a worker that answers at once, to see what
// a small message pays. No server needed.   node docs/v3/checks/workers-proof.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch, load } from './lib/chrome.mjs';

const WORKERS = readFileSync(join(HERE, 'workers.js'), 'utf8');
const LOOP = 'let x = 0; for (let i = 0; i < 1e8; i++) x = (x * 31 + i) | 0;';
const PAGE = `(() => { const t = performance.now(); ${LOOP} return Math.round(performance.now() - t + 0 * x); })()`;
// from asking to hearing, as the page has it
const ask = (body) => `new Promise((r) => { const w = new Worker(URL.createObjectURL(new Blob([${JSON.stringify(`onmessage = () => { ${body} };`)}])));
  const t = performance.now(); const seen = []; w.onmessage = (e) => { seen.push([typeof e.data, Math.round(performance.now() - t)]); if (typeof e.data !== 'number') { w.terminate(); r(seen); } }; w.postMessage(0); })`;
const BUSY = ask(`postMessage(0.5); ${LOOP} postMessage({ x });`), QUICK = ask('postMessage({})');

const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
try {
  const P = await B.page({ screen: 'phone', clock: false });
  // (once through first, so that no reading pays for the engine warming to the loop)
  await P.eval(PAGE); await P.eval(BUSY);
  const row = async (name) => console.log(name.padEnd(34), 'page', await P.eval(PAGE), '| worker', JSON.stringify(await P.eval(BUSY)), '| quick', JSON.stringify(await P.eval(QUICK)), '| load', load());
  for (let i = 0; i < 2; i++) { await P.slow(1); await row('1x'); await P.slow(4); await row("4x, Chrome's own"); }
  await P.eval(WORKERS + '; window.__hold = { k: 4 }; 1');
  for (let i = 0; i < 2; i++) await row('4x, and answers held back');
} finally { await B.close(); }
