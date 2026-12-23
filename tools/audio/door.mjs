// Does the first tap start the sound? A cold start, a real click on the title, and the browser's own rule that a page
// may not sound until it is touched (every other tool here switches that rule off).
//   node tools/audio/door.mjs [new|continue|enter|quit]    (enter: Continue, by the Enter key;
//   quit: a new game begun from a running one, which loads the page again: times are from that load, and no touch after it)
// Leaves 1 when it does not: no sound file before the tap; the sound let in by that very tap; the theme while the world
// loads, without a hole, from under 150 kB; and the game heard after it, with no second touch.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ab, browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const how = process.argv[2] ?? 'new';
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--autoplay-policy=document-user-activation-required';
const P = await connect(await browserUrlAsync('bc-door'));
const lines = [];
P.on((m) => { if (m.method === 'Runtime.exceptionThrown') lines.push((m.params.exceptionDetails.exception?.description ?? '').slice(0, 300)); });
await P.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
// (any save will do)
const mine = `${root}.shots/audio/saves/player.mq05.4.json`;
if (how !== 'new' && !existsSync(mine)) throw new Error('needs a save at ' + mine);
const save = how === 'new' ? '' : readFileSync(mine, 'utf8');
// every context the page makes, when, and how loud what leaves it is, looked at ten times a second
await P.initScript(`${how !== 'new' ? `try { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem('brasscap.save.v2', ${JSON.stringify(save)}); } } catch {}` : ''}
  window.__ctx = []; window.__heard = []; window.__tap = 0;
  for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { __tap ||= performance.now(); }, true);
  performance.setResourceTimingBufferSize(4000);
  { const look = () => { if (window.__bc?.game?.frames > 0) window.__up = performance.now(); else requestAnimationFrame(look); }; requestAnimationFrame(look); }
  { const C = window.AudioContext; window.AudioContext = class extends C { constructor(o) { super(o); __ctx.push([performance.now(), this, window.event ? window.event.type : 'no event']); } }; }
  { const p = Object.getPrototypeOf(AudioContext.prototype), f = p.resume; window.__woken = []; p.resume = function () { __woken.push([performance.now(), window.event ? window.event.type : 'no event']); return f.call(this); }; }
  { const f = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...r) { const out = f.call(this, to, ...r);
      if (to === this.context.destination && this.numberOfOutputs && !(this instanceof AudioBufferSourceNode)) { const a = this.context.createAnalyser(); a.fftSize = 2048; f.call(this, a); const b = new Float32Array(2048);
        setInterval(() => { a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; __heard.push([Math.round(performance.now()), Math.round(10 * Math.log10(s / 2048 + 1e-9)), __bc_on()]); }, 100); } return out; }; }
  window.__bc_on = () => (window.__bc && __bc.game ? (__bc.game.story.director.scene ? __bc.game.story.director.scene.id : 'game') : 'loading');`);
