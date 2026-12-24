// Breaks the game on purpose, in a browser, on the wall clock, and looks whether
// the player is back in it: the same spot, what they had, and how long it took.
//   JUDGE_URL=http://127.0.0.1:5374/ node docs/v3/checks/unbreak.mjs [name ..] [--screen=mac] [--shots]
// --nodraw: without a graphics chip, as .github/workflows/unbreak.yml does (not draw, cardload, webgl: they are about the chip).
// --unbroken: hides, freezes and cuts off nothing. `hidden`, `sleep` and `net` must then fail: they prove that they broke something.
// The table of what each must do is docs/v3/build/unbreakable.md. Ends 1 if any fails.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, HERE, launch, sleep } from './lib/chrome.mjs';

const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const on = (k) => !want.length || want.includes(k);
const screen = args.find((a) => a.startsWith('--screen='))?.slice(9) ?? 'mac';
const SHOTS = join(HERE, '../../../../.shots/unbreak');
mkdirSync(SHOTS, { recursive: true });
const nodraw = args.includes('--nodraw'), shots = args.includes('--shots') && !nodraw;
const unbroken = args.includes('--unbroken');
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

// (the crash of the graphics process is part of the test: Chrome must not refuse the card for it, but for `card`'s last part)
const B = await launch({ flags: ['--autoplay-policy=no-user-gesture-required', '--disable-domain-blocking-for-3d-apis', '--disable-gpu-process-crash-limit'] });
/** Every process of the browser that this check started, and no other, is stopped where it is; and goes on. */
const halted = [];
const halt = () => {
  const all = execFileSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number));
  const add = (id) => { halted.push(id); for (const [p, of] of all) if (of === id) add(p); };
  add(B.pid);
  for (const id of halted) try { process.kill(id, 'SIGSTOP'); } catch { /* gone */ }
};
const goOn = () => { for (const id of halted.splice(0).reverse()) try { process.kill(id, 'SIGCONT'); } catch { /* gone */ } };
process.on('exit', goOn);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { goOn(); await B.close().catch(() => {}); process.exit(1); });

const STATE = `JSON.stringify((() => { const g = window.__bc?.game, c = document.querySelector('.lost-card, .lost-note'); return {
  born: performance.timeOrigin, frames: g?.frames ?? 0, pictures: g?.pictures ?? 0, title: [...document.querySelectorAll('[data-front]')].some((b) => b.checkVisibility()), card: c?.textContent ?? '',
  at: g && [g.player.pos.x, g.player.pos.y, g.player.pos.z], yaw: g?.player.yaw, money: g?.state?.save.money, car: g?.train?.riding ? g.train.vehicles.indexOf(g.train.riding) : -1, s: g?.train?.s,
  mounted: !!g?.horse?.mounted, scene: g?.story?.director.scene?.id ?? null, aside: g?.nets?.aside ?? [], caught: g?.nets?.caught, paused: g?.paused, scale: g?.gfx?.resScale, quests: g && JSON.stringify(g.state.save.quests) }; })())`;
