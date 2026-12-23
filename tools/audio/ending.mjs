// The ending in the running game: what music does it ask for, and when?
//   node tools/audio/ending.mjs [desktop|phone]
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
// The first twelve quests are marked done and the thirteenth is set at its last step: the fight before it is not played.
// From there on it is the game's own doing: the count at the Halt, the way home, and the hand-in.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const tap = readFileSync(`${root}tools/audio/record.js`, 'utf8');
// (a save the bot left in quest 5: a new game would still be in the opening, which has the theme itself)
const save = readFileSync(`${root}.shots/audio/saves/player.mq05.4.json`, 'utf8');
const put = `try { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem('brasscap.save.v2', ${JSON.stringify(save)}); } } catch {}`;
const p = await open({ screen: process.argv[2] ?? 'desktop', query: '', session: 'bc-sound', init: `${put}\nif (location.pathname === '/') ${tap}` });
const music = [];
const seen = [];
const T0 = Date.now();
const look = async () => {
  for (const e of JSON.parse(await p.eval('__rec.take()'))) if (e[1] === 'music') music.push(e);
  const s = await p.eval(`(() => { const g = __bc.game, q = g.state.save.quests.mq13; return JSON.stringify([q && q.state, q && q.objective, g.story.director.scene ? g.story.director.scene.id : null, !!g.train.riding]); })()`);
  if (s !== seen.at(-1)?.[1]) seen.push([((Date.now() - T0) / 1000).toFixed(1), s]);
  return JSON.parse(s);
};
try {
  await p.eval('window.dispatchEvent(new PointerEvent("pointerdown")); 1');
  await p.eval('[...document.querySelectorAll("button")].find((b) => /continue/i.test(b.textContent))?.click(); 1');
  await sleep(4000);
  await look();
  await p.eval(`(() => {
    const g = __bc.game, Q = g.rpg.quests, st = g.state, xp = st.gainXp;
    st.gainXp = () => 0;
    for (let i = 1; i <= 12; i++) {
      const d = Q.def('mq' + String(i).padStart(2, '0'));
      if (Q.stateOf(d.id) === 'done') continue;
      if (Q.stateOf(d.id) !== 'active') Q.start(d);
      Q.complete(d, undefined, true);
    }
    const last = Q.def('mq13');
    if (Q.stateOf('mq13') !== 'active') Q.start(last);
    st.gainXp = xp;
    for (let i = 0; i < 9 && st.save.quests.mq13.objective < 5; i++) Q.advance('mq13');
    return 1;
  })()`);
  // the names are called; the one tap the scene asks for is given when it asks
  for (let i = 0; i < 90; i++) {
    const [state] = await look();
    if (state === 'ready') break;
    await p.eval(`(() => { const d = __bc.game.story.director; if (d.scene && d.scene.id === 'count' && !d.tapped && d.t >= d.scene.tap.t) d.tap(); return 1; })()`);
    await sleep(1500);
  }
  for (let i = 0; i < 8; i++) { await look(); await sleep(1000); }
  // the sheriff's thanks
  await p.eval(`(() => { const Q = __bc.game.rpg.quests; if (Q.stateOf('mq13') === 'ready') Q.complete(Q.def('mq13'), undefined, true); return 1; })()`);
  for (let i = 0; i < 6; i++) { await look(); await sleep(1000); }
} finally {
  console.log('quest 13, step, scene, on the train:');
  for (const [t, s] of seen) console.log(`  ${t} s  ${s}`);
  console.log('music asked for:');
  for (const [t, , name, push] of music) console.log(`  ${t} s  ${name} ${push}`);
  console.log(`console: ${[...new Set(p.lines)].slice(0, 5).join(' | ') || 'nothing'}`);
  await p.close();
}
process.exit(0);
