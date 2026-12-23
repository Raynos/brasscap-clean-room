#!/usr/bin/env node
// The title with nothing else loaded: works it as a player would, checks what it answers,
// what the page fetched, and that no words run off or over each other; one sheet of pictures.
//   node tools/scenes/title.mjs [out.jpg]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = process.argv[2] ?? join(ROOT, '.shots/scenes/title.jpg');
const SESSION = process.env.SCENES_SESSION ?? 'bc-scenes';
process.env.AGENT_BROWSER_ARGS = '--mute-audio';
await closeSession(SESSION).catch(() => {});
const dog = setTimeout(async () => { console.error('too long: given up'); await closeSession(SESSION).catch(() => {}); process.exit(2); }, 150000);
const P = await connect(await browserUrlAsync(SESSION));
const work = mkdtempSync(join(tmpdir(), 'bc-title-'));
mkdirSync(dirname(out), { recursive: true });
const SCREENS = [['phone', 402, 874, 2], ['side', 874, 402, 2], ['desktop', 1280, 720, 1]];
const files = [];
let bad = 0;
const check = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}${ok ? '' : `: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`}`); };
/** Any words or buttons outside the glass, or lying over one another. */
const LAID = `(() => { const bad = []; const seen = [...document.querySelectorAll('.title-screen :is(h1 span, h1 b, h2, button, .msg, .ts-notes)')].filter((e) => e.offsetWidth && e.offsetHeight && (e.tagName === 'BUTTON' || e.textContent || e.className === 'ts-notes'));
  const box = seen.map((e) => { const r = document.createRange(); r.selectNodeContents(e); return e.tagName === 'BUTTON' ? e.getBoundingClientRect() : r.getBoundingClientRect(); });
  seen.forEach((e, i) => { const a = box[i]; const n = e.textContent.slice(0, 14) || e.className; if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) bad.push(n + ' off the glass'); if (e.scrollWidth > e.clientWidth + 2) bad.push(n + ' spills');
    // (the two lines of the name are one thing: their line boxes meet, their capitals do not)
    for (let j = i + 1; j < seen.length; j++) { const b = box[j]; if (e.parentNode.tagName === 'H1' && e.parentNode === seen[j].parentNode) continue; if (!e.contains(seen[j]) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(n + ' over ' + (seen[j].textContent.slice(0, 14) || seen[j].className)); } });
  return bad; })()`;
const press = (q) => P.eval(`document.querySelector('${q}').click(); 1`);
try {
  for (const [name, w, h, d] of SCREENS) {
    await P.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: d, mobile: name !== 'desktop' });
    const snap = async (what) => {
      await new Promise((r) => setTimeout(r, 350));
      check(`${name} ${what}: laid out`, await P.eval(LAID), []);
      const r = await P.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      const f = join(work, `${name}-${what}.jpg`);
      writeFileSync(f, Buffer.from(r.data, 'base64'));
      execFileSync('magick', [f, '-resize', 'x760', f]);
      files.push(f);
    };
    const open = async (q) => {
      await P.open(`${process.env.SCENES_URL ?? 'http://127.0.0.1:5308/'}tools/scenes/title.html?${q}${name === 'desktop' ? '' : '&touch'}`);
      for (let i = 0; i < 200; i++) { if (await P.eval("!!window.title_ && document.querySelector('.ts-still img').complete", 20000).catch(() => false)) return; await new Promise((r) => setTimeout(r, 150)); }
      throw new Error('the title never came up');
    };
    await open('save');
    await snap('continue');
    await press('[data-front=new]');
    await snap('armed');
    check(`${name}: one press loses nothing`, await P.eval('window.said'), []);
    await press('[data-front=new]');
    await snap('who');
    await press('[data-front=back]');
    await press('[data-front=continue]');
    await press('[data-front=continue]');
    check(`${name}: back, then Continue, answered once`, await P.eval('window.said'), ['who', 'title', 'gone', { what: 'continue' }]);
    await open('none');
    await snap('new');
    await press('[data-front=new]');
    await press('[data-drifter="2"]');
    await P.eval("window.title_.wait('Laying track', 0.4); window.title_.live(true); 1");
    await new Promise((r) => setTimeout(r, 1200));
    await snap('waiting');
    check(`${name}: the red blanket, once`, await P.eval('window.said'), ['who', 'gone', { what: 'new', drifter: 2 }]);
    if (name === 'phone') {
      const got = await P.eval("performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname).filter((p) => !p.startsWith('/@') && !p.includes('/vite/'))");
      check('fetched nothing of three.js, physics, the game or the story', got.filter((p) => /three|rapier|\/src\/(game|story|world|render|physics|chars)/.test(p)), []);
      console.log('      ' + got.join(' '));
    }
    await P.eval('window.title_.close(); 1');
    check(`${name}: closed, nothing left`, await P.eval("document.querySelectorAll('.title-screen').length"), 0);
  }
  execFileSync('magick', ['montage', ...files, '-tile', '5x', '-geometry', '+3+3', '-background', '#111', '-quality', '84', out]);
  console.log(out);
  console.log(bad ? `${bad} wrong` : 'all right');
  process.exitCode = bad ? 1 : 0;
} catch (e) {
  console.error(String(e.stack ?? e));
  process.exitCode = 1;
} finally {
  clearTimeout(dog);
  rmSync(work, { recursive: true, force: true });
  P.close();
  await closeSession(SESSION).catch(() => {});
}