const alive = setInterval(() => ab('bc-door', 'get', 'url').catch(() => {}), 40000);
const click = async (sel) => {
  for (let i = 0; i < 200; i++) {
    const r = await P.eval(`(() => { const b = document.querySelector('${sel}'); if (!b || !b.offsetParent) return ''; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2].join(); })()`).catch(() => '');
    if (r) {
      const [x, y] = r.split(',').map(Number);
      for (const type of ['mousePressed', 'mouseReleased']) await P.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      return P.eval('performance.now()');
    }
    await sleep(200);
  }
  throw new Error('no ' + sel);
};
try {
  await P.open(process.env.GROUND_URL ?? 'http://127.0.0.1:5309/');
  await sleep(1500);
  let t0;
  if (how === 'enter') {
    for (let i = 0; i < 100 && !(await P.eval(`document.activeElement?.dataset?.front === 'continue'`)); i++) await sleep(200);
    t0 = await P.eval('performance.now()');
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    await P.send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key });
    await P.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  } else t0 = await click(how === 'new' ? '[data-front="new"]' : '[data-front="continue"]');
  if (how === 'new') { await sleep(2500); await click('[data-drifter="0"]'); }
  if (how === 'quit') {
    for (let i = 0; i < 260 && !(await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 60)', 20000).catch(() => false)); i++) await sleep(500);
    await P.eval('__bc.game.rpg.panels.deps.quit(); window.__before = 1');
    await sleep(1500);
    // (twice: the first asks whether the old save may go)
    await click('[data-front="new"]');
    await sleep(2500);
    await click('[data-front="new"]');
    await sleep(2500);
    await click('[data-drifter="0"]');
    for (let i = 0; i < 100 && (await P.eval('window.__before === 1', 20000).catch(() => true)); i++) await sleep(100);
  }
  let up = 0;
  let first = 0;
  for (let i = 0; i < 260; i++) {
    const on = await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 5)', 20000).catch(() => false);
    if (on) { up = await P.eval('performance.now()'); first = await P.eval('window.__up'); break; }
    await sleep(500);
  }
  if (!up) throw new Error('the game did not start');
  await sleep(12000);
  const got = JSON.parse(await P.eval(`JSON.stringify({ tap: __tap, ctx: __ctx.map(([t, c, a]) => [Math.round(t), c.state, a]), woken: __woken, heard: __heard, files: performance.getEntriesByType('resource').filter((r) => /\\.mp3/.test(r.name)).map((r) => [r.name.split('/').pop(), Math.round(r.startTime), r.encodedBodySize]) })`));
  t0 = how === 'quit' ? 0 : got.tap;
  const s = (t) => ((t - t0) / 1000).toFixed(1);
  console.log(`${how}: first tap at 0; the game's first frames at ${s(up)} s`);
  console.log(`sound contexts: ${got.ctx.map(([t, st, ev]) => `made at ${s(t)} s inside: ${ev}, now ${st}`).join('; ') || 'NONE'}`);
  const loud = got.heard.filter((h) => h[1] > -60);
  console.log(loud.length ? `first heard at ${s(loud[0][0])} s` : 'nothing was heard');
  // holes: how long it was silent, after it had begun and before the game was up
  // (a second in which the page was too busy to be measured counts for nothing: the loop needs no page to go round)
  let hole = 0, was = null;
  for (const [t, v] of got.heard.filter((h) => loud[0] && h[0] >= loud[0][0] && h[0] < up)) { if (v > -60) was = null; else { was ??= t; hole = Math.max(hole, t - was); } }
  console.log(`longest silence while loading: ${(hole / 1000).toFixed(1)} s`);
  for (let i = 0, last = ''; i < got.heard.length; i++) { const [t, , on] = got.heard[i]; if (on !== last) { const run = got.heard.slice(i).filter((h) => h[2] === on).map((h) => h[1]); console.log(`  ${s(t).padStart(6)} s  ${on.padEnd(8)} ${Math.round(run.reduce((a, b) => a + b, 0) / run.length)} dB on average`); last = on; } }
  console.log('second by second: ' + Array.from({ length: Math.ceil((got.heard.at(-1)?.[0] - t0) / 1000) || 0 }, (_, i) => { const h = got.heard.filter((x) => x[0] >= t0 + i * 1000 && x[0] < t0 + i * 1000 + 1000).map((x) => x[1]); return h.length ? Math.max(...h) : '..'; }).join(' '));
  console.log('fetched: ' + got.files.map(([n, t]) => `${n} at ${s(t)}`).join(', '));
  const files = got.files.filter((f) => f[1] < first - 100);
  console.log(`sound files before the tap: ${got.files.filter((f) => f[1] < t0).length}; before the game was up: ${files.map(([n, , b]) => `${n} ${(b / 1000).toFixed(0)} kB`).join(', ') || 'none'}`);
  const game = got.heard.filter((h) => h[0] > up + 3000 && h[1] > -60).length;
  const bad = [];
  if (got.files.some((f) => f[1] < t0)) bad.push('a sound file was fetched before the tap');
  // (made before the tap, where that is slow; but woken in it: a wake-up outside an event is worth nothing on a phone)
  const woke = got.woken.find(([t, ev]) => ev !== 'no event' && t >= t0 - 1);
  if (woke) console.log(`woken at ${s(woke[0])} s inside: ${woke[1]}`);
  if (got.ctx.length > 1) bad.push('more than one sound context');
  if (!got.ctx.length || (how !== 'quit' && !woke) || got.ctx[0][1] !== 'running') bad.push('the tap did not start the sound');
  if (!loud.length || loud[0][0] > up) bad.push('nothing was heard while the world loaded');
  if (hole > 1000) bad.push('the theme had a hole in it');
  if (files.reduce((n, f) => n + f[2], 0) > 150000) bad.push('more than 150 kB of sound before the game');
  if (!game) bad.push('the game itself was not heard');
  console.log(bad.length ? 'RED: ' + bad.join('; ') : 'GREEN');
  process.exitCode = bad.length ? 1 : 0;
  console.log(`errors: ${[...new Set(lines)].slice(0, 3).join(' | ') || 'none'}`);
} catch (e) { process.exitCode = 1; console.log(String(e), lines.slice(0, 3).join(' | ')); } finally { clearInterval(alive); P.close(); await closeSession('bc-door'); }
process.exit();
