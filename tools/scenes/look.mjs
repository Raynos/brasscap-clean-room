#!/usr/bin/env node
// Scout a place: stills from anywhere in the running game, one sheet.
//   node tools/scenes/look.mjs out.jpg "x,y,z>x,y,z:fov" "…" [--q "poi=brasscap"] [--js "…"] [--desktop] [--cell 300]
// Each view is where the lens stands, what it looks at and how wide it is.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const q = opt('q', 'new&opening=skip');
const js = opt('js', '');
const cell = Number(opt('cell', 300));
const wide = flag('desktop');
const [W, H, D] = wide ? [1280, 720, 1] : [402, 874, 2];
const [out, ...views] = args;
process.env.AGENT_BROWSER_ARGS = '--mute-audio';
const SESSION = process.env.SCENES_SESSION ?? 'bc-scenes';
const dog = setTimeout(async () => { console.error('too long: given up'); await closeSession(SESSION).catch(() => {}); process.exit(2); }, 240000);
const P = await connect(await browserUrlAsync(SESSION));
const lines = [];
P.on((m) => { if (m.method === 'Runtime.exceptionThrown') lines.push('thrown: ' + (m.params.exceptionDetails.exception?.description ?? '').slice(0, 700)); });
await P.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: D, mobile: !wide });
// (the clock waits for real frames, and a busy machine may never give one: a second and a half, then go on without)
await P.initScript(`{ const raf = window.requestAnimationFrame.bind(window), later = window.setTimeout.bind(window);
  window.requestAnimationFrame = (f) => { let done = false; const go = (t) => { if (!done) { done = true; f(t); } }; later(() => go(performance.now()), 1500); return raf(go); }; }
  window.__MEDIA_OPTS = { touch: ${!wide}, fresh: true };\n` + readFileSync(join(ROOT, 'tools/media/init.js'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'bc-look-'));
try {
  await P.open(`${process.env.SCENES_URL ?? 'http://127.0.0.1:5308/'}?media&${q}${wide ? '' : '&touch&tier=phone'}`);
  for (let i = 0; i < 400; i++) {
    let ok = false;
    try { ok = await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 8)', 20000); } catch { /* loading */ }
    if (ok) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  await P.eval('__media.fast = true; 1');
  if (js) console.log(JSON.stringify(await P.eval(`(async () => { const g = __bc.game; const T = __bc.THREE; ${js} })()`, 120000)));
  await P.eval("document.getElementById('ui').style.display = 'none'; 1");
  const files = [];
  for (const [i, v] of views.entries()) {
    const [pos, fov] = v.split(':');
    const [a, b] = pos.split('>').map((s) => s.split(',').map(Number));
    await P.eval(`(async () => { const g = __bc.game; const a = ${JSON.stringify(a)}, b = ${JSON.stringify(b)}; const d = b.map((q, i) => q - a[i]);
      g.fly = [...a, Math.atan2(d[0], d[2]) * 180 / Math.PI, Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180 / Math.PI, ${Number(fov ?? 50)}];
      const to = __media.frame + 40; __media.fast = true; await new Promise((ok) => { const t = setInterval(() => { if (__media.frame >= to) { clearInterval(t); ok(); } }, 30); }); __media.fast = false; await new Promise((ok) => setTimeout(ok, 400)); })()`, 120000);
    const r = await P.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    const f = join(work, `v${i}.jpg`);
    writeFileSync(f, Buffer.from(r.data, 'base64'));
    execFileSync('magick', [f, '-resize', `${cell}x`, '-font', '/System/Library/Fonts/Supplemental/Arial.ttf', '-pointsize', '14', '-fill', 'white', '-annotate', '+5+16', `${i}: ${v}`, f]);
    files.push(f);
  }
  execFileSync('magick', ['montage', ...files, '-tile', `${Math.min(files.length, wide ? 3 : 6)}x`, '-geometry', '+3+3', '-background', '#111', '-quality', '85', out]);
  console.log(out);
} catch (e) { console.error(String(e)); process.exitCode = 1; } finally { clearTimeout(dog); for (const l of [...new Set(lines)].slice(0, 6)) console.log(l); rmSync(work, { recursive: true, force: true }); P.close(); await closeSession(SESSION); }
