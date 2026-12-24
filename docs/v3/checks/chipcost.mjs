// What a frame costs on the graphics chip, in milliseconds, A against B in one page: this browser's own
// chip time as macOS counts it (ioreg, by process), over the frames it drew. Passes overlap on Apple's
// chips and the player's own game may be running: this counts neither twice nor in.
//   node docs/v3/checks/chipcost.mjs '--ab=ships|half:gfx.resScale=0.5;gfx.resize()' '--back=gfx.resScale=1;gfx.resize()'
//     [--q=,samples=1] [--spot=228,72,0;400,64,0.4] [--rounds=3] [--secs=1.5] [--screen=phone] [--slow=1] [--shots=tag] [--capped]
// Each variant is `name:code`, run in the page with `gfx` and `g` at hand; --back is run before every one, so none inherits another's.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { HERE, launch, load, sleep } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const OUT = join(HERE, '../../../..', '.shots/checks');
const sh = (f, a) => execFileSync(f, a, { maxBuffer: 1e9 }).toString();
/** ms of chip time so far of the process `pid` */
function chip(pid) {
  let sum = 0;
  for (const part of sh('ioreg', ['-r', '-c', 'IOAccelerator', '-l', '-w', '0']).split('+-o')) {
    if (!part.includes(`"IOUserClientCreator" = "pid ${pid},`)) continue;
    const use = part.match(/"AppUsage" = (.*)/)?.[1] ?? '';
    for (const m of use.matchAll(/"accumulatedGPUTime"=(\d+)/g)) sum += Number(m[1]);
  }
  return sum / 1e6;
}
const kids = (pid) => sh('ps', ['-axo', 'pid=,ppid=,args=']).split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)/)).filter((m) => m && Number(m[2]) === pid);
const mid = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0;
const RAF = `(() => { const raf = requestAnimationFrame.bind(window); window.__n = 0; window.__js = 0; window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const b = performance.now(); if (b - a > 0.3) { __n++; __js += b - a; } }); })();`;
const B = await launch({ flags: process.argv.includes('--capped') ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const gpu = Number(kids(B.pid).find((m) => m[3].includes('--type=gpu-process'))[1]);
  for (const q of opt('q', '').split(',')) {
    const P = await B.page({ screen: opt('screen', 'phone'), clock: false, slow: Number(opt('slow', 1)), before: RAF });
    await P.open(['play', 'opening=none', 'lvl=8', 'gear', 'horse', ...q.split('+').filter(Boolean)].join('&'), { hold: false, frames: 30 });
    // (the governor would change the size under us: its `phone` is its own, not the tier's)
    await P.eval(`(() => { const g = __bc.game; for (const s of Object.values(g).flatMap((v) => Array.isArray(v) ? v : [v])) if (s && typeof s === 'object' && 'warm' in s && 'span' in s && 'phone' in s) { s.phone = false; window.__gov = 1; } setInterval(() => { g.state.save.hp = g.state.maxHp; }, 200); return 1; })()`);
    if (!(await P.eval('window.__gov ?? 0'))) console.log('   (no governor found to hold)');
    await sleep(3000);
    for (const spot of opt('spot', '228,72,0').split(';')) {
      const [x, z, yaw] = spot.split(',').map(Number);
      await P.eval(`(() => { const g = __bc.game; g.player.mode = 'move'; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); g.cam.yaw = ${yaw}; g.cam.pitch = ${opt('pitch', -0.08)}; return 1; })()`);
      await sleep(2500);
      const ab = opt('ab', 'ships').split('|').map((v) => { const i = v.indexOf(':'); return i < 0 ? [v, opt('back', '')] : [v.slice(0, i), opt('back', '') + ';' + v.slice(i + 1)]; });
      const got = new Map(ab.map(([n]) => [n, []]));
      for (let r = 0; r < Number(opt('rounds', 3)); r++) for (const [name, code] of r % 2 ? [...ab].reverse() : ab) {
        if (code) await P.eval(`(() => { const g = __bc.game, gfx = g.gfx; ${code}; return 1; })()`);
        await sleep(700);
        const at = async () => { const f = JSON.parse(await P.eval('JSON.stringify([__n, performance.now(), __js, __bc.game.gfx.stat.draws, __bc.game.gfx.stat.tris, __bc.game.gfx.width, __bc.game.gfx.height])')); return [chip(gpu), ...f]; };
        const a = await at();
        await sleep(Number(opt('secs', 1.5)) * 1000);
        const b = await at(), n = b[1] - a[1];
        await P.inPlay(name, { at: [x, z] });
        if (!(n > 0) || !(b[0] > a[0])) throw new Error(`no number for ${name}: ${n} frames, and the chip's own clock went on by ${(b[0] - a[0]).toFixed(2)} ms`);
        got.get(name).push({ chip: (b[0] - a[0]) / n, fps: (n * 1000) / (b[2] - a[2]), js: (b[3] - a[3]) / n, draws: b[4], tris: b[5], w: b[6], h: b[7] });
        if (opt('shots', '') && r === 0) await P.shot(join(OUT, `cost-${opt('shots')}-${name}-${spot.replace(/\W+/g, '_')}.jpg`), { px: 3, quality: 92 });
      }
      for (const [name, rs] of got) console.log(`${(q || 'as it ships').padEnd(14)} ${spot.padEnd(12)} ${name.padEnd(12)} ${rs[0].w}x${rs[0].h}  chip ${mid(rs.map((r) => r.chip)).toFixed(2)} ms (${rs.map((r) => r.chip.toFixed(2)).join(' ')})  ${mid(rs.map((r) => r.fps)).toFixed(0)} fps  js ${mid(rs.map((r) => r.js)).toFixed(1)}  ${rs[0].draws} draws ${Math.round(rs[0].tris / 1000)}k`);
    }
    if (P.lines.length) console.log('   console:', [...new Set(P.lines)].slice(0, 4).join(' | '));
    await P.close();
  }
} finally { await B.close(); }
console.log(`load ${load()}`);
