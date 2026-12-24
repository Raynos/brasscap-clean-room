// How fast the game runs, in real time, at the busiest places, pass by pass on the graphics chip.
//   node docs/v3/checks/fps.mjs [--screen=mac] [--q=,noao,notraa] [--spots=street,rim] [--secs=4] [--slow=1] [--tag=name] [--capped]
// Each `--q` is one run of the game with those switches in the address (`+` joins several, empty: as it
// ships). No cap on the frame rate unless --capped, so `fps` is what the machine could do.
//   script   the page's own work a frame, ms (p50 / p95)       gpu   all passes a frame, ms (p10 / p50)
// The chip is shared with whatever else runs on this Mac: p10 is the frame that had it to itself, and
// `other` is how busy the chip was before the browser opened. Compare only runs of one command.
// Ends 1 without a number if the game is not in play at the spot, before and after it is measured (P.inPlay).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, build, launch, load, sleep } from './lib/chrome.mjs';

const OUT = join(HERE, '../../../..', '.shots/checks');
mkdirSync(OUT, { recursive: true });
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const SPOTS = { street: [228, 72, 0], south: [228, 124, 3.14], halt: [262, 224, 0.4], needles: [400, 64, 0.4], sorrow: [300, 300, -0.9], rim: [432, 44, 2.4], ranch: [146, 236, 1.6], camp: [420, 250, 0.8] };
const want = opt('spots', 'street,south,needles,sorrow').split(',');
const METER = readFileSync(join(HERE, 'meter.js'), 'utf8') + `
;(() => { const raf = requestAnimationFrame.bind(window); let last = 0; window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const b = performance.now(); if (b - a > 0.3) { __m.frames.push([+(a - last).toFixed(2), +(b - a).toFixed(2)]); last = a; __m.endFrame(); } }); })();`;
const p = (xs, k) => { const s = [...xs].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(k * s.length))].toFixed(1) : 'none'; }; // (nothing measured is not 0 ms)
const busy = () => Number(execFileSync('sh', ['-c', "ioreg -r -d 1 -c IOAccelerator | grep -o '\"Device Utilization %\"=[0-9]*' | head -1 | cut -d= -f2"]).toString());
await build(); // (the first line says which build the numbers are of)
const other = [];
for (let i = 0; i < 4; i++) { other.push(busy()); await sleep(400); }
console.log(`chip already ${Math.min(...other)} to ${Math.max(...other)}% busy, load ${load()}`);
const B = await launch({ flags: process.argv.includes('--capped') ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const all = [];
try {
  for (const q of opt('q', '').split(',')) {
    const P = await B.page({ screen: opt('screen', 'mac'), clock: false, slow: Number(opt('slow', 1)), before: METER });
    await P.open(['play', 'opening=none', 'lvl=8', 'gear', 'horse', ...q.split('+').filter(Boolean)].join('&'), { hold: false, frames: 30 });
    await P.eval('setInterval(() => { const g = __bc.game; g.state.save.hp = g.state.maxHp; }, 200), 1');
    await sleep(5000);
    for (const name of want) {
      const [x, z, yaw] = SPOTS[name];
      await P.eval(`(() => { const g = __bc.game; g.player.mode = 'move'; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); g.cam.yaw = ${yaw}; g.cam.pitch = -0.08; return 1; })()`);
      await sleep(2500);
      await P.inPlay(name, { at: [x, z] });
      await P.eval('__m.frames.length = 0, __m.gpu.length = 0, __m.by = {}, __m.time = true, 1');
      await sleep(Number(opt('secs', 4)) * 1000);
      const m = JSON.parse(await P.eval('__m.time = false, JSON.stringify({ fr: __m.frames.slice(1), gpu: __m.gpu, by: __m.by, d: __bc.game.gfx.stat.draws, t: __bc.game.gfx.stat.tris, w: __bc.game.gfx.width, h: __bc.game.gfx.height })'));
      await P.inPlay(name, { at: [x, z] });
      if (m.fr.length < 5) throw new Error(`no number for ${name}: ${m.fr.length} frames of the game's in ${opt('secs', 4)} s`);
      const gap = m.fr.map((f) => f[0]), js = m.fr.map((f) => f[1]), gp = m.gpu.map((g) => g[0]);
      const r = { q: q || 'as it ships', spot: name, size: `${m.w}x${m.h}`, fps: +((gap.length * 1000) / gap.reduce((a, b) => a + b, 0)).toFixed(0), gap: [p(gap, 0.5), p(gap, 0.95), p(gap, 1)], script: [p(js, 0.5), p(js, 0.95)], gpu: [p(gp, 0.1), p(gp, 0.5)], draws: m.d, tris: m.t, passes: Object.entries(m.by).map(([k, [ms, n]]) => [k, +(ms / Math.max(1, gp.length)).toFixed(2), +(n / Math.max(1, gp.length)).toFixed(1)]).sort((a, b) => b[1] - a[1]) };
      all.push(r);
      console.log(`${r.q.padEnd(16)} ${name.padEnd(8)} ${r.size} ${String(r.fps).padStart(4)} fps  gap ${r.gap.join('/')}  script ${r.script.join('/')}  gpu ${r.gpu.join('/')}  ${r.draws} draws ${Math.round(r.tris / 1000)}k`);
      if (name === want[0]) for (const [k, ms, n] of r.passes.slice(0, Number(opt('top', 12)))) console.log(`    ${String(ms).padStart(6)} ms  x${n}  ${k}`);
      if (process.argv.includes('--shots')) await P.shot(join(OUT, `fps-${opt('tag', 'now')}-${(q || 'ships').replace(/\W/g, '_')}-${name}.jpg`), { px: 1 });
    }
    if (P.lines.length) console.log('   console:', [...new Set(P.lines)].slice(0, 4).join(' | '));
    await P.close();
  }
} finally { await B.close(); }
writeFileSync(join(OUT, `fps-${opt('tag', 'now')}.json`), JSON.stringify(all, null, 1));
console.log(`chip after: ${busy()}% busy, load ${load()}`);
