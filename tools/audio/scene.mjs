// A scene in the running game, in real time: every sound it asks for, against the scene's own clock.
//   node tools/audio/scene.mjs hand river lift            (stands.js in tools/scenes says how each is set up)
// Writes .shots/audio/scene-<id>.jsonl for `bench.mjs replay`, and prints when each sound came.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const tap = readFileSync(`${root}tools/audio/record.js`, 'utf8');
const stands = readFileSync(`${root}tools/scenes/stands.js`, 'utf8');
const STANDS = new Function(stands + '\n;return STANDS;')();
for (const id of process.argv.slice(2)) {
  const s = STANDS[id];
  const p = await open({ screen: process.env.REC_SCREEN ?? 'desktop', query: s.query, session: 'bc-sound', init: `if (location.pathname === '/') ${tap}` });
  const log = [];
  const take = async () => log.push(...JSON.parse(await p.eval('__rec.take()')));
  try {
    await p.eval('window.dispatchEvent(new PointerEvent("pointerdown")); 1');
    await p.eval(`window.STANDS = (() => {${stands}\nreturn STANDS; })(); 1`);
    await p.eval(`(async () => { await STANDS['${id}'].setup(__bc.game); return 1; })()`);
    for (let i = 0; i < 80; i++) {
      await sleep(1000);
      await take();
      if (!(await p.eval('!!__bc.game.story.director.scene'))) break;
    }
    await sleep((s.tail ?? 1) * 1000 + 2000);
    await take();
  } finally {
    // the scene's own time, not this Mac's: everything in it is moved to when it comes at full speed
    const clock = log.filter((e) => e[1] === 'clock' && e[2] === id).map((e) => [e[0], e[3]]);
    if (clock.length > 1) {
      const [a, b] = [clock[0], clock.at(-1)];
      for (const e of log) {
        if (e[0] <= a[0]) continue;
        if (e[0] >= b[0]) { e[0] += a[0] + b[1] - a[1] - b[0]; continue; }
        const i = clock.findIndex((c) => c[0] > e[0]);
        const [p0, p1] = [clock[i - 1], clock[i]];
        e[0] = a[0] - a[1] + p0[1] + ((e[0] - p0[0]) / (p1[0] - p0[0])) * (p1[1] - p0[1]);
      }
    }
    writeFileSync(`${root}.shots/audio/scene-${id}.jsonl`, log.filter((e) => e[1] !== 'clock').map((e) => JSON.stringify(e)).join('\n') + '\n');
    const at = log.find((e) => e[1] === 'at' && e[2].includes(`scene ${id}`))?.[0] ?? 0;
    const end = log.find((e) => e[0] > at && e[1] === 'at' && !e[2].includes(`scene ${id}`))?.[0];
    console.log(`${id}: began ${at.toFixed(1)} s into the log, over ${(end - at).toFixed(1)} s later`);
    for (const e of log) {
      if (e[0] < at - 1.5) continue;
      const t = (e[0] - at).toFixed(2).padStart(7);
      if (e[1] === 'play') console.log(`${t}  ${e[2]} v${(e[3].vol ?? 1).toFixed(2)} p${(e[3].pitch ?? 1).toFixed(2)}`);
      else if (e[1] === 'loop') console.log(`${t}  loop ${e[3]}`);
      else if (e[1] === 'music') console.log(`${t}  MUSIC ${e[2]} ${e[3]}`);
      else if (e[1] === 'call' && e[2] === 'speak') console.log(`${t}  voice ${JSON.stringify(e[3]).slice(0, 80)}`);
      else if (e[1] === 'at') console.log(`${t}  -- ${e[2]}`);
    }
    console.log(`console: ${[...new Set(p.lines)].slice(0, 4).join(' | ') || 'nothing'}`);
    await p.close();
  }
}
process.exit(0);
