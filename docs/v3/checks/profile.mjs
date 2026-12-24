// Where the page's own time goes, function by function, at one busy place (the game built with names kept:
// `npx vite build --minify false --outDir .shots/dist-names`, served by JUDGE_DIST=.shots/dist-names).
//   node docs/v3/checks/profile.mjs [--spot=228,72,0] [--secs=5] [--q=] [--screen=mac] [--slow=1] [--walk]
import { launch, load, sleep } from './lib/chrome.mjs';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const [x, z, yaw] = opt('spot', '228,72,0').split(',').map(Number);
const B = await launch({ flags: [] });
try {
  const P = await B.page({ screen: opt('screen', 'mac'), clock: false, slow: Number(opt('slow', 1)), before: `(() => { const raf = requestAnimationFrame.bind(window); window.__f = []; let last = 0; window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const b = performance.now(); if (b - a > 0.3) { __f.push([a - last, b - a, a]); last = a; } }); })();` });
  await P.open(['play', 'opening=none', 'lvl=8', 'gear', 'horse', ...opt('q', '').split('+').filter(Boolean)].join('&'), { hold: false, frames: 30 });
  await sleep(4000);
  await P.eval(`(() => { const g = __bc.game; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); g.cam.yaw = ${yaw}; g.cam.pitch = -0.08; return 1; })()`);
  await sleep(3000);
  if (process.argv.includes('--walk')) await P.eval('__bc.input.inject.move(0, 1), 1');
  await P.send('Profiler.enable');
  await P.send('Profiler.setSamplingInterval', { interval: 200 });
  await P.inPlay('the profile', process.argv.includes('--walk') ? {} : { at: [x, z] });
  await P.eval('__f.length = 0, 1');
  await P.send('Profiler.start');
  await sleep(Number(opt('secs', 5)) * 1000);
  const { profile } = await P.send('Profiler.stop');
  const f = JSON.parse(await P.eval('JSON.stringify(__f.slice(1))'));
  await P.inPlay('the profile');
  if (!f.length) throw new Error('no frame of the game ran');
  const q = (xs, k) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(k * xs.length))]?.toFixed(1);
  console.log(`load ${load()}  frames ${f.length}  gap ${[0.5, 0.95, 1].map((k) => q(f.map((v) => v[0]), k)).join('/')}  script ${[0.5, 0.95, 1].map((k) => q(f.map((v) => v[1]), k)).join('/')} ms`);
  const by = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map();
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000));
  const name = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop().replace(/-[\w-]{8}\.js/, '.js')}:${n.callFrame.lineNumber + 1}`;
  const own = new Map(), all = new Map();
  const walk = (n, seen) => {
    const k = name(n), mine = self.get(n.id) ?? 0;
    own.set(k, (own.get(k) ?? 0) + mine);
    const next = seen.has(k) ? seen : new Set(seen).add(k);
    let sum = mine;
    for (const c of n.children ?? []) sum += walk(by.get(c), next);
    if (!seen.has(k)) all.set(k, (all.get(k) ?? 0) + sum);
    return sum;
  };
  walk(profile.nodes[0], new Set());
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / f.length).toFixed(2).padStart(7)} ${k}`).join('\n');
  console.log('--- itself, ms a frame\n' + top(own, 28) + '\n--- with all it calls, ms a frame\n' + top(all, 55));
} finally { await B.close(); }
