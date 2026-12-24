// Every menu on the three screens: the title and "Who is it?", the panels, the
// map's layers and the nine shops, each as a picture, and counted by the page:
//   out    words or buttons that reach past the edge of the screen
//   cut    words shortened by their own box (an ellipsis or hidden text)
//   small  buttons under 44 CSS px either way (touch screens only)
//   clash  two buttons that share more than a fifth of the smaller one
//
//   node docs/v3/checks/menus.mjs [title] [panels] [shops] [--screen=phone|phoneWide|desktop] [--save=file.json]
//
// The server has to be up (lib/serve.mjs). Pictures go to .shots/checks/menus/.
// The shops are opened by the panels' own openShop, not by walking up to them;
// the game plays on a held clock, so nothing here is a time.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { known, launch, load, sleep } from './lib/chrome.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../../../..');
const OUT = join(ROOT, '.shots/checks/menus');
const args = process.argv.slice(2);
const opt = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const want = args.filter((a) => !a.startsWith('--'));
known(want, ['title', 'panels', 'shops']);
const on = (n) => !want.length || want.includes(n);
const screens = opt('screen') ? [opt('screen')] : ['phone', 'phoneWide', 'desktop'];
const SHOPS = [['shop_gunsmith', 'fitch'], ['shop_general', 'odalys'], ['shop_saloon', 'mags'], ['shop_stable', 'tobias'], ['shop_jubal', 'jubal'], ['shop_rosa', 'rosa'], ['shop_halt', 'sato'], ['shop_candlewick', 'agnes'], ['shop_doc', 'doc']];

let before = '';
if (opt('save')) {
  const save = JSON.stringify(readFileSync(resolve(opt('save')), 'utf8'));
  before = `if (!sessionStorage.getItem('jput')) { sessionStorage.setItem('jput', '1'); localStorage.setItem('brasscap.save.v2', ${save}); }`;
}

// in the page: what a reader could not read or a thumb could not press
const COUNT = `(() => {
  const W = innerWidth, H = innerHeight, touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const seen = (e) => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
  const name = (e) => (e.getAttribute('aria-label') || e.innerText || e.dataset.act || e.className || e.tagName).toString().trim().replace(/\\s+/g, ' ').slice(0, 34);
  // (what a scrolling box has scrolled away is not a fault)
  const shown = (e) => {
    let r = e.getBoundingClientRect(), a = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (!/auto|scroll/.test(s.overflowY + s.overflowX)) continue;
      const q = p.getBoundingClientRect();
      a = { l: Math.max(a.l, q.left), t: Math.max(a.t, q.top), r: Math.min(a.r, q.right), b: Math.min(a.b, q.bottom) };
    }
    return a.r - a.l > 2 && a.b - a.t > 2 ? { ...a, whole: r } : null;
  };
  const out = new Set(), cut = new Set(), small = new Set(), clash = new Set();
  const words = [...document.querySelectorAll('body *')].filter((e) => e.childElementCount === 0 && e.textContent.trim() && !/SCRIPT|STYLE|TITLE/.test(e.tagName) && seen(e));
  const btns = [...document.querySelectorAll('button, [data-act], [data-front], [data-drifter], [role="button"]')].filter(seen);
  for (const e of new Set([...words, ...btns])) {
    const a = shown(e);
    if (!a) continue;
    if (a.l < -1 || a.t < -1 || a.r > W + 1 || a.b > H + 1) out.add(name(e));
  }
  for (const e of words) {
    const s = getComputedStyle(e);
    if (shown(e) && s.overflow !== 'visible' && (e.scrollWidth > e.clientWidth + 1 || (e.scrollHeight > e.clientHeight + 3 && !/auto|scroll/.test(s.overflowY)))) cut.add(name(e));
  }
  const live = btns.map((e) => ({ e, a: shown(e) })).filter((b) => b.a && !b.e.disabled);
  if (touch) for (const { e } of live) { const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) small.add(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const { e: p, a } = live[i], { e: q, a: b } = live[j];
    if (p.contains(q) || q.contains(p)) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w <= 1 || h <= 1) continue;
    const least = Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t));
    // (the one on top has the tap: only two that can both be hit there clash)
    if ((w * h) / least > 0.2 && document.elementsFromPoint(Math.max(a.l, b.l) + w / 2, Math.max(a.t, b.t) + h / 2).some((x) => p.contains(x) || q.contains(x))) clash.add(name(p) + ' / ' + name(q));
  }
  return { out: [...out], cut: [...cut], small: [...small], clash: [...clash] };
})()`;

