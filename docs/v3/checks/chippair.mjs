// Two or more ways of drawing the same place, side by side: a page for each, all open at once, only one of
// them drawing at a time, thirty times the same still moment, round and round. The chip's own time (chipcost.mjs says
// how) a frame, and against the first page's in the same round, so that whatever else the Mac is doing
// falls on all of them alike.
//   node docs/v3/checks/chippair.mjs --q=,samples=1 [--spot=228,72,0;400,64,0.4] [--rounds=12] [--screen=phone] [--slow=1] [--capped]
// No round begins later than --till=125 seconds in: what there is by then is printed.
// (No pictures: with the frame rate let loose, a second page's screenshot never came back. shots of a pair: a capped run.)
// `--urls=http://...,http://...` takes the pages from other servers, one to each q (two builds).
import { execFileSync } from 'node:child_process';
import { BASE, launch, load, sleep } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const sh = (f, a) => execFileSync(f, a, { maxBuffer: 1e9 }).toString();
function chip(pid) {
  let sum = 0;
  for (const part of sh('ioreg', ['-r', '-c', 'IOAccelerator', '-l', '-w', '0']).split('+-o')) {
    if (!part.includes(`"IOUserClientCreator" = "pid ${pid},`)) continue;
    for (const m of (part.match(/"AppUsage" = (.*)/)?.[1] ?? '').matchAll(/"accumulatedGPUTime"=(\d+)/g)) sum += Number(m[1]);
  }
  return sum / 1e6;
}
const kids = (pid) => sh('ps', ['-axo', 'pid=,ppid=,args=']).split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)/)).filter((m) => m && Number(m[2]) === pid);
const mid = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
// held: the game stands still, and `__run(n)` draws the very same moment n times, the chip's work waited for
const RAF = `(() => { const raf = requestAnimationFrame.bind(window), kept = []; window.__held = false;
  window.__go = (on) => { window.__held = !on; if (on) for (const f of kept.splice(0)) raf(f); };
  window.requestAnimationFrame = (f) => window.__held ? (kept.push(f), 0) : raf((t) => { if (window.__held) kept.push(f); else f(t); });
  window.__run = async (n) => { const g = __bc.game.gfx, dev = g.renderer.backend.device; await dev.queue.onSubmittedWorkDone(); let js = 0; const t = performance.now();
    for (let i = 0; i < n; i++) { const a = performance.now(); g.renderer._animation.updateFrame(); g.render(0, 100); js += performance.now() - a; if (i % 3 === 2) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); }
    await dev.queue.onSubmittedWorkDone(); return [js / n, (performance.now() - t) / n]; }; })();`;
const T0 = Date.now(), took = () => Math.round((Date.now() - T0) / 1000), TILL = Number(opt('till', 125));
const B = await launch({ flags: process.argv.includes('--capped') ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const gpu = Number(kids(B.pid).find((m) => m[3].includes('--type=gpu-process'))[1]);
  const qs = opt('q', '').split(','), urls = opt('urls', '').split(',').filter(Boolean), pages = [];
  // (all at once: one after another, five pages took the whole of a turn on a busy Mac)
  await Promise.all(qs.map(async (q, i) => {
    const P = await B.page({ screen: opt('screen', 'phone'), clock: false, slow: Number(opt('slow', 1)), before: RAF });
    await P.send('Page.navigate', { url: `${urls[i] ?? BASE}?${['play', 'opening=none', 'lvl=8', 'gear', 'horse', ...q.split('+').filter(Boolean)].join('&')}` });
    await P.ready({ hold: false, frames: 30 });
    await P.eval(`(() => { const g = __bc.game; for (const s of g.systems) if ('warm' in s && 'span' in s && 'phone' in s) s.phone = false; setInterval(() => { g.state.save.hp = g.state.maxHp; }, 200); return 1; })()`);
    await sleep(2500);
    await P.eval('__go(false), 1');
    pages[i] = [q || 'ships', P];
  }));
  console.log(`${pages.length} pages up after ${took()} s, load ${load()}`);
  for (const spot of opt('spot', '228,72,0').split(';')) {
    const [x, z, yaw] = spot.split(',').map(Number), got = pages.map(() => []);
    for (const [i, [, P]] of pages.entries()) {
      await P.send('Page.bringToFront');
      await P.eval(`(() => { __go(true); const g = __bc.game; g.player.mode = 'move'; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); g.cam.yaw = ${yaw}; g.cam.pitch = ${opt('pitch', -0.08)}; return 1; })()`);
      await sleep(2000);
      await P.inPlay(pages[i][0], { at: [x, z] });
      await P.eval('__go(false), 1');
      await P.eval('__run(8)');
      console.log(`  there: ${pages[i][0]} ${took()} s`);
    }
    for (let r = 0; r < Number(opt('rounds', 12)) && took() < TILL; r++) for (const i of r % 2 ? pages.map((_, k) => pages.length - 1 - k) : pages.keys()) {
      const P = pages[i][1];
      const a = chip(gpu), [js, all] = await P.eval(`__run(${opt('n', 30)})`);
      await sleep(40);
      if (!(chip(gpu) > a)) throw new Error('no number: the chip has no clock for this browser');
      got[i].push({ chip: (chip(gpu) - a) / Number(opt('n', 30)), js, all });
    }
    if (!got[0].length) throw new Error(`no round was begun within ${TILL} s: no number`);
    for (const [i, [name, P]] of pages.entries()) {
      const s = JSON.parse(await P.eval('JSON.stringify([__bc.game.gfx.stat, __bc.game.gfx.width, __bc.game.gfx.height])')), rs = got[i];
      const rel = rs.map((r, k) => r.chip / got[0][k].chip - 1);
      console.log(`${spot.padEnd(12)} ${name.padEnd(22)} ${s[1]}x${s[2]}  chip ${mid(rs.map((r) => r.chip)).toFixed(2)} ms  ${(mid(rel) * 100).toFixed(0).padStart(4)}% (${rel.map((r) => (r * 100).toFixed(0)).join(' ')})  ${mid(rs.map((r) => r.all)).toFixed(1)} ms a frame in all, draw script ${mid(rs.map((r) => r.js)).toFixed(1)}  ${s[0].draws} draws ${Math.round(s[0].tris / 1000)}k ${s[0].lamps} lamps`);
    }
  }
  for (const [name, P] of pages) if (P.lines.length) console.log('   console:', name, [...new Set(P.lines)].slice(0, 4).join(' | '));
} finally { await B.close(); }
console.log(`load ${load()}`);
