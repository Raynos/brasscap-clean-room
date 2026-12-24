// The first ten seconds: gunmen half a second after the first picture, some of them between the lens and the drifter, then the
// gun he starts with, two others, a walk, the mare. What a player may do before anything can have been made ready in play.
//   node docs/v3/checks/early.mjs [--screen=small]
// Says each frame over 33 ms and, for one over 60, the programs made round it and the script in it; then what had no program
// when it had to be drawn. Fails if there was any, or a frame over 100 ms with a program or 50 ms of script in it.
import { launch, load, sleep } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const SPY = `(() => {
  const gaps = (window.__gaps = []), spy = (window.__spy = []);
  let t = 0;
  const go = (n) => { if (t && n - t > 33.4) gaps.push([Math.round(t), Math.round(n - t)]); t = n; requestAnimationFrame(go); };
  requestAnimationFrame(go);
  const D = GPUDevice.prototype;
  for (const k of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline']) {
    const own = D[k];
    D[k] = function (d) { spy.push([Math.round(performance.now()), k, d.label ?? '']); return own.call(this, d); };
  }
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) spy.push([Math.round(e.startTime), 'script', Math.round(e.scripts.reduce((s, x) => s + x.duration, 0)), e.scripts.map((x) => x.sourceFunctionName + ' ' + Math.round(x.duration)).join(', ')]);
  }).observe({ type: 'long-animation-frame', buffered: true });
})()`;

const B = await launch();
let bad = 0;
try {
  const P = await B.page({ screen: opt('screen', 'small'), clock: false, before: SPY });
  const t0 = Date.now();
  await P.open('play&opening=none&lvl=20&gear&horse', { hold: false, frames: 1 });
  console.log(`ready in ${Date.now() - t0} ms, load ${load()}`);
  const key = (type, code) => P.send('Input.dispatchKeyEvent', { type, code, key: code.replace(/^Key|^Digit/, '').toLowerCase(), windowsVirtualKeyCode: code.at(-1).charCodeAt(0) });
  const tap = async (code) => { await key('rawKeyDown', code); await sleep(70); await key('keyUp', code); };
  const steps = [];
  const step = async (what) => {
    const s = JSON.parse(await P.eval(`(() => { const g = __bc.game, c = g.combat; return JSON.stringify([Math.round(performance.now()), c.vm.root.visible ? c.vm.cls : 'no gun', g.player.mode]); })()`));
    steps.push([s[0], what]);
    // (what the frames are counted for has to have come about)
    if ((/gun drawn|_/.test(what) && s[1] === 'no gun') || (what === 'mare' && s[2] !== 'ride')) { bad++; console.log(`  NOT DONE: ${what}`); }
    console.log(`  ${s[0]} ${what}: ${s[1]}, ${s[2]}`);
  };
  const spawn = (ids, ahead) => P.eval(`(() => { const g = __bc.game, p = g.player.pos, y = g.cam.yaw; let i = 0; for (const id of ${JSON.stringify(ids)}) { const m = g.mobs.spawn(id, p.x + Math.sin(y) * ${ahead} + (i++ - ${(ids.length - 1) / 2}) * 1.4, p.y, p.z + Math.cos(y) * ${ahead}, y + Math.PI, { camp: 'judge', level: 3, rare: false }); if (!m) throw new Error(id + ' did not come'); } return 1; })()`);
  // (the sound starts with the first key, 100 to 300 ms: a player has pressed one at the title)
  await tap('ShiftLeft');
  await sleep(100);
  const from = await P.eval('performance.now()');
  await P.eval('__bc.game.gfx.renderer.firsts.missed.length = 0, 1');
  await step('begun');
  await spawn(['tin_cutthroat', 'tin_gunhand'], 6);
  await sleep(700);
  await spawn(['tin_cutthroat', 'coyote', 'tin_gunhand'], -1.6);
  await sleep(1200);
  await step('gunmen');
  await tap('Digit2');
  await sleep(900);
  await step('gun drawn');
  for (const id of ['rev_ash_and_ember', 'lever_queensbane']) {
    await P.eval(`(() => { const s = __bc.game.state; s.giveItem('${id}'); s.equip('${id}'); return 1; })()`);
    await sleep(60);
    await tap('Digit2');
    await sleep(900);
    await step(id);
  }
  await key('rawKeyDown', 'KeyW');
  await sleep(3500);
  await key('keyUp', 'KeyW');
  for (let i = 0; i < 4 && (await P.eval('__bc.game.player.mode')) !== 'ride'; i++) { await tap('KeyV'); await sleep(2500); }
  await sleep(1500);
  await step('mare');
  const got = JSON.parse(await P.eval('JSON.stringify({ gaps: __gaps, spy: __spy, missed: __bc.game.gfx.renderer.firsts.missed })'));
  const long = got.gaps.filter((g) => g[0] > from);
  console.log(`over 33 ms: ${long.length}, longest ${Math.max(0, ...long.map((g) => g[1]))}`);
  for (const [at, ms] of long) {
    const near = ms > 60 ? got.spy.filter((e) => e[0] > at - 40 && e[0] < at + ms) : [];
    console.log(`  ${at} for ${ms}, after '${steps.filter((s) => s[0] <= at).at(-1)?.[1]}'${near.map((e) => '\n      ' + e.join(' ')).join('')}`);
    if (ms > 100 && near.some((e) => /^createRenderPipeline$|^createCompute/.test(e[1]) || (e[1] === 'script' && e[2] > 50))) bad++;
  }
  console.log(`held a frame: ${got.missed.join(', ') || 'none'}`);
  bad += got.missed.length;
  const said = [...new Set(P.lines ?? [])];
  console.log(said.length ? `console: ${said.slice(0, 8).join('\n   ')}` : 'console: nothing');
} finally {
  await B.close();
}
process.exitCode = bad ? 1 : 0;
