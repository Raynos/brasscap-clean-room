// The frame-rate governor at a desk, live and at the screen's own rate: a dummy pass keeps the graphics
// chip busy until frames are missed; the governor must soften the scene, hold there, and sharpen again
// once the dummy is gone. Then a slow script, for which it must do nothing.
//   JUDGE_URL=http://127.0.0.1:5341/ node docs/v3/checks/govlive.mjs [--part=chip|long|script|steps] [--screen=phone] [--hz=120 [--fps=90]]
// long: the chip stays busy for a minute and a half, to see how often it tries to sharpen in vain
// steps: the size changed by hand, chip free, and the frames about each change.
// --hz=120: a screen of 120 a second. The browser runs free, and the page's frames are let through only at
// that screen's own beats: a frame that is late waits for the next, as on the real thing, and no more than
// two are under way at once (left alone, the page waited for the chip inside its own script). With --fps the
// dummy is raised until the page runs at about that many a second, and is then left alone for 80 s.
import { launch, load, sleep } from './lib/chrome.mjs';
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? 'chip';
const screen = process.argv.find((a) => a.startsWith('--screen='))?.slice(9) ?? 'mac';
const HZ = Number(process.argv.find((a) => a.startsWith('--hz='))?.slice(5) ?? 0);
const FPS = Number(process.argv.find((a) => a.startsWith('--fps='))?.slice(6) ?? 0);
const BEAT = HZ ? `(() => { const raf = requestAnimationFrame.bind(window), beat = ${1000 / HZ}; let queue = [], asked = false, shown = 0, busy = 0;
  const look = (t) => { const now = performance.now(), slot = Math.floor(now / beat); if (slot <= shown || busy > 1) return raf(look); shown = slot; asked = false; const q = queue; queue = []; for (const f of q) f(slot * beat); const dev = window.__bc?.game?.gfx?.renderer?.backend?.device; if (dev) { busy++; dev.queue.onSubmittedWorkDone().finally(() => busy--); } };
  window.requestAnimationFrame = (f) => { queue.push(f); if (!asked) { asked = true; raf(look); } return queue.length; }; })();` : '';
const B = await launch(HZ ? { flags: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] } : {});
try {
  const P = await B.page({ screen, clock: false, before: BEAT });
  await P.open('play&gov&opening=none&lvl=8', { hold: false, frames: 30 });
  await P.eval(`(() => {
    const g = __bc.game;
    window.__gv = g.systems.find((s) => 'ticks' in s && 'room' in s);
    setInterval(() => { g.state.save.hp = g.state.maxHp; }, 200);
    const c = new OffscreenCanvas(1024, 1024), gl = c.getContext('webgl2');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;uniform int n;out vec4 o;void main(){float a=gl_FragCoord.x;for(int i=0;i<n;i++)a=sin(a*1.1+gl_FragCoord.y);o=vec4(a);}'));
    gl.linkProgram(p); gl.useProgram(p);
    const at = gl.getUniformLocation(p, 'n');
    window.__burn = 0; window.__gaps = []; let last = 0;
    const tick = (t) => { requestAnimationFrame(tick); if (last) __gaps.push(t - last); last = t; if (__burn) { gl.uniform1i(at, __burn); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); } };
    requestAnimationFrame(tick);
    return 1; })()`);
  const say = async (n) => {
    const r = JSON.parse(await P.eval('JSON.stringify({ at: __gv.s.at, judged: __gv.span > 0 || __gv.warm > 0, w: __bc.game.gfx.width, js: +__bc.game.ms.toFixed(1), screen: +__gv.screen.toFixed(1), slow: __gv.s.slow, good: __gv.s.good, wait: __gv.s.wait, barred: __gv.s.barred, gaps: __gaps.splice(0) })'));
    const mean = r.gaps.reduce((a, b) => a + b, 0) / r.gaps.length;
    console.log(`${n.padEnd(16)} step ${r.at}  width ${r.w}  ${(1000 / mean).toFixed(0)} fps, longest ${Math.max(...r.gaps).toFixed(0)} ms  script ${r.js}  judged ${r.judged}  screen ${r.screen}  slow ${r.slow} good ${r.good} wait ${r.wait} barred ${r.barred}`);
    return { ...r, mean };
  };
  if (screen === 'phone') for (const type of ['touchStart', 'touchEnd']) await P.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: 200, y: 300 }] : [] });
  await sleep(9000);
  await P.inPlay('the governor');
  if (!(await P.eval('!!window.__gv'))) throw new Error('there is no governor in this game to look at');
  await say('as it is');
  if (part === 'steps') {
    await P.eval('__gv.player = false, 1'); // (the governor itself keeps still)
    for (let i = 0; i < 12; i++) {
      const to = [0.85, 0.72, 0.85, 1][i % 4];
      const r = JSON.parse(await P.eval(`new Promise((done) => { __gaps.length = 0; setTimeout(() => { const n = __gaps.length, t = performance.now(); __bc.game.gfx.resScale = ${to}; __bc.game.gfx.resize(); const took = performance.now() - t; setTimeout(() => done(JSON.stringify({ took, before: Math.max(...__gaps.slice(0, n)), after: __gaps.slice(n, n + 6), rest: Math.max(...__gaps.slice(n + 6)) })), 1200); }, 1200); })`));
      console.log(`to ${to}: resize ${r.took.toFixed(1)} ms; longest before ${r.before.toFixed(0)}, the six after ${r.after.map((x) => x.toFixed(0)).join(' ')}, longest later ${r.rest.toFixed(0)}`);
    }
  } else if (FPS) {
    // (up to that rate while the governor looks away, then its turn)
    await P.eval('__gv.player = false, 1');
    let burn = 1000;
    for (let i = 0; i < 14; i++) {
      await P.eval(`__burn = ${Math.round(burn)}, __gaps.length = 0, 1`);
      await sleep(1500);
      const now = 1000 / (await say(`burn ${Math.round(burn)}`)).mean;
      if (Math.abs(now - FPS) < 4) break;
      burn *= now > FPS ? 1.35 : 0.85;
    }
    await P.eval('__gv.player = true, 1');
    for (let i = 0; i < 20; i++) { await sleep(4000); await say(`left at ${FPS}, ${4 * (i + 1)} s`); }
  } else if (part === 'chip') {
    let burn = 0;
    // (each amount for a second and a half: short of the two slow windows that make a step)
    for (burn = 5000; burn < 200000; burn = Math.round(burn * 1.3)) {
      await P.eval(`__burn = ${burn}, __gaps.length = 0, 1`);
      await sleep(1500);
      if ((await say(`burn ${burn}`)).mean > 18.5) break;
    }
    for (let i = 0; i < 9; i++) { await sleep(2500); await say('chip busy'); }
    await P.eval('__burn = 0, 1');
    for (let i = 0; i < 10; i++) { await sleep(5000); await say('chip free'); }
  } else if (part === 'long') {
    await P.eval('__burn = 5000, 1');
    for (let i = 0; i < 30; i++) { await sleep(3000); await say(`busy ${3 * (i + 1)} s`); }
  } else {
    await P.eval('(() => { const f = __bc.game.gfx, p = f.prepare.bind(f); f.prepare = (a, b) => { const t = performance.now(); while (performance.now() - t < 25); return p(a, b); }; return 1; })()');
    for (let i = 0; i < 6; i++) { await sleep(3000); await say('script +25 ms'); }
  }
  if (P.lines.length) console.log('console:', [...new Set(P.lines)].slice(0, 5).join(' | '));
} finally { await B.close(); }
console.log(`load ${load()}`);
