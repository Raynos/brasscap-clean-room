// A boss's words in the fight itself, with the guns going: is each heard, when it should be, over everything else?
//   node tools/audio/fight.mjs crowe [-v]
// The fight is set up as its scene leaves it (tools/scenes/stands.js); the drifter is kept alive, fires a revolver a little
// over once a second, and the boss is brought down through his phases to his end, the last of it by a real blow.
// RED unless each line named below begins within a quarter of a second of its words, and is not covered (ear.mjs, weigh).
// Nothing is drawn, so that the fight runs at its own speed on a busy Mac.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';
import { INIT, weigh } from './ear.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const stands = readFileSync(`${root}tools/scenes/stands.js`, 'utf8');
const STANDS = new Function(stands + '\n;return STANDS;')();
/** [share of his health, seconds to stay there]; what he must say; whose words they are by def id. */
const FIGHTS = {
  crowe: { boss: 'boss_crowe', step: ['mq12', 7], way: [[0.9, 5], [0.6, 12], [0.3, 14], [0, 8]], say: ['12.36', '12.34', '12.35'] },
};
let red = 0;
for (const id of process.argv.slice(2).filter((a) => a !== '-v')) {
  const F = FIGHTS[id];
  const p = await open({ sound: true, screen: process.env.REC_SCREEN ?? 'desktop', query: STANDS[id].query, session: 'bc-sound', init: INIT });
  const bad = (what) => { red++; console.log(`   RED ${id}: ${what}`); };
  let got;
  try {
    await p.eval(`(async () => {
      const { audio, audioStats } = await import('/src/audio/index.ts');
      const g = __bc.game, F = window.__f = { said: [], rows: [], asked: [], fetched: [], shots: 0 };
      const now = () => (__h.ctx ? __h.ctx.currentTime : 0);
      const speak = audio.speak; audio.speak = function (u, v) { F.said.push([now(), u ? u.split('/').pop().replace('.mp3', '') : null]); return speak.call(audio, u, v); };
      const ready = audio.readySpeech; audio.readySpeech = function (u) { F.fetched.push(...u.map((x) => [now(), x.split('/').pop().replace('.mp3', '')])); return ready.call(audio, u); };
      const play = audio.play; audio.play = function (n, o) { F.asked.push([now(), n]); return play.call(audio, n, o); };
      window.STANDS = (() => {${stands}\nreturn STANDS; })();
      await STANDS['${id}'].setup(g);
      // (the stand writes the quest into the save; in play its step begins, and the lines are fetched then)
      const { bus } = await import('/src/core/events.ts');
      bus.emit('quest:objective', { questId: '${F.step[0]}', objective: ${F.step[1] - 1} });
      let last = 0;
      const look = () => { const st = audioStats(); g.state.revive(1); F.rows.push([now(), g.time, g.story.page.line ?? '', st.speaking, st.under]);
        const c = g.mobs.list.find((m) => m.def.id === '${F.boss}');
        if (c && !c.dead && !g.story.director.scene && now() - last > 0.8) { last = now(); F.shots++; g.sound.cue('shot_revolvers', g.player.pos); }
        requestAnimationFrame(look); };
      look();
      return 1; })()`);
    for (let i = 0; i < 60 && (await p.eval('!!__bc.game.story.director.scene')); i++) await sleep(500);
    await p.eval('__bc.game.gfx.render = () => undefined; 1');
    for (const [share, secs] of F.way) {
      const st = await p.eval(`(() => { const g = __bc.game, m = g.mobs.list.find((x) => x.def.id === '${F.boss}'); if (!m) return 'gone'; m.aggro = true; ${share ? `m.hp = m.maxHp * ${share};` : `m.hp = 1; g.mobs.damage(m, 50, { dir: new __bc.THREE.Vector3(0, 0, 1), kind: 'bullet', flat: true });`} return [m.hp, m.maxHp, m.dead, Math.hypot(m.wpos.x - g.player.pos.x, m.wpos.z - g.player.pos.z).toFixed(1)].join(); })()`);
      console.log(`   at ${share}: ${st}`);
      await sleep(secs * 1000);
    }
    got = JSON.parse(await p.eval(`JSON.stringify({ bus: __h.bus, ...__f, step: __bc.game.state.save.quests['${F.step[0]}'] })`));
  } finally {
    await p.close();
  }
  const r = got.rows;
  console.log(`-- ${id}: load ${Math.round(loadavg()[0])}; ${got.shots} shots; the quest is on step ${got.step?.objective}`);
  for (const line of F.say) {
    const s = got.said.find((x) => x[1]?.replace(/-\d$/, '').replace('_', '.') === line);
    if (!s) { bad(`${line} was never said`); continue; }
    const words = r.find((x) => x[2] === line), end = got.said.find((x) => x[0] > s[0])?.[0] ?? Infinity;
    const on = r.filter((x) => x[0] >= s[0] && x[0] < end && x[3]);
    if (!on.length) { bad(`${line} is not heard`); continue; }
    const pace = (on.at(-1)[1] - on[0][1]) / (on.at(-1)[0] - on[0][0]);
    const w = weigh(got.bus, on[0][0], Math.min(end, r.find((x) => x[0] > on[0][0] && !x[3])?.[0] ?? on.at(-1)[0]));
    const near = [...new Set(got.asked.filter((a) => w.over.some((x) => x[0] - a[0] > -0.05 && x[0] - a[0] < 0.6)).map((a) => a[1]))];
    const ahead = got.fetched.find((x) => x[1] === s[1]);
    console.log(`   ${line}: voice ${(on[0][0] - (words?.[0] ?? NaN)).toFixed(2)} s after its words, file ${ahead ? `asked for ${(s[0] - ahead[0]).toFixed(1)} s ahead` : 'not asked for ahead'}; ${w.voice.toFixed(0)} dB against ${w.rest.toFixed(0)} of all else, covered ${w.over.length} of ${w.said} tenths, ${w.worst.toFixed(1)} s at the longest${near.length ? ` (by ${near.join(', ')})` : ''}; the fight at ${pace.toFixed(2)} of its speed`);
    if (pace < 0.9) bad(`${line}: too slow, nothing can be said of what lies over it`);
    if (on[0][0] - s[0] > 0.25) bad(`${line} is late`);
    if (w.covered) bad(`${line} is covered`);
  }
  if (process.argv.includes('-v')) console.log(got.said.map((s) => `${s[0].toFixed(1)} ${s[1]}`).join(' | '));
  writeFileSync(`${root}.shots/audio/fight-${id}.json`, JSON.stringify(got));
  if (p.lines.length) console.log(`   console: ${[...new Set(p.lines)].slice(0, 3).join(' | ')}`);
}
console.log(red ? `RED: ${red}` : 'GREEN');
process.exit(red ? 1 : 0);
