#!/usr/bin/env node
// Motion strips: a named action played through the game's own input and laid
// out as one labelled row of consecutive frames, because motion cannot be
// judged from one still. The list of actions is tools/look/strips.js.
//
//   node tools/look/strip.mjs list
//   node tools/look/strip.mjs [--url http://127.0.0.1:5206] [--out .shots/strips]
//        [--cell 300x340] [--cols 6] [--frames] <name>... | all | <prefix>-
//
//   <name>     a strip's name ("walk", "slash-1"), "all", or a prefix ending
//              in "-" ("revolver-")
//   --out      where the sheets go (default .shots/strips); a round's keepers
//              go to docs/look/motion/r<N>/ the same way
//   --cell     one frame's size on the sheet, CSS pixels
//   --cols     frames per row
//   --frames   keep each strip's full-size frames beside its sheet, in <name>/
//   --at x,z[,yaw]  put the mark somewhere else, and turn the line of travel
//              (the default is ST.X, ST.Z and ST.H in strips.js)
//   --tag s    appended to the sheet's file name, for a before beside an after
//   --pre js   run in the page once the strip is set up (A the adapter, g the
//              game), e.g. "g.player.anim.constructor.planted = false" for the
//              legs as they were before the feet were planted
//
// It is the media kit with a different lens (tools/media/README.md): the
// same fixed 60 Hz clock (init.js), the same runner and adapter verbs, a
// fresh page and a fresh save for every strip. Each strip is set up, its
// act() is started, and the page is stepped `step` simulation frames between
// screenshots, so two runs of one strip show the same frames. The HUD is off.
// Each cell is labelled with its frame number counted from the first cell;
// the sheet's last line of the log gives how far the body travelled and how
// fast its planted feet slid over the ground (ST.tick in strips.js).
// Browser: the agent-browser session MEDIA_SESSION (default brasscap-motion),
// closed at the end unless MEDIA_KEEP is set. Needs ImageMagick (magick).
import { readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync, existsSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { browserUrl, connect } from '../media/cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const KIT = join(ROOT, 'tools/media');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const URL0 = opt('url', process.env.LOOK_BASE || 'http://127.0.0.1:5206').replace(/\/$/, '');
const OUT = resolve(opt('out', join(ROOT, '.shots/strips')));
const CELL = opt('cell', '300x340').split('x').map(Number);
const COLS = Number(opt('cols', 6));
const KEEP = flag('frames');
const AT = opt('at', '').split(',').map(Number).filter((n) => Number.isFinite(n));
const TAG = opt('tag', '');
const PRE = opt('pre', '');
const SESSION = process.env.MEDIA_SESSION || 'brasscap-motion';
const FONT = process.env.STRIP_FONT || '/System/Library/Fonts/Supplemental/Arial.ttf';

const kit = (f) => readFileSync(join(KIT, f), 'utf8');
const here = (f) => readFileSync(join(HERE, f), 'utf8');
const load = (code, name) => new Function('window', code + '\n;return ' + name + ';')({});
const ADAPTER = load(kit('adapter.js'), 'window.MEDIA_ADAPTER');
const STRIPS = load(kit('shots.js') + '\n' + kit('clips.js') + '\n' + here('strips.js'), 'LOOK_STRIPS');

if (args[0] === 'list' || !args.length) {
  for (const s of STRIPS) console.log(s.name.padEnd(18), String(s.n).padStart(2) + ' x ' + String(s.step).padEnd(3), s.title);
  process.exit(0);
}
const pick = STRIPS.filter((s) => args.some((a) => a === 'all' || a === s.name || (a.endsWith('-') && s.name.startsWith(a))));
if (!pick.length) { console.error('no strip matches', args.join(' ')); process.exit(1); }

const wrap = (code, after = '') => '(() => {' + code + '\n' + after + '})();';
const INJECT = [
  wrap(kit('runner.js')),
  kit('adapter.js'),
  // one scope, as in the kit's shoot.mjs: strips.js uses the helpers of shots.js
  wrap(kit('shots.js') + '\n' + kit('clips.js') + '\n' + here('strips.js'),
    'MEDIA.shots = MEDIA_SHOTS; MEDIA.clips = MEDIA_CLIPS.concat(LOOK_STRIPS); window.ST = ST;'),
].join('\n');
const INIT = 'window.__MEDIA_OPTS = ' + JSON.stringify(ADAPTER.init || {}) + ';\n' + kit('init.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the frame is shot at three times the cell (a viewport half as large again, two device pixels each), so --frames keeps detail
const [CW, CH] = CELL;
const VW = Math.round(CW * 1.5), VH = Math.round(CH * 1.5);

let P = null;
async function attach() {
  if (P) P.close();
  P = await connect(browserUrl(SESSION));
  await P.initScript(INIT);
}
await attach();
mkdirSync(OUT, { recursive: true });
let failed = 0;

async function stage(item) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    // first-person strips are shot wide, as a phone held sideways shows them
    if (item.fp) await P.viewport(Math.round(CH * 1.5 * 1.6), VH, 2); else await P.viewport(VW, VH, 2);
    await P.open(URL0 + '/?media&new&opening=none');
    await P.eval(INJECT);
    if (AT.length >= 2) await P.eval(`ST.X = ${AT[0]}; ST.Z = ${AT[1]};${AT.length > 2 ? ` ST.H = ${AT[2]};` : ''}`);
    await P.eval(`MEDIA.start(${JSON.stringify(item.id)}, 'l')`);
    let st = '';
    for (let i = 0; i < 1200; i++) {
      st = await P.eval('MEDIA.status').catch(() => 'noload');
      if (st === 'done' || st === 'error') break;
      await sleep(200);
    }
    if (st === 'done') return true;
    console.error(`  ${item.name}: attempt ${attempt} ended '${st}' ${await P.eval('MEDIA.error').catch(() => '')}`);
    await sleep(3000);
  }
  return false;
}