let P;
// --nodraw: with a graphics chip that does nothing (tools/bots/nodraw.js), for a machine that has none: the card is then lost in name only
const NODRAW = nodraw ? readFileSync(join(HERE, '../../../../tools/bots/nodraw.js'), 'utf8') + '\n' : '';
const FEW = nodraw ? 8 : 40, SLOW = nodraw ? 6 : 1;
const page = (before = '') => B.page({ screen, clock: false, before: NODRAW + before });
const lose = () => (nodraw ? P.eval(`setTimeout(() => __bc.game.gfx.renderer.onDeviceLost({ api: 'WebGPU', message: 'lost on purpose', reason: null }), 0), 1`) : B.send('Browser.crashGpuProcess')).catch(() => {});
const state = async () => JSON.parse(await P.eval(STATE, 20000));
/** A game that saves (no cheats in the address), well under way, on open ground in Main Street. */
async function start({ x = 228, z = 60, extra = '', chapter = '05', stand = false, before = '' } = {}) {
  P = await page(before);
  await P.send('Page.navigate', { url: BASE + '__dist' });
  await sleep(400);
  await P.eval(`localStorage.setItem('brasscap.save.v2', ${JSON.stringify(readFileSync(join(HERE, '../../../../public/chapters', chapter + '.json'), 'utf8'))}), 1`);
  await P.open('opening=none&gov', { frames: 20 });
  await P.eval(`(() => { const g = __bc.game, s = g.state.save; s.money = 137; ${stand ? '' : `g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.1, ${z}, 1, true); g.cam.yaw = 1;`} ${extra} })()`);
  await sleep(700);
  await P.eval(`__bc.game.rpg.saveNow(), 1`);
  // (from here on it is a player's page: the address says nothing, and what is broken is broken for a player)
  await P.eval(`history.replaceState(history.state, '', '/'), 1`);
}
/** A fresh page, drawing (or, `title`, at the title). Seconds it took from `t0`. */
async function again(was, t0, ms = 60000 * SLOW) {
  for (; Date.now() - t0 < ms; await sleep(100)) {
    const n = await state().catch(() => null);
    if (n && n.born !== was.born && (n.pictures > 5 || n.title)) return { ...n, secs: (Date.now() - t0) / 1000 };
  }
  return null;
}
const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
async function backWell(name, was, t0, { far = 1, where = 'spot' } = {}) {
  const n = await again(was, t0);
  if (!n) return say(false, `${name}: no game after a minute (${JSON.stringify(await state().catch((e) => e.message))})`);
  if (shots) await P.shot(join(SHOTS, `${name.replace(/\W+/g, '-')}.jpg`), { px: 0.5 });
  say(!n.title, `${name}: in play, not at the title, after ${n.secs.toFixed(1)} s`);
  if (where === 'spot' && off(n.at, was.at) >= far) console.log('       ' + JSON.stringify({ ...n, quests: undefined }) + '\n       kept: ' + await P.eval('JSON.stringify([history.state, sessionStorage.getItem("brasscap.here"), localStorage.getItem("brasscap.save.v2")?.slice(-120)])'));
  if (where === 'spot') say(off(n.at, was.at) < far, `${name}: ${off(n.at, was.at).toFixed(2)} m from where he stood`);
  if (where === 'car') say(n.car === was.car && was.car >= 0, `${name}: on car ${n.car}, was on ${was.car}`);
  say(n.money === was.money && n.quests === was.quests, `${name}: what he had ($${n.money}, was $${was.money})`);
  return n;
}
/** The reins are his: pushed forward for a second and a half he goes somewhere. */
async function walks(name) {
  const a = await state();
  if (a.scene) return console.log(`       (${name}: the scene ${a.scene} has him)`);
  await P.eval('__bc.input.inject.move(0, 1), 1');
  await sleep(1500);
  await P.eval('__bc.input.inject.move(0, 0), 1');
  const b = await state(), far = off(a.at, b.at);
  say(far > 0.7, `${name}: he can walk (${far.toFixed(1)} m)`);
}
const lines = (n = 6) => { for (const l of new Set(P.lines)) if (!/favicon/.test(l)) console.log('       ' + l.split('\n')[0].slice(0, 170)); P.lines.length = 0; };
const goes = async (secs) => { const a = await state(); await sleep(secs * 1000); const b = await state(); return b.born === a.born ? b.pictures - a.pictures : -1; };

