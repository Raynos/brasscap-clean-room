#!/usr/bin/env node
// Can a scene leave the player stuck, unarmed or in the wrong place?
//
//   node tools/scenes/skips.mjs hand river lift [--out docs/v3/build/choices/scenes/skips.json]
//   --n 8       how many moments across the scene it is skipped at (cuts are always tried too)
//   --desktop   a desktop page instead of the simulated phone
//   --thirds    check early, middle and late holds, including the actual exit reason
//
// For each scene, in the running game, on the fixed clock: it is watched to the
// end once; then set up again and skipped (the real skip button, held) at many
// moments; then the drifter dies in the middle of it. Each time, once it is
// over, the drifter must be free, on their feet, armed as before, where the
// watched scene left them, with the light, the lens, the train and the cast put
// back; every event must have happened exactly once; and the scene must refuse
// to play again. Exit code 1 if anything was not so.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ab, browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const N = Number(opt('n', 8));
/** --only die: just the watched go and that one. */
const ONLY = opt('only', '');
/** --at 8.52,3: just the watched go and these moments. */
const AT = opt('at', '').split(',').filter(Boolean).map(Number);
const OUT = opt('out', '');
const wide = flag('desktop');
// A short sweep across scenes of different lengths, with time for a full hold.
const THIRDS = flag('thirds');
const SESSION = process.env.SCENES_SESSION ?? 'bc-scenes';
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const stands = readFileSync(join(HERE, 'stands.js'), 'utf8');

