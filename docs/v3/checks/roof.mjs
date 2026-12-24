// The first half minute on the roof, as a new player has it: a new game by its own buttons on a slow phone and a slow line,
// every long frame after the first picture, and what ran in it.
//   node docs/v3/checks/roof.mjs [--screen=phone] [--slow=4] [--net=1.6] [--secs=30] [--over=50] [--list=14] [--tag=x] [--noprof] [--q=nosheets]
// --slow: how many times slower the processor; --net: Mbit/s with 150 ms of delay (0: no brake).
// Names of functions: build with `npx vite build --minify false`. The profiler itself costs something: compare like with like.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, HERE, launch, load, sleep } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const screen = opt('screen', 'phone'), slow = Number(opt('slow', 4)), net = Number(opt('net', 1.6)), secs = Number(opt('secs', 30)), OVER = Number(opt('over', 50));

/** Frames as the game has them: from one turn of its loop to the next, with what was made for the graphics chip in between. */
const WATCH = `(() => {
  const W = window.__r = { rows: [] };
  let row = null;
  const D = GPUDevice.prototype, Q = GPUQueue.prototype;
  const wrap = (o, n, f) => { const was = o[n]; o[n] = function (...a) { try { if (row) f(row, ...a); } catch { /* only watching */ } return was.apply(this, a); }; };
  wrap(D, 'createRenderPipeline', (r, d) => r.sync.push(d.label || '?'));
  wrap(D, 'createRenderPipelineAsync', (r) => r.async++);
  wrap(D, 'createShaderModule', (r) => r.mods++);
  wrap(D, 'createBuffer', (r, d) => { if (d.mappedAtCreation) r.buf += d.size; });
  wrap(Q, 'writeBuffer', (r, b, o, data, p, n) => { r.buf += n !== undefined ? n * (data.BYTES_PER_ELEMENT ?? 1) : data.byteLength; });
  wrap(Q, 'writeTexture', (r, d, data) => { r.tex += data.byteLength; });
  wrap(Q, 'copyExternalImageToTexture', (r, s, d, z) => { r.tex += (z.width ?? z[0]) * (z.height ?? z[1] ?? 1) * 4; });
  const raf = requestAnimationFrame.bind(window);
  let last = -1;
  window.requestAnimationFrame = (f) => raf((t) => {
    if (t !== last) { last = t; const a = performance.now(); if (row) { row.gap = a - row.t; W.rows.push(row); } row = { t: a, js: 0, sync: [], async: 0, mods: 0, buf: 0, tex: 0 }; }
    const a = performance.now(), r = row;
    f(t);
    r.js += performance.now() - a;
  });
})()`;

