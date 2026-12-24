// The end as one drifter saw it: from the save the bot wrote right before the last scenes, played on the real picture
// at the full window, with a frame taken every second of a scene. The last ones are kept; nothing is staged.
//   JUDGE_URL=http://127.0.0.1:5365/ node tools/bots/lastframe.mjs --save=<dir>/mq13.5.json --scene=count --out=<dir>
//   ... --save=<dir>/mq13.ready.json --scene=homecoming --out=<dir>
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, launch, sleep } from '../../docs/v3/checks/lib/chrome.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const SCENE = arg('scene', 'homecoming');
const OUT = arg('out', '.shots/end');
const KEEP = Number(arg('keep', 6));
const FROM = Number(arg('from', 0)); // (seconds of the scene's own clock before the first frame)
const TO = Number(arg('to', 1e9)); // (and the last one)
const END = Date.now() + Number(arg('secs', 140)) * 1000;
mkdirSync(OUT, { recursive: true });
const B = await launch({ flags: ['--autoplay-policy=no-user-gesture-required'] });
let code = 1;
try {
  const P = await B.page({ screen: arg('screen', 'mac'), clock: false });
  await P.send('Page.navigate', { url: BASE + '__dist' });
  await sleep(500);
  const save = readFileSync(arg('save'), 'utf8');
  await P.eval(`localStorage.setItem('brasscap.save.v2', ${JSON.stringify(save)}), 1`);
  await P.open('opening=none', { frames: 20 });
  await P.eval('window.__plo = { also: [], jump: "" }, 1');
  await P.eval(readFileSync(join(import.meta.dirname, 'player.js'), 'utf8'));
  const kept = [];
  let on = false;
  let n = 0;
  const times = [];
  while (Date.now() < END) {
    const at = JSON.parse(await P.eval(`(() => { const g = __bc.game, d = g.story.director; return JSON.stringify({ scene: d.scene?.id ?? null, t: d.t, level: g.state.level, who: g.state.save.flags.drifter ?? 0, name: g.state.save.flags.name ?? '', now: __pl.now, wears: g.state.save.equipped }); })()`));
    if (at.scene === SCENE) {
      if (!on) console.log(`${SCENE} begins: ${JSON.stringify(at)}`);
      on = true;
      // (--skip: the long middle is passed over by the scene's own clock, as its makers do for their films)
      if (at.t > 6 && at.t < FROM - 4 && process.argv.includes('--skip')) await P.eval(`__bc.game.story.director.t = ${FROM - 3}, 1`);
      if (at.t < FROM) {
        await sleep(100);
        continue;
      }
      if (at.t > TO) {
        code = 0;
        break;
      }
      times.push(at.t.toFixed(1));
      const f = join(OUT, `${SCENE}-${String(++n).padStart(3, '0')}.jpg`);
      await P.shot(f, { px: 2, quality: 92 });
      kept.push(f);
      if (kept.length > KEEP) rmSync(kept.shift());
    } else if (on) {
      code = 0;
      // (and what one is left with)
      for (let i = 1; i < 5; i++, await sleep(1500)) await P.shot(join(OUT, `${SCENE}-after-${i}.jpg`), { px: 1, quality: 85 });
      break;
    }
    await sleep(on ? 50 : 250);
  }
  for (const l of P.lines) console.log('CONSOLE', l);
  console.log(on ? `${n} frames; kept ${kept.join(' ')}${code ? ' (the time was up before the end)' : ''}` : `${SCENE} never began`);
  console.log(`at ${times.slice(-KEEP).join(' ')} s of the scene`);
  writeFileSync(join(OUT, `${SCENE}.txt`), kept.join('\n') + '\n');
} finally {
  await B.close();
}
process.exit(code);
