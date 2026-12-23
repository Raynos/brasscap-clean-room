// Let the honest bot play from a new game (or a save) and write down every sound the game asked for.
//   node tools/audio/record.mjs <name> [minutes=12] [query=new] [save.json]
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309). Leaves .shots/audio/<name>.jsonl
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const [name, minutes = '12', query = 'new', save = ''] = process.argv.slice(2);
const out = `${root}.shots/audio/${name}.jsonl`;
mkdirSync(`${root}.shots/audio`, { recursive: true });
writeFileSync(out, '');
const tap = readFileSync(`${root}tools/audio/record.js`, 'utf8');
const put = save ? `try { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem("brasscap.save.v2", ${JSON.stringify(readFileSync(save, 'utf8'))}); } } catch {}` : '';
const init = `${put}\nif (location.pathname === '/') ${tap}`;
const p = await open({ screen: process.env.REC_SCREEN ?? 'desktop', query, session: 'bc-sound', init });
console.log((await p.eval('!!window.__rec')) ? 'recording' : 'NOT recording');
await p.eval('window.dispatchEvent(new PointerEvent("pointerdown")); 1');
// (a save begins on the title page)
await p.eval('[...document.querySelectorAll("button")].find((b) => /continue/i.test(b.textContent))?.click(); 1');
await sleep(1500);
if (existsSync(`${root}.shots/nav.bin`)) console.log(await p.eval(readFileSync(`${root}tools/bots/player.js`, 'utf8')));
const end = Date.now() + Number(minutes) * 60000;
let events = 0;
for (let done = false; !done && Date.now() < end; ) {
  await sleep(3000);
  try {
    for (;;) {
      const got = JSON.parse(await p.eval('__rec.take()'));
      for (const e of got) appendFileSync(out, JSON.stringify(e) + '\n');
      events += got.length;
      if (got.length < 4000) break;
    }
    const s = JSON.parse(await p.eval('window.__pl ? __pl.poll() : "{}"'));
    for (const l of s.out ?? []) console.log(l);
    done = !!s.done;
  } catch (e) {
    console.log('lost the page: ' + e.message);
    break;
  }
}
console.log(`${events} events in ${out}; console: ${p.lines.length} ${[...new Set(p.lines)].slice(0, 6).join(' | ')}`);
await p.close();
process.exit(0);
