// Every long frame of a minute's play by real keys and mouse, and what happened in it: drawing pipelines and
// shader modules made, bytes sent to the graphics chip, garbage, files that came in, and the functions that ran.
//   node docs/v3/checks/hitches.mjs [--over=33] [--screen=mac] [--q=] [--only=walk,turn,..] [--jump] [--top=6] [--tag=x] [--noprof] [--trace]
// Parts: walk (trailhead to Main Street), turn, panels (map, bags, a shop), ride (the mare, out of town), fight, blast.
// (and `scene`: cuts straight to each of --scene=ledger,count,..; `guns`; `place`: --at=x,z;x,z, each come to on foot)
// --only=still stands still: what is long there is not the game's doing (the chip is shared: `others` is what the
// rest of this Mac took of it in the second round a long frame). --trace: what the browser's graphics process did.
// --jump: put on the street from the start instead of walking there (the first sight of the town all at once).
// Names of functions: build with `npx vite build --minify false --outDir .shots/dist-names`. JUDGE_URL may be a dev server.
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, HERE, launch, load, sleep } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const has = (n) => process.argv.includes('--' + n);
const OVER = Number(opt('over', 33));
const parts = opt('only', 'walk,turn,panels,ride,fight,blast').split(',');

/** In the page before its code. One row a frame: what was made and sent between its start and the next one's. */
const WATCH = `(() => {
  const W = window.__w = { rows: [], phase: 'load', off: false };
  let row = null;
  const fresh = (t) => ({ t, js: 0, sync: [], async: [], mods: 0, buf: 0, tex: 0, big: [], lag: 0, phase: W.phase, compute: 0, made: 0, tri: 0, passes: [] });
  row = fresh(performance.now());
  const D = GPUDevice.prototype, Q = GPUQueue.prototype;
  const wrap = (o, n, f) => { const was = o[n]; o[n] = function (...a) { try { f.call(this, ...a); } catch { /* only watching */ } return was.apply(this, a); }; };
  wrap(D, 'createRenderPipeline', (d) => row.sync.push(d.label ?? '?'));
  wrap(D, 'createRenderPipelineAsync', (d) => row.async.push(d.label ?? '?'));
  wrap(D, 'createComputePipeline', () => row.compute++);
  wrap(D, 'createShaderModule', () => row.mods++);
  wrap(D, 'createBuffer', (d) => { row.made++; if (d.mappedAtCreation) { row.buf += d.size; if (d.size > 5e5) row.big.push('buffer ' + (d.size / 1e6).toFixed(1)); } });
  wrap(Q, 'writeBuffer', (b, o, data, p, n) => { const u = data.BYTES_PER_ELEMENT ?? 1, s = n !== undefined ? n * u : data.byteLength; row.buf += s; if (s > 5e5) row.big.push('write ' + (b.label || '') + ' ' + (s / 1e6).toFixed(1)); });
  wrap(Q, 'writeTexture', (d, data) => { row.tex += data.byteLength; if (data.byteLength > 5e5) row.big.push('texture ' + (d.texture.label || '') + ' ' + d.texture.width + 'x' + d.texture.height + ' ' + (data.byteLength / 1e6).toFixed(1)); });
  wrap(Q, 'copyExternalImageToTexture', (s, d, z) => { const w = z.width ?? z[0], h = z.height ?? z[1] ?? 1; row.tex += w * h * 4; row.big.push('image ' + w + 'x' + h); });
  wrap(GPUCommandEncoder.prototype, 'beginRenderPass', (d) => { const v = d.colorAttachments?.[0]?.view ?? d.depthStencilAttachment?.view; row.passes.push([(d.label || v?.label || '?') + (d.colorAttachments?.length ? '' : ' depth'), 0, 0]); });
  const P = GPURenderPassEncoder.prototype;
  const count = (n, i) => { const p = row.passes.at(-1), k = n / 3 * (i ?? 1); row.tri += k; if (p) { p[1]++; p[2] += k; } };
  wrap(P, 'drawIndexed', count);
  wrap(P, 'draw', count);
  const raf = requestAnimationFrame.bind(window);
  let dev = null;
  wrap(Q, 'submit', function () { dev = this; });
  window.requestAnimationFrame = (f) => raf((t) => {
    const a = performance.now();
    if (!W.off) { row.gap = a - row.t; if (row.js > 0.3 || row.gap > 20) W.rows.push(row); row = fresh(a); }
    f(t);
    const r = row, b = performance.now();
    r.js += b - a;
    if (dev && !r.asked) { r.asked = 1; dev.onSubmittedWorkDone().then(() => { r.lag = performance.now() - b; }).catch(() => {}); }
  });
})();`;

