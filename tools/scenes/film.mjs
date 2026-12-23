#!/usr/bin/env node
// Films a scene in the running game: one labelled strip of frames, a short
// MP4, or single stills, on a simulated phone or a desktop screen.
//
//   npx vite --port 5308 --host 127.0.0.1        (the game, on this lane's port)
//   node tools/scenes/film.mjs list
//   node tools/scenes/film.mjs hand river                    a strip of each, phone
//   node tools/scenes/film.mjs hand --screen desktop
//   node tools/scenes/film.mjs hand --mp4 --out docs/v3/build/choices/scenes
//   node tools/scenes/film.mjs hand --at 0.5,1.5,9 --keep    stills at these seconds
//   --q "people=new"   more of the address   --every 1   a strip's seconds apart
//   --cols 6  --cell 268   a strip's columns and a frame's width on it
//   --board   a single row at the stand's frames, with set costs by shot
//   --js "..."   run in the page once the scene is set up (before it plays)
//   --lamps new|old   at each frame: [seconds, lamps wanted, lamps there are, the scene's own, whose of the world's
//                     found no place (metres off, radius), pipelines built]; old: a set's lamps baked, as they were
//
// How to set each scene up is in stands.js. The page runs on the media kit's
// fixed 60 Hz clock (tools/media/init.js), so two runs show the same frames and
// a slow machine changes nothing. "Phone" is a 402 x 874 screen at 2x with the
// phone's own picture (tier=phone): simulated, never a real one.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ab, browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const BASE = opt('url', process.env.SCENES_URL ?? 'http://127.0.0.1:5308/');
const SCREEN = opt('screen', 'phone');
const OUT = resolve(opt('out', join(ROOT, '.shots/scenes')));
const EVERY = Number(opt('every', 0));
const AT = opt('at', '');
const Q = opt('q', '');
const JS = opt('js', '');
const COLS = Number(opt('cols', 0));
const CELL = Number(opt('cell', 0));
const FPS = Number(opt('fps', 20));
const TAG = opt('tag', '');
const LAMPS = opt('lamps', '');
const MP4 = flag('mp4');
const KEEP = flag('keep');
const BOARD = flag('board');
const SESSION = process.env.SCENES_SESSION ?? 'bc-scenes';
const SCREENS = { phone: [402, 874, 2], desktop: [1280, 720, 1] };
const [W, H, DPR] = SCREENS[SCREEN];
const FONT = '/System/Library/Fonts/Supplemental/Arial.ttf';

const STANDS = new Function(readFileSync(join(HERE, 'stands.js'), 'utf8') + '\n;return STANDS;')();
if (args[0] === 'list' || !args.length) {
  for (const [k, s] of Object.entries(STANDS)) console.log(k.padEnd(10), s.title);
  process.exit(0);
}
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
// (the clock waits for real frames, and a busy machine may never give one: a second and a half, then go on without)
const INIT = `{ const raf = window.requestAnimationFrame.bind(window), later = window.setTimeout.bind(window);
  window.requestAnimationFrame = (f) => { let done = false; const go = (t) => { if (!done) { done = true; f(t); } }; later(() => go(performance.now()), 1500); return raf(go); }; }
  window.__MEDIA_OPTS = { touch: ${SCREEN === 'phone'}, fresh: true };\n` + readFileSync(join(ROOT, 'tools/media/init.js'), 'utf8');

process.env.AGENT_BROWSER_ARGS = '--mute-audio,--autoplay-policy=no-user-gesture-required';
const P = await connect(await browserUrlAsync(SESSION));
const lines = [];
P.on((m) => {
  if (m.method === 'Runtime.consoleAPICalled' && /^(error|warning|assert)$/.test(m.params.type)) lines.push(m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 300));
  if (m.method === 'Runtime.exceptionThrown') lines.push('thrown: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 700));
});
await P.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: SCREEN === 'phone' });
if (SCREEN === 'phone') await P.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await P.initScript(INIT);
// (a browser that dies under a busy machine would leave this waiting for ever)
const LIMIT = Number(opt('limit', 200)) * 1000;
let last = Date.now();
const dog = setInterval(async () => { if (Date.now() - last < LIMIT) return; console.error('no frame for ' + LIMIT / 1000 + ' s: given up'); await closeSession(SESSION).catch(() => {}); process.exit(2); }, 5000);
const alive = setInterval(() => ab(SESSION, 'get', 'cdp-url').catch(() => {}), 60000);

const snap = async (file, scale, quality = 88) => {
  const r = await P.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: W, height: H, scale: scale / DPR }, captureBeyondViewport: false });
  writeFileSync(file, Buffer.from(r.data, 'base64'));
  last = Date.now();
};
/** Run `n` frames of the fixed clock, the last a real one so the screen has it, then stop there. */
const step = (n) => P.eval(`new Promise((ok) => { const H = __media; const end = H.frame + ${n}; H.fast = true; H.real = 0;
  H.post = (f) => { if (f >= end - 2 && H.real < 1) { H.fast = false; H.real = 2; } if (f >= end) { H.freeze(); H.post = null; H.raf(() => H.raf(() => ok(f))); } }; H.thaw(); })`);

