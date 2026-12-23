#!/usr/bin/env node
// node tools/scenes/bench.mjs hand-fist --d 0.42 [--views 0:10,60:10] [--q "fire=2"]
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ab, browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';
import { writeFileSync } from 'node:fs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const D = Number(opt('d', 0.45)), VIEWS = opt('views', '0:8,45:8,90:8,135:8,180:8,225:8,270:8,315:8').split(',').map((v) => v.split(':').map(Number));
const Q = opt('q', ''), W = Number(opt('w', 480)), H = Number(opt('h', 480)), COLS = opt('cols', '4');
const OUT = join(ROOT, '.shots/bench');
mkdirSync(OUT, { recursive: true });
process.env.AGENT_BROWSER_ARGS = '--mute-audio';
const S = process.env.SCENES_SESSION ?? 'bc-scenes';
const P = await connect(await browserUrlAsync(S));
const lines = [];
P.on((m) => {
  if (m.method === 'Runtime.consoleAPICalled' && /^(error|warning)$/.test(m.params.type)) lines.push(m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 400));
  if (m.method === 'Runtime.exceptionThrown') lines.push('thrown: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 900));
});
await P.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
try {
  for (const show of args) {
    await P.open(`${process.env.SCENES_URL ?? 'http://127.0.0.1:5308/'}tools/scenes/bench.html?show=${show}&d=${D}&tier=phone${Q ? '&' + Q : ''}`);
    for (let i = 0; ; i++) {
      let ok = false;
      try { ok = await P.eval('!!(window.bench && bench.frame > 5)', 15000); } catch { /* loading */ }
      if (ok) break;
      if (i > 60) throw new Error('no bench: ' + lines.join(' | '));
      await new Promise((r) => setTimeout(r, 300));
    }
    const files = [];
    for (const [az, el, d] of VIEWS) {
      await P.eval(`new Promise((ok) => { bench.pose(${az}, ${el}, ${d ?? D}); const f = bench.frame; const w = () => (bench.frame > f + 3 ? ok(1) : requestAnimationFrame(w)); w(); })`);
      const r = await P.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
      const f = join(OUT, `_${files.length}.jpg`);
      writeFileSync(f, Buffer.from(r.data, 'base64'));
      files.push(f);
    }
    const out = join(OUT, show + '.jpg');
    execFileSync('magick', ['montage', ...files, '-tile', `${COLS}x`, '-geometry', '+3+3', '-background', '#222', '-quality', '86', out]);
    console.log(out, await P.eval('JSON.stringify({tris: bench.gfx.stat.tris})'));
  }
} catch (e) { console.error(String(e)); process.exitCode = 1; }
finally { for (const l of [...new Set(lines)].slice(0, 8)) console.log('  page: ' + l); P.close(); await closeSession(S); void ab; }
