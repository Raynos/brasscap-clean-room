#!/usr/bin/env node
// Does the first tap start the sound, and does it go on? On the simulated phone,
// with the browser's own rule on (no sound before a tap), by New game and by
// Continue. The browser is muted: this reads the sound's state and how loud the
// page's own mix is before it leaves the page. Chrome's rule, not Safari's.
//
//   node docs/v3/checks/sound.mjs [--screen=phone|desktop] [--slow=4]
import { launch } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const screen = opt('screen', 'phone'), slow = Number(opt('slow', 1));
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const line = (s) => console.log(s);

/** Listens beside the page's own output: every context made, its states, and an analyser on what goes to the speaker. */
const EAR = `(() => {
  if (window.__ear) return;
  const ear = window.__ear = { all: [], taps: [], log: [] };
  const now = () => Math.round(performance.now());
  for (const e of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'click', 'mousedown']) addEventListener(e, () => ear.taps.push([e, now()]), true);
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(...a) {
      super(...a);
      const i = ear.all.push(this) - 1;
      ear.log.push([now(), i, 'made ' + this.state]);
      this.addEventListener('statechange', () => ear.log.push([now(), i, this.state]));
    }
  };
  const con = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...r) {
    if (to instanceof AudioDestinationNode && this.context instanceof Real) {
      const c = this.context;
      if (!c.__an) { c.__an = c.createAnalyser(); c.__an.fftSize = 2048; }
      con.call(this, c.__an);
    }
    return con.call(this, to, ...r);
  };
  ear.now = () => ear.all.map((c, i) => {
    let rms = 0;
    if (c.__an) { const b = new Float32Array(c.__an.fftSize); c.__an.getFloatTimeDomainData(b); rms = Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length); }
    return { i, state: c.state, t: +c.currentTime.toFixed(1), rms: +rms.toFixed(4) };
  });
})()`;

const b = await launch();
try {
  // the control: a page that asks without a tap must be refused
  {
    const Q = await b.page({ screen, clock: false, before: EAR });
    await Q.nav('');
    await sleep(2000);
    const s = await Q.eval(`(async () => { const c = new AudioContext(); c.resume().catch(() => {}); await new Promise((ok) => setTimeout(ok, 700)); return c.state; })()`);
    if (s !== 'suspended') process.exitCode = 1;
    line(`control: sound asked for with no tap is "${s}"${s === 'suspended' ? '' : '  <- the rule is OFF, the rest proves nothing'}`);
    await Q.close();
  }

  const P = await b.page({ screen, clock: false, before: EAR, slow });
  const drawn = async () => { for (const t0 = Date.now(); Date.now() - t0 < 400000; await sleep(300)) if (await P.eval('!!(window.__bc?.game?.frames > 0)').catch(() => false)) return; throw new Error('the game did not start'); };
  const listen = async (what, secs, every = 1000) => {
    const rows = [];
    for (const t0 = Date.now(); Date.now() - t0 < secs * 1000; await sleep(every)) {
      try { rows.push(JSON.parse(await P.eval('JSON.stringify(__ear.now())', 60000))); } catch { /* the page is changing */ }
    }
    const by = {};
    for (const r of rows) for (const c of r) (by[c.i] ??= []).push(c);
    const said = Object.entries(by).map(([i, cs]) => `context ${i}: ${[...new Set(cs.map((c) => c.state))].join('>')}, heard in ${cs.filter((c) => c.rms > 0.0005).length} of ${cs.length} looks (loudest ${Math.max(...cs.map((c) => c.rms))}), its clock ${cs[0].t}-${cs.at(-1).t}`);
    if (what === 'in the game' && !rows.flat().some((c) => c.rms > 0.0005)) { process.exitCode = 1; line('  NOT HEARD: there is no sound in the game'); }
    line(`  ${what}, ${secs} s: ${said.join('; ') || 'no sound made'}`);
  };
  const log = async () => line('  log [ms, context, state]: ' + await P.eval(`JSON.stringify(__ear.log) + ' taps ' + JSON.stringify(__ear.taps.filter((t) => /touch/.test(t[0])).slice(-8))`));

  line(`\nNEW GAME, ${screen}, computer slowed ${slow}x`);
  await P.nav('');
  await P.press(`document.querySelector('[data-front="new"]')`, 'New game', 400000);
  await sleep(250);
  await listen('after New game', 3, 500);
  await P.press(`document.querySelector('[data-drifter="0"]')`, 'the drifter', 400000);
  await drawn();
  await listen('in the game', 12);
  await log();
  for (const t0 = Date.now(); Date.now() - t0 < 60000; await sleep(1000)) if (await P.eval(`!!localStorage.getItem('brasscap.save.v2')`)) break;
  line('  a save is there: ' + await P.eval(`!!localStorage.getItem('brasscap.save.v2')`));

  line(`\nCONTINUE, ${screen}, computer slowed ${slow}x`);
  await P.nav('');
  await sleep(2000);
  const has = await P.eval(`[...document.querySelectorAll('[data-front]')].map((e) => e.dataset.front + (e.disabled ? ' (off)' : '')).join(', ')`);
  line('  the title offers: ' + has);
  if (/continue(?! \(off)/.test(has)) {
    await P.press(`document.querySelector('[data-front="continue"]')`, 'Continue', 400000);
    await listen('after Continue', 3, 500);
    await drawn();
    await listen('in the game', 12);
    await log();
  } else { process.exitCode = 1; line('  NOT DONE: Continue is not offered'); }
  if (P.lines.length) line('console: ' + [...new Set(P.lines)].slice(0, 6).join(' | '));
} finally { await b.close?.(); }
