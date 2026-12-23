// One headless, muted browser on the running dev build, for the checks in
// this folder: a phone or a desktop screen, the game booted, its console kept.
//
//   import { open } from './page.mjs';
//   const p = await open({ screen: 'phone', query: 'new&touch' });
//   await p.eval('__bc.game.player.pos.x'); await p.save('shot.jpg'); await p.close();
//
// The server: GROUND_URL (default http://127.0.0.1:5301/). "Phone" is a
// 402 x 874 screen at 3x on this machine's own graphics chip: a simulated
// phone, never the real one. (This machine's agent-browser also holds pages to
// 30 frames a second: no speed read here means anything.)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ab, browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

export const SCREENS = {
  phone: [402, 874, 3],
  phoneWide: [874, 402, 3],
  desktop: [1440, 900, 1],
};
const URL_ = process.env.GROUND_URL ?? 'http://127.0.0.1:5301/';

export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function open({ screen = 'phone', query = '', session = 'bc-solid', slow = 1, init = '', args = '' } = {}) {
  process.env.AGENT_BROWSER_ARGS = '--mute-audio,--js-flags=--expose-gc,--enable-precise-memory-info,--autoplay-policy=no-user-gesture-required' + (args ? `,${args}` : '');
  const P = await connect(await browserUrlAsync(session));
  const [w, h, dpr] = SCREENS[screen];
  const lines = [];
  P.on((m) => {
    if (m.method === 'Runtime.consoleAPICalled' && /^(error|warning|assert)$/.test(m.params.type)) lines.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ')}`.slice(0, 400));
    if (m.method === 'Runtime.exceptionThrown') lines.push('thrown: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 600));
    if (m.method === 'Log.entryAdded' && /error|warning/.test(m.params.entry.level)) lines.push(`${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url ?? ''}`.slice(0, 400));
  });
  await P.send('Log.enable');
  const phone = screen !== 'desktop';
  await P.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: phone });
  if (phone) await P.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (init) await P.initScript(init);
  // agent-browser shuts a browser its command line has not touched for two minutes (a guard against
  // forgotten ones, and what we do here goes past it): touched once a minute, for as long as this runs
  const alive = setInterval(() => ab(session, 'get', 'cdp-url').catch(() => {}), 60000);
  alive.unref();
  const page = {
    P,
    w,
    h,
    lines,
    eval: (js, ms = 120000) => P.eval(js, ms),
    /** CPU slowed `k` times (1: as it is). */
    slow: (k) => P.send('Emulation.setCPUThrottlingRate', { rate: k }),
    async go(q = query) {
      await P.open(`${URL_}?${q}${phone ? '&touch&tier=phone' : ''}`);
      for (let i = 0; i < 300; i++) {
        try {
          if (await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 30)', 20000)) return;
        } catch { /* navigating */ }
        await sleep(400);
      }
      throw new Error('the game did not start: ' + lines.slice(-6).join(' | '));
    },
    /** Wait in the game's own real time, frames going by. */
    wait: (ms) => sleep(ms),
    async save(file, scale = 1 / dpr, quality = 82) {
      mkdirSync(dirname(file), { recursive: true });
      const r = await P.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: w, height: h, scale }, captureBeyondViewport: false });
      writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    async close() {
      clearInterval(alive);
      P.close();
      await closeSession(session);
    },
  };
  await page.go(query);
  if (slow !== 1) await page.slow(slow);
  return page;
}
