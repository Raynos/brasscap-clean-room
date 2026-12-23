// What the creatures sound like when they attack, in the running game: each is set down 7 m off, it does the rest itself.
//   node tools/audio/beasts.mjs [coyote,wyrmling,lode_crawler]
// Prints each attack's sounds against the moment it was begun, and writes .shots/audio/beasts.jsonl for bench.mjs replay.
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL. Set up by hand: the
// save, the place, the creature, and a drifter whose health is filled up again as fast as it goes.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const tap = readFileSync(`${root}tools/audio/record.js`, 'utf8');
const save = readFileSync(`${root}.shots/audio/saves/player.mq05.4.json`, 'utf8');
const put = `try { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem('brasscap.save.v2', ${JSON.stringify(save)}); } } catch {}`;
const p = await open({ screen: 'desktop', query: '', session: 'bc-sound', init: `${put}\nif (location.pathname === '/') ${tap}` });
const log = [];
const take = async () => log.push(...JSON.parse(await p.eval('__rec.take()')));
try {
  await p.eval('window.dispatchEvent(new PointerEvent("pointerdown")); 1');
  await sleep(1500);
  await p.eval('[...document.querySelectorAll("button")].find((b) => /continue/i.test(b.textContent))?.click(); 1');
  await sleep(3000);
  await p.eval(`(async () => {
    const { poi } = await import('/src/world/pois.ts'); const g = __bc.game, at = poi('race_start');
    const tr = g.train; tr.hold('story', 0); tr.speed = 0; tr.jump(tr.haltS + 700);
    g.player.teleport(at.x, g.terrain.heightAt(at.x, at.z) + 0.4, at.z, 0);
    setInterval(() => { if (g.state.hp < g.state.maxHp) g.state.revive(1); }, 100); return 1;
  })()`);
  for (const id of (process.argv[2] ?? 'coyote,wyrmling,lode_crawler').split(',')) {
    await sleep(2000);
    await take();
    log.push([log.at(-1)?.[0] ?? 0, 'beast', id]);
    await p.eval(`(() => {
      const g = __bc.game, q = g.player.pos, x = q.x + 5, z = q.z + 5;
      window.__m = g.mobs.spawn('${id}', x, g.terrain.heightAt(x, z), z, 0, { camp: 'sound' }); __m.setAggro(true);
      window.__b = []; let n = __m.attacks; clearInterval(window.__w);
      window.__w = setInterval(() => { if (__m.attacks !== n) { n = __m.attacks; __b.push(__m.blow ? __m.blow.kind + ' ' + __m.blow.windup.toFixed(2) : '?'); } }, 30); return 1;
    })()`);
    await sleep(16000);
    console.log(`${id}: ${await p.eval('__b.join(", ")')}`);
    await p.eval('__bc.game.mobs.despawn(__m); 1').catch(() => undefined);
    await take();
  }
} finally {
  await take().catch(() => undefined);
  writeFileSync(`${root}.shots/audio/beasts.jsonl`, log.filter((e) => e[1] !== 'beast').map((e) => JSON.stringify(e)).join('\n') + '\n');
  let t0 = 0;
  for (const e of log) {
    if (e[1] === 'beast') { t0 = e[0]; console.log(`-- ${e[2]} (${t0.toFixed(1)} s into the log)`); }
    if (t0 && e[1] === 'play' && !/^step|ui_|discover|xp_|loot|coin/.test(e[2])) console.log(`  ${(e[0] - t0).toFixed(2).padStart(6)}  ${e[2]} v${(e[3].vol ?? 1).toFixed(2)} p${(e[3].pitch ?? 1).toFixed(2)}`);
    if (t0 && e[1] === 'loop') console.log(`  ${(e[0] - t0).toFixed(2).padStart(6)}  loop ${e[3]}`);
  }
  console.log(`console: ${[...new Set(p.lines)].slice(0, 4).join(' | ') || 'nothing'}`);
  await p.close();
}
process.exit(0);
