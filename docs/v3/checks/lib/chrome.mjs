// The judge's own browser: one headless, muted Chrome started here by its PID
// (never found by name), with a page driven over the DevTools socket. Input is
// real browser input: key, mouse and touch events, the same a player's make.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, loadavg, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const BASE = process.env.JUDGE_URL ?? 'http://127.0.0.1:5310/';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const load = () => loadavg()[0].toFixed(0);
export const SCREENS = {
  phone: { w: 402, h: 874, dpr: 3, touch: true },
  phoneSmall: { w: 402, h: 874, dpr: 1, touch: true }, // the phone at a ninth of its dots: for script time only
  phoneWide: { w: 874, h: 402, dpr: 3, touch: true },
  desktop: { w: 1440, h: 900, dpr: 1, touch: false },
  small: { w: 480, h: 300, dpr: 1, touch: false }, // (leaves the graphics chip to others: for what does not depend on the size)
  mac: { w: 1728, h: 998, dpr: 2, touch: false }, // Jake's: a full Chrome window on the MacBook's own screen
};
const CLOCK = readFileSync(join(HERE, 'clock.js'), 'utf8');

function chromePath() {
  if (process.env.JUDGE_CHROME) return process.env.JUDGE_CHROME; // (a machine that has its own, as GitHub's do)
  const dir = join(homedir(), '.agent-browser/browsers');
  const v = readdirSync(dir).filter((d) => d.startsWith('chrome-')).sort().at(-1);
  const app = readdirSync(join(dir, v)).find((f) => f.endsWith('.app'));
  return join(dir, v, app, 'Contents/MacOS', app.replace('.app', ''));
}