/** Runs in the page: one go at a scene. `how`: 'watch', 'skip' or 'die', at `at` seconds. */
const ONCE = `async (id, how, at) => {
  const g = __bc.game, st = g.story, d = st.director, S = STANDS[id];
  // (two stands may be of one scene, begun in two places)
  id = S.scene ?? id;
  const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
  const until = async (f, s) => { for (let i = 0; i < s * 30; i++) { if (f()) return true; await wait(1 / 30); } return false; };
  const bad = [];
  if (g.state.dead) g.state.revive(1);
  // a fresh go: nothing seen, nothing under way
  for (const k of Object.keys(g.state.save.flags)) if (/^script:(scene|opening):/.test(k)) delete g.state.save.flags[k];
  const did = {};
  const act = st.act;
  st.act = function (e) { did[e] = (did[e] ?? 0) + 1; return act.call(this, e); };
  let committed = 0;
  const commit = st.commit;
  st.commit = function (x) { if (x === id) committed++; return commit.call(this, x); };
  try {
    await S.setup(g);
    const scene = d.scene;
    if (!scene || scene.id !== id) return { id, how, at, bad: ['did not start'] };
    const armed = JSON.stringify(g.state.save.equipped);
    const click = (sel, type) => document.querySelector(sel).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true }));
    const reach = Math.max(0, at);
    if (how !== 'watch') await until(() => d.scene !== scene || d.t >= reach || d.waiting, scene.length + 5);
    if (how === 'skip' && d.scene === scene) {
      if (scene.free) st.reins = () => true;
      else {
        const hold = async () => {
          click('#ui .skip', 'pointerdown');
          await until(() => d.scene !== scene || d.waiting, 3);
          click('#ui .skip', 'pointerup');
        };
        if (!d.waiting) await hold();
        // The first hold can only bring us to the mandatory answer. Give
        // it by hand, then actually skip the part on the far side of it.
        if (scene.tap && scene.tap.t < scene.length && ${THIRDS}) {
          if (d.scene !== scene || !d.waiting) bad.push('skipped the answer');
          else {
            await wait(0.4);
            click('#ui .tap', 'click');
            if (!await until(() => d.tapped && d.t >= reach, scene.length - scene.tap.t + 2)) bad.push('did not take the answer');
            if (d.scene === scene) await hold();
          }
        }
      }
    }
    if (how === 'die' && d.scene === scene) g.state.save.hp = 0;
    const unattended = how === 'watch' && scene.tap?.autoAfter !== undefined;
    let asked = false;
    for (let i = 0; i < 40 && d.scene === scene; i++) {
      await until(() => d.scene !== scene || d.waiting, 2);
      if (d.waiting) {
        asked = true;
        if (unattended) {
          if (!await until(() => d.tapped, scene.tap.autoAfter + 1)) {
            bad.push('left waiting for an answer');
            d.tap();
          }
        } else {
          await wait(0.4);
          d.tap();
        }
      }
      if (i > 38) bad.push('never ended');
    }
    if (unattended && !asked) bad.push('never offered the answer');
    delete st.reins;
    const why = d.last?.why;
    if (${THIRDS}) {
      const want = how === 'die' ? 'dead' : how === 'skip' && !scene.free ? 'skip' : 'end';
      if (why !== want) bad.push('ended by ' + why + ' instead of ' + want);
      if (scene.free && how === 'skip' && !d.taken) bad.push('did not give the lens back during play');
    }
    if (how === 'die') { g.state.revive(1); g.player.anim.stopAll(); if (g.player.mode === 'dead') g.player.mode = 'move'; }
    await wait((how === 'die' && S.dieSettle) || (S.settle ?? 4.5));
    // (another scene may follow at once, as the bank does the train: hurry through it too, or half the
    // checks below would be of a player who is still being filmed)
    const happened = { ...did };
    const next = d.scene?.id ?? null;
    for (let i = 0; i < 3 && d.scene; i++) {
      const then = d.scene;
      if (then.free) st.reins = () => true;
      else { click('#ui .skip', 'pointerdown'); await until(() => d.scene !== then || d.waiting, 3); click('#ui .skip', 'pointerup'); }
      if (d.waiting) { await wait(0.4); d.tap(); }
      await until(() => d.scene !== then, then.length + 2);
      delete st.reins;
      await wait(S.settle ?? 4.5);
    }
    if (d.scene) bad.push(d.scene.id + ' never ended');
    // (the Bugle's card for the next chapter stops the world while it is up: tapped away, as a player does)
    await until(() => document.querySelector('.bugle-turn'), 1.5).catch(() => {});
    if (document.querySelector('.bugle-turn')) { click('.bugle-turn', 'click'); await wait(2); }
    // ---- what must be so
    const pl = g.player;
    const free = !st.held && !document.querySelector('#ui .story')?.classList.contains('held');
    if (d.scene && d.scene.id === id) bad.push('it is playing again');
    if (!d.scene && !free) bad.push('still held');
    if (!d.scene && !(S.after?.mode ?? ['move']).includes(pl.mode)) bad.push('mode ' + pl.mode);
    if (![pl.pos.x, pl.pos.y, pl.pos.z].every(Number.isFinite)) bad.push('nowhere');
    if (!d.scene && !pl.grounded && !g.train.riding) bad.push('not on the ground');
    if (JSON.stringify(g.state.save.equipped) !== armed) bad.push('weapons changed');
    if (!d.scene && !pl.human.root.visible) bad.push('not drawn');
    if (Math.abs(pl.human.root.rotation.x) > 0.01 || Math.abs(pl.human.root.rotation.z) > 0.01) bad.push('leaning');
    if (!d.scene && (g.gfx.focus.at > 0 || g.gfx.heldEye != null)) bad.push('lens not given back');
    if (g.train.quiet) bad.push('train left quiet');
    if (st.set && !d.scene) bad.push('set still standing');
    if (Number(getComputedStyle(document.querySelector('#ui .black')).opacity) > 0.02) bad.push('black');
    if (committed !== 1) bad.push('outcome sent ' + committed + ' times');
    for (const e of new Set((scene.events ?? []).map((x) => x.do))) { const want = scene.events.filter((x) => x.do === e).length; if ((happened[e] ?? 0) !== want) bad.push(e + ' happened ' + (happened[e] ?? 0) + ' times, not ' + want); }
    bad.push(...(S.also?.(g) ?? []));
    const seenAgain = d.scene ? false : d.play(scene);
    if (seenAgain) { bad.push('played twice'); d.stop('skip'); }
    const v = g.train.riding;
    // (lightning over the bank lifts the picture for a third of a second: that is the weather, not the scene)
    await until(() => !(st.opening.flash > 0), 2);
    // A moving platform carries the same ending to a different world point.
    const end = S.car && v ? g.train.toLocal(v, pl.pos, pl.pos.clone()) : pl.pos;
    return { id, how, at: +at.toFixed(2), why, bad, next, step: ['mq01', 'mq02', 'mq03', 'mq04', 'mq05', 'mq06', 'mq07', 'mq08', 'mq09', 'mq10', 'mq11', 'mq12', 'mq13'].map((q) => q + ':' + st.step(q)).join(' '), on: v ? 'car ' + g.train.vehicles.indexOf(v) : 'ground', pos: [end.x, end.y, end.z].map((x) => +x.toFixed(2)), fx: [g.gfx.fx.exposure, g.gfx.fx.desat, g.gfx.fx.vignette].map((x) => +x.toFixed(2)), cast: [...st.cast.on.keys()].length, def: { length: scene.length, cuts: scene.shots.map((x) => x.t), tap: scene.tap?.t ?? null } };
  } finally { st.act = act; st.commit = commit; delete st.reins; }
}`;

