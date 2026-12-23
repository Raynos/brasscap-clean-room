// A scene in the running game, with what really leaves the desk: is every sound of it there, on its mark, and heard?
//   node tools/audio/hear.mjs wakes falls [-v]           (tools/scenes/stands.js says how each is set up)
// RED unless every cue of SCENE_CUES (src/game/foley.ts) is asked for once, no later than two frames after its mark on the
// scene's own clock, and something is then heard; there is silence where STILL says so; and a recorded line is over all
// else: between 400 and 4000 Hz, where words are, nothing covers it for a third of a second or a sixth of its length.
// -v prints the level ten times a second.
// Nothing is drawn while the scene runs, so that it runs at its own speed on a busy Mac too: a voice goes at its own pace
// whatever the frames do, and in a scene three times too slow it is over before the sounds that belong under it.
// The level is measured on the sound thread, every 11 ms, so a busy Mac does not blur it.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';
import { INIT, mean, pairs, weigh } from './ear.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const stands = readFileSync(`${root}tools/scenes/stands.js`, 'utf8');
const STANDS = new Function(stands + '\n;return STANDS;')();
const loudly = process.argv.includes('-v');
let red = 0;
for (const id of process.argv.slice(2).filter((a) => a !== '-v')) {
  const s = STANDS[id];
  const load = Math.round(loadavg()[0]);
  const p = await open({ sound: true, screen: process.env.REC_SCREEN ?? 'desktop', query: s.query, session: 'bc-sound', init: INIT });
  let got;
  try {
    await p.eval(`(async () => {
      const { audio, audioStats } = await import('/src/audio/index.ts');
      const { SCENE_CUES, stillIn } = await import('/src/game/foley.ts');
      __h.cues = SCENE_CUES['${id}'] ?? []; for (let t = 0; stillIn('${id}', t); t += 0.05) __h.still = t + 0.05;
      const g = __bc.game, d = g.story.director;
      const now = () => (__h.ctx ? __h.ctx.currentTime : 0);
      const was = audio.play;
      audio.play = function (name, o = {}) { __h.asked.push([now(), d.scene ? d.scene.id : '', d.t, name, o.vol ?? 1, !!o.scene]); return was.call(audio, name, o); };
      let drawn = true;
      const look = () => { const st = audioStats(); if (drawn && d.scene?.id === '${id}') { drawn = false; g.gfx.render = () => undefined; } __h.rows.push([now(), d.scene ? d.scene.id : '', d.t, g.story.page.line ?? '', st.speaking]); requestAnimationFrame(look); };
      look();
      window.STANDS = (() => {${stands}\nreturn STANDS; })();
      return 1; })()`);
    await p.eval(`(async () => { await STANDS['${id}'].setup(__bc.game); return 1; })()`);
    for (let i = 0; i < 160; i++) {
      await sleep(500);
      if (await p.eval(`(() => { const r = __h.rows; return r.some((x) => x[1] === '${id}') && r.at(-1)[1] !== '${id}'; })()`)) break;
    }
    await sleep(2500);
    got = JSON.parse(await p.eval(`JSON.stringify({ level: __h.level, rows: __h.rows, asked: __h.asked, bus: __h.bus, cues: __h.cues, still: __h.still ?? 0 })`));
  } finally {
    await p.close();
  }
  const bad = (what) => { red++; console.log(`   RED ${id}: ${what}`); };
  const on = got.rows.filter((r) => r[1] === id);
  if (on.length < 5) { bad('the scene did not play'); continue; }
  // the scene's clock, on the sound thread's
  const at = (t) => { const i = on.findIndex((r) => r[2] >= t); if (i < 1) return on[Math.max(0, i)][0]; const [a, b] = [on[i - 1], on[i]]; return a[0] + ((t - a[2]) / (b[2] - a[2] || 1)) * (b[0] - a[0]); };
  const lev = pairs(got.level);
  const span = (a, b) => lev.filter((l) => l[0] >= a && l[0] < b).map((l) => l[1]);
  const steps = on.slice(1).map((r, i) => r[2] - on[i][2]).sort((a, b) => a - b);
  const step = steps[Math.floor(steps.length * 0.95)];
  const [t0, t1] = [on[0][0], on.at(-1)[0]];
  console.log(`-- ${id}: ${on.at(-1)[2].toFixed(2)} s on its clock, ${(t1 - t0).toFixed(2)} s on the sound's; ${on.length} frames, load ${load}; ${mean(span(t0, t1)).toFixed(0)} dB on average, ${Math.max(...span(t0, t1)).toFixed(0)} at the loudest`);
  const pace = on.at(-1)[2] / (t1 - t0);
  if (pace < 0.9) { if (on.some((r) => r[4])) bad(`it ran at ${pace.toFixed(2)} of its speed: nothing can be said of its voices`); else console.log(`   (it ran at ${pace.toFixed(2)} of its speed)`); }
  const mine = got.asked.filter((a) => a[1] === id);
  const left = [...mine];
  for (const c of got.cues) {
    const i = left.findIndex((a) => a[3] === c.name && Math.abs(a[2] - c.t) < 0.5);
    if (i < 0) { bad(`${c.name} at ${c.t.toFixed(2)} was never asked for`); continue; }
    const [a] = left.splice(i, 1);
    const before = mean(span(a[0] - 0.25, a[0] - 0.01)), v = span(a[0], a[0] + 0.7), top = Math.max(-120, ...v);
    const line = on.find((r) => r[0] >= a[0]) ?? on.at(-1);
    console.log(`   ${c.t.toFixed(2).padStart(6)}  ${c.name.padEnd(12)} asked ${(1000 * (a[2] - c.t)).toFixed(0).padStart(4)} ms after its mark | ${before.toFixed(0).padStart(4)} dB before, ${top.toFixed(0).padStart(4)} at most after${line[3] ? ` | under line ${line[3]}${line[4] ? ', spoken' : ''}` : ''}`);
    if (a[2] - c.t > Math.max(0.05, 2 * step)) bad(`${c.name} is late`);
    if (top < -50) bad(`${c.name} is not heard`);
  }
  const more = {};
  for (const a of left) (more[a[3]] ??= []).push(a[2].toFixed(2));
  console.log(`   the game's own: ${Object.entries(more).map(([n, t]) => `${n} ${t.slice(0, 6).join(' ')}${t.length > 6 ? ` and ${t.length - 6} more` : ''}`).join(', ') || 'nothing'}`);
  if (got.still) {
    // (the curtain takes a tenth of a second to fall, the last block of sound before it included)
    const q = span(at(0) + 0.15, at(got.still) - 0.12);
    console.log(`   still until ${got.still.toFixed(2)}: ${q.length ? Math.max(...q).toFixed(0) : '--'} dB at most (${mean(span(t0 - 0.5, t0)).toFixed(0)} dB before it)`);
    if (!q.length || Math.max(...q) > -60) bad('it is not silent there');
  }
  const words = on.filter((r, i) => r[3] && r[3] !== on[i - 1]?.[3]).map((r) => `${r[3]} at ${r[2].toFixed(1)}`);
  console.log(`   lines: ${words.join(', ') || 'none'}; ${on.some((r) => r[4]) ? 'spoken' : 'none of them recorded yet'}`);
  // each line that is spoken, against all else, a tenth of a second at a time
  for (const id2 of [...new Set(on.filter((r) => r[4] && r[3]).map((r) => r[3]))]) {
    const f = on.filter((r) => r[3] === id2 && r[4]);
    const w = weigh(got.bus, f[0][0], f.at(-1)[0]);
    const near = got.cues.filter((c) => w.over.some((x) => Math.abs(x[0] - at(c.t)) < 0.5)).map((c) => c.name);
    console.log(`   spoken ${id2}: ${w.voice.toFixed(0)} dB against ${w.rest.toFixed(0)} of all else; covered ${w.over.length} of ${w.said} tenths, ${w.worst.toFixed(1)} s at the longest${near.length ? ` (by ${[...new Set(near)].join(', ')})` : ''}`);
    if (!w.said) bad(`${id2} is not heard`);
    else if (w.covered) bad(`${id2} is covered`);
  }
  if (loudly) for (let t = -0.5; t < on.at(-1)[2] + 2; t += 1) console.log(`   ${t.toFixed(1).padStart(5)} ${Array.from({ length: 10 }, (_, i) => { const x = t < 0 || t > on.at(-1)[2] ? (t < 0 ? t0 + t : t1 + t - on.at(-1)[2]) : at(t); return mean(span(x + i / 10, x + (i + 1) / 10)).toFixed(0).padStart(4); }).join(' ')}`);
  writeFileSync(`${root}.shots/audio/hear-${id}.json`, JSON.stringify(got));
  if (p.lines.length) console.log(`   console: ${[...new Set(p.lines)].slice(0, 3).join(' | ')}`);
}
console.log(red ? `RED: ${red}` : 'GREEN');
process.exit(red ? 1 : 0);
