#!/usr/bin/env node
// Ask the running game something: node tools/scenes/ask.mjs "new&opening=roof" "<js returning a value; g is the game>"
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
process.env.AGENT_BROWSER_ARGS = '--mute-audio';
const SESSION = process.env.SCENES_SESSION ?? 'bc-scenes';
const P = await connect(await browserUrlAsync(SESSION));
const lines = [];
P.on((m) => { if (m.method === 'Runtime.exceptionThrown') lines.push('thrown: ' + (m.params.exceptionDetails.exception?.description ?? '').slice(0, 700)); });
await P.send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 1, mobile: true });
await P.initScript('window.__MEDIA_OPTS = { touch: true, fresh: true };\n' + readFileSync(join(ROOT, 'tools/media/init.js'), 'utf8'));
try {
  await P.open(`${process.env.SCENES_URL ?? 'http://127.0.0.1:5308/'}?media&${process.argv[2]}&touch&tier=phone`);
  for (let i = 0; i < 300; i++) {
    let ok = false;
    try { ok = await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 8)', 20000); } catch { /* loading */ }
    if (ok) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  await P.eval('__media.fast = true; 1');
  console.log(JSON.stringify(await P.eval(`(async () => { const g = __bc.game; const T = __bc.THREE; const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000)); ${process.argv[3]} })()`, 180000), null, 1));
} catch (e) { console.error(String(e)); process.exitCode = 1; } finally { for (const l of lines) console.log(l); P.close(); await closeSession(SESSION); }
