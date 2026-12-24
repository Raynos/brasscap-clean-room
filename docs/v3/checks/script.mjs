// The page's own work a frame, and the garbage it makes, standing, walking, riding and in a fight: one or
// more builds in turn, each served and loaded afresh, so a before and an after come from one run.
//   JUDGE_PORT=5346 node docs/v3/checks/script.mjs [--dists=dist,.shots/dist-base] [--q=] [--do=stand,walk,ride,fight]
//     [--secs=4] [--screen=small|phone1|mac|phone] [--slow=1] [--uncapped] [--times=1] [--shots]
//     [--settle=3]    seconds before the first count; the phone's number (docs/v3/build/phone-budget.md) is counted from 40 on
//     [--names[=30]]  time by function (build with `npx vite build --minify false`)
//     [--first]       the walk is counted the first time it is gone, with what is met there for the first time
//     [--waste]       bytes a frame by function
//     [--ab='a|b|..'] page code run before each go at a spot, in turn, twice round: switches compared on one page
//     [--trace]       what the page's main thread does outside its script: style, layout, paint, GC
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const PORT = process.env.JUDGE_PORT ?? '5310';
process.env.JUDGE_URL = `http://127.0.0.1:${PORT}/`;
const { HERE, build, launch, load, sleep, SCREENS } = await import('./lib/chrome.mjs');
// (script time does not depend on the size: small windows leave the chip to whoever measures it)
SCREENS.small = { w: 480, h: 300, dpr: 1, touch: false };
SCREENS.phone1 = { w: 402, h: 874, dpr: 1, touch: true };
const OUT = join(HERE, '../../../..', '.shots/checks');
mkdirSync(OUT, { recursive: true });
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const has = (n) => process.argv.some((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const secs = Number(opt('secs', 4)), NAMES = Number(opt('names', 30));
const pick = (xs, k) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(k * s.length))].toFixed(1) : '-'; };
const SPOTS = { stand: [228, 72, 0], walk: [228, 72, 0], ride: [228, 60, 0], fight: [228, 72, 0], needles: [400, 64, 0.4], ranch: [146, 236, 1.6], away: [330, 60, 1.2] };
for (const what of opt('do', 'stand').split(',')) if (!SPOTS[what]) throw new Error(`no such place: ${what} (${Object.keys(SPOTS).join(', ')})`);
const METER = `(() => { const raf = requestAnimationFrame.bind(window); window.__f = []; let last = 0; window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const b = performance.now(); if (b - a > 0.3) { __f.push([a - last, b - a]); last = a; } }); })();`;

