// The frame-rate governor at a desk, live and at the screen's own rate: a dummy pass keeps the graphics
// chip busy until frames are missed; the governor must soften the scene, hold there, and sharpen again
// once the dummy is gone. Then a slow script, for which it must do nothing.
//   JUDGE_URL=http://127.0.0.1:5341/ node docs/v3/checks/govlive.mjs [--part=chip|long|script] [--screen=phone]
// long: the chip stays busy for a minute and a half, to see how often it tries to sharpen in vain
import { launch, load, sleep } from './lib/chrome.mjs';
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? 'chip';
const screen = process.argv.find((a) => a.startsWith('--screen='))?.slice(9) ?? 'mac';
const B = await launch();
try {
  const P = await B.page({ screen, clock: false });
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
  await say('as it is');
  if (part === 'chip') {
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
