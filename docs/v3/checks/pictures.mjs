// Is any picture broken? Finishes a mission and looks at the Bugle's card, reads the paper, the wanted posters and the
// board, and says every picture that did not come and every file the page asked for and was not given.
// Worth most on a build made as the showcase has it, not at the top of the site:
//   npx vite build --base /brasscap/ --outDir tmp/site/brasscap --emptyOutDir
//   JUDGE_PORT=5481 JUDGE_DIST=tmp/site node docs/v3/checks/lib/serve.mjs &
//   JUDGE_URL=http://127.0.0.1:5481/brasscap/ node docs/v3/checks/pictures.mjs [--screen=phone]
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, HERE, launch, sleep } from './lib/chrome.mjs';
const OUT = join(HERE, '../../../../.shots/checks/pictures');
mkdirSync(OUT, { recursive: true });
const screen = process.argv.find((a) => a.startsWith('--screen='))?.split('=')[1] ?? 'desktop';
const top = new URL('/', BASE).href;
await fetch(top + '__count', { method: 'POST' });
const B = await launch();
let bad = 0;
const fail = (s) => { bad++; console.log('BROKEN', s); };
try {
  const P = await B.page({ screen });
  await P.open('play&opening=none&lvl=9&gear');
  await P.eval(readFileSync(join(HERE, 'kit.js'), 'utf8'));
  /** Every <img> to be seen that has nothing in it. */
  const look = async (name, want) => {
    const all = JSON.parse(await P.eval(`JSON.stringify([...document.querySelectorAll('${want ?? 'img'}')].filter((i) => i.checkVisibility()).map((i) => [i.src, i.complete && i.naturalWidth > 0]))`));
    await P.shot(join(OUT, `${screen}-${name}.jpg`));
    if (want && !all.length) fail(`${name}: no picture at all (${want})`);
    for (const [src, ok] of all) if (!ok) fail(`${name}: ${src}`);
    console.log(name, all.length, 'pictures', all.map(([s]) => s.split('/').pop()).join(' ').slice(0, 120));
  };
  await P.eval(`(() => { const g = __bc.game, Q = g.rpg.quests; g.state.gainXp = () => 0; for (const id of ['mq01', 'mq02', 'mq03']) { const d = Q.def(id); if (Q.stateOf(id) === 'done') continue; if (Q.stateOf(id) !== 'active') Q.start(d); Q.complete(d, undefined, true); } return 1; })()`);
  let up = false;
  for (let i = 0; i < 60 && !up; i++) { await P.eval(`__jc.step(15, { draw: 5 })`); up = await P.eval(`!!document.querySelector('.bugle-turn')`); }
  if (!up) fail('the card after a mission never came');
  await sleep(400);
  await look('card', '.bugle-turn img');
  await P.eval(`document.querySelector('.bugle-turn')?.click()`);
  // (the paper is printed when they come to town)
  await P.eval(`(() => { __k.at(221.6, __bc.game.terrain.heightAt(221.6, 70.5), 70.5, 3.14); return 1; })()`);
  await P.eval(`__jc.step(120, { draw: 5 })`);
  await P.eval(`(() => { __bc.game.rpg.panels.openPaper(); return 1; })()`);
  await sleep(600);
  await look('paper', '.bugle-page img');
  await P.eval(`(() => { __bc.game.rpg.panels.close(); return 1; })()`);
  await P.eval(`__jc.step(120, { draw: 5 })`);
  await sleep(1500);
  await look('play');
  const asked = await (await fetch(top + '__count')).json();
  for (const u of new Set(asked.filter(([, n]) => n === 404).map(([u]) => u))) if (!/__build|__dist|favicon/.test(u)) fail('not there: ' + u);
  console.log(asked.length, 'files asked for;', P.lines.slice(0, 8));
} finally { await B.close(); }
console.log(bad ? `${bad} broken` : 'every picture came');
process.exitCode = bad ? 1 : 0;