let P;
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { await closeSession(SESSION).catch(() => {}); process.exit(143); });
let lines = [];
let alive;
async function open(id) {
  // (always a browser of its own: one left over from a run that was stopped keeps its old page in front, and this one gets no frames)
  P?.close();
  await closeSession(SESSION).catch(() => {});
  process.env.AGENT_BROWSER_ARGS = '--mute-audio';
  P = await connect(await browserUrlAsync(SESSION));
  await P.send('Page.bringToFront').catch(() => {});
  P.on((m) => { if (m.method === 'Runtime.exceptionThrown') lines.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 500)); });
  // (small and at one pixel to the point: this is about what happens, not how it looks)
  await P.send('Emulation.setDeviceMetricsOverride', { width: wide ? 640 : 402, height: wide ? 360 : 874, deviceScaleFactor: 0.5, mobile: !wide });
  // (the clock waits for one real frame as it starts, and a busy machine may never give it: a quarter of a second, then go on without)
  await P.initScript(`{ const raf = window.requestAnimationFrame.bind(window), later = window.setTimeout.bind(window);
    window.requestAnimationFrame = (f) => { let done = false; const go = (t) => { if (!done) { done = true; f(t); } }; later(() => go(performance.now()), 250); return raf(go); }; }
    window.__MEDIA_OPTS = { touch: ${!wide}, fresh: true };\n` + readFileSync(join(ROOT, 'tools/media/init.js'), 'utf8'));
  const q = new Function(stands + '\n;return STANDS;')()[id].query;
  await P.open(`${process.env.SCENES_URL ?? 'http://127.0.0.1:5308/'}?media&${q}${wide ? '' : '&touch&tier=phone'}`);
  for (let i = 0; i < 400; i++) {
    let ok = false;
    try { ok = await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 8)', 20000); } catch { /* loading */ }
    if (ok) break;
    await sleep(300);
  }
  await P.eval('window.STANDS = (() => {' + stands + `\nreturn STANDS; })(); window.ONCE = ${ONCE}; __media.fast = true;
    // one frame in twenty is drawn: this is about what happens, and drawing is nearly all of what a frame costs
    { const x = __bc.game.gfx, draw = x.render; let n = 0; x.render = function (dt, t) { if (n++ % 20 === 0) draw.call(this, dt, t); }; } 1`);
}
/** One go: on a page of its own, or on the same one if the stand can be set up `again` (and the last go went well). */
let on = null;
async function go(id, how, at) {
  for (let tries = 0; ; tries++) {
    try {
      const t0 = Date.now();
      if (on !== id) {
        await open(id);
        console.log(`  (a page for ${id} in ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      }
      on = null;
      // started and then asked after: one long call would be lost with a slow browser
      await P.eval(`window.OUT = null; ONCE('${id}', '${how}', ${at}).then((r) => (window.OUT = r), (e) => (window.OUT = { bad: ['threw: ' + e] })); 1`);
      let r = null;
      let was = '';
      for (const t1 = Date.now(); !r; ) {
        await sleep(700);
        const s = await P.eval(`window.OUT ? JSON.stringify(window.OUT) : __media.frame + ' frames, at ' + (__bc.game.story.director.scene?.id ?? 'nothing') + ' ' + __bc.game.story.director.t.toFixed(1)`, 60000);
        // (a page nobody is looking at is given no frames, and the clock waits for one: a picture makes it draw)
        if (s === was) await P.send('Page.captureScreenshot', { format: 'jpeg', quality: 10, clip: { x: 0, y: 0, width: 8, height: 8, scale: 1 } });
        was = s;
        if (s.startsWith('{')) r = { id, how, at, ...JSON.parse(s) };
        else if (Date.now() - t1 > 30000 && Math.floor((Date.now() - t1) / 1000) % 30 === 0) console.log('  ' + s);
        if (!r && Date.now() - t1 > 240000) throw new Error('still going after 400 s: ' + s);
      }
      if (!r.bad.length && how !== 'die' && new Function(stands + '\n;return STANDS;')()[id].again) on = id;
      return r;
    } catch (e) {
      on = null;
      console.log(`  (${id} ${how} ${at}: ${String(e.message ?? e).slice(0, 160)}; again)`);
      if (tries >= 2) return { id, how, at, bad: ['the browser gave up: ' + String(e.message ?? e).slice(0, 120)] };
      await sleep(3000);
    }
  }
}

const STAND = new Function(stands + '\n;return STANDS;')();
const report = OUT && existsSync(join(ROOT, OUT)) ? JSON.parse(readFileSync(join(ROOT, OUT), 'utf8')) : {};
let wrong = 0;
try {
  alive = setInterval(() => ab(SESSION, 'get', 'cdp-url').catch(() => {}), 60000);
  for (const id of args) {
    const seen = await go(id, 'watch', 0);
    const len = seen.def;
    const length = len?.length ?? 10;
    const at = AT.length ? AT : THIRDS ? [0.08, length / 2, length - 1] : [...new Set([0.05, ...Array.from({ length: N }, (_, i) => ((i + 0.5) / N) * length), ...(len?.cuts ?? []).map((t) => t + 0.02), length - 0.15].map((t) => Math.round(Math.min(length - 0.1, t) * 100) / 100))].sort((a, b) => a - b);
    const rows = [];
    for (const [how, t] of [['watch', 0], ...at.map((t) => ['skip', t]), ['die', length * 0.4]]) {
      if (ONLY && how !== 'watch' && how !== ONLY) continue;
      const r = how === 'watch' ? seen : await go(id, how, t);
      rows.push(r);
      delete r.def;
      // the same place, the same light, however much was watched
      // (but for a scene whose stand says where else it leaves them, cut short before a given moment)
      if (STAND[id].car && (!r.on?.startsWith('car ') || r.on !== seen.on)) r.bad.push('left on ' + r.on + ' against ' + seen.on);
      const e = STAND[id].ends;
      const to = e && how !== 'watch' && t < e.before ? e.pos : seen.pos;
      const off = r.pos && to ? Math.hypot(r.pos[0] - to[0], r.pos[1] - to[1], r.pos[2] - to[2]) : 0;
      if (off > (t >= length - 1 ? 0.6 : 2.5)) r.bad.push(`ends ${off.toFixed(1)} m from where it should`);
      if (r.step !== seen.step) r.bad.push(`the quests are at ${r.step}, not ${seen.step}`);
      if (r.fx && seen.fx && r.fx.some((x, i) => Math.abs(x - seen.fx[i]) > 0.12)) r.bad.push('light not as it was: ' + r.fx + ' against ' + seen.fx);
      wrong += r.bad.length ? 1 : 0;
      console.log(`${id} ${r.how} ${String(r.at).padStart(5)}  ${r.bad.length ? 'WRONG: ' + r.bad.join('; ') : 'ok'}  (${r.why ?? '-'}, ${r.on ?? '-'}, ${r.pos ?? '-'})`);
    }
    report[id] = { goes: rows.length, wrong: rows.filter((r) => r.bad.length).length, at, rows };
    if (OUT) writeFileSync(join(ROOT, OUT), JSON.stringify(report, null, 1));
  }
} finally {
  clearInterval(alive);
  for (const l of [...new Set(lines)].slice(0, 8)) console.log('  thrown: ' + l);
  P?.close();
  await closeSession(SESSION);
}
console.log(wrong ? `${wrong} wrong` : 'all right');
process.exitCode = wrong ? 1 : 0;
