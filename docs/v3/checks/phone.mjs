// The simulated phone: 402 x 874 at 3x, touch, the phone tier, the CPU slowed
// four times, in real time. Loads, a ten-minute walk, ride and fight, the worst
// views, memory over it all. NOT a phone: this Mac's graphics chip, no heat, no
// memory pressure. The machine's load is noted beside every timing.
//   node docs/v3/checks/phone.mjs [load] [tour] [views] [--mins=10] [--slow=4] [--tag=name]
//   load            the computing: CPU 4x from before the title, no line limit, three samples (goal: under 12 s from the choice)
//   load --net=1.6  the slow line, the same way; --times=n samples; --all: this Mac and every line speed
//   load --wait=15  so many seconds spent on the title before the choice (0.5 without it: the hurried player)
//   load --workers  the page's worker threads slowed as well: Chrome's own slowing never reaches them. Their
//                   answers are held back until a thread that much slower would have had them
//   Either needs a build and lib/serve.mjs up. startup.mjs --five is the separate gate at full speed, on a quiet machine.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { BASE, HERE, launch, load, sleep } from './lib/chrome.mjs';

const ROOT = join(HERE, '../../../..');
const OUT = join(ROOT, '.shots/checks');
mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const on = (id) => !want.length || want.includes(id);
const SLOW = Number(opt('slow', 4)), MINS = Number(opt('mins', 10)), TAG = opt('tag', '');
const FILE = join(OUT, 'phone.json');
const put = (id, v) => { const all = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}; all[id + (TAG ? '_' + TAG : '')] = v; writeFileSync(FILE, JSON.stringify(all, null, 1)); console.log(`${id} [load ${load()}]`, JSON.stringify(v).slice(0, 1800)); };
const WORKERS = readFileSync(join(HERE, 'workers.js'), 'utf8');
const METER = readFileSync(join(HERE, 'meter.js'), 'utf8') + `
;(() => { const raf = requestAnimationFrame.bind(window); let last = 0; window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const b = performance.now(); if (b - a > 0.3) { __m.frames.push([+(t - last).toFixed(2), +(b - a).toFixed(2)]); last = t; __m.endFrame(); } }); })();`;
let B = null; // the tour's and the views' browser: opened only for them, so nothing idles beside a load being timed
let timed = null; // the load's own, one to a sample
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B?.close(); await timed?.close(); process.exit(130); });
const q = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); };
const pace = (fr, gpu) => { const iv = fr.map((f) => f[0]).filter((v) => v > 0 && v < 2000), js = fr.map((f) => f[1]); const secs = iv.reduce((a, b) => a + b, 0) / 1000; return { frames: iv.length, fps: +(iv.length / secs).toFixed(1), gapP50: q(iv, 0.5), gapP95: q(iv, 0.95), gapP99: q(iv, 0.99), worst: q(iv, 1), over20: +((iv.filter((v) => v > 20).length / iv.length) * 100).toFixed(1), over50: iv.filter((v) => v > 50).length, jsP10: q(js, 0.1), jsP50: q(js, 0.5), jsP95: q(js, 0.95), gpuP10: q(gpu.map((g) => g[0]), 0.1), gpuP50: q(gpu.map((g) => g[0]), 0.5), gpuP95: q(gpu.map((g) => g[0]), 0.95) }; };