async function film(id) {
  const s = STANDS[id];
  if (!s) throw new Error('no such scene: ' + id);
  const t0 = Date.now();
  await P.open(`${BASE}?media&${s.query}${SCREEN === 'phone' ? '&touch&tier=phone' : ''}${Q ? '&' + Q : ''}`);
  for (let i = 0; ; i++) {
    let ok = false;
    try { ok = await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 8)', 20000); } catch { /* navigating */ }
    if (ok) break;
    if (i > 400) throw new Error('the game did not start: ' + lines.slice(-5).join(' | '));
    await sleep(300);
  }
  await P.eval('window.STANDS = (() => {' + readFileSync(join(HERE, 'stands.js'), 'utf8') + '\nreturn STANDS; })(); 1');
  if (BOARD) await P.eval('(' + readFileSync(join(HERE, 'coverage.js'), 'utf8') + ')(__bc.game)');
  if (LAMPS) await P.eval(`(async () => {
    // (12: the priority of a set's own lamps, sets/set.ts)
    const gfx = __bc.game.gfx;
    window.lampRow = (t) => { const L = gfx.lamps, sc = L.scored, n = L.pool.length; return [t, sc.length, n, sc.filter((x) => x.l.priority === 12).length, sc.slice(n).filter((x) => x.l.priority !== 12 && x.l.intensity > 0.01).map((x) => [Math.round(x.d), x.l.radius]), gfx.renderer._pipelines.caches.size]; };
  })()`);
  await P.eval('__media.fast = true; 1');
  await P.eval(`(async () => { const g = __bc.game; window.S = STANDS['${id}']; await S.setup(g); ${JS}; })()`);
  await P.eval('__media.freeze(); 1');
  // ('old': baked on a phone, as they were before 23 Dec. By the set itself: a second copy of lit.ts would hear nothing)
  if (LAMPS === 'old') console.log(`${id}: ${await P.eval(`(() => { const ls = __bc.game.story.set.lamps; for (const l of ls) l.light.moves = false; return ls.length; })()`)} lamps baked`);
  const len = s.length ?? (await P.eval(`S.secs ?? (__bc.game.story.director.scene?.length ?? 6)`));
  const work = mkdtempSync(join(tmpdir(), 'bc-film-'));
  mkdirSync(OUT, { recursive: true });
  const name = `${id}${SCREEN === 'phone' ? '' : '-desktop'}${TAG ? '-' + TAG : ''}`;
  const waitTap = `(() => { const d = __bc.game.story.director; if (d.waiting && !window.__tapT) { window.__tapT = __media.frame; } if (window.__tapT && __media.frame - window.__tapT > 90) { window.__tapT = 0; d.tap(); } })()`;
  let f = BOARD ? await P.eval('Math.round(__bc.game.story.director.t * 60)') : 0;
  // (a second at a time: the scene's one tap falls at the same moment, whatever is filmed)
  const go = async (to) => {
    for (let n; (n = Math.min(60, Math.round(to * 60) - f)) > 0; ) {
      await step(n);
      f += n;
      await P.eval(waitTap);
    }
  };
  const files = [];
  const times = AT ? AT.split(',').map(Number) : BOARD ? (s.frames ?? []) : [];
  if (!times.length && MP4) for (let t = 0.05; t < len + (s.tail ?? 0); t += 1 / FPS) times.push(t);
  else if (!times.length) { const ev = EVERY || Math.max(0.5, len / 12); for (let t = Math.min(0.3, ev / 2); t < len + (s.tail ?? 0); t += ev) times.push(t); }
  for (const [i, t] of times.entries()) {
    await go(t);
    const file = join(work, `f${String(i).padStart(4, '0')}.jpg`);
    await snap(file, MP4 ? (SCREEN === 'phone' ? 1.2 : 0.75) : AT ? DPR : 1);
    files.push(file);
    if (LAMPS) console.log(`${name} ${await P.eval(`JSON.stringify(lampRow(${t}))`)}`);
    if (KEEP) { const to = join(OUT, `${name}-${t.toFixed(1)}.jpg`); writeFileSync(to, readFileSync(file)); console.log(to); }
  }
  if (MP4) {
    const mp4 = join(OUT, `${name}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(work, 'f%04d.jpg'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', opt('crf', '27'), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
    console.log(mp4);
  }
  if (!KEEP && !MP4) {
    const cell = CELL || (SCREEN === 'phone' ? 268 : 480);
    const cols = COLS || (BOARD ? times.length : SCREEN === 'phone' ? 7 : 4);
    const sheet = join(OUT, `${name}.jpg`);
    for (const [i, x] of files.entries()) execFileSync('magick', [x, '-resize', `${cell}x`, '-gravity', 'NorthWest', '-font', FONT, '-pointsize', '15', '-fill', 'white', '-undercolor', '#0009', '-annotate', '+4+4', ` ${times[i].toFixed(1)} s `, '-quality', '92', x]);
    execFileSync('magick', ['montage', ...files, '-tile', `${cols}x`, '-geometry', '+3+3', '-background', '#111', '-quality', '82', sheet]);
    console.log(sheet);
  }
  if (BOARD) {
    const costs = await P.eval('JSON.stringify(window.costs)');
    console.log(name + ' per shot ' + costs);
    writeFileSync(join(OUT, name + '.json'), costs);
  }
  rmSync(work, { recursive: true, force: true });
  const after = await P.eval(`(() => { const g = __bc.game; return JSON.stringify({ scene: g.story.director.scene?.id ?? null, last: g.story.director.last, eye: +g.gfx.eye?.toFixed(2), tris: g.gfx.stat.tris, draws: g.gfx.stat.draws }); })()`);
  console.log(`${name}: ${len.toFixed(1)} s, ${files.length} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s ${after}`);
}
try {
  for (const id of args) await film(id);
} catch (e) {
  console.error(String(e.stack ?? e));
  process.exitCode = 1;
} finally {
  for (const l of [...new Set(lines)].slice(0, 12)) console.log('  page: ' + l);
  clearInterval(alive);
  clearInterval(dog);
  P.close();
  await closeSession(SESSION);
}