async function one(item) {
  const t0 = Date.now();
  if (!(await stage(item))) { console.error('FAILED', item.name); failed++; return; }
  const tmp = mkdtempSync(join(tmpdir(), 'strip-'));
  const w = item.fp ? Math.round(CH * 1.5 * 1.6) : VW;
  if (PRE) await P.eval(`(() => { const A = MEDIA.A, g = A.g; ${PRE} })()`);
  await P.eval('MEDIA.act()');
  if (item.lead) await P.eval(`MEDIA.step(${item.lead})`);
  if (item.from) {
    let ok = false;
    for (let i = 0; i < 900 && !ok; i++) {
      ok = await P.eval('!!MEDIA.cur.from(MEDIA.A)');
      if (!ok) await P.eval('MEDIA.step(1)');
    }
    if (!ok) console.error(`  ${item.name}: its start never came; shooting from where it stands`);
  }
  const cells = [];
  for (let f = 0; f < item.n; f++) {
    if (f > 0) await P.eval(`MEDIA.step(${item.step})`);
    const tag = item.tag ? await P.eval('String(MEDIA.cur.tag(MEDIA.A))').catch(() => '') : '';
    const raw = join(tmp, String(f).padStart(2, '0') + '.jpg');
    writeFileSync(raw, await P.shot(w, VH, 1, 92));
    const lab = join(tmp, 'l' + String(f).padStart(2, '0') + '.png');
    const cw = item.fp ? Math.round(CH * 1.6) : CW;
    execFileSync('magick', [raw, '-resize', `${cw}x${CH}!`, '-font', FONT, '-gravity', 'NorthWest', '-fill', 'white', '-undercolor', '#000a', '-pointsize', '15',
      '-annotate', '+4+4', ` +${f * item.step}${tag ? '  ' + tag : ''} `, lab]);
    cells.push(lab);
  }
  const notes = await P.eval("MEDIA.notes.join('; ')").catch(() => '');
  const report = await P.eval('ST.report()').catch(() => '');
  const cols = item.fp ? Math.min(COLS, 4) : COLS;
  const sheet = join(OUT, item.name + TAG + '.jpg');
  const body = join(tmp, 'body.png');
  execFileSync('magick', ['montage', ...cells, '-tile', cols + 'x', '-geometry', '+2+2', '-background', '#111', body]);
  const head = `${item.name}: ${item.title}. ${item.n} frames, ${item.step} apart at 60 Hz${report ? '. ' + report : ''}`;
  execFileSync('magick', [body, '-background', '#111', '-gravity', 'NorthWest', '-splice', '0x26', '-font', FONT, '-fill', '#eee', '-pointsize', '15',
    '-annotate', '+6+5', head, '-quality', '84', sheet]);
  if (KEEP) {
    const d = join(OUT, item.name);
    mkdirSync(d, { recursive: true });
    for (let f = 0; f < item.n; f++) writeFileSync(join(d, String(f).padStart(2, '0') + '.jpg'), readFileSync(join(tmp, String(f).padStart(2, '0') + '.jpg')));
  }
  rmSync(tmp, { recursive: true, force: true });
  const line = `${item.name}${TAG}.jpg  ${((Date.now() - t0) / 1000).toFixed(0)}s  ${report}${notes ? '  [' + notes + ']' : ''}`;
  console.log(line);
  appendFileSync(join(OUT, 'log.txt'), `${item.name}\t${item.n} x ${item.step}\t${report}${notes ? '\t[' + notes + ']' : ''}\n`);
}

for (const item of pick) {
  for (let tries = 1; ; tries++) {
    try { await one(item); break; } catch (e) {
      // the browser went away, or came back as a new page that never got the clock: attach again and retry once
      if (tries >= 2 || !/connection closed|Target closed|cannot open|No target|Session with given id not found|init\.js is missing/i.test(String(e))) { console.error('FAILED', item.name, String(e).slice(0, 300)); failed++; break; }
      console.error(`  ${item.name}: ${String(e).slice(0, 80)}; attaching again`);
      await sleep(3000); await attach();
    }
  }
}
P.close();
if (!process.env.MEDIA_KEEP) {
  try { execFileSync('agent-browser', ['close'], { env: { ...process.env, AGENT_BROWSER_SESSION: SESSION }, stdio: 'ignore' }); } catch { /* closed */ }
}
void existsSync;
process.exit(failed ? 1 : 0);
