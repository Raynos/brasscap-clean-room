// The judge's seat: one page of the game kept open between commands, standing
// still while the judge thinks. `node seat.mjs start [phone|desktop] [query]`
// (leave it running), then `node seat.mjs do '<javascript>'`, where H is the
// player's hands (lib/player.mjs), P the page, shot(name) saves a picture in
// .shots/seat/ and film(name, secs, n) a strip of n pictures. `stop` ends it.
import { createServer, connect } from 'node:net';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, load } from './lib/chrome.mjs';
import { hands } from './lib/player.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../../../..');
const DIR = join(ROOT, '.shots/seat');
const [cmd, ...rest] = process.argv.slice(2);
const SOCK = join(ROOT, `.shots/seat${process.env.SEAT ?? ''}.sock`);
mkdirSync(DIR, { recursive: true });

if (cmd !== 'start') {
  const c = connect(SOCK);
  c.on('error', (e) => { console.log('no seat: ' + e.message); process.exit(1); });
  c.write(JSON.stringify({ cmd, js: rest[0] === '-' ? readFileSync(0, 'utf8') : rest.join(' ') }) + '\n\0');
  c.on('data', (d) => process.stdout.write(d));
  c.on('close', () => process.exit(0));
} else {
  const [screen = 'desktop', query = ''] = rest;
  const B = await launch();
  const P = await B.page({ screen, before: process.env.SEAT_BEFORE ?? '' });
  let H = hands(P);
  const shot = (n, o) => P.shot(join(DIR, n + '.jpg'), o);
  const film = async (n, secs, k = 6, o = {}) => {
    const files = [];
    for (let i = 0; i < k; i++) { await H.run(secs / k); files.push(await shot(`_${n}-${i}`, { px: o.px ?? (P.touch ? 0.75 : 0.45) })); }
    execFileSync('magick', ['montage', ...files, '-tile', `${o.cols ?? (P.touch ? Math.min(6, k) : 3)}x`, '-geometry', '+3+3', '-background', '#222', '-quality', '82', join(DIR, n + '.jpg')]);
    for (const f of files) rmSync(f);
    return join(DIR, n + '.jpg');
  };
  // (`start phone new`: the way a stranger comes in, held from the game's first frame)
  if (query === 'new') await P.front({ drifter: +(process.env.DRIFTER ?? 0), at: (n) => n === 'game' && shot('front-game') });
  else if (query) await P.open(query);
  else await P.nav('');
  if (existsSync(SOCK)) rmSync(SOCK);
  const AF = Object.getPrototypeOf(async () => {}).constructor;
  let busy = Promise.resolve();
  createServer((c) => {
    let s = '';
    c.on('error', () => {});
    c.on('data', (d) => {
      s += d;
      if (!s.endsWith('\0')) return;
      const { cmd, js } = JSON.parse(s.slice(0, -1));
      busy = busy.then(async () => {
        if (cmd === 'stop') { c.end('stopped\n'); await B.close(); rmSync(SOCK, { force: true }); process.exit(0); }
        const say = (...a) => c.write(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ') + '\n');
        const n = P.lines.length;
        try {
          H = (await import('./lib/player.mjs?' + Date.now())).hands(P, { st: H.st }); // (as it stands on disk now)
          const r = await new AF('P', 'H', 'shot', 'film', 'say', 'B', js)(P, H, shot, film, say, B);
          if (r !== undefined) say(r);
        } catch (e) { say('ERROR ' + (e.stack ?? e)); }
        for (const l of P.lines.slice(n)) say('console> ' + l);
        c.end(`[t ${H.st.secs.toFixed(1)} s, load ${load()}]\n`);
      });
    });
  }).listen(SOCK, () => console.log(`seat: ${screen} ?${query}, browser pid ${B.pid}`));
}