/** each process's time on the graphics chip so far, ns */
const chipNow = () => new Promise((ok) => execFile('ioreg', ['-r', '-c', 'IOAccelerator', '-l', '-w', '0'], { maxBuffer: 1e8 }, (_, text) => {
  const by = new Map();
  let who = null, used = null;
  const put = () => { if (who && used !== null) { by.set(who, (by.get(who) ?? 0) + used); used = null; } };
  for (const l of (text ?? '').split('\n')) {
    if (l.includes('+-o')) { who = null; used = null; }
    const w = l.match(/"IOUserClientCreator" = "pid (\d+), ([^"]*)"/);
    if (w) who = `${w[2]} ${w[1]}`;
    if (l.includes('"AppUsage"')) used = [...l.matchAll(/"accumulatedGPUTime"=(\d+)/g)].reduce((n, m) => n + Number(m[1]), 0);
    put();
  }
  ok(by);
}));
const chip = [];
let sampling = true;
const sampler = (async () => {
  let was = await chipNow(), t = Date.now();
  while (sampling) {
    await sleep(400);
    const now = await chipNow(), t2 = Date.now();
    chip.push([t, t2, [...now].map(([k, v]) => [k, Math.round((v - (was.get(k) ?? v)) / 1e4 / (t2 - t))]).filter((x) => x[1] > 2).sort((a, b) => b[1] - a[1])]);
    was = now; t = t2;
  }
})();

