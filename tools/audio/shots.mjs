// Real shots in the running game: the drifter is set down at a few places, draws, and fires with the game's own trigger.
// What the game then asks of the sound engine is written to .shots/audio/shots.jsonl, for bench.mjs to replay.
//   node tools/audio/shots.mjs [desktop|phone]        (then: bench.mjs replay .shots/audio/shots.jsonl <name> <from> <secs>)
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
// Set up by hand: the save (quest 5), a lever rifle in the bags, and the places. The aim, the shot and the echo are the game's.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const tap = readFileSync(`${root}tools/audio/record.js`, 'utf8');
const save = readFileSync(`${root}.shots/audio/saves/player.mq05.4.json`, 'utf8');
const put = `try { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem('brasscap.save.v2', ${JSON.stringify(save)}); } } catch {}`;
const p = await open({ screen: process.argv[2] ?? 'desktop', query: '', session: 'bc-sound', init: `${put}\nif (location.pathname === '/') ${tap}` });
const log = [];
const take = async () => log.push(...JSON.parse(await p.eval('__rec.take()')));
try {
  await p.eval('window.dispatchEvent(new PointerEvent("pointerdown")); 1');
  await sleep(1500);
  await p.eval('[...document.querySelectorAll("button")].find((b) => /continue/i.test(b.textContent))?.click(); 1');
  await sleep(4000);
  await p.eval(`(() => { const st = __bc.game.state; st.giveItem('lever_brass', 1); st.save.equipped.ranged2 = 'lever_brass';
    // (the train is stood on the far side of its loop, or it may come by 4 m away in the middle of a shot)
    const tr = __bc.game.train; tr.hold('story', 0); tr.speed = 0; tr.jump(tr.haltS + 700); return [tr.loco.x, tr.loco.z].join(); })()`);
  for (const id of ['telegraph_hill', 'high_rim', 'brasscap_halt', 'tin_camp_basin']) {
    await p.eval(`(async () => {
      const { poi } = await import('/src/world/pois.ts'); const g = __bc.game, at = poi('${id}');
      g.player.teleport(at.x, g.terrain.heightAt(at.x, at.z) + 0.4, at.z, 0); g.cam.yaw = 0; g.cam.pitch = 0.25; return 1;
    })()`);
    await sleep(3500);
    for (const gun of ['ranged', 'ranged']) {
      await p.eval(`__bc.input.inject.tap('${gun}'); 1`);
      await sleep(1600);
      const at = await p.eval(`(() => { const g = __bc.game; __bc.input.inject.hold('attack', true); setTimeout(() => __bc.input.inject.hold('attack', false), 90); return JSON.stringify([g.combat && g.combat.stance, g.state.save.equipped.ranged, Math.round(g.player.pos.y)]); })()`);
      console.log(`${id} ${at}`);
      await sleep(5500);
    }
    await take();
  }
} finally {
  await take().catch(() => undefined);
  writeFileSync(`${root}.shots/audio/shots.jsonl`, log.map((e) => JSON.stringify(e)).join('\n') + '\n');
  for (const e of log) if ((e[1] === 'play' && /^(shot|ricochet|draw|cylinder|lever)/.test(e[2])) || (e[1] === 'call' && e[2] === 'setSpace')) console.log(JSON.stringify(e).slice(0, 210));
  console.log(`console: ${[...new Set(p.lines)].slice(0, 4).join(' | ') || 'nothing'}`);
  await p.close();
}
process.exit(0);