/** He stands on that car of the moving train. */
const SEAT = (car) => `(() => { const g = __bc.game, v = g.train.vehicles[${car}], d = v.model.decks[0]; g.train.seat(v, new __bc.THREE.Vector3(0, d.y + 0.05, (d.minZ + d.maxZ) / 2), g.train.s, g.train.speed); })()`;
/** Whatever goes out to the speakers is listened to. */
const EAR = `(() => { const own = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination && this.context instanceof AudioContext) { window.__ear ??= new AnalyserNode(this.context, { fftSize: 32768 }); own.call(this, __ear); } return own.call(this, to, ...a); }; const go = AudioBufferSourceNode.prototype.start; window.__pieces = []; AudioBufferSourceNode.prototype.start = function (...a) { const b = this.buffer; if (b && b.duration > 3.8 && b.duration < 5 && b.sampleRate === 32000 && this.context instanceof AudioContext) { let m = 0; for (const v of b.getChannelData(0)) m = Math.max(m, Math.abs(v)); __pieces.push(+m.toFixed(3)); } return go.apply(this, a); }; })();`;
/** The loudest there is in a second and a half after `code`. */
const loud = (code) => P.eval(`(async () => { ${code}; let m = 0; const b = new Float32Array(32768); for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 500)); __ear.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); } return +m.toFixed(4); })()`, 20000);
const TRY = {
  async throw() {
    await start();
    await P.eval(`(() => { const g = __bc.game; g.mobs.__own = g.mobs.update; g.mobs.update = () => { throw new Error('broken on purpose'); }; })()`);
    const n = await goes(2);
    const s = await state();
    say(n > FEW, `a system that throws every frame: ${n} pictures in 2 s`);
    say(s.aside.includes('mobs'), `  it is set aside: ${s.aside}`);
    await P.eval(`delete __bc.game.mobs.update, 1`);
    await sleep(3000);
    say(!(await state()).aside.length, '  mended, it goes on again');
    lines();
  },
  async hero() {
    await start();
    const was = await state();
    const t0 = Date.now();
    await P.eval(`__bc.game.player.update = () => { throw new Error('broken on purpose'); }, 1`);
    await backWell('the hero throws', was, t0);
    lines();
  },
  async draw() {
    await start();
    // (the first thing of his own body that is drawn from now on)
    await P.eval(`(() => { const g = r._geometries, own = g.updateForRender, his = __bc.game.player.human.root; window.__n = 0; let one = null; const under = (o) => { for (; o; o = o.parent) if (o === his) return true; return false; }; g.updateForRender = function (o) { if (!one && under(o.object)) one = o.object; if (o.object === one) { __n++; throw new Error('broken on purpose'); } return own.call(this, o); }; })()`.replace('const g = r.', 'const g = __bc.game.gfx.renderer.'));
    const n = await goes(2);
    const tried = await P.eval('__n');
    say(n > FEW && tried > 0, `one thing that throws while it is drawn: ${n} pictures in 2 s, it was tried ${tried} times`);
    if (shots) await P.shot(join(SHOTS, 'one-thing-left-out.jpg'), { px: 0.5 });
    const was = await state();
    const t0 = Date.now();
    await P.eval(`__bc.game.gfx.pipeline.render = () => { throw new Error('all of it, on purpose'); }, 1`);
    await backWell('the drawing throws', was, t0);
    lines();
  },
  async still() {
    await start();
    const was = await state();
    const t0 = Date.now();
    await P.eval(`window.requestAnimationFrame = () => 0, 1`);
    await backWell('no more frames', was, t0);
    lines();
  },
  async reload() {
    await start();
    const was = await state();
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await backWell('reload in play', was, t0, { far: 0.3 });
    if (n) say(Math.abs(n.yaw - was.yaw) < 0.2, `  faces ${n.yaw.toFixed(2)}, faced ${was.yaw.toFixed(2)}`);
    // in a fall: the ground he left
    await P.eval(`(() => { const p = __bc.game.player; p.pos.y += 9; p.grounded = false; })()`);
    await sleep(150);
    const t1 = Date.now(), up = await state();
    await P.send('Page.reload');
    await backWell('reload in a fall', { ...up, at: was.at }, t1, { far: 3 });
    await walks('after it');
    lines();
  },
  async horse() {
    await start({ chapter: '09' });
    await P.eval(`__bc.game.horse.under(), 1`);
    await sleep(800);
    const was = await state();
    say(was.mounted, 'he is in the saddle');
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await backWell('reload in the saddle', was, t0, { far: 1.5 });
    say(!!n?.mounted, '  and in the saddle again');
    lines();
  },
  async train() {
    await start({ chapter: '09' });
    await P.eval(SEAT(4));
    await sleep(2500);
    const was = await state();
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await backWell('reload on the train', was, t0, { where: 'car' });
    if (n) { console.log(`       the train at ${n.s.toFixed(0)}, was at ${was.s.toFixed(0)}`); await sleep(3000); say((await state()).car === was.car, '  and still on it 3 s later'); }
    // the tab closed, and Continue on the title in another
    await P.send('Page.navigate', { url: 'about:blank' });
    await sleep(400);
    await P.close();
    P = await page();
    await P.nav('');
    await P.press(`document.querySelector('[data-front="continue"]')`, 'Continue');
    const t1 = Date.now();
    let m = null;
    for (; Date.now() - t1 < 40000 * SLOW && !m; await sleep(100)) { const x = await state().catch(() => null); if (x?.pictures > 5 && !x.title) m = x; }
    say(!!m && m.car === was.car && m.money === was.money, `Continue in another tab: on car ${m?.car}, was on ${was.car}, after ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    lines();
  },
  // (while she gets up from the fire, and in the fight after it)
  bess: () => TRY.boss([['bess', 3000], ['bess', 9000]]),
  async boss(those = [['deacon', 3000], ['queen', 3000], ['hobb', 3000]]) {
    for (const [chapter, wait] of those) {
      await start({ chapter, stand: true });
      if (chapter === 'bess') await P.eval(SEAT(1));
      await sleep(wait);
      if (shots) await P.shot(join(SHOTS, `fight-${chapter}.jpg`), { px: 0.5 });
      const was = await state();
      const t0 = Date.now();
      await lose();
      const n = await backWell(`the card is lost at ${chapter}`, was, t0, was.car >= 0 ? { where: 'car' } : { far: 1.5 });
      if (n) await walks(chapter);
      lines();
      await P.close();
    }
  },
  async cut() {
    for (const [chapter, id] of [['05', 'ledger'], ['queen', 'count']]) {
      await start({ chapter, stand: true });
      const on = await P.eval(`!!__bc.game.story.play('${id}')`);
      await sleep(3500);
      const was = await state();
      say(on && was.scene === id, `the scene ${id} runs (${was.scene})`);
      if (shots) await P.shot(join(SHOTS, `scene-${id}.jpg`), { px: 0.5 });
      const t0 = Date.now();
      await P.send('Page.reload');
      const n = await backWell(`reload in the scene ${id}`, was, t0, { far: 4 });
      if (n) { await sleep(1500); await walks(id); }
      lines();
      await P.close();
    }
  },
  async card() {
    await start();
    for (const i of [1, 2, 3]) {
      const was = await state();
      const t0 = Date.now();
      await lose();
      await sleep(300);
      if (shots) await P.shot(join(SHOTS, `card-${i}-gone.jpg`), { px: 0.5 }).catch(() => {});
      const n = await backWell(`the card is lost, time ${i}`, was, t0);
      if (n) console.log(`       scale ${n.scale}`);
      await sleep(1500);
    }
    lines();
  },
  async cardload() {
    await start();
    const was = await state();
    await P.send('Page.reload');
    const t0 = Date.now();
    await sleep(2500);
    await lose();
    console.log('       while loading: ' + JSON.stringify(await state().catch((e) => e.message)).slice(0, 200));
    await backWell('the card is lost while loading', was, t0);
    lines();
  },
  async scene() {
    // a new game: on the roofs, some cars forward
    P = await page();
    await P.send('Page.navigate', { url: BASE + '__dist' });
    await sleep(400);
    await P.eval('localStorage.clear(), 1');
    await P.open('ride&drifter=0', { frames: 20 });
    const WHERE = `JSON.stringify((() => { const g = __bc.game, v = g.train.riding, o = g.story.opening; return { on: o.on, busy: o.busy, car: v ? g.train.vehicles.indexOf(v) : -1, z: v ? g.train.toLocal(v, g.player.pos, new __bc.THREE.Vector3()).z : 0, s: g.train.s, foes: g.mobs.list.filter((m) => !m.dead && !m.gone && m.def.id === 'tin_cutthroat' && m.wpos.distanceTo(g.player.pos) < 90).length }; })())`;
    await sleep(6000);
    let last = JSON.parse(await P.eval(WHERE));
    for (const t = Date.now(); !(last.on && last.car > 1) && Date.now() - t < 15000 * SLOW; await sleep(300)) last = JSON.parse(await P.eval(WHERE));
    console.log('       ' + JSON.stringify(last));
    await P.eval(`(() => { const g = __bc.game, v = g.train.vehicles[last - 1], d = v.model.decks[0]; g.story.opening.put(v, new __bc.THREE.Vector3(0, d.y + 0.06, 1)); })()`      .replace('last', last.car));
    // (one of the lookouts is down)
    await P.eval(`(() => { const m = __bc.game.story.opening.fighters.find(Boolean); m.dead = true; m.gone = true; })()`);
    await sleep(6500);
    const was = await state(), a = JSON.parse(await P.eval(WHERE));
    say(a.on && !a.busy && a.car >= 0, `on the roof of car ${a.car} in the opening`);
    if (shots) await P.shot(join(SHOTS, 'opening.jpg'), { px: 0.5 });
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await again(was, t0);
    if (!n) return say(false, 'reload in the opening: no game after a minute');
    const c = JSON.parse(await P.eval(WHERE));
    say(!n.title && c.on && c.car === a.car && Math.abs(c.z - a.z) < 1, `reload in the opening: in play after ${n.secs.toFixed(1)} s, car ${c.car} at ${c.z.toFixed(1)}, was ${a.car} at ${a.z.toFixed(1)}`);
    if (shots) await P.shot(join(SHOTS, 'opening-again.jpg'), { px: 0.5 });
    say(c.foes === a.foes, `  lookouts still up: ${c.foes}, were ${a.foes}`);
    await sleep(3000);
    await walks('the opening again');
    lines();
    // the tab closed, and Continue on the title in another
    await P.eval(`(() => { const g = __bc.game, v = g.train.vehicles[4], d = v.model.decks[0]; g.story.opening.put(v, new __bc.THREE.Vector3(0, d.y + 0.06, -1)); })()`);
    await sleep(1200);
    const b = JSON.parse(await P.eval(WHERE));
    await P.send('Page.navigate', { url: 'about:blank' });
    await sleep(500);
    await P.close();
    P = await page();
    await P.nav('');
    await P.press(`document.querySelector('[data-front="continue"]')`, 'Continue');
    const t1 = Date.now(), d = await (async () => { for (; Date.now() - t1 < 40000 * SLOW; await sleep(100)) { const n = await state().catch(() => null); if (n?.pictures > 5 && !n.title) return JSON.parse(await P.eval(WHERE)); } return null; })();
    say(!!d && d.on && d.car === b.car && Math.abs(d.z - b.z) < 1.5 && d.foes === b.foes, `Continue in another tab: car ${d?.car} at ${d?.z.toFixed(1)}, was ${b.car} at ${b.z.toFixed(1)}; lookouts ${d?.foes}, were ${b.foes}`);
    if (shots) await P.shot(join(SHOTS, 'opening-continue.jpg'), { px: 0.5 });
    lines();
  },
  async net() {
    await start();
    const was = await state();
    await P.send('Network.enable');
    const line = (offline) => P.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    // gone while the page loads, and back after some seconds
    await P.send('Network.setCacheDisabled', { cacheDisabled: true });
    await P.send('Page.reload');
    await sleep(1200);
    if (!unbroken) await line(true);
    await sleep(3000);
    const cut = await P.eval(`fetch('./manifest-nobody-has?' + Math.random(), { cache: 'no-store' }).then(() => 'answered', () => 'no answer')`).catch((e) => e.message);
    say(cut === 'no answer', `  the net really is gone: a request got ${cut}`);
    await sleep(3000);
    const mid = await state().catch(() => null);
    say(!!mid?.card || mid?.pictures > 0, `the net is gone while it loads: the page says "${mid?.card ?? ''}"`);
    if (shots) await P.shot(join(SHOTS, 'no-net.jpg'), { px: 0.5 }).catch(() => {});
    const t0 = Date.now();
    await line(false);
    await backWell('the net is back', was, t0);
    lines();
  },
  async talk() {
    await start();
    // (whoever stands about and can be talked to)
    await P.eval(`(() => { const g = __bc.game, a = window.__who = ['fitch', 'odalys', 'jubal', 'doc', 'amos', 'larkin'].map((k) => g.rpg.npcs.get(k)).find((a) => a && a.root?.visible !== false); g.player.teleport(a.pos.x + 1.3, a.pos.y + 0.1, a.pos.z + 0.6, 0, true); })()`);
    await sleep(900);
    for (const [name, open] of [['a talk', `__bc.game.rpg.talkTo(__who), 1`], ['a shop', `__bc.game.rpg.panels.openShop('shop_gunsmith', 'fitch'), 1`]]) {
      await P.eval(open);
      await sleep(1200);
      const was = await state();
      say(await P.eval('__bc.game.rpg.panels.isOpen'), `${name} is open`);
      if (shots) await P.shot(join(SHOTS, `${name.replace(/\W+/g, '-')}.jpg`), { px: 0.5 });
      const t0 = Date.now();
      await P.send('Page.reload');
      if (await backWell(`reload in ${name}`, was, t0, { far: 1 })) await walks(name);
    }
    lines();
  },
  async end() {
    await start({ chapter: 'queen', stand: true, extra: `const n = g.rpg.quests.def('mq13').objectives.findIndex((o) => o.key === 'scene:count'); s.quests.mq13 = { state: 'active', objective: n, count: 0 };` });
    let was = await state();
    for (const t = Date.now(); was.scene !== 'count' && Date.now() - t < 20000 * SLOW; await sleep(200)) was = await state();
    say(was.scene === 'count', `the last scene runs (${was.scene})`);
    await sleep(3000);
    if (shots) await P.shot(join(SHOTS, 'last-scene.jpg'), { px: 0.5 });
    const t0 = Date.now();
    await P.send('Page.reload');
    let n = await again(was, t0);
    say(!!n && !n.title && n.money === was.money, `reload in the last scene: in play after ${n?.secs.toFixed(1)} s, $${n?.money}`);
    for (const t = Date.now(); n && n.scene !== 'count' && Date.now() - t < 25000 * SLOW; await sleep(200)) n = await state();
    say(n?.scene === 'count', `  and the ending comes to him again (${n?.scene})`);
    await sleep(2500);
    if (shots) await P.shot(join(SHOTS, 'last-scene-again.jpg'), { px: 0.5 });
    lines();
  },
  async raid() {
    // shot the bottles from the line he was put on, not a step since, and the rustlers are in the yard: the page is closed, and Continue
    await start();
    const quest = () => P.eval(`(() => { const q = __bc.game.state.save.quests.mq02; return q ? q.state + ' ' + q.objective : 'none'; })()`);
    const now = await P.eval(`(() => { const g = __bc.game, q = g.state.save.quests, a = Object.values(q)[0]; q.mq02 = { ...structuredClone(a), state: 'active', objective: 3, counts: [], count: 0 }; for (const id of Object.keys(q)) if (/^mq0[3-9]|^mq1/.test(id)) delete q[id]; g.player.teleport(148, g.terrain.heightAt(148, 74) + 0.1, 74, 0, true); return g.extras.activities.start('act_bottles'); })()`);
    await sleep(2500);
    await P.eval(`(() => { const x = __bc.game.extras.activities; x.run = null; __bc.bus.emit('activity:finished', { activityId: 'act_bottles', score: 4.5, best: true }); __bc.game.player.iframes = 60; })()`);
    await sleep(3000);
    const was = await state(), q = await quest();
    say(now && /^active 4/.test(q), `the bottles are shot from the line, and the raid is on (mq02 ${q}), he at ${was.at.map((n) => n.toFixed(0))}`);
    for (const [name, code] of [['Continue in the raid', '1'], ['Continue in the raid, by the save alone', `localStorage.removeItem('brasscap.here'), 1`]]) {
      await P.send('Page.navigate', { url: BASE + '__dist' });
      await sleep(400);
      await P.eval(code);
      await P.close();
      P = await page();
      await P.nav('');
      await P.press(`document.querySelector('[data-front="continue"]')`, 'Continue');
      const t0 = Date.now(), n = await again(was, t0).then(async (x) => { for (; x?.title && Date.now() - t0 < 40000 * SLOW; await sleep(100)) x = await state().catch(() => x); return x; });
      say(!!n && !n.title && off(n.at, was.at) < 1, `${name}: ${n ? off(n.at, was.at).toFixed(2) : '?'} m from where he stood, mq02 ${await quest()}`);
      if (shots) await P.shot(join(SHOTS, `${name.replace(/\W+/g, '-')}.jpg`), { px: 0.5 });
      if (nodraw) await sleep(500);
    }
    lines();
  },
  async quit() {
    await start();
    const was = await state();
    await P.eval(`__bc.game.rpg.panels.deps.quit(), 1`);
    await sleep(2500);
    say((await state()).title, 'Save & Quit: the title is up');
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await again(was, t0);
    say(!!n?.title, 'reloaded after it: the title');
    if (shots) await P.shot(join(SHOTS, 'title.jpg'), { px: 0.5 });
    lines();
  },
  async tabs() {
    await start();
    const was = await state();
    // (another tab played on: the same game, a later save)
    await P.eval(`(() => { const k = 'brasscap.save.v2', s = JSON.parse(localStorage.getItem(k)); s.rev += 5; s.money = 777; localStorage.setItem(k, JSON.stringify(s)); })()`);
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await again(was, t0);
    say(!!n && n.money === 777, `another tab played on: its save is the one that loads ($${n?.money}), at the title: ${n?.title}`);
    lines();
  },
  async empty() {
    await start();
    const was = await state();
    await P.eval(`(() => { const own = Storage.prototype.setItem, k = 'brasscap.save.v2'; localStorage.setItem(k, localStorage.getItem(k).slice(0, 700)); Storage.prototype.setItem = function (at, v) { if (!/save/.test(at)) own.call(this, at, v); }; })()`);
    const t0 = Date.now();
    await P.send('Page.reload');
    const n = await again(was, t0);
    say(!!n, `the save cut off in the middle: title ${n?.title}, $${n?.money}, had $${was.money}`);
    if (shots) await P.shot(join(SHOTS, 'cut-save.jpg'), { px: 0.5 });
    lines();
  },
  async webgl() {
    // (a browser with no WebGPU at all)
    await start({ before: 'delete Navigator.prototype.gpu;' });
    say(await P.eval('!__bc.game.gfx.renderer.backend.isWebGPUBackend'), 'no WebGPU: the other backend draws');
    const n = await goes(3);
    say(n > 20, `  ${n} pictures in 3 s`);
    if (shots) await P.shot(join(SHOTS, 'webgl.jpg'), { px: 0.5 });
    const was = await state(), t0 = Date.now();
    await lose();
    await backWell('no WebGPU, and the card is lost', was, t0);
    lines();
  },
  async sizes() {
    await start();
    for (const [w, h, d] of [[1728, 998, 2], [900, 700, 2], [900, 700, 1], [1728, 998, 1.25], [320, 200, 3], [1, 1, 1], [402, 874, 3], [874, 402, 3], [1728, 998, 2]]) {
      await P.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: d, mobile: false });
      await sleep(1600);
      const n = await goes(1);
      const s = JSON.parse(await P.eval(`JSON.stringify({ c: [__bc.game.gfx.canvasW, __bc.game.gfx.canvasH], a: __bc.game.gfx.camera.aspect, caught: __bc.game.nets.caught })`));
      say(n > 10 && Math.abs(s.a - w / h) < 0.05 * (w / h) && !s.caught, `${w} x ${h} at ${d}: canvas ${s.c}, ${n} pictures a second`);
    }
    lines();
  },
  async sleep() {
    await start();
    const was = await state();
    // (a tick every tenth of a second: a page that was frozen has a hole in them)
    await P.eval(`(() => { window.__hole = 0; let at = performance.now(); setInterval(() => { const t = performance.now(); __hole = Math.max(__hole, t - at); at = t; }, 100); })()`);
    // (all of this browser stops, as when the lid is shut; asked to freeze a page that is in front, Chrome says yes and does not)
    if (!unbroken) halt();
    await sleep(12000);
    goOn();
    await sleep(1500);
    const hole = await P.eval('__hole');
    say(hole > 10000, `the page really was frozen: ${(hole / 1000).toFixed(1)} s without a tick`);
    const n = await goes(2), s = await state();
    say(n > FEW && !s.title, `frozen 12 s and woken: ${n} pictures in 2 s, the same page: ${s.born === was.born}`);
    say(off(s.at, was.at) < 0.5, `  he stands where he stood (${off(s.at, was.at).toFixed(2)} m)`);
    lines();
  },
  async clock() {
    // the lid shut for three hours: every clock of the page is suddenly three hours on
    await start({ before: `(() => { const skip = () => window.__skip ?? 0, now = performance.now.bind(performance), date = Date.now.bind(Date), raf = requestAnimationFrame.bind(window); performance.now = () => now() + skip(); Date.now = () => date() + skip(); window.requestAnimationFrame = (f) => raf((t) => f(t + skip())); })();` });
    await P.eval(`(() => { const g = __bc.game; g.horse.under(); })()`);
    await sleep(600);
    const was = await state(), sun = await P.eval('__bc.game.time');
    await P.eval('window.__skip = 3 * 3600e3, 1');
    await sleep(8000);
    const n = await goes(2), s = await state();
    say(n > FEW && s.born === was.born, `the clock jumps three hours: ${n} pictures in 2 s, the same page: ${s.born === was.born}`);
    say(off(s.at, was.at) < 0.5 && !s.caught && !s.aside.length, `  he is where he was (${off(s.at, was.at).toFixed(2)} m), nothing threw`);
    console.log(`       the game's own time went on by ${(await P.eval('__bc.game.time') - sun).toFixed(0)} s, sound: ${await P.eval('__bc.game.sound?.ctx?.state ?? "?"')}`);
    lines();
  },
  async hidden() {
    // behind another tab, for as long as a turn allows; or, where that does not hide it, in a window put away
    await start({ before: EAR });
    await P.eval(`(() => { const a = (window.__a = __bc.game.sound.audio); a.unlock(); __bc.game.sound.setVolumes(1, 0, 0, 1); a.readySpeech(['voice/1_01.mp3']); })()`);
    await sleep(1500);
    const heard = await loud(`__a.speak('voice/1_01.mp3')`);
    const was = await state();
    await P.eval(`(() => { window.__hid = 0; let from = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') from = performance.now(); else if (from) __hid = performance.now() - from; }); })()`);
    const hidden = async () => (await P.eval('document.visibilityState')) === 'hidden';
    await P.send('Emulation.setFocusEmulationEnabled', { enabled: false });
    let other = null, away = null;
    if (!unbroken) {
      other = (await B.send('Target.createTarget', { url: 'about:blank' })).targetId;
      await B.send('Target.activateTarget', { targetId: other });
      await sleep(1000);
      if (!(await hidden())) {
        away = (await B.send('Browser.getWindowForTarget', { targetId: P.targetId })).windowId;
        await B.send('Browser.setWindowBounds', { windowId: away, bounds: { windowState: 'minimized' } });
        await sleep(1000);
      }
    }
    const put = await hidden(), from = await state();
    await sleep(nodraw ? 20000 : 60000);
    const mid = await state();
    if (away) await B.send('Browser.setWindowBounds', { windowId: away, bounds: { windowState: 'normal' } });
    if (other) await B.send('Target.closeTarget', { targetId: other });
    await P.send('Page.bringToFront');
    await P.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await sleep(800);
    const hid = await P.eval('__hid');
    say(put && hid > 15000 && mid.pictures - from.pictures < 5, `the page really was hidden (${away ? 'window put away' : 'another tab'}): ${(hid / 1000).toFixed(1)} s, ${mid.pictures - from.pictures} pictures meanwhile`);
    const n = await goes(2), s = await state();
    say(n > FEW && s.born === was.born && off(s.at, was.at) < 0.5, `back in front: ${n} pictures in 2 s, the same page: ${s.born === was.born}, ${off(s.at, was.at).toFixed(2)} m away`);
    const quiet = await loud('__a.speak(null)'), voice = await loud(`__a.speak('voice/1_01.mp3')`);
    say(voice > 0.01 && voice > heard / 4 && voice > quiet * 3 && heard > 0.01, `  and the sound: ${JSON.stringify(await P.eval('__ear.context.state'))}, a line at ${voice} (before ${heard}, between lines ${quiet})`);
    lines();
  },
  async voices() {
    // one context decodes for everybody: two files in the same moment, and one that cannot be read, come out as they would alone
    await start({ before: EAR });
    const files = ['1_01', '1_02', '1_03'].map((l) => `voice/${l}.mp3`);
    const d = JSON.parse(await P.eval(`(async () => {
      const get = async (u) => (await fetch(u)).arrayBuffer(), sum = (b) => { let n = 0; for (const v of b.getChannelData(0)) n += v * v; return [b.length, +n.toFixed(4)].join(':'); };
      const alone = async (u) => sum(await new OfflineAudioContext(1, 1, 32000).decodeAudioData(await get(u)));
      const [a, b, c] = ${JSON.stringify(files)}, want = [await alone(a), await alone(b), await alone(c)], one = new OfflineAudioContext(1, 1, 32000), raw = [await get(a), await get(b), new ArrayBuffer(900), await get(c)];
      const all = await Promise.allSettled(raw.map((x) => one.decodeAudioData(x)));
      const after = sum(await one.decodeAudioData(await get(a)));
      return JSON.stringify({ want, got: all.map((r) => r.status === 'fulfilled' ? sum(r.value) : 'no'), after });
    })()`, 20000));
    say(d.got[0] === d.want[0] && d.got[1] === d.want[1] && d.got[2] === 'no' && d.got[3] === d.want[2] && d.after === d.want[0] && new Set(d.want).size === 3, `three lines and a spoilt file decoded at once by one context: ${d.got.join(' ')}; alone ${d.want.join(' ')}`);
    // and in the game: is each of them heard?
    await P.eval(`(() => { const g = __bc.game, a = (window.__a = g.sound.audio); a.unlock(); g.sound.setVolumes(1, 0, 1, 1); g.sound.update = () => {}; a.strike(true); a.setAmbience(Object.fromEntries(['wind', 'canyon', 'cave', 'storm', 'town', 'river', 'mission', 'rain', 'birds', 'insects'].map((k) => [k, 0])), true); a.setTrain(null); for (const u of ${JSON.stringify(files)}) { a.readySpeech([u]); a.readyCalls([u]); } })()`);
    await sleep(2500);
    const near = '(({ x, y, z }) => ({ x: x + 2, y, z }))(__bc.game.player.pos)';
    const rest = await loud('__a.speak(null)');
    for (const [what, code] of [['a line', `__a.speak('${files[0]}')`], ['a call', `__a.speak(null); await new Promise((r) => setTimeout(r, 800)); void __a.call('${files[1]}', ${near})`], ['a remark', `await new Promise((r) => setTimeout(r, 4000)); void __a.remark('${files[2]}', ${near})`], ['a sting', `await new Promise((r) => setTimeout(r, 4000)); __bc.game.sound.setVolumes(1, 1, 1, 1); __a.sting('hobb_turn')`]]) {
      const n = await loud(code);
      say(n > Math.max(0.01, rest * 3), `${what} is heard: ${n}, at rest ${rest}`);
    }
    // the recorded music, which is what the one context is for: its pieces follow one another, and are heard
    await sleep(7000);
    await P.eval(`(() => { __pieces.length = 0; __a.music('explore', 0); })()`);
    await sleep(14000);
    const tune = await loud('1'), pieces = JSON.parse(await P.eval('JSON.stringify(__pieces)'));
    say(tune > 0.01 && tune > rest * 2 && pieces.length >= 3 && pieces.every((m) => m > 0.001), `the recorded music is heard: ${tune}, at rest ${rest}; its pieces, by their loudest: ${pieces.join(' ')}`);
    lines();
  },
  async storage() {
    await start();
    await P.eval(`(() => { const no = () => { throw new DOMException('full', 'QuotaExceededError'); }; Storage.prototype.setItem = no; __bc.game.state.save.money = 900; })()`);
    await sleep(300);
    const was = await state();
    const t0 = Date.now();
    await lose();
    await backWell('the card is lost with the storage full', was, t0);
    lines();
  },
};
const strange = want.filter((k) => !TRY[k]);
if (strange.length) say(false, `no such case: ${strange.join(' ')} (there are: ${Object.keys(TRY).join(' ')})`);
try {
  for (const [k, f] of Object.entries(TRY)) if (on(k)) {
    try { await f(); } catch (e) { say(false, `${k}: ${e.message.slice(0, 300)}`); }
    await P?.close().catch(() => {});
    P = null;
  }
} finally { await B.close(); }
console.log(bad ? `-- ${bad} failed` : '-- all well');
process.exit(bad ? 1 : 0);