const B = await launch();
const out = { base: BASE, load: load(), q: opt('q', ''), long: [], phases: {}, missed: [] };
try {
  const P = await B.page({ screen: opt('screen', 'mac'), clock: false, before: WATCH });
  const s = P.send;
  const profiling = !has('noprof');
  if (profiling) { await s('Profiler.enable'); await s('Profiler.setSamplingInterval', { interval: 500 }); }
  const t0 = Date.now();
  await P.open(['play', 'opening=none', 'lvl=8', 'gear', 'horse', ...opt('q', '').split('+').filter(Boolean)].join('&'), { hold: false, frames: 1 });
  out.ready = Date.now() - t0;
  out.marks = JSON.parse(await P.eval(`JSON.stringify(Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('boot:')).map((m) => [m.name.slice(5), Math.round(m.startTime)])))`));
  // the profile's clock is the machine's; the page's starts at its navigation
  await s('Performance.enable');
  const nav = (await s('Performance.getMetrics')).metrics.find((m) => m.name === 'NavigationStart').value * 1000;
  const origin = await P.eval('performance.timeOrigin');
  const traced = [];
  if (has('trace')) {
    P.hear((m) => { if (m.method === 'Tracing.dataCollected') traced.push(...m.params.value.filter((e) => e.ph === 'X' && e.dur > 3000 || e.ph === 'M')); });
    await s('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['gpu', 'viz', 'toplevel', 'cc', 'disabled-by-default-gpu.dawn', 'disabled-by-default-gpu.service', 'dawn', 'ipc'], excludedCategories: ['*'] } });
  }
  if (profiling) await s('Profiler.start');
  const phase = (n) => P.eval(`__w.phase = ${JSON.stringify(n)}, 1`);
  // ---- hands
  const KEYS = { Escape: ['Escape', 27], ShiftLeft: ['Shift', 16], Space: [' ', 32] };
  const keyOf = (c) => KEYS[c] ?? (c.startsWith('Key') ? [c[3].toLowerCase(), c.charCodeAt(3)] : [c[5], c.charCodeAt(5)]);
  const key = async (type, code) => { const [k, vk] = keyOf(code); await s('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk }); };
  const tap = async (code, ms = 70) => { await key('rawKeyDown', code); await sleep(ms); await key('keyUp', code); };
  const m = { x: P.w / 2, y: P.h / 2 };
  const move = async (dx, dy, ms) => { const n = Math.max(1, Math.round(ms / 16)); for (let i = 0; i < n; i++) { m.x += dx / n; m.y += dy / n; await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x, y: m.y, button: 'none' }); await sleep(8); } };
  const click = async (ms = 60) => { await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: m.x, y: m.y, button: 'left', clickCount: 1 }); await sleep(ms); await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: m.x, y: m.y, button: 'left', clickCount: 1 }); };
  const see = (x, z) => P.eval(`(() => { const g = __bc.game, p = g.player.pos, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); return [Math.hypot(${x} - p.x, ${z} - p.z), w(Math.atan2(${x} - p.x, ${z} - p.z) - g.cam.yaw), g.cam.yaw, p.x, p.z]; })()`);
  let gain = 380;
  const turn = async (yaw, ms = 120) => {
    const px = Math.max(-420, Math.min(420, -yaw * gain));
    if (Math.abs(px) < 4) return;
    const a = await P.eval('__bc.game.cam.yaw');
    await move(px, 0, ms);
    const did = await P.eval(`Math.atan2(Math.sin(__bc.game.cam.yaw - ${a}), Math.cos(__bc.game.cam.yaw - ${a}))`);
    if (Math.abs(px) > 40 && Math.sign(did) === Math.sign(-px) && Math.abs(did) > 0.02) gain = Math.max(60, Math.min(900, 0.5 * gain + 0.5 * Math.abs(px / did)));
  };
  /** goes there with W held, steering by the mouse */
  const go = async (x, z, secs, near = 3) => {
    const end = Date.now() + secs * 1000;
    let stuck = 0, was = null;
    await key('rawKeyDown', 'KeyW');
    while (Date.now() < end) {
      const [d, off, , px, pz] = await see(x, z);
      if (d < near) break;
      await turn(off);
      if (was && Math.hypot(px - was[0], pz - was[1]) < 0.1) { if (++stuck > 4) { await tap('Space'); stuck = 0; await turn(0.7); await sleep(400); } } else stuck = 0;
      was = [px, pz];
      await sleep(80);
    }
    await key('keyUp', 'KeyW');
    return (await see(x, z))[0];
  };
  /** (a part that did not come about has no long frames in it: said at the end, and ends 1) */
  const miss = (t) => { out.missed.push(t); say('NOT DONE: ' + t); };
  const say = (t) => console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s  ${t}`);
  await P.eval('setInterval(() => { const g = __bc.game; g.state.save.hp = g.state.maxHp; }, 200), 1');
  // (render/firsts.ts says what was new to a pass and what it took)
  await P.eval('(() => { const f = __bc.game.gfx.renderer.firsts; window.__n = []; if (f) f.log = (w) => __n.push([performance.now(), w.pass, w.name, w.kind, w.ms, w.programs, __w.phase]); return 1; })()');
  await phase('first seconds');
  await click();
  await sleep(1500);
  say(`mouse held by the game: ${await P.eval('!!document.pointerLockElement')}`);
  if (has('jump')) {
    await phase('jump');
    await P.eval('(() => { const g = __bc.game; g.player.teleport(228, g.terrain.heightAt(228, 72) + 0.2, 72, 0, true); g.cam.yaw = 0; g.cam.pitch = -0.08; return 1; })()');
    await sleep(4000);
  }
  // (set down 25 m short of each place, and then on foot)
  if (parts.includes('place')) for (const at of opt('at', '400,64;432,44').split(';')) {
    const [x, z, dx = 0, dz = 25] = at.split(',').map(Number);
    await phase(`near ${x},${z}`);
    await P.eval(`(() => { const g = __bc.game, x = ${x - dx}, z = ${z - dz}, yaw = Math.atan2(${dx}, ${dz}); g.player.teleport(x, g.terrain.heightAt(x, z) + 0.2, z, yaw, true); g.cam.yaw = yaw; g.cam.pitch = -0.08; return 1; })()`);
    await sleep(4000);
    await phase(`to ${x},${z}`);
    say(`${(await go(x, z, 8)).toFixed(0)} m short of ${x},${z}`);
    await sleep(1500);
  }
  if (parts.includes('still')) { await phase('still'); await sleep(Number(opt('secs', 40)) * 1000); }
  if (parts.includes('walk') && !has('jump')) { await phase('walk'); say(`${(await go(228, 40, 9)).toFixed(0)} m short of the street`); await go(228, 72, 7); const d = await go(228, 92, 5); if (d > 25) miss(`the walk: ${d.toFixed(0)} m short of its end`); }
  if (parts.includes('turn')) { await phase('turn'); for (const d of [1, 1, -1, 1]) { await move(-400 * d, 0, 160); await move(-400 * d, 0, 160); await sleep(250); } }
  if (parts.includes('panels')) {
    for (const [n, k] of [['map', 'KeyM'], ['bags', 'KeyB']]) { await phase(n); await tap(k); await sleep(900); if ((await P.eval('__bc.game.rpg.panels.current')) !== n) miss(`${n}: it did not open`); await tap(k); await sleep(500); }
    await phase('shop');
    const at = await P.eval(`(() => { const n = __bc.game.rpg.npcs?.list?.filter((n) => n.def?.shop) ?? []; const p = __bc.game.player.pos; n.sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)); return n[0] ? [n[0].pos.x, n[0].pos.z, n[0].def.shop, n[0].def.id] : null; })()`);
    if (at) {
      const d = await go(at[0], at[1], 6, 2.2);
      await tap('KeyF'); await sleep(900);
      const btn = await P.eval(`(() => { const b = [...document.querySelectorAll('button')].find((b) => /trade|buy|shop|wares|sell/i.test(b.textContent) && b.checkVisibility({ opacityProperty: true, visibilityProperty: true })); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, b.textContent]; })()`);
      if (btn) { [m.x, m.y] = btn; await click(); }
      else await P.eval(`__bc.game.rpg.panels.openShop('${at[2]}', '${at[3]}'), 1`);
      say(`shop ${at[2]}: ${btn ? 'by its button' : 'opened by script'}, ${d.toFixed(1)} m off`);
      await sleep(1000);
      await tap('Escape'); await sleep(400); await tap('Escape'); await sleep(500);
      if (await P.eval('__bc.game.paused')) { await tap('Escape'); await sleep(400); }
    } else miss('the shop: no shopkeeper found');
  }
  if (parts.includes('ride')) {
    await phase('mare called');
    await tap('KeyV'); await sleep(1800); await tap('KeyV');
    for (let i = 0; i < 12 && !(await P.eval(`__bc.game.player.mode === 'ride'`)); i++) {
      const h = await P.eval('(() => { const h = __bc.game.horse.pos ?? __bc.game.horse.body.root.position; return [h.x, h.z]; })()');
      await go(...h, 2, 1.8); await tap('KeyV'); await sleep(400);
    }
    say(`riding: ${await P.eval(`__bc.game.player.mode`)}`);
    if ((await P.eval('__bc.game.player.mode')) !== 'ride') miss('the ride: he is not in the saddle');
    await phase('ride');
    await key('rawKeyDown', 'ShiftLeft');
    for (const [x, z, t] of [[232, 84, 4], [258, 86, 5], [286, 80, 4], [330, 62, 6], [380, 50, 6]]) await go(x, z, t, 6);
    await key('keyUp', 'ShiftLeft');
    say(`rode to ${(await see(0, 0)).slice(3).map(Math.round)}`);
    await tap('KeyV'); await sleep(700);
  }
  const foe = () => P.eval(`(() => { const g = __bc.game, c = g.gfx.camera.position, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let f = null, b = 1e9; for (const m of g.mobs.list) { if (m.dead || m.burrowed) continue; const d = m.wpos.distanceTo(g.player.pos); if (d < b) { b = d; f = m; } } if (!f) return null; const p = f.wpos; return [b, w(Math.atan2(p.x - c.x, p.z - c.z) - g.cam.yaw), p.x, p.z, f.def?.id ?? '']; })()`);
  if (parts.includes('fight')) {
    await phase('to the foe');
    let f = await foe();
    if (f && f[0] > 24) await go(f[2], f[3], 12, 20);
    await phase('gun');
    await tap('Digit2'); await sleep(300);
    for (let i = 0; i < 8; i++) { f = await foe(); if (f) await turn(f[1], 60); await click(); await sleep(260); }
    say(`foe ${f}`);
    if (!f) miss('the fight: there is nobody');
    await phase('blade');
    await tap('Digit1');
    for (let i = 0; i < 6; i++) { f = await foe(); if (f && f[0] > 2.5) await go(f[2], f[3], 1.5, 2); await click(); await sleep(300); }
  }
  if (parts.includes('guns')) for (const id of opt('guns', 'pick_silvertooth,rev_ash_and_ember,lever_queensbane,coach_boiler_double,buffalo_thunderclap').split(',')) {
    await phase(`gun ${id}`);
    await P.eval(`(() => { const st = __bc.game.state; st.save.level = 20; st.giveItem('${id}'); return JSON.stringify(st.equip('${id}')); })()`); await sleep(300);
    await tap(/^(knife|sabre|hatchet|pick|maul)/.test(id) ? 'Digit1' : 'Digit2'); await sleep(400);
    for (const type of ['mousePressed', 'mouseReleased']) { await P.send('Input.dispatchMouseEvent', { type, x: 240, y: 150, button: 'left', clickCount: 1 }); await sleep(120); }
    await sleep(500);
  }
  if (parts.includes('blast')) { await phase('dynamite'); await tap('KeyG', 300); await sleep(3200); await phase('skills'); await tap('KeyQ'); await sleep(900); await tap('KeyE'); await sleep(1200); await tap('KeyT'); await sleep(1000); }
  if (parts.includes('scene')) for (const id of opt('scene', 'ledger').split(',')) {
    await phase(`scene ${id}`);
    await P.eval(`(() => { try { return __bc.game.story.play('${id}'); } catch { return false; } })()`).then((ok) => { if (!ok) miss(`the scene ${id}`); }); await sleep(3500);
    await P.eval(`(() => { const d = __bc.game.story.director; d.skip?.(); if (d.scene) d.cancel?.(); return 1; })()`); await sleep(800);
  }
  if (has('trace')) {
    const done = new Promise((ok) => P.hear((m) => m.method === 'Tracing.tracingComplete' && ok()));
    await s('Tracing.end'); await done;
  }
  const { profile } = profiling ? await s('Profiler.stop') : {};
  const got = JSON.parse(await P.eval(`__w.off = true, JSON.stringify({ rows: __w.rows, fresh: __n, missed: __bc.game.gfx.renderer.firsts?.missed, off: __bc.game.gfx.renderer.firsts?.putOff, files: performance.getEntriesByType('resource').map((r) => [r.name.split('/').pop().slice(0, 50), r.responseEnd, r.decodedBodySize]), size: [__bc.game.gfx.width, __bc.game.gfx.height] })`));
  // ---- what ran when
  const at = [];
  if (profile) {
    const by = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map();
    for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
    const name = (n) => `${n.callFrame.functionName || '(anon)'}${n.callFrame.functionName.startsWith('(') ? '' : ` ${n.callFrame.url.split('/').pop().split('?')[0].replace(/-[\w-]{8}\.js/, '')}:${n.callFrame.lineNumber + 1}`}`;
    let t = profile.startTime / 1000 - nav;
    profile.samples.forEach((id, i) => {
      const d = (profile.timeDeltas[i + 1] ?? 0) / 1000;
      t += (profile.timeDeltas[i] ?? 0) / 1000;
      const stack = [];
      for (let k = id; k !== undefined; k = up.get(k)) stack.push(name(by.get(k)));
      if (!stack[0].startsWith('(idle') && !stack[0].startsWith('(program')) at.push([t, d, stack]);
    });
  }
  const procs = new Map(traced.filter((e) => e.name === 'process_name').map((e) => [e.pid, e.args.name])), threads = new Map(traced.filter((e) => e.name === 'thread_name').map((e) => [e.pid + '/' + e.tid, e.args.name]));
  const deep = traced.filter((e) => e.ph === 'X').map((e) => ({ t: e.ts / 1000 - nav, d: e.dur / 1000, n: `${procs.get(e.pid) ?? e.pid}/${threads.get(e.pid + '/' + e.tid) ?? e.tid} ${e.name}${e.args?.src_func ? ' ' + e.args.src_func : ''}` }));
  const shy = /^\((root|anon)|^(frame|advance|render|update|requestAnimationFrame|window\.|draw) /;
  const spent = (a, b) => {
    const own = new Map(), all = new Map();
    let gc = 0, sum = 0;
    for (const [t, d, st] of at) {
      if (t < a || t >= b) continue;
      sum += d;
      if (st[0] === '(garbage collector)') { gc += d; continue; }
      own.set(st[0], (own.get(st[0]) ?? 0) + d);
      for (const f of new Set(st)) if (!shy.test(f)) all.set(f, (all.get(f) ?? 0) + d);
    }
    const top = (m) => [...m].sort((x, y) => y[1] - x[1]).slice(0, Number(opt('top', 6))).filter((x) => x[1] >= 1).map(([k, v]) => `${v.toFixed(0)} ${k}`);
    return { gc, sum, own: top(own), all: top(all) };
  };
  const count = (xs) => [...xs.reduce((m, x) => m.set(x.replace('renderPipeline_', '').replace(/_\d+$/, ''), (m.get(x.replace('renderPipeline_', '').replace(/_\d+$/, '')) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).map(([k, n]) => (n > 1 ? `${n} ${k}` : k)).join(', ');
  const rows = got.rows.filter((r) => r.phase !== 'load' );
  for (const r of rows) {
    const p = (out.phases[r.phase] ??= { frames: 0, over: 0, worst: 0, sum: 0, pipes: 0, gaps: [] });
    p.frames++; p.gaps.push(r.gap); p.worst = Math.max(p.worst, r.gap); p.pipes += r.sync.length;
    if (r.gap <= OVER) continue;
    p.over++;
    const sp = spent(r.t, r.t + r.gap);
    const files = got.files.filter((f) => f[1] >= r.t - 5 && f[1] < r.t + r.gap).map((f) => `${f[0]} ${(f[2] / 1e6).toFixed(1)}`);
    const fresh = got.fresh.filter((n) => n[0] >= r.t && n[0] < r.t + r.gap).sort((a, b) => b[4] - a[4]);
    out.long.push({ fresh: fresh.length, before: got.rows.filter((o) => o.t < r.t && o.t > r.t - 600 && (o.sync.length || o.async.length || o.tex > 3e5)).map((o) => `${(o.t - r.t).toFixed(0)} ms: ${o.sync.length}+${o.async.length} ${count([...o.sync, ...o.async]).slice(0, 160)}${o.tex > 3e5 ? ' tex ' + (o.tex / 1e6).toFixed(1) : ''}`), others: chip.filter((c) => c[0] - origin < r.t + r.gap && c[1] - origin > r.t).map((c) => c[2].slice(0, 4).map((x) => x.join(' ')).join(', ')), deep: deep.filter((e) => e.t < r.t + r.gap && e.t + e.d > r.t && e.d > Math.min(30, r.gap / 4)).sort((a, b) => b.d - a.d).slice(0, 10).map((e) => `${e.d.toFixed(0)} ${e.n} (from ${(e.t - r.t).toFixed(0)})`), dearest: fresh.slice(0, 5).map((n) => `${n[1]} ${n[2]} (${n[3]}) ${n[4].toFixed(0)}`), at: +(r.t / 1000).toFixed(2), phase: r.phase, gap: +r.gap.toFixed(0), js: +r.js.toFixed(0), chip: +r.lag.toFixed(0), pipelines: r.sync.length, kinds: count(r.sync), later: r.async.length, modules: r.mods, tri: r.tri, heavy: got.rows.filter((o) => o.t <= r.t && o.t > r.t - 200).map((o) => [Math.round(o.t - r.t), o.tri, o.passes.filter((p) => p[2] > 2e5).sort((a, b) => b[2] - a[2]).slice(0, 4).map((p) => `${p[0].slice(0, 40)} ${p[1]} draws ${(p[2] / 1e6).toFixed(1)}M`).join(', ')]), bufMB: +(r.buf / 1e6).toFixed(1), texMB: +(r.tex / 1e6).toFixed(1), big: r.big, gc: +sp.gc.toFixed(0), ran: +sp.sum.toFixed(0), files, own: sp.own, all: sp.all });
  }
  const mid = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0;
  const usual = {};
  for (const k of Object.keys(out.phases)) usual[k] = mid(rows.filter((r) => r.phase === k).map((r) => r.tri));
  const q = (xs, k) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(k * xs.length))];
  console.log(`\n${BASE} ${got.size.join('x')} load ${out.load}->${load()}  ready in ${out.ready} ms (boot:frame ${out.marks.frame}, warm ${out.marks['warm start']}..${out.marks['warm end']}, gpu ready ${out.marks['gpu ready']})`);
  for (const l of [...out.long].sort((a, b) => b.gap - a.gap).slice(0, Number(opt('list', 25))).sort((a, b) => a.at - b.at)) {
    console.log(`\n${l.at} s ${l.phase}: ${l.gap} ms (script in the frame ${l.js}, chip done ${l.chip} after, garbage ${l.gc}, all script ${l.ran})  pipelines ${l.pipelines}${l.later ? ' + ' + l.later + ' later' : ''}, modules ${l.modules}, buffers ${l.bufMB} MB, textures ${l.texMB} MB`);
    if (l.kinds) console.log('   made: ' + l.kinds.slice(0, 300));
    if (l.fresh) console.log(`   new:  ${l.fresh}: ${l.dearest.join(', ')}`);
    if (l.before.length) console.log('   just before: ' + l.before.slice(-4).join(' | '));
    const many = l.heavy.filter((h) => h[1] > usual[l.phase] * 1.6).slice(-3);
    if (many.length) console.log(`   drawn: ${many.map((h) => `${h[0]} ms: ${(h[1] / 1e6).toFixed(1)}M triangles (usual ${(usual[l.phase] / 1e6).toFixed(1)}): ${h[2]}`).join(' | ')}`);
    if (l.others.length) console.log('   chip, %: ' + l.others.slice(0, 4).join(' || '));
    if (l.deep.length) console.log('   browser: ' + l.deep.join('\n            '));
    if (l.big.length) console.log('   sent: ' + l.big.slice(0, 8).join(', '));
    if (l.files.length) console.log('   came: ' + l.files.slice(0, 8).join(', '));
    if (l.all.length) console.log('   ran:  ' + l.all.join(' | ') + '\n   self: ' + l.own.slice(0, 4).join(' | '));
  }
  console.log(`\n${'part'.padEnd(14)} frames  over ${OVER}   p50   p95  worst  pipelines made while drawing`);
  let n = 0, o = 0, g50 = [];
  for (const [k, p] of Object.entries(out.phases)) { console.log(`${k.padEnd(14)} ${String(p.frames).padStart(6)}  ${String(p.over).padStart(6)}  ${q(p.gaps, 0.5).toFixed(0).padStart(4)}  ${q(p.gaps, 0.95).toFixed(0).padStart(4)}  ${p.worst.toFixed(0).padStart(5)}  ${p.pipes}`); n += p.frames; o += p.over; g50.push(...p.gaps); delete p.gaps; }
  console.log(`${'all'.padEnd(14)} ${String(n).padStart(6)}  ${String(o).padStart(6)}  ${q(g50, 0.5).toFixed(0).padStart(4)}  ${q(g50, 0.95).toFixed(0).padStart(4)}  ${q(g50, 1).toFixed(0).padStart(5)}   over 100 ms: ${g50.filter((x) => x > 100).length}, over 50: ${g50.filter((x) => x > 50).length}`);
  const programs = got.fresh.filter((n) => n[5]);
  if (got.missed) console.log(`held a frame because it could not wait and had no program yet (${got.missed.length}): ${got.missed.join(', ')}`);
  if (programs.length) console.log(`programs compiled for what was seen first in play (${programs.length}):\n   ` + programs.map((n) => `${(n[0] / 1000).toFixed(1)} s ${n[6]}: ${n[1]} ${n[2]} ${n[3]} ${n[4].toFixed(0)} ms`).join('\n   '));
  if (got.off !== undefined) console.log(`put off to a later frame: ${got.off}`);
  if (P.lines.length) console.log('console: ' + P.lines.slice(0, 6).join('\n         '));
  if (out.missed.length) { console.log(`NOT DONE, so nothing above says it is smooth: ${out.missed.join('; ')}`); process.exitCode = 1; }
} finally {
  sampling = false;
  await sampler;
  await B.close();
  mkdirSync(join(HERE, '../../../..', '.shots/checks'), { recursive: true });
  writeFileSync(join(HERE, '../../../..', `.shots/checks/hitches-${opt('tag', 'last')}.json`), JSON.stringify(out, null, 1));
}