const rows = [];
const B = await launch();
try {
  for (const screen of screens) {
    const dir = join(OUT, screen);
    mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(dir)) if (want.length === 0) rmSync(join(dir, f));
    const take = async (P, name) => {
      await P.shot(join(dir, name + '.jpg'), { px: 1, quality: 84 });
      rows.push({ screen, name, ...(await P.eval(COUNT)) });
      const r = rows.at(-1);
      console.log(`${screen} ${name}: out ${r.out.length}, cut ${r.cut.length}, small ${r.small.length}, clash ${r.clash.length}`);
    };
    if (on('title')) {
      const P = await B.page({ screen, clock: false });
      await P.nav('');
      for (const t0 = Date.now(); Date.now() - t0 < 120000; await sleep(200)) if (await P.eval(`!!document.querySelector('[data-front="new"]')?.checkVisibility()`)) break;
      await sleep(6000);
      await take(P, '0-title');
      await P.press(`document.querySelector('[data-front="new"]')`, 'New game');
      await sleep(2500);
      await take(P, '1-who');
      if (P.lines.length) console.log('  console: ' + P.lines.slice(0, 4).join(' | '));
      await P.close();
    }
    if (on('panels') || on('shops')) {
      const P = await B.page({ screen, before });
      await P.open(before ? 'opening=none' : 'play&opening=none&lvl=8&gear&horse');
      await P.eval('__jc.step(120, { draw: 2 })');
      /** (a menu that did not open has nothing cut or clashing in it) */
      const up = async (mode) => { const m = await P.eval('__bc.game.rpg.panels.current'); if (m !== mode) throw new Error(`${screen}: asked for ${mode}, and what is open is ${m ?? 'nothing'}`); };
      const step = (n = 60) => P.eval(`__jc.step(${n}, { draw: 8 })`);
      if (on('panels')) {
        await take(P, '2-rest');
        for (const n of ['bags', 'character', 'quests', 'map', 'pause']) {
          await P.eval(`__bc.input.inject.tap('${n}'), 1`);
          await step();
          await up(n);
          await take(P, '3-' + n);
          if (n === 'map') for (const l of await P.eval(`[...document.querySelectorAll('[data-act="layer"]')].map((b) => b.dataset.arg)`)) {
            await P.eval(`document.querySelector('[data-act="layer"][data-arg="${l}"]').click(), 1`);
            await step(30);
            await take(P, '3-map-' + l);
          }
          if (n === 'bags') {
            await P.eval(`document.querySelector('[data-act="pick"]')?.click(), 1`);
            await step(30);
            await take(P, '3-bags-picked');
          }
          await P.eval(`document.querySelector('[data-act="close"]')?.click(), 1`);
          await step(30);
          if (await P.eval('__bc.game.rpg.panels.isOpen')) { await P.eval(`__bc.input.inject.tap('${n}'), 1`); await step(30); }
        }
      }
      if (on('shops')) for (const [shop, npc] of SHOPS) {
        await P.eval(`__bc.game.rpg.panels.openShop('${shop}', '${npc}'), 1`);
        await step(40);
        await up('shop');
        await take(P, '4-' + shop);
        await P.eval(`document.querySelector('[data-act="stock"]')?.click(), 1`);
        await step(30);
        await take(P, '4-' + shop + '-picked');
        await P.eval(`document.querySelector('[data-act="close"]')?.click(), 1`);
        await step(30);
      }
      if (P.lines.length) console.log('  console: ' + P.lines.slice(0, 4).join(' | '));
      await P.close();
    }
    const files = readdirSync(dir).filter((f) => /^\d/.test(f)).sort().map((f) => join(dir, f));
    if (files.length) execFileSync('magick', ['montage', ...files, '-tile', screen === 'phone' ? '9x' : '4x', '-resize', screen === 'phone' ? '270x' : '620x', '-geometry', '+4+4', '-background', '#222', '-quality', '84', join(OUT, screen + '.jpg')]);
  }
} finally {
  await B.close();
}
writeFileSync(join(OUT, 'menus.json'), JSON.stringify({ at: new Date().toISOString(), load: load(), rows }, null, 1));
const sum = (k) => rows.reduce((n, r) => n + r[k].length, 0);
console.log(`\n${rows.length} pictures: out ${sum('out')}, cut ${sum('cut')}, small ${sum('small')}, clash ${sum('clash')}. Every one is a place to look, not yet a fault.`);
for (const r of rows) for (const k of ['out', 'cut', 'clash', 'small']) if (r[k].length) console.log(`${r.screen} ${r.name} ${k}: ${r[k].slice(0, 6).join('; ')}${r[k].length > 6 ? ` and ${r[k].length - 6} more` : ''}`);
