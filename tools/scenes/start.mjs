#!/usr/bin/env node
// The first seconds of a new game as a player gets them, by the real clock:
// the title, New game, a drifter; then how long it is dark, and what the first
// picture is of (in the open, or in the tunnel). A strip, and the numbers.
//   node tools/scenes/start.mjs [out.jpg] [--desktop]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const desktop = process.argv.includes('--desktop');
const out = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(ROOT, '.shots/scenes/start.jpg');
const SESSION = process.env.SCENES_SESSION ?? 'bc-scenes';
const BASE = process.env.SCENES_URL ?? 'http://127.0.0.1:5308/';
const [W, H, D] = desktop ? [1280, 720, 1] : [402, 874, 1];
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--autoplay-policy=no-user-gesture-required';
const wrong = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dog = setTimeout(async () => { console.error('too long: given up', wrong.join('\n'), await P.eval('document.body.innerText.slice(0, 300)', 3000).catch(String)); await closeSession(SESSION).catch(() => {}); process.exit(2); }, 95000);
await closeSession(SESSION).catch(() => {});
const P = await connect(await browserUrlAsync(SESSION));
const work = mkdtempSync(join(tmpdir(), 'bc-start-'));
mkdirSync(dirname(out), { recursive: true });
P.on((m) => { if (m.method === 'Runtime.exceptionThrown') wrong.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300)); });
try {
  await P.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: D, mobile: !desktop });
  if (!desktop) await P.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // what the page itself sees, every frame, from the choice on (over a reload too)
  await P.initScript(`(() => { const now = () => performance.timeOrigin + performance.now(); const T = window.__start = { rows: [] };
    addEventListener('click', (e) => { if (e.target.closest?.('[data-drifter]')) sessionStorage.setItem('chose', now()); }, true);
    const f1 = (n) => +(+n).toFixed(2);
    // the lens: metres from the drifter's eyes, how far over the feet, yaw off the drifter's, pitch, the arm, first person, their opacity, a set shot
    const lens = (g) => { const c = g.gfx.camera.position, p = g.player.pos, k = g.cam; return [f1(Math.hypot(c.x - p.x, c.y - p.y - 1.66, c.z - p.z)), f1(c.y - p.y), f1(k.yaw - g.player.yaw), f1(k.pitch), f1(k.curBoom ?? -1), f1(k.fp), f1(k.heroAlpha), k.director?.top ?? '', g.frames, f1(g.train.riding ? g.train.toLocal(g.train.riding, p, p.clone()).z : NaN), f1(g.physics.lead?.length() ?? 0)]; };
    const look = () => { const g = window.__bc?.game; const b = document.querySelector('.black'); const c = Number(sessionStorage.getItem('chose'));
      if (c && g?.story?.opening) { const s = g.train.s; const v = g.train.vehicles[7]; T.rows.push([Math.round(now() - c), +(b ? getComputedStyle(b).opacity : -1), Math.round(s), g.world.rail.kindAt(s), g.world.rail.kindAt(s - (v?.off ?? 0)), +(g.story.opening.t ?? 0).toFixed(2), document.querySelector('.title-screen') ? 'title' : document.querySelector('.boot')?.offsetHeight ? 'boot' : 'game', ...lens(g)]); }
      if (T.rows.length < 6000) requestAnimationFrame(look); };
    requestAnimationFrame(look); })();`);
  const HOME = `${BASE}?title&tier=${desktop ? 'high' : 'phone'}${desktop ? '' : '&touch'}`;
  await P.open(HOME);
  const until = async (js, ms) => { const t = Date.now(); for (;;) { if (await P.eval(js, 20000).catch(() => false)) return Date.now() - t; if (Date.now() - t > ms) throw new Error('never: ' + js); await sleep(60); } };
  await until("!!document.querySelector('.title-screen [data-front=new]')", 90000);
  await P.eval("document.querySelector('[data-front=new]').click(); 1");
  await sleep(500);
  await P.eval(`document.querySelector('[data-drifter="0"]').click(); 1`).catch(() => {});
  const t0 = Date.now();
  const files = [];
  let lit = 0;
  for (let i = 0; i < 400; i++) {
    const r = await P.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    const at = (Date.now() - t0) / 1000;
    const on = await P.eval("(() => { const g = window.__bc?.game; const b = document.querySelector('.black'); return g?.story?.opening?.t > 0 ? 1 - getComputedStyle(b).opacity : -1; })()", 20000).catch(() => -1);
    if (on > 0.02 && !lit) lit = at;
    const f = join(work, `f${String(i).padStart(3, '0')}.jpg`);
    writeFileSync(f, Buffer.from(r.data, 'base64'));
    files.push([f, at, on]);
    if (lit && at > lit + 4.5) break;
    if (at > 170) break;
    await sleep(lit ? 120 : on >= 0 ? 60 : 700);
  }
  const rows = await P.eval('window.__start.rows');
  const first = rows[0];
  const bare = rows.find((r) => r[6] === 'game');
  const open = rows.find((r) => r[6] === 'game' && r[1] < 0.98);
  const clear = rows.find((r) => r[6] === 'game' && r[1] < 0.02);
  console.log('columns: ms since the choice, how black, train s, rail at the engine, rail under the last car, opening clock, what is on top');
  for (const [n, r] of Object.entries({ first, bare, open, clear })) console.log(n.padEnd(6), JSON.stringify(r));
  if (bare && open) console.log(`dark after the title is gone: ${open[0] - bare[0]} ms; clear after ${clear ? clear[0] - bare[0] : '?'} ms`);
  const keep = files.filter(([, at]) => at > (lit || 0) - 1.6);
  const step = Math.max(1, Math.floor(keep.length / 14));
  const pick = keep.filter((_, i) => i % step === 0).slice(0, 14);
  for (const [f, at] of pick) execFileSync('magick', [f, '-resize', desktop ? '480x' : '230x', '-gravity', 'south', '-background', '#111', '-fill', 'white', '-font', '/System/Library/Fonts/Supplemental/Arial.ttf', '-pointsize', '15', '-splice', '0x20', '-annotate', '+0+2', `${(at - (lit || 0)).toFixed(2)} s`, f]);
  execFileSync('magick', ['montage', ...pick.map((p) => p[0]), '-tile', desktop ? '4x' : '7x', '-geometry', '+3+3', '-background', '#111', '-quality', '82', out]);
  console.log(out);
  if (process.argv.includes('--rows')) for (const r of rows.filter((r, i) => r[6] === 'game' && r[0] < bare[0] + 5000)) console.log(JSON.stringify(r));
  if (wrong.length) console.log('thrown: ' + wrong.join('\n'));
} catch (e) {
  console.error(String(e.stack ?? e), wrong.join('\n'));
  process.exitCode = 1;
} finally {
  clearTimeout(dog);
  rmSync(work, { recursive: true, force: true });
  P.close();
  await closeSession(SESSION).catch(() => {});
}
