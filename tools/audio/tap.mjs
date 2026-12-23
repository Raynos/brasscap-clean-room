// How long does the first tap hold the picture still? A new browser each time (the first sound a browser makes is the
// slow one), a simulated phone with its processor slowed, a finger on New game, and the native calls timed from outside.
//   node tools/audio/tap.mjs [pairs] [seconds after the title before the tap] [slowdown]     (5, 3, 4)
// Two ways, turn about, so that a busy Mac is as unkind to one as to the other: "tap", the sound context made inside the
// tap (door.ts does that for Safari, so the page is told it is Safari), and "early", made while the title stands.
// Says, of each run: the Mac's load, every sound context made (when, how long it blocked, in what event), the resume()s in
// an event, the longest time without a frame in the second before the tap and in the two after it, and when the first
// sound left. Leaves 1 when "early" makes a context inside the tap, or its calls in the tap took over 50 ms (the middle run).
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { loadavg } from 'node:os';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const [pairs, after, slow] = [Number(process.argv[2] ?? 5), Number(process.argv[3] ?? 3), Number(process.argv[4] ?? 4)];
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--headless=new,--enable-gpu,--use-angle=metal,--ignore-gpu-blocklist,--password-store=basic,--use-mock-keychain,--autoplay-policy=document-user-activation-required';
const middle = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? NaN;
const got = { tap: [], early: [] };
let failed = 0;

async function run(way) {
  const P = await connect(await browserUrlAsync('bc-tap'));
  try {
    await P.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await P.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await P.initScript(`${way === 'tap' ? "Object.defineProperty(navigator, 'vendor', { get: () => 'Apple Computer, Inc.' });" : ''}
      window.__made = []; window.__asked = []; window.__frames = []; window.__tap = 0; window.__sound = 0;
      window.addEventListener('pointerdown', () => { __tap ||= performance.now(); }, true);
      { const C = window.AudioContext; window.AudioContext = class extends C { constructor(o) { const t = performance.now(), e = window.event?.type ?? ''; super(o); __made.push([t, performance.now() - t, e]); } };
        const f = C.prototype.resume; C.prototype.resume = function () { const t = performance.now(), e = window.event?.type ?? ''; const p = f.call(this); __asked.push([t, performance.now() - t, e]); return p; }; }
      { const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop) __sound ||= performance.now(); return f.apply(this, a); }; }
      { const look = () => { __frames.push(performance.now()); requestAnimationFrame(look); }; requestAnimationFrame(look); }`);
    await P.send('Emulation.setCPUThrottlingRate', { rate: slow });
    await P.open(process.env.GROUND_URL ?? 'http://127.0.0.1:5309/');
    let at = '';
    for (let i = 0; i < 300 && !at; i++) {
      at = await P.eval(`(() => { const b = document.querySelector('[data-front="new"]'); if (!b || !b.offsetParent) return ''; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2].join(); })()`).catch(() => '');
      if (!at) await sleep(100);
    }
    if (!at) throw new Error('no title');
    const shown = await P.eval('performance.now()');
    await sleep(after * 1000);
    const [x, y] = at.split(',').map(Number);
    await P.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await P.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(5000);
    const g = JSON.parse(await P.eval('JSON.stringify({ made: __made, asked: __asked, frames: __frames, tap: __tap, sound: __sound })', 60000));
    if (!g.tap) throw new Error('the tap was not felt');
    const still = (a, b) => { const f = g.frames.filter((t) => t >= a && t <= b); let m = 0; for (let i = 1; i < f.length; i++) m = Math.max(m, f[i] - f[i - 1]); return Math.round(f.length ? Math.max(m, f[0] - a, b - f.at(-1)) : b - a); };
    const calls = [...g.made, ...g.asked].filter((c) => c[2]).reduce((s, c) => s + c[1], 0);
    const r = { calls, before: still(g.tap - 1000, g.tap), gap: still(g.tap, g.tap + 2000), inside: g.made.filter((c) => c[2]).length, sound: g.sound ? (g.sound - g.tap) / 1000 : NaN };
    got[way].push(r);
    const when = (t) => `${((t - g.tap) / 1000).toFixed(2)} s`;
    console.log(`${way.padEnd(5)} load ${loadavg()[0].toFixed(0).padStart(3)} | title ${when(shown)} | made ${g.made.map((c) => `${when(c[0])}, ${c[1].toFixed(0)} ms, ${c[2] || 'no event'}`).join('; ') || 'none'} | calls in the tap ${calls.toFixed(1)} ms | still ${r.before} ms before, ${r.gap} ms after | sound ${g.sound ? when(g.sound) : 'NONE'}`);
    if (!g.sound) failed++;
  } catch (e) {
    failed++;
    console.log(`${way.padEnd(5)} load ${loadavg()[0].toFixed(0).padStart(3)} | ${e}`);
  } finally {
    P.close();
    await closeSession('bc-tap');
  }
}

for (let n = 0; n < pairs; n++) for (const way of n % 2 ? ['early', 'tap'] : ['tap', 'early']) await run(way);
for (const [way, r] of Object.entries(got)) console.log(`${way}: the middle of ${r.length}: ${middle(r.map((x) => x.calls)).toFixed(1)} ms of sound calls in the tap, ${middle(r.map((x) => x.gap))} ms without a frame after it, sound at ${middle(r.map((x) => x.sound)).toFixed(2)} s`);
const bad = [];
if (got.early.some((r) => r.inside)) bad.push('a context was made inside the tap');
if (!(middle(got.early.map((r) => r.calls)) <= 50)) bad.push('the sound calls in the tap took too long');
if (failed) bad.push(`${failed} runs failed or had no sound`);
console.log(bad.length ? 'RED: ' + bad.join('; ') : 'GREEN');
process.exit(bad.length ? 1 : 0);