export async function launch({ flags = [] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'bc-judge-'));
  const child = spawn(chromePath(), [
    '--headless=new', '--mute-audio', '--use-mock-keychain', '--password-store=basic', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--js-flags=--expose-gc',
    '--enable-precise-memory-info', ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []), ...flags, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((ok, bad) => {
    let s = '';
    child.stderr.on('data', (d) => { s += d; const m = s.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); });
    child.on('exit', () => bad(new Error('chrome went: ' + s.slice(-400))));
    setTimeout(() => bad(new Error('chrome did not start: ' + s.slice(-400))), 90000).unref();
  });
  child.stderr.removeAllListeners('data');
  child.stderr.resume();
  const sock = new WebSocket(ws);
  await new Promise((ok, bad) => { sock.onopen = ok; sock.onerror = () => bad(new Error('no socket')); });
  let id = 0;
  let dead = false;
  const wait = new Map(), on = new Map();
  sock.onclose = () => { dead = true; for (const w of wait.values()) w.bad(new Error('browser went away')); wait.clear(); };
  sock.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (!m.id) { for (const f of on.get(m.sessionId) ?? []) f(m); return; }
    const w = wait.get(m.id);
    if (!w) return;
    wait.delete(m.id);
    if (m.error) w.bad(new Error(`${w.method}: ${m.error.message}`)); else w.ok(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, bad) => {
    if (dead) return bad(new Error('browser went away'));
    wait.set(++id, { ok, bad, method });
    sock.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  return {
    pid: child.pid,
    send,
    async close() {
      try { await Promise.race([send('Browser.close'), sleep(4000)]); } catch { /* gone */ }
      try { child.kill('SIGKILL'); } catch { /* gone */ }
      await sleep(200);
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
    /** a page: `screen` of SCREENS; `clock`: put the frame clock in; `first`: code before the clock's, `before`: after it; `slow`: CPU slowed this many times */
    async page({ screen = 'phone', clock = true, slow = 1, before = '', first = '' } = {}) {
      const F = SCREENS[screen];
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId);
      const lines = [], hear = [];
      on.set(sessionId, hear);
      hear.push((m) => {
        if (m.method === 'Runtime.consoleAPICalled' && /^(error|warning|assert)$/.test(m.params.type)) lines.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ')}`.slice(0, 500));
        if (m.method === 'Runtime.exceptionThrown') lines.push('thrown: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 700));
        if (m.method === 'Log.entryAdded' && /error|warning/.test(m.params.entry.level)) lines.push(`${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url ?? ''}`.slice(0, 500));
        if (m.method === 'Inspector.targetCrashed') lines.push('PAGE CRASHED');
      });
      for (const d of ['Page', 'Runtime', 'Log', 'Inspector']) await s(d + '.enable');
      await s('Emulation.setFocusEmulationEnabled', { enabled: true });
      await s('Emulation.setDeviceMetricsOverride', { width: F.w, height: F.h, deviceScaleFactor: F.dpr, mobile: F.touch });
      if (F.touch) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      if (first) await s('Page.addScriptToEvaluateOnNewDocument', { source: first });
      if (clock) await s('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
      if (before) await s('Page.addScriptToEvaluateOnNewDocument', { source: before });
      const P = {
        ...F, screen, lines, send: s, targetId,
        hear: (f) => (hear.push(f), () => hear.splice(hear.indexOf(f), 1)),
        async eval(x, ms = 600000) {
          let t;
          try {
            const r = await Promise.race([
              s('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }),
              new Promise((_, bad) => { t = setTimeout(() => bad(new Error('eval timed out: ' + x.slice(0, 80))), ms); }),
            ]);
            if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
            return r.result.value;
          } finally { clearTimeout(t); }
        },
        slow: (k) => s('Emulation.setCPUThrottlingRate', { rate: k }),
        nav: (q = '') => s('Page.navigate', { url: BASE + (q ? '?' + q : '') }),
        /** until the game draws; then, with the clock in, hold it */
        async ready({ hold = clock, frames = 3 } = {}) {
          const t0 = Date.now();
          for (;;) {
            try { if (await P.eval(`!!(window.__bc && __bc.game && __bc.game.frames > ${frames})`, 30000)) break; } catch { /* navigating */ }
            if (Date.now() - t0 > 400000) throw new Error('the game did not start: ' + lines.slice(-6).join(' | '));
            await sleep(300);
          }
          if (hold) await P.eval('__jc.hold(), 1');
        },
        async open(q, o) { await P.nav(q); await P.ready(o); },
        /** presses what `find` (page code giving an element) finds, once it can be seen and pressed: a real finger or mouse, in the middle of it; never by script */
        async press(find, what, ms = 60000) {
          for (const t0 = Date.now(); ; await sleep(50)) {
            let at = null;
            try { at = await P.eval(`(() => { const b = ${find}, r = b?.getBoundingClientRect(); if (!r?.width || b.disabled || !b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null; const x = r.x + r.width / 2, y = r.y + r.height / 2; return b.contains(document.elementFromPoint(x, y)) ? [x, y] : null; })()`, 30000); } catch { /* navigating */ }
            if (at) {
              const [x, y] = at;
              if (F.touch) { await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
              else for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
              return at;
            }
            if (Date.now() - t0 > ms) throw new Error(`nothing to press: ${what}. ` + lines.slice(-3).join(' | '));
          }
        },
        /**
         * The one way in from the bare address: the title, New game, who it is, and then the
         * game. The title may be a page without the game (it is since the light title came) or
         * the game itself: both have the same two choices. `hold`: stand still from the game's
         * first frame. `at(name)` hears 'title', 'who' and 'game' as each is there. `sit`: no
         * choice before so many seconds from the opening.
         */
        async front({ drifter = 0, hold = clock, at = () => {}, sit = 0, ms = 400000 } = {}) {
          const opened = Date.now();
          await P.nav('');
          await P.press(`document.querySelector('[data-front="new"]')`, 'New game', ms);
          await at('title');
          // (over an old save it asks twice)
          await sleep(250);
          // (the warning has to have stood 0.4 s before a touch counts: it is read first, as a person would)
          if (await P.eval(`document.querySelector('[data-front="new"]')?.matches('.danger, .ts-confirm') ?? false`)) { await sleep(1000); await P.press(`document.querySelector('[data-front="new"]')`, 'New game, again', ms); }
          if (hold) await s('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__jcAuto = true;' });
          // (a title with the game behind it loads the page afresh on the choice; the light title brings the game into its own page)
          const afresh = await P.eval('window.__title = true, !!window.__bc?.game');
          if (hold && !afresh) await P.eval('window.__jcAuto = true, 1');
          await sleep(Math.max(0, sit * 1000 - (Date.now() - opened))); // (whoever reads the title first)
          await P.press(`document.querySelector('[data-drifter="${drifter}"]')`, 'the drifter', ms);
          await at('who');
          for (const t0 = Date.now(); ; await sleep(20)) {
            try { if (await P.eval(`${afresh ? '!window.__title && ' : ''}!!(window.__bc?.game?.frames > 0)${hold ? ' && __jc.held' : ''}`, 30000)) break; } catch { /* navigating */ }
            if (Date.now() - t0 > ms) throw new Error('the game did not start: ' + lines.slice(-6).join(' | '));
          }
          await at('game');
        },
        step: (n, draw = 1) => P.eval(`__jc.step(${Math.round(n)}, { draw: ${draw} })`),
        /** a JPEG, `px` picture pixels to a CSS pixel */
        async shot(file, { px = F.touch ? 1.5 : 1, quality = 80 } = {}) {
          mkdirSync(dirname(file), { recursive: true });
          const r = await s('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: F.w, height: F.h, scale: px / F.dpr }, captureBeyondViewport: false });
          writeFileSync(file, Buffer.from(r.data, 'base64'));
          return file;
        },
        async close() { try { await send('Target.closeTarget', { targetId }); } catch { /* gone */ } on.delete(sessionId); },
      };
      if (slow !== 1) await P.slow(slow);
      return P;
    },
  };
}
