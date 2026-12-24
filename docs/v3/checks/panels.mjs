// The first opening of each sheet of the menu, and the second: every frame over 25 ms, and over 50 beyond what the game has
// with the sheet shut. The browser writes itself a program for each new way of painting, on first sight (src/ui/ways.ts).
//   JUDGE_URL=.. node docs/v3/checks/panels.mjs [--screen=mac|phone|small] [--slow=4] [--shots=dir] [--title]
// --title: a new game from the title, as a player has it, and not `?play`.
// A key is pressed long before, so that the sound of `?play` is not taken for a sheet's.
import { launch, load, sleep } from './lib/chrome.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const screen = arg('screen', 'small'), shots = arg('shots', '');
const SPY = `(() => { const gaps = (window.__gaps = []); let t = 0; const go = (n) => { if (t) gaps.push([t, n - t]); t = n; requestAnimationFrame(go); }; requestAnimationFrame(go); })()`;
const B = await launch();
let bad = 0;
try {
  const P = await B.page({ screen, clock: false, slow: Number(arg('slow', 1)), before: SPY });
  const title = process.argv.includes('--title');
  if (title) await P.front({ sit: 4, hold: false });
  else await P.open('play&opening=none&lvl=8&gear&horse', { hold: false, frames: 1 });
  const key = (type, code) => P.send('Input.dispatchKeyEvent', { type, code, key: code === 'Escape' ? code : code.slice(3).toLowerCase(), windowsVirtualKeyCode: code === 'Escape' ? 27 : code.charCodeAt(3) });
  const tap = async (code) => { await key('rawKeyDown', code); await sleep(60); await key('keyUp', code); };
  const now = () => P.eval('performance.now()');
  await sleep(7000);
  await tap('KeyW');
  await sleep(5000);
  // (a scene has the keys: until it lets go no sheet opens)
  for (let i = 0; title && i < 240 && (await P.eval(`__bc.input.heldBy('scene')`)); i++) await sleep(250);
  if (title) console.log('painted on the title:', (await P.eval(`performance.getEntriesByName('boot:sheets').length > 0`)) ? 'all' : 'not all');
  const quiet = await now();
  await sleep(4000);
  const m = JSON.parse(await P.eval(`JSON.stringify(Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('boot:')).map((m) => [m.name.slice(5), Math.round(m.startTime)])))`));
  console.log(`${screen}, load ${load()}; ready ${m.ready}: ${m.ready - m['warm start']} after the warm start, ${m.ready - m['gpu ready']} after the first picture`);
  const frames = async (a, b) => JSON.parse(await P.eval(`JSON.stringify(__gaps.filter(([t, d]) => t + d > ${a} && t < ${b}).map((g) => g[1]))`)).map(Math.round);
  // (its usual long frame, one in twenty: a single stall of the game must not excuse a sheet)
  const own = (await frames(quiet, await now())).sort((x, y) => x - y), shut = own[Math.floor(own.length * 0.95)] ?? 17;
  console.log(`sheets shut: one frame in twenty is ${shut} or longer, the longest ${own.at(-1)}`);
  for (const time of ['first', 'second']) {
    for (const [what, code] of [['map', 'KeyM'], ['bags', 'KeyB'], ['rider', 'KeyK'], ['shop', '']]) {
      const a = await now();
      if (code) await tap(code);
      else await P.eval(`__bc.game.rpg.panels.openShop('shop_general', ''), 1`);
      await sleep(900);
      let there = '';
      if (what === 'rider') {
        for (let i = 0; i < 90 && !(await P.eval('__bc.game.hud.portrait?.ready === true')); i++) await sleep(100);
        there = `, portrait within ${Math.round((await now()) - a)}`;
      }
      const b = await now();
      if (shots && time === 'first') await P.shot(`${shots}/${what}.jpg`, { px: 3, quality: 90 });
      const c = await now();
      await tap(code || 'Escape');
      await sleep(600);
      const [open, close] = [await frames(a, b), await frames(c, await now())];
      const worst = Math.max(...open, ...close), over = worst > 50.5 && worst > shut + 50;
      if (over) bad++;
      console.log(`${over ? 'BAD' : 'ok '} ${time.padEnd(6)} ${what.padEnd(5)} longest ${worst} | opening ${open.filter((d) => d > 25).join(' ') || '-'} | shutting ${close.filter((d) => d > 25).join(' ') || '-'}${there}`);
    }
  }
  if (P.lines.length) bad++;
  console.log('console:', P.lines.length ? P.lines.slice(0, 4).join('\n') : 'nothing');
} finally { await B.close(); }
process.exitCode = bad ? 1 : 0;
