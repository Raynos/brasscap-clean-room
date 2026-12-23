// The voices of a talk in the running game, under the browser's own sound rule.
//   node tools/audio/talks.mjs mq01:2:larkin mq02::larkin        (quest : objective it is on, or nothing, or done : who)
// The talk is opened, every recorded line is heard out but the second, which is walked away from halfway; then it is closed. RED
// unless each recorded line begins when it is shown, only one is heard at a time, and closing hushes.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const V = JSON.parse(readFileSync(`${root}src/story/voiced.json`, 'utf8'));
const stands = readFileSync(`${root}tools/scenes/stands.js`, 'utf8');
let red = 0;
const bad = (what) => { red++; console.log(`   RED ${what}`); };
const p = await open({ sound: true, screen: process.env.REC_SCREEN ?? 'desktop', query: `new&opening=none&drifter=${process.env.DRIFTER ?? '0'}`, session: 'bc-sound', init: 'performance.setResourceTimingBufferSize(9000);' });
try {
  await p.eval(`(async () => {
    const { audio, audioStats } = await import('/src/audio/index.ts');
    window.__v = { rows: [], said: [] };
    const was = audio.speak;
    audio.speak = function (u, v) { __v.said.push([performance.now(), u ? u.split('/').pop().replace('.mp3', '') : null]); return was.call(audio, u, v); };
    const look = () => { const s = audioStats(); __v.rows.push([performance.now(), s.speaking, s.under]); requestAnimationFrame(look); };
    look();
    window.__quest = (() => {${stands}\nreturn quest; })();
    window.__stats = audioStats;
    return 1; })()`);
  await sleep(4000);
  for (const arg of process.argv.slice(2)) {
    const [q, step, who] = arg.split(':');
    console.log(`-- ${who}, ${q}${step ? ` on objective ${step}` : ' not taken yet'}`);
    const up = await p.eval(`(async () => {
      const g = __bc.game;
      __quest(g, '${q}', ${step === 'done' ? `g.rpg.quests.def('${q}').objectives.length - 1` : step || 0});
      if ('${step}' === 'done') g.state.save.quests['${q}'].state = 'ready';
      // (nobody offers work that is over the drifter's head)
      g.state.save.level = g.rpg.quests.def('${q}').level;
      if (!'${step}') delete g.state.save.quests['${q}'];
      g.rpg.quests.refresh?.();
      const a = g.rpg.npcs.list.find((n) => n.def.id === '${who}');
      // (from 40 m off at a sprint, and spoken to on the spot: her first words are fetched on the way)
      await new Promise((ok) => { const t0 = performance.now(); const run = () => { const d = Math.max(1.6, 40 - 0.0075 * (performance.now() - t0)); g.player.pos.set(a.pos.x + d, a.pos.y, a.pos.z); d > 1.6 ? requestAnimationFrame(run) : ok(); }; run(); });
      __v.said.length = 0;
      g.rpg.talkTo(a);
      return !!g.rpg.panels.talk; })()`);
    if (!up) { bad('the talk did not open'); continue; }
    let heard = 0;
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      const st = JSON.parse(await p.eval(`(() => { const t = __bc.game.rpg.panels.talk; const s = t?.steps[t.i]; return JSON.stringify(t ? { k: s?.k, id: s?.id ?? '', text: s?.text ?? '', last: t.i >= t.steps.length - 1 } : null); })()`));
      if (!st) break;
      const at = await p.eval('__v.said.at(-1)?.[0] ?? 0');
      const f = await p.eval('__v.said.at(-1)?.[1] ?? null');
      if (st.k !== 'line') { console.log(`   (${st.k}: the talk stops here for the player's answer)`); break; }
      if (!f) console.log(`   ${st.id || '--'}  ${st.id ? 'no recording of these words yet' : 'not a numbered line'}: ${st.text.slice(0, 50)}`);
      else {
        const half = heard++ === 1;
        for (let k = 0; k < 60 && !half && (await p.eval('__stats().speaking')); k++) await sleep(200);
        if (half) await sleep(V[f].secs * 250);
        const r = JSON.parse(await p.eval(`JSON.stringify(__v.rows.filter((r) => r[0] >= ${at}))`));
        const on = r.find((x) => x[1] > 0), end = r.find((x) => on && x[0] > on[0] && x[1] === 0);
        console.log(`   ${st.id}  ${f}: voice ${on ? ((on[0] - at) / 1000).toFixed(2) : '--'} s after the words, ${half ? 'left halfway' : `${end && on ? ((end[0] - on[0]) / 1000).toFixed(2) : '--'} of ${V[f].secs} s said`}, music down to ${Math.min(...r.map((x) => x[2])).toFixed(2)}`);
        if (!on || on[0] - at > 350) bad(`${st.id} does not begin with its words`);
        if (!half && end && on && end[0] - on[0] < V[f].secs * 1000 - 120) bad(`${st.id} cut short`);
      }
      await p.eval('__bc.game.rpg.panels.nextStep(); 1');
    }
    if (!heard) bad('nothing recorded was said in it');
    const shut = await p.eval('(() => { const t = performance.now(); __bc.game.rpg.panels.close(); return t; })()');
    await sleep(1500);
    const after = JSON.parse(await p.eval(`JSON.stringify(__v.rows.filter((r) => r[0] > ${shut} + 250 && r[1] > 0))`));
    if (after.length > 3) bad('a voice goes on after the talk is closed');
    else console.log('   closed: hushed');
    const two = await p.eval('(() => { let from = 0, most = 0; for (const r of __v.rows) { from = r[1] > 1 ? from || r[0] : 0; if (from) most = Math.max(most, r[0] - from); } __v.rows.length = 0; return Math.round(most); })()');
    // (the one that is left fades in 0.15 s)
    if (two > 250) bad(`two voices at once for ${two} ms`);
  }
} finally {
  await p.close();
}
console.log(red ? `RED: ${red}` : 'GREEN');
process.exit(red ? 1 : 0);