const short = (u) => u.split('/').pop().split('?')[0].replace(/-[\w-]{8}\.js$/, '');
function tree(head, self, frames, unit) {
  const own = new Map(), all = new Map();
  const name = (n) => `${n.callFrame.functionName || '(anon)'} ${short(n.callFrame.url)}:${n.callFrame.lineNumber + 1}`;
  const walk = (n, seen) => {
    const k = name(n), mine = self(n);
    own.set(k, (own.get(k) ?? 0) + mine);
    const next = seen.has(k) ? seen : new Set(seen).add(k);
    let sum = mine;
    for (const c of n.kids) sum += walk(c, next);
    if (!seen.has(k)) all.set(k, (all.get(k) ?? 0) + sum);
    return sum;
  };
  walk(head, new Set());
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / frames).toFixed(2).padStart(8)} ${k}`).join('\n');
  console.log(`  --- itself, ${unit} a frame\n${top(own, NAMES)}\n  --- with all it calls\n${top(all, NAMES * 2)}`);
}

const metrics = async (P) => Object.fromEntries((await P.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const renderers = () => {
  const all = execFileSync('ps', ['-axo', 'pid=,ppid=,time=,command='], { maxBuffer: 1e8 }).toString().split('\n').map((l) => l.trim().split(/\s+/)).map(([pid, up, t, ...c]) => ({ pid: Number(pid), up: Number(up), t: (t ?? '0').split(':').reduce((a, b) => a * 60 + Number(b), 0), c: c.join(' ') }));
  const ours = new Set(all.filter((p) => p.up === process.pid).map((p) => p.pid));
  return all.filter((p) => ours.has(p.up) && p.c.includes('--type=renderer')).sort((a, b) => b.t - a.t);
};
const worker = (pid) => {
  const p = spawn('python3', ['-I', join(HERE, 'work.py'), String(pid)], { stdio: ['pipe', 'pipe', 'inherit'] });
  return { read: () => new Promise((ok) => { p.stdout.once('data', (d) => ok(d.toString().trim().split(' ').map(Number))); p.stdin.write('\n'); }), stop: () => p.stdin.end() };
};
const dists = opt('dists', 'dist').split(',');
const B = await launch({ flags: has('uncapped') ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [] });
try {
  for (let t = 0; t < Number(opt('times', 1)); t++) for (const dist of dists) {
    const srv = spawn(process.execPath, [join(HERE, 'serve.mjs')], { env: { ...process.env, JUDGE_PORT: PORT, JUDGE_DIST: dist }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((ok, bad) => { srv.stdout.once('data', ok); srv.once('exit', () => bad(new Error(`${dist} could not be served on ${PORT}: is something else there?`))); });
    if ((await build()).dist !== resolve(HERE, '../../../..', dist)) throw new Error(`what is served on ${PORT} is not ${dist}`);
    console.log(`load ${load()}`);
    const P = await B.page({ screen: opt('screen', 'small'), clock: false, slow: has('settle') ? 1 : Number(opt('slow', 1)), before: METER });
    try {
      // (the processor's own time for this thread: a crowded machine makes a frame longer, not this)
      await P.send('Performance.setTimeDomain', { timeDomain: 'threadTicks' }).catch((e) => console.log('  no thread time:', e.message));
      await P.send('Performance.enable');
      await P.open(['play', 'opening=none', 'lvl=8', 'gear', 'horse', ...opt('q', '').split('+').filter(Boolean)].join('&'), { hold: false, frames: 30 });
      await P.eval('setInterval(() => { const g = __bc.game; g.state.save.hp = g.state.maxHp; }, 200), 1');
      // (`--settle=40`: what is made ready ahead, src/render/firsts.ts, is done by then)
      if (has('settle')) await P.slow(Number(opt('slow', 1))); // (and the world is built at full speed)
      if (has('settle')) await P.eval(`__bc.game.player.teleport(228, __bc.game.terrain.heightAt(228, 72) + 0.2, 72, 0, true), 1`);
      await sleep(1000 * Number(opt('settle', 3)));
      // (of all the renderers this browser has, the one at work now: the page before this one may still be going)
      const then = new Map(renderers().map((p) => [p.pid, p.t]));
      await sleep(1000);
      const pid = renderers().sort((a, b) => b.t - (then.get(b.pid) ?? 0) - a.t + (then.get(a.pid) ?? 0))[0]?.pid;
      const work = pid ? worker(pid) : null;
      for (const what of opt('do', 'stand,walk,ride,fight').split(',')) {
        const [x, z, yaw] = SPOTS[what];
        const place = () => P.eval(`(() => { const g = __bc.game; __bc.input.inject.move(0, 0); if (g.horse.mounted) g.horse.leapFrom(); g.player.mode = 'move'; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); g.cam.yaw = ${yaw}; g.cam.pitch = -0.08; return 1; })()`);
        const ways = opt('ab', '').split('|');
        await place();
        await sleep(2000);
        // the same stretch for every way of it, and once before any: what it meets there is compiled by then
        const walk = async () => { await place(); await sleep(700); await P.eval('__bc.input.inject.move(0, 1), 1'); };
        if (what === 'walk' && !has('first')) { await walk(); await sleep(secs * 1000 + 500); }
        if (what === 'ride') {
          await P.eval(`(async () => { const g = __bc.game, p = g.player.pos; g.horse.warp(p.x + 1.4, p.y, p.z, ${yaw}); for (let i = 0; i < 12 && !g.horse.mounted; i++) { await new Promise((r) => setTimeout(r, 300)); if (!g.horse.mounted) __bc.input.inject.tap('mount'); } __bc.input.inject.move(0, 1); return 1; })()`);
          await sleep(1500);
        }
        if (what === 'fight') await P.eval(`(() => { const g = __bc.game, p = g.player.pos; const id = g.mobs.list.find((m) => !m.dead && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < 60)?.def.id ?? 'gang_cutthroat'; for (let i = 0; i < 4; i++) { const m = g.mobs.spawn(id, p.x + Math.sin(i - 1) * 5, p.y, p.z + Math.cos(i - 1) * 5); m && g.mobs.alert(m, 1); } clearInterval(window.__hit); window.__hit = setInterval(() => __bc.input.inject.tap('attack'), 450); return id; })()`).then(async (id) => { console.log('  against', id); if (!(await P.eval('__bc.game.mobs.list.filter((m) => !m.dead && m.aggro).length'))) throw new Error('no number for fight: nobody came to it'); });
        for (const way of ways.length > 1 ? [...ways, ...ways] : ['']) {
        if (way) { await P.eval(`${way}, 1`); await sleep(700); }
        if (what === 'walk') await walk();
        const seen = [];
        let stopTrace = null;
        if (has('names')) { await P.send('Profiler.enable'); await P.send('Profiler.setSamplingInterval', { interval: 200 }); await P.send('Profiler.start'); }
        if (has('waste')) await P.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
        if (has('trace')) {
          let ended; const done = new Promise((ok) => (ended = ok));
          const off = P.hear((m) => { if (m.method === 'Tracing.dataCollected') for (const e of m.params.value) seen.push(e); if (m.method === 'Tracing.tracingComplete') { off(); ended(); } });
          await P.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking', 'v8.gc', 'disabled-by-default-v8.gc', '__metadata', 'toplevel', 'cc', 'gpu'], excludedCategories: ['*'] } });
          stopTrace = async () => { await P.send('Tracing.end'); await done; };
        }
        await P.inPlay(what);
        const from = await P.eval('[__bc.game.player.pos.x, __bc.game.player.pos.z]');
        await P.eval('__f.length = 0, 1');
        // Looked at in short stretches: one with a frame over 100 ms in it (a pipeline made while drawing, most times)
        // is left out of the processor's time, and said.
        const at = async () => ({ w: (await work?.read()) ?? [0, 0], n: await P.eval('__f.length'), m: await metrics(P) });
        const sum = { frames: 0, w: [0, 0], m: {} };
        let left = 0;
        for (let a = await at(), end = Date.now() + secs * 1000; Date.now() < end; ) {
          await sleep(400);
          const b = await at();
          if (Number(await P.eval(`Math.max(0, ...__f.slice(${Math.max(1, a.n)}, ${b.n}).map((v) => v[0]))`)) > 100) left++;
          else {
            sum.frames += b.n - a.n;
            for (const k of [0, 1]) sum.w[k] += b.w[k] - a.w[k];
            for (const k in b.m) sum.m[k] = (sum.m[k] ?? 0) + b.m[k] - a.m[k];
          }
          a = b;
        }
        const f = JSON.parse(await P.eval('JSON.stringify(__f.slice(1))'));
        const cpu = has('names') ? (await P.send('Profiler.stop')).profile : null;
        const waste = has('waste') ? (await P.send('HeapProfiler.stopSampling')).profile : null;
        await stopTrace?.();
        if (!f.length) { console.log(`${dist} ${what}: no frame of the game's ran; stopped by ${await P.eval('JSON.stringify([...(__bc.game.stops ?? [])]) + document.visibilityState + __bc.game.state.dead')}`); await P.shot(join(OUT, `script-stopped.jpg`), { px: 1 }); process.exitCode = 1; continue; }
        const gap = f.map((v) => v[0]), js = f.map((v) => v[1]);
        const s = JSON.parse(await P.eval('JSON.stringify({ d: __bc.game.gfx.stat.draws, on: __bc.game.horse.mounted, mode: __bc.game.player.mode })'));
        // (a number has the name of what he was doing: he has to have done it)
        await P.inPlay(what);
        const to = await P.eval('[__bc.game.player.pos.x, __bc.game.player.pos.z]'), gone = Math.hypot(to[0] - from[0], to[1] - from[1]);
        if (what === 'ride' && !s.on) throw new Error('no number for ride: he is not in the saddle');
        if (/^(walk|ride)$/.test(what) && gone < secs) throw new Error(`no number for ${what}: he went ${gone.toFixed(1)} m in ${secs} s`);
        console.log(`${dist.replace(/.*dist-/, '').padEnd(8)} ${(what + (way ? ` ${way.slice(-14)}` : '')).padEnd(way ? 22 : 7)} script ${pick(js, 0.5)} / ${pick(js, 0.95)} / ${pick(js, 1)}   mean ${(js.reduce((a, b) => a + b, 0) / js.length).toFixed(2)}   gap ${pick(gap, 0.5)} / ${pick(gap, 0.95)} / ${pick(gap, 1)}   ${f.length} frames, ${gap.filter((v) => v > 100).length} over 100 ms, ${s.d} draws, ${s.mode}`);
        const n = sum.frames, each = (k) => ((sum.m[k] ?? 0) * 1000 / n).toFixed(2);
        if (!n) { console.log(`${' '.repeat(9)}processor time a frame: NOT KNOWN, every stretch had a frame over 100 ms in it`); process.exitCode = 1; }
        else console.log(`${' '.repeat(9)}processor time a frame: script ${each('ScriptDuration')}, styles ${each('RecalcStyleDuration')}, layout ${each('LayoutDuration')}, all the thread does ${each('TaskDuration')}` + (work ? `; the page's process ${(sum.w[0] / 1e6 / n).toFixed(2)} million instructions, ${(sum.w[1] / 1e6 / n).toFixed(2)} million cycles` : '') + ` (${n} frames${left ? `; ${left} stretches with a long frame left out` : ''})`);
        if (has('shots')) await P.shot(join(OUT, `script-${dist.replace(/\W/g, '_')}-${what}${way.replace(/\W/g, '')}.jpg`), { px: 1 });
        if (cpu) {
          const by = new Map(cpu.nodes.map((n) => [n.id, n])), t = new Map();
          cpu.samples.forEach((id, i) => t.set(id, (t.get(id) ?? 0) + cpu.timeDeltas[i] / 1000));
          for (const n of cpu.nodes) n.kids = (n.children ?? []).map((c) => by.get(c));
          tree(cpu.nodes[0], (n) => t.get(n.id) ?? 0, f.length, 'ms');
          for (const name of [what, `${dist.replace(/\W/g, '_')}-${what}`]) writeFileSync(join(OUT, `script-${name}.cpuprofile`), JSON.stringify({ ...cpu, nodes: cpu.nodes.map(({ kids, ...n }) => n) }));
        }
        if (waste) {
          const kids = (n) => { n.kids = n.children; n.kids.forEach(kids); };
          kids(waste.head);
          tree(waste.head, (n) => n.selfSize / 1024, f.length, 'KB');
        }
        if (stopTrace) {
          // the thread that runs the page's script, and what of its events is not inside another
          const main = seen.find((e) => e.name === 'FunctionCall' || e.name === 'FireAnimationFrame');
          const sum = new Map();
          const own = new Map();
          const ev = seen.filter((e) => e.ph === 'X' && e.pid === main.pid && e.tid === main.tid).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
          const stack = [];
          for (const e of ev) {
            while (stack.length && stack.at(-1).ts + stack.at(-1).dur <= e.ts) stack.pop();
            const up = stack.at(-1);
            if (up) own.set(up.name, (own.get(up.name) ?? 0) - e.dur);
            own.set(e.name, (own.get(e.name) ?? 0) + e.dur);
            const w = sum.get(e.name) ?? [0, 0, 0];
            w[0] += e.dur; w[1]++; w[2] = Math.max(w[2], e.dur);
            sum.set(e.name, w);
            stack.push(e);
          }
          const why = new Map();
          for (const e of seen) if (/InvalidationTracking|ScheduleStyle/.test(e.name)) { const d = e.args?.data ?? {}; const k = [e.name, d.reason, d.extraData, d.nodeName, d.selectorPart ?? d.changedClass ?? d.changedAttribute ?? d.changedId ?? ''].join(' '); why.set(k, (why.get(k) ?? 0) + 1); }
          const upd = seen.filter((e) => e.name === 'UpdateLayoutTree' && e.pid === main.pid && e.args?.elementCount !== undefined);
          console.log(`  styles worked out for ${(upd.reduce((n, e) => n + e.args.elementCount, 0) / f.length).toFixed(1)} elements a frame, because of (times a frame):`);
          for (const [k, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 24)) console.log(`${(n / f.length).toFixed(2).padStart(8)}  ${k}`);
          console.log('  --- the main thread: ms a frame in all, of its own, times a frame, longest ms');
          for (const [k, [ms, n, big]] of [...sum].sort((a, b) => own.get(b[0]) - own.get(a[0])).slice(0, 26)) console.log(`${(ms / 1000 / f.length).toFixed(2).padStart(8)} ${(own.get(k) / 1000 / f.length).toFixed(2).padStart(7)} ${(n / f.length).toFixed(1).padStart(6)} ${(big / 1000).toFixed(1).padStart(7)}  ${k}`);
        }
        }
        await P.eval('clearInterval(window.__hit), __bc.input.inject.move(0, 0), 1');
      }
      work?.stop();
      if (P.lines.length) console.log('  console:', [...new Set(P.lines)].slice(0, 5).join(' | '));
    } finally { await P.close(); srv.kill(); await new Promise((ok) => (srv.exitCode !== null || srv.signalCode ? ok() : srv.once('exit', ok))); }
  }
} finally { await B.close(); }
