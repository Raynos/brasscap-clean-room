// What a phone player sees from the choice of drifter on, at 4x and with no line limit:
// a small picture about four times a second, how bright its middle is, and from that when
// the screen goes black and when it is lit again. A picture is only as sharp in time as
// the gap to the one before it.   node docs/v3/checks/first-lit.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch, load, sleep } from './lib/chrome.mjs';

const D = join(HERE, '../../../..', '.shots/checks/first-lit');
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
const before = load(), B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
try {
  const P = await B.page({ screen: 'phone', clock: false, slow: 4 });
  let t0 = 0, game = 0, stop = false;
  const shots = [];
  const eye = (async () => {
    while (!stop) {
      if (!t0) { await sleep(20); continue; }
      const t = Date.now() - t0, f = join(D, String(shots.length).padStart(3, '0') + '.jpg');
      await P.shot(f, { px: 0.5, quality: 70 }); shots.push([f, t]); await sleep(120);
    }
  })();
  await P.front({ hold: false, at: (n) => { if (n === 'who') t0 = Date.now(); if (n === 'game') game = Date.now() - t0; } });
  await sleep(9000); stop = true; await eye;
  const mean = (f) => +execFileSync('magick', [f, '-gravity', 'center', '-crop', '100%x60%+0+0', '-colorspace', 'Gray', '-format', '%[fx:mean]', 'info:']).toString();
  const rows = shots.map(([f, t]) => ({ t, light: +mean(f).toFixed(3) }));
  const dark = rows.findIndex((r) => r.light < 0.05), dim = rows.findIndex((r, i) => dark >= 0 && i > dark && r.light >= 0.05), end = rows.at(-1).light;
  const lit = rows.findIndex((r, i) => dim >= 0 && i >= dim && r.light > end * 0.8);
  const r = { load: [before, load()], playableMs: game, blackFrom: rows[dark]?.t ?? null, dimFrom: rows[dim]?.t ?? null, litFrom: rows[lit]?.t ?? null };
  writeFileSync(join(D, 'rows.json'), JSON.stringify({ ...r, rows }, null, 1));
  if (r.litFrom === null || !game) throw new Error('it was never seen to go dark and come up again: ' + JSON.stringify(r));
  console.log(JSON.stringify(r));
} finally { await B.close(); }
