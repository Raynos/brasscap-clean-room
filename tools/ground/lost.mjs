// The graphics device is taken away in the middle of play: is he back where he
// stood, with what he had? (docs/V3-MASTER-PLAN.md, 5.1: "Survive the browser
// taking the graphics chip away".)
//
//   node tools/ground/lost.mjs [phone|desktop] [folder for pictures]
//
// The browser's own graphics process is killed. Once as Chrome comes, and then
// again: Chrome refuses a page the chip after repeated crashes, and the page
// must say so. Then three times with that rule of Chrome's off: twice the page
// must come back of itself, the third time it must ask for a tap.
// What an iPhone does when it runs out of memory, which may be to close the
// whole page and not only the chip, this cannot show. Ends 1 if it fails.
import { open, sleep } from './page.mjs';

const screen = process.argv[2] ?? 'phone';
const out = process.argv[3];
const bad = [];
const say = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) bad.push(text);
};

const STATE = `JSON.stringify((() => {
  const g = window.__bc?.game;
  const c = document.querySelector('.lost-card');
  return { x: g?.player.pos.x, y: g?.player.pos.y, z: g?.player.pos.z, money: g?.state.save.money, frames: g?.frames ?? 0, lost: !!g?.gfx.renderer._isDeviceLost, scale: g?.gfx.resScale, card: c?.querySelector('p')?.textContent ?? '', button: !!c?.querySelector('button'), born: performance.timeOrigin };
})())`;

async function run(kind, args, losses) {
  // (no cheats in the address: those never save)
  const p = await open({ screen, query: 'new&opening=none', args });
  const state = async () => JSON.parse(await p.eval(STATE));
  /** A fresh page, drawing, or its card with the button: whichever comes first. */
  const settled = async (was) => {
    let now = null;
    for (let k = 0; k < 120; k++) {
      await sleep(1000);
      now = await state().catch(() => null);
      if (now && now.born !== was.born && (now.frames > 60 || now.button)) return now;
    }
    return now;
  };
  // on foot, and some way walked: a save trusts only ground he has walked on
  await p.wait(3000);
  await p.eval(`(() => { const g = __bc.game; g.state.save.money = 137; g.state.save.playSeconds = 60; g.player.teleport(228, g.terrain.heightAt(228, 60) + 0.1, 60, 0, true); g.cam.yaw = 0; __bc.input.inject.move(0, 1); })()`);
  await p.wait(2500);
  await p.eval('__bc.input.inject.move(0, 0)');
  await p.wait(1500);
  let was = await state();
  for (let i = 1; i <= losses; i++) {
    const name = `${kind}, loss ${i}`;
    await p.P.send('Browser.crashGpuProcess').catch(() => {});
    if (i === 3) {
      await sleep(4000);
      let now = await state();
      say(now.born === was.born && now.button, `${name}: it does not go round and round, it asks: "${now.card}"`);
      if (out) await p.save(`${out}/lost-asks.jpg`).catch(() => {});
      await p.eval(`document.querySelector('.lost-card button')?.click(); 1`).catch(() => {});
      now = await settled(was);
      say(!!now && now.born !== was.born && now.frames > 60, `${name}: a tap brings him back`);
      break;
    }
    const now = await settled(was);
    if (now?.button) {
      say(i > 1, `${name}: the browser keeps the chip, and the page says so: "${now.card}"`);
      if (out) await p.save(`${out}/lost-refused.jpg`).catch(() => {});
      break;
    }
    say(!!now && now.born !== was.born && now.frames > 60 && !now.lost, `${name}: a fresh page is drawing again`);
    if (!now || now.frames <= 60) break;
    const off = Math.hypot(now.x - was.x, now.z - was.z);
    say(off < 3 && Math.abs(now.y - was.y) < 2, `${name}: he stands where he stood (${off.toFixed(1)} m off)`);
    say(now.money === 137, `${name}: his money is his ($${now.money})`);
    say(now.scale < was.scale, `${name}: the picture asks for less (scale ${now.scale})`);
    if (out) await p.save(`${out}/lost-${i}.jpg`);
    await p.wait(3000);
    was = await state();
  }
  for (const l of new Set(p.lines)) console.log(`  console: ${l.split('\n')[0].slice(0, 160)}`);
  await p.close();
}

await run('Chrome as it comes', '', 2);
await sleep(1500);
await run('three in a row', '--disable-domain-blocking-for-3d-apis,--disable-gpu-process-crash-limit', 3);
process.exit(bad.length ? 1 : 0);
