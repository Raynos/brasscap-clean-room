// The voices of a scene in the running game, under the browser's own sound rule.
//   node tools/audio/voices.mjs river hand hat rim
// Each scene three times: watched to the end, skipped in the middle of a line, and with the voices off. RED unless every
// recorded line begins with its subtitle and is said to its end, the music is down under it, no two are heard at once,
// a skip hushes, and with voices off every line comes when it did. Prints the kB each scene fetched, and when.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const V = JSON.parse(readFileSync(`${root}src/story/voiced.json`, 'utf8'));
const stands = readFileSync(`${root}tools/scenes/stands.js`, 'utf8');
const WHERE = { river: 'new&opening=river', hand: 'new&opening=roof' };
const drifter = process.env.DRIFTER ?? '0';
let red = 0;
const bad = (id, what) => { red++; console.log(`   RED ${id}: ${what}`); };

for (const id of process.argv.slice(2)) {
  const runs = {};
  for (const how of ['watched', 'skipped', 'off']) {
    const p = await open({ sound: true, screen: process.env.REC_SCREEN ?? 'desktop', query: `${WHERE[id] ?? 'new&opening=none'}&drifter=${drifter}`, session: 'bc-sound', init: 'performance.setResourceTimingBufferSize(9000);' });
    try {
      await p.eval(`(async () => {
        const { audio, audioStats } = await import('/src/audio/index.ts');
        window.__v = { rows: [], said: [] };
        const was = audio.speak;
        audio.speak = function (u, v) { __v.said.push([performance.now(), u ? u.split('/').pop().replace('.mp3', '') : null]); return was.call(audio, u, v); };
        const g = __bc.game;
        const look = () => {
          const d = g.story.director, s = audioStats();
          __v.rows.push([performance.now(), d.scene ? d.scene.id : '', d.t, g.story.page.line ?? '', s.speaking, Math.round(s.under * 100) / 100]);
          requestAnimationFrame(look);
        };
        look();
        window.STANDS = (() => {${stands}\nreturn STANDS; })();
        return 1; })()`);
      if (how === 'off') await p.eval(`(() => { const p = __bc.game.rpg.panels; p.prefs.voice = 0; p.applyPrefs(true); return 1; })()`);
      if (WHERE[id]) await p.eval(`(async () => { await STANDS['${id}'].setup(__bc.game); return 1; })()`);
      else { await sleep(4000); await p.eval(`__bc.game.story.play('${id}')`); }
      for (let i = 0; i < 200; i++) {
        await sleep(200);
        if (how === 'skipped' && (await p.eval(`(() => { const r = __v.rows.at(-1); if (r[4] && !__v.cut) { __v.cut = performance.now(); __bc.game.story.director.stop('skip'); } return !!__v.cut; })()`))) break;
        if (await p.eval(`(() => { const r = __v.rows; return r.some((x) => x[1] === '${id}') && r.at(-1)[1] !== '${id}'; })()`)) break;
      }
      await sleep(2500);
      runs[how] = JSON.parse(await p.eval(`JSON.stringify({ rows: __v.rows, said: __v.said, cut: __v.cut ?? 0, files: performance.getEntriesByType('resource').filter((r) => /\\/voice\\//.test(r.name)).map((r) => [r.name.split('/').pop().replace('.mp3', ''), r.startTime, r.encodedBodySize]) })`));
    } finally {
      await p.close();
    }
  }
  const { watched: w, skipped: k, off: o } = runs;
  const t0 = w.rows.find((r) => r[1] === id)?.[0];
  if (t0 === undefined) { bad(id, 'the scene did not play'); continue; }
  const kb = w.files.reduce((n, f) => n + f[2], 0) / 1000;
  console.log(`-- ${id}: ${w.files.length} voice files, ${kb.toFixed(0)} kB, the first asked for ${((w.files[0]?.[1] - t0) / 1000).toFixed(2)} s after the scene began`);
  const starts = (r) => r.rows.flatMap((x, i) => (x[3] && x[3] !== r.rows[i - 1]?.[3] ? [[x[3], x[0], x[2]]] : []));
  for (const [line, at] of starts(w)) {
    const f = w.said.find((s) => s[1]?.startsWith(line.replace('.', '_')) && Math.abs(s[0] - at) < 400)?.[1];
    if (!f) { console.log(`   ${line}  subtitle only (no recording of these words)`); continue; }
    const on = w.rows.find((r) => r[0] >= at - 20 && r[4] > 0);
    const end = w.rows.find((r) => on && r[0] > on[0] && r[4] === 0);
    const sub = w.rows.find((r) => r[0] > at && r[3] !== line);
    const secs = end && on ? (end[0] - on[0]) / 1000 : 0;
    const low = Math.min(...w.rows.filter((r) => on && end && r[0] >= on[0] && r[0] < end[0]).map((r) => r[5]));
    console.log(`   ${line}  voice ${on ? ((on[0] - at) / 1000).toFixed(2) : '--'} s after the subtitle, ${secs.toFixed(2)} of ${V[f].secs} s said, subtitle up ${sub ? ((sub[0] - at) / 1000).toFixed(2) : '--'} s, music down to ${low}`);
    if (!on || on[0] - at > 250) bad(line, 'does not begin with its subtitle');
    if (secs < V[f].secs - 0.12) bad(line, 'cut short');
    if (!(low < 0.5)) bad(line, 'the music stays up');
  }
  if (w.rows.some((r, i) => r[4] > 1 && w.rows[i - 15]?.[4] > 1)) bad(id, 'two voices at once');
  if (!k.cut) console.log('   (nothing was being said, so nothing was skipped)');
  else {
    // (what follows the scene may speak soon after: that is another line, not this one going on)
    const next = k.said.find((s) => s[0] > k.cut && s[1]);
    const till = next?.[0] ?? Infinity;
    const still = k.rows.filter((r) => r[0] > k.cut && r[0] < till && r[4] > 0);
    console.log(`   after the skip: said ${JSON.stringify(k.said.filter((s) => s[0] >= k.cut - 5).map((s) => [Math.round(s[0] - k.cut), s[1]]))}, ${still.length} frames with a voice, the last ${Math.round((still.at(-1)?.[0] ?? k.cut) - k.cut)} ms on, the music back at 0.9 ${Math.round((k.rows.find((r) => r[0] > k.cut && r[5] > 0.9)?.[0] ?? NaN) - k.cut)} ms on`);
    // (it fades within 0.15 s; on a busy Mac a frame can take longer than that, so a few frames are let by)
    if ((still.length > 3 && still.at(-1)[0] > k.cut + 250) || till < k.cut + 250) bad(id, `the voice goes on after a skip${next ? ` (${next[1]} at ${((till - k.cut) / 1000).toFixed(2)} s)` : ''}`);
    else console.log(`   skipped in the middle of a line: hushed${next ? `, and ${next[1]} came ${((till - k.cut) / 1000).toFixed(1)} s later` : ''}`);
  }
  if (o.rows.some((r) => r[4] > 0)) bad(id, 'a voice with the voices off');
  if (o.rows.some((r) => r[5] < 0.95)) bad(id, 'the music steps back for a voice that is off');
  const [a, b] = [starts(w), starts(o)];
  const told = (s) => s.map((x) => `${x[0]} at ${x[2].toFixed(1)}`).join(', ');
  if (a.length !== b.length || a.some((x, i) => x[0] !== b[i][0] || Math.abs(x[2] - b[i][2]) > 0.15)) bad(id, `other times with the voices off: ${told(a)} | ${told(b)}`);
  else console.log(`   voices off: the same lines at the same times (${told(b)})`);
}
console.log(red ? `RED: ${red}` : 'GREEN');
process.exit(red ? 1 : 0);