try {
  if (on('load')) {
    // Agreed with Review: the CPU slowed from before the page opens, both clocks (from opening, from the
    // choice), to the first game frame, three samples and the middle one, the machine's load beside each.
    const NET = opt('net', '0'), TIMES = Number(opt('times', 3)), WAIT = Number(opt('wait', 0.5));
    // the folder the server serves (JUDGE_DIST is the server's to know), and the requests up to a moment, in the order they came
    const told = await fetch(BASE + '__dist');
    if (!told.ok) throw new Error('the server on ' + BASE + ' is an older lib/serve.mjs: start it again');
    const DIST = await told.text(), by = (fs, t) => fs.filter((f) => f[2] <= t);
    let took = null; // (each worker's own time, from one start at full speed)
    const lines = args.includes('--all') ? [[1, 0], [SLOW, 0], [SLOW, 50], [SLOW, 10], [SLOW, 1.6]] : [[SLOW, Number(NET)]];
    const out = [];
    if (args.includes('--workers')) {
      const own = (timed = await launch());
      try {
        const P = await own.page({ screen: 'phone', clock: false, before: WORKERS });
        await P.front({ hold: false });
        took = Object.fromEntries((await P.eval('__workers')).map((w) => [w.name, w.took]));
        console.log('the workers at full speed, ms:', JSON.stringify(took), 'load', load());
      } finally { timed = null; await own.close(); }
    }
    for (const [slow, net] of lines) {
      const name = `simulated phone, CPU ${slow}x${took ? ', workers too' : ''}${net ? `, ${net} Mbit/s` : ', no line limit'}, chosen after ${WAIT} s`, runs = [];
      for (let i = 0; i < TIMES; i++) {
        const own = (timed = await launch()); // (a stranger's: no save, nothing kept)
        try {
          const P = await own.page({ screen: 'phone', clock: false, slow, before: `window.__hold = ${JSON.stringify(took ? { k: slow, took } : {})};\n${WORKERS}\n${METER}` });
          await P.send('Network.enable');
          await P.send('Network.setCacheDisabled', { cacheDisabled: true });
          if (net) await P.send('Network.emulateNetworkConditions', { offline: false, latency: net > 10 ? 40 : 150, downloadThroughput: (net * 1e6) / 8, uploadThroughput: 1e6 / 8 });
          await fetch(BASE + '__count', { method: 'POST' });
          const before = load(), t0 = Date.now(), when = {};
          let titleFiles = [];
          // the way a player comes in: the title, New game, a drifter, the train
          await P.front({ hold: false, sit: WAIT, at: async (n) => { when[n] = Date.now() - t0; if (n === 'title') titleFiles = await (await fetch(BASE + '__count')).json(); } });
          // (what was asked for by the first game frame; the game goes on asking after it, and that is counted apart)
          const asked = await (await fetch(BASE + '__count')).json();
          const files = by(asked, t0 + when.game), later = asked.slice(files.length);
          titleFiles = by(titleFiles, t0 + when.title);
          const mb = (fs) => +(fs.reduce((a, f) => a + (f[1] > 404 ? f[1] : 0), 0) / 1e6).toFixed(2);
          // the stages of the start, if the page marks them: milliseconds from its opening
          const workers = await P.eval('__workers');
          const stages = await P.eval("performance.getEntriesByType('mark').slice(0, 60).map((m) => [m.name, Math.round(m.startTime)])");
          // --wire: when each file was asked for, began and was in, ms, and its KB: what waited on what
          if (process.argv.includes('--wire')) {
            const wire = await P.eval("performance.getEntriesByType('resource').map((r) => [Math.round(r.startTime), Math.round(r.responseStart), Math.round(r.responseEnd), Math.round(r.transferSize / 1000), r.name.replace(location.origin, '')])");
            console.log('unpacks', await P.eval("['gzip', 'brotli', 'zstd'].filter((k) => { try { return !!new DecompressionStream(k); } catch { return false; } }).join(' ')"));
            console.log('work', JSON.stringify(await P.eval("performance.getEntriesByType('measure').filter((m) => m.name.startsWith('startup:') || m.duration > 50).map((m) => [m.name, Math.round(m.startTime), Math.round(m.duration), m.detail])")));
            for (const w of wire.sort((a, b) => a[0] - b[0])) console.log('wire', w.slice(0, 4).map((v) => String(v).padStart(6)).join(' '), w[4]);
          }
          runs.push({ titleMs: when.title, titleMb: mb(titleFiles), chosenMs: when.who, playableMs: when.game, waitMs: when.game - when.who, loadBefore: before, loadAfter: load(), files: files.length, mb: mb(files), laterFiles: later.length, laterMb: mb(later), workers, stages, lines: P.lines.slice(0, 6) });
          console.log(name, JSON.stringify(runs.at(-1)));
          if (!out.length && !i) out.push({ name });
          if (out.length === 1 && !i && !out[0].top) {
            // as a host would send it: each file squeezed as Cloudflare or GitHub Pages do
            let gz = 0, br = 0, lost = 0;
            const top = [];
            for (const [u, n] of files) { if (n === 404) continue; const f = u.startsWith('/.shots/') ? join(ROOT, u) : join(DIST, u === '/' ? 'index.html' : u); if (!existsSync(f)) { lost++; continue; } const d = readFileSync(f); const zip = /\.(js|css|html|json|bin|svg)$/.test(f); const z = zip ? gzipSync(d, { level: 6 }).length : n; gz += z; br += zip ? brotliCompressSync(d, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length : n; top.push([u, +(n / 1e6).toFixed(2), +(z / 1e6).toFixed(2)]); }
            if (lost) throw new Error(`${lost} of ${files.length} files the page asked for are not in ${DIST}: the MB would be too low`);
            out[0].dist = DIST; out[0].gzipMb = +(gz / 1e6).toFixed(1); out[0].brotliMb = +(br / 1e6).toFixed(1); out[0].top = top.sort((a, b) => b[2] - a[2]).slice(0, 12);
          }
        } finally { timed = null; await own.close(); }
      }
      const mid = [...runs].sort((a, b) => a.waitMs - b.waitMs)[runs.length >> 1];
      const row = out.find((o) => o.name === name) ?? (out.push({ name }), out.at(-1));
      Object.assign(row, { middle: { titleMs: mid.titleMs, waitMs: mid.waitMs, playableMs: mid.playableMs }, waits: runs.map((r) => [r.waitMs, r.loadBefore, r.loadAfter]), runs });
      console.log('MIDDLE', name, JSON.stringify(row.middle), 'waits [ms, load before, load after]', JSON.stringify(row.waits));
    }
    put('load', out);
  }

  if (on('tour') || on('views')) {
    B = await launch();
    const P = await B.page({ screen: 'phone', clock: false, slow: SLOW, before: METER });
    await P.send('Performance.enable', { timeDomain: 'threadTicks' });
    await P.open('play&opening=none&lvl=8&gear&horse', { hold: false, frames: 30 });
    await sleep(6000);
    await P.eval(`(() => { const g = __bc.game, input = __bc.input; const S = window.__s = { mode: 'idle', path: [], i: 0, stuck: 0, tries: 0 }; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      setInterval(() => { g.state.save.hp = g.state.maxHp; }, 200);
      setInterval(() => {
        const p = g.player.pos;
        if (S.mode === 'path') {
          const t = S.path[S.i]; if (!t) { input.inject.move(0, 0); S.done = true; return; }
          const dx = t[0] - p.x, dz = t[1] - p.z, d = Math.hypot(dx, dz);
          if (d < (g.horse.mounted ? 6 : 2)) { S.i++; S.best = 1e9; return; }
          if (d < (S.best ?? 1e9) - 0.3) { S.best = d; S.since = performance.now(); } else if (performance.now() - (S.since ?? 0) > 6000) { S.i++; S.stuck++; S.best = 1e9; S.since = performance.now(); return; }
          const off = wrap(Math.atan2(dx, dz) - g.cam.yaw);
          input.inject.look(-Math.max(-0.07, Math.min(0.07, off)), 0);
          input.inject.move(-Math.sin(off), Math.cos(off));
        } else if (S.mode === 'fight') {
          let m = null, b = 1e9; for (const x of g.mobs.list) { if (x.dead || x.burrowed || x.invulnerable) continue; const d = x.wpos.distanceTo(p); if (d < b && d < 40) { b = d; m = x; } }
          if (!m) { input.inject.move(0, 0.6); return; }
          m.setAggro(true);
          const c = m.center(new __bc.THREE.Vector3()), e = g.gfx.camera.position, off = wrap(Math.atan2(c.x - e.x, c.z - e.z) - g.cam.yaw);
          input.inject.look(-Math.max(-0.2, Math.min(0.2, off)), 0);
          const blade = Math.floor(performance.now() / 20000) % 2;
          if (blade && g.combat.stance === 'gun') input.inject.tap('melee'); if (!blade && g.combat.stance !== 'gun') input.inject.tap('ranged');
          input.inject.move(blade ? 0 : 0.5, blade ? (b > 1.7 ? 1 : 0) : b > 14 ? 1 : 0);
          input.inject.tap('attack'); if (Math.random() < 0.03) input.inject.tap('dodge');
        }
      }, 50); return 1; })()`);
    const metrics = async () => Object.fromEntries((await P.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const mem = async (gc) => JSON.parse(await P.eval(`(() => { ${gc ? 'window.gc && (gc(), gc());' : ''} const i = __bc.game.gfx.renderer.info.memory; const g = __bc.game; return JSON.stringify({ heap: Math.round(performance.memory.usedJSHeapSize / 1048576), chip: Math.round((__m.buf + __m.tex) / 1048576), buffers: Math.round(__m.buf / 1048576), textures: Math.round(__m.tex / 1048576), peak: Math.round(__m.peak / 1048576), three: Math.round((i.total ?? 0) / 1048576), draws: g.gfx.stat.draws, tris: g.gfx.stat.tris, res: +g.gfx.resScale.toFixed(2), at: g.player.pos.toArray().map(Math.round) }); })()`));
    const stretch = async (name, secs, each) => {
      const was = await metrics();
      await P.eval('__m.frames.length = 0, __m.gpu.length = 0, __m.time = true, 1');
      const samples = [], loads = [];
      const end = Date.now() + secs * 1000;
      let n = 0;
      while (Date.now() < end) { await sleep(Math.min(5000, end - Date.now())); samples.push(await mem(false)); loads.push(Number(load())); await each?.(n++); }
      const { fr, gp } = JSON.parse(await P.eval('JSON.stringify({ fr: __m.frames, gp: __m.gpu })'));
      const is = await metrics();
      const r = { ...pace(fr, gp), cpuMsAFrame: +(((is.TaskDuration - was.TaskDuration) / fr.length) * 1000).toFixed(1), scriptMsAFrame: +(((is.ScriptDuration - was.ScriptDuration) / fr.length) * 1000).toFixed(1), load: [Math.min(...loads), Math.max(...loads)], drawsMax: Math.max(...samples.map((s) => s.draws)), trisMax: Math.max(...samples.map((s) => s.tris)), resLeast: Math.min(...samples.map((s) => s.res)), heap: [samples[0].heap, Math.max(...samples.map((s) => s.heap)), samples.at(-1).heap], chip: [samples[0].chip, samples.at(-1).chip], peak: samples.at(-1).peak };
      put(name, { ...r, samples: samples.filter((_, i) => i % 6 === 0).map((s) => `${s.heap}/${s.chip} ${s.draws}d ${Math.round(s.tris / 1000)}k r${s.res} @${s.at}`) });
      return r;
    };
    if (on('tour')) {
      const roads = Object.fromEntries(JSON.parse(readFileSync(join(ROOT, '.shots/roads.json'), 'utf8')).map((r) => [r.id, r.pts]));
      put('mem_start', await mem(true));
      const go = (pts) => P.eval(`(() => { const g = __bc.game; const p = ${JSON.stringify(pts)}; g.player.teleport(p[0][0], g.terrain.heightAt(p[0][0], p[0][1]) + 0.2, p[0][1], 0, true); __s.path = p; __s.i = 1; __s.best = 1e9; __s.since = performance.now(); __s.mode = 'path'; return 1; })()`);
      const legs = [[...roads.stage_north.slice(1), ...roads.main_street.slice(1)], [...roads.east_lane, ...roads.rim_east.slice(1)], [...roads.draw_road], [...roads.coach_road, ...roads.coach_west.slice(1)], [...roads.boot_hill_road], [...roads.ranch_track]];
      let leg = 0;
      await go(legs[0]);
      const next = async () => { if (await P.eval('__s.i >= __s.path.length')) { leg = (leg + 1) % legs.length; await go(legs[leg]); } };
      await stretch('walk', MINS * 60 * 0.4, next);
      put('mem_walked', await mem(true));
      // up on the mare, by the button
      await P.eval(`(async () => { const g = __bc.game; for (let i = 0; i < 40 && !g.horse.mounted; i++) { __bc.input.inject.tap('mount'); await new Promise((r) => setTimeout(r, 700)); } return g.horse.mounted; })()`).then((r) => console.log('mounted', r));
      await stretch('ride', MINS * 60 * 0.3, async () => { if (await P.eval('__s.i >= __s.path.length')) { leg = (leg + 1) % legs.length; await P.eval(`__s.path = ${JSON.stringify(legs[leg])}, __s.i = 0, 1`); } });
      put('mem_ridden', await mem(true));
      const camps = JSON.parse(await P.eval(`JSON.stringify([...new Map(__bc.game.mobs.spawns.filter((s) => s.s.camp && s.s.y == null).map((s) => [s.s.camp, [s.s.x, s.s.z]])).values()])`));
      await P.eval(`(() => { const g = __bc.game; if (g.horse.mounted) __bc.input.inject.tap('mount'); return 1; })()`);
      let c = 0;
      const camp = async () => { const [x, z] = camps[(c += 3) % camps.length]; await P.eval(`(() => { const g = __bc.game; if (g.horse.mounted) g.horse.leapFrom?.(); g.player.mode = 'move'; g.player.teleport(${x} + 7, g.terrain.heightAt(${x} + 7, ${z}) + 0.2, ${z}, -1.57, true); __s.mode = 'fight'; return 1; })()`); };
      await camp();
      await stretch('fight', MINS * 60 * 0.3, async (n) => { if (n % 4 === 3) await camp(); });
      put('mem_fought', await mem(true));
      put('big', JSON.parse(await P.eval('JSON.stringify(__m.big.sort((a, b) => b[1] - a[1]).slice(0, 24))')));
    }
    if (on('views')) {
      await P.eval(`__s.mode = 'idle', __bc.input.inject.move(0, 0), 1`);
      // every hitching post and the busiest places, eight ways round: the dearest pictures by triangles and draws, then timed
      const spots = [[228, 72], [228, 52], [228, 100], [228, 124], [245, 24], [286, 80], [432, 44], [380, 50], [420, 250], [146, 236], [300, 430], [388, 92], [164, 226], [118, 57], [448, 462]];
      const seen = [];
      for (const [x, z] of spots) {
        await P.eval(`(() => { const g = __bc.game; g.player.mode = 'move'; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, 0, true); return 1; })()`);
        for (let k = 0; k < 8; k++) { await P.eval(`__bc.game.cam.yaw = ${(k * Math.PI) / 4}, __bc.game.cam.pitch = -0.08, 1`); await sleep(500); const s = await mem(false); seen.push({ x, z, k, draws: s.draws, tris: s.tris }); }
      }
      const cost = (s) => s.tris / 1e6 + s.draws / 400;
      const worst = [];
      for (const s of seen.sort((a, b) => cost(b) - cost(a))) { if (worst.length >= 5) break; if (!worst.some((w) => w.x === s.x && w.z === s.z)) worst.push(s); }
      for (const w of worst) {
        await P.eval(`(() => { const g = __bc.game; g.player.teleport(${w.x}, g.terrain.heightAt(${w.x}, ${w.z}) + 0.2, ${w.z}, 0, true); g.cam.yaw = ${(w.k * Math.PI) / 4}; g.gfx.resScale = 1; g.gfx.resize(); return 1; })()`);
        await sleep(2500);
        const l0 = load();
        await P.eval('__m.frames.length = 0, __m.gpu.length = 0, __m.time = true, 1');
        await sleep(8000);
        const { fr, gp } = JSON.parse(await P.eval('JSON.stringify({ fr: __m.frames, gp: __m.gpu })'));
        Object.assign(w, pace(fr, gp), { load: [l0, load()], res: (await mem(false)).res });
        await P.shot(join(OUT, `worst-${worst.indexOf(w)}.jpg`), { px: 1 });
      }
      put('views', { mean: { draws: Math.round(seen.reduce((a, s) => a + s.draws, 0) / seen.length), tris: Math.round(seen.reduce((a, s) => a + s.tris, 0) / seen.length) }, worst });
    }
    put('console', P.lines.slice(0, 40));
    put('lost', await P.eval('__m.lost'));
    await P.close();
  }
} finally { await B?.close(); }