const B = await launch();
const out = { base: BASE, load: load(), long: [] };
try {
  const P = await B.page({ screen, clock: false, slow, before: WATCH });
  const s = P.send;
  await s('Network.enable');
  await s('Network.setCacheDisabled', { cacheDisabled: true });
  if (net) await s('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (net * 1e6) / 8, uploadThroughput: 1e6 / 8 });
  await P.nav(opt('q', ''));
  await P.press(`document.querySelector('[data-front="new"]')`, 'New game');
  await sleep(500);
  const prof = !process.argv.includes('--noprof');
  await s('Performance.enable');
  const nav = (await s('Performance.getMetrics')).metrics.find((m) => m.name === 'NavigationStart').value * 1000;
  if (prof) { await s('Profiler.enable'); await s('Profiler.setSamplingInterval', { interval: 1000 }); await s('Profiler.start'); }
  // (from before the ride: to start it holds the page up for a second or two)
  await P.press(`document.querySelector('[data-drifter="0"]')`, 'the drifter');
  const t0 = Date.now();
  while (!(await P.eval('!!window.__bc'))) { if (Date.now() - t0 > 80000) throw new Error('no game: ' + P.lines.slice(-4).join(' | ')); await sleep(40); }
  await sleep(secs * 1000);
  const { profile } = prof ? await s('Profiler.stop') : {};
  const got = JSON.parse(await P.eval(`JSON.stringify({ rows: __r.rows, marks: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('boot:')).map((m) => [m.name.slice(5), Math.round(m.startTime)]), files: performance.getEntriesByType('resource').map((r) => [r.name.split('/').pop().slice(0, 40), r.responseEnd]) })`));
  const from = got.marks.find((m) => m[0] === 'ready')[1];
  const at = [];
  if (profile) {
    const by = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map();
    for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
    const name = (n) => `${n.callFrame.functionName || '(anon)'}${n.callFrame.functionName.startsWith('(') ? '' : ` ${n.callFrame.url.split('/').pop().replace(/-[\w-]{8}\.js.*/, '')}:${n.callFrame.lineNumber + 1}`}`;
    let t = profile.startTime / 1000 - nav;
    profile.samples.forEach((id, i) => {
      t += (profile.timeDeltas[i] ?? 0) / 1000;
      const stack = [];
      for (let k = id; k !== undefined; k = up.get(k)) stack.push(name(by.get(k)));
      if (!/^\((idle|program)/.test(stack[0])) at.push([t, (profile.timeDeltas[i + 1] ?? 0) / 1000, stack]);
    });
  }
  const spent = (a, b) => {
    const all = new Map(), own = new Map();
    for (const [t, d, st] of at) {
      if (t < a || t >= b) continue;
      own.set(st[0], (own.get(st[0]) ?? 0) + d);
      for (const f of new Set(st)) if (!/^\((root|anon)/.test(f)) all.set(f, (all.get(f) ?? 0) + d);
    }
    const top = (m, n) => [...m].sort((x, y) => y[1] - x[1]).slice(0, n).filter((x) => x[1] >= 3).map(([k, v]) => `${v.toFixed(0)} ${k}`);
    return { all: top(all, 16), own: top(own, 5) };
  };
  // (no frame from after the time asked for: to stop the profiler holds the page up too)
  const rows = got.rows.filter((r) => r.t >= from && r.t + r.gap < from + secs * 1000);
  // (and the steps before it: who has the processor on the way to the first step, and where it has nothing to do)
  const busy = (a, b) => at.reduce((n, [t, d]) => (t >= a && t < b ? n + d : n), 0);
  const steps = got.marks.filter((m) => m[1] <= from).sort((a, b) => a[1] - b[1]);
  out.steps = steps.flatMap(([n, t], i) => {
    const was = i ? steps[i - 1][1] : 0;
    return t - was < 150 || !prof ? [] : [{ step: n, from: was, ms: t - was, busy: Math.round(busy(was, t)), ...spent(was, t) }];
  });
  out.marks = got.marks;
  out.rows = rows.map((r) => [Math.round(r.t - from), Math.round(r.gap), Math.round(r.js)]);
  for (const r of rows.filter((r) => r.gap > OVER)) out.long.push({ at: +((r.t - from) / 1000).toFixed(2), gap: Math.round(r.gap), js: Math.round(r.js), sync: r.sync.length, async: r.async, mods: r.mods, bufMB: +(r.buf / 1e6).toFixed(1), texMB: +(r.tex / 1e6).toFixed(1), came: got.files.filter((f) => f[1] >= r.t && f[1] < r.t + r.gap).map((f) => f[0]), ...spent(r.t, r.t + r.gap) });
  const q = (xs, k) => xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(k * xs.length))].toFixed(0) : '-';
  console.log(`${BASE} ${screen} ${slow}x ${net} Mbit/s, load ${out.load}->${load()}; ready at ${(from / 1000).toFixed(1)} s; the country at ${((got.marks.find((m) => m[0] === 'world solid') ?? got.marks.find((m) => m[0] === 'country') ?? [0, 0])[1] / 1000).toFixed(1)} s`);
  for (const p of out.steps)
    console.log(`${(p.from / 1000).toFixed(1).padStart(6)} s ${('to ' + p.step).padEnd(20)} ${String(p.ms).padStart(5)} ms, busy ${String(p.busy).padStart(5)}   ${p.own.slice(0, 3).join(' | ')}\n        ${p.all.filter((x) => !/skeleton|render |_render|js-to-wasm|wasm-function/.test(x)).slice(0, 9).join(' | ')}`);
  for (const l of [...out.long].sort((a, b) => b.gap - a.gap).slice(0, Number(opt('list', 14))).sort((a, b) => a.at - b.at))
    console.log(`\n+${l.at} s: ${l.gap} ms (in the loop ${l.js}) pipelines ${l.sync}+${l.async} modules ${l.mods} buffers ${l.bufMB} MB textures ${l.texMB} MB${l.came.length ? ' came: ' + l.came.join(', ') : ''}\n   ran:  ${l.all.join(' | ')}\n   self: ${l.own.join(' | ')}`);
  console.log(`\nseconds after the first step   frames   p50   p95  worst  over ${OVER}  over 100  over 250`);
  for (let a = 0; a < secs; a += 5) {
    const g = rows.filter((r) => r.t - from >= a * 1000 && r.t - from < (a + 5) * 1000).map((r) => r.gap);
    console.log(`${String(a).padStart(8)} to ${String(a + 5).padEnd(18)} ${String(g.length).padStart(6)} ${q(g, 0.5).padStart(5)} ${q(g, 0.95).padStart(5)} ${q(g, 1).padStart(6)} ${String(g.filter((x) => x > OVER).length).padStart(8)} ${String(g.filter((x) => x > 100).length).padStart(9)} ${String(g.filter((x) => x > 250).length).padStart(9)}`);
  }
  console.log(JSON.stringify(got.marks.filter((m) => m[1] >= from - 9000)));
  if (P.lines.length) console.log('console: ' + P.lines.slice(0, 5).join('\n  '));
} finally {
  await B.close();
  const dir = join(HERE, '../../../..', '.shots/checks');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `roof-${opt('tag', 'last')}.json`), JSON.stringify(out, null, 1));
}
