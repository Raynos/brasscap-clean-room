// The same frames of the same places with different switches, at the screen's own pixels: still, and
// while the view turns. The clock is held, so every variant is caught at the same step.
//   node docs/v3/checks/pics.mjs --q=traa,,px=1.7 --spots=street,talk --tag=x [--still=48] [--moves=turn,half,walk] [--turn=0.012] [--strip=6: that many frames one by one] [--clip=600,300,500,400] [--code=g.gfx.focus.at=5]
// Writes .shots/checks/pics-<tag>-<q>-<spot>-<still|turn|half|walk>.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch, sleep } from './lib/chrome.mjs';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const OUT = join(HERE, '../../../..', '.shots/checks');
mkdirSync(OUT, { recursive: true });
// x, z, yaw, pitch
const SPOTS = { street: [228, 72, 0, -0.08], signs: [222, 84, 0.5, 0.1], south: [228, 124, 3.14, -0.08], needles: [400, 64, 0.4, -0.08], sorrow: [300, 300, -0.9, -0.08], rim: [432, 44, 2.4, -0.05], ranch: [146, 236, 1.6, -0.08], camp: [420, 250, 0.8, -0.08], sun: [300, 300, -1.06, 0.2], sunny: [146, 236, -1.06, 0.2] };
const B = await launch();
try {
  for (const q of opt('q', '').split(',')) {
    const P = await B.page({ screen: opt('screen', 'mac'), clock: true });
    await P.open(['play', 'opening=none', 'lvl=8', 'gear', ...q.split('+').filter(Boolean)].join('&'), { hold: false, frames: 30 });
    await sleep(2500);
    await P.eval('__jc.hold(), document.getElementById("ui").style.visibility = "hidden", 1');
    for (const spot of opt('spots', 'street').split(',')) {
      const [x, z, yaw, pitch] = SPOTS[spot];
      const pose = (dy) => `(() => { const g = __bc.game; g.cam.yaw = ${yaw} + ${dy}; g.cam.pitch = ${pitch}; return 1; })()`;
      await P.eval(`(() => { const g = __bc.game; g.state.save.hp = g.state.maxHp; g.player.mode = 'move'; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); return 1; })()`);
      await P.eval(pose(0));
      const [cx, cy, cw, ch] = opt('clip', '0,0,1728,998').split(',').map(Number);
      const shot = async (name) => {
        const r = await P.send('Page.captureScreenshot', { format: 'png', clip: { x: cx, y: cy, width: cw, height: ch, scale: 1 }, captureBeyondViewport: false });
        writeFileSync(join(OUT, `pics-${opt('tag', 'x')}-${(q || 'ships').replace(/\W/g, '_')}-${spot}-${name}.png`), Buffer.from(r.data, 'base64'));
      };
      if (opt('code', '')) await P.eval(`(() => { const g = __bc.game; ${opt('code', '')}; return 1; })()`);
      await P.step(Number(opt('still', 60)));
      await sleep(150);
      await shot('still');
      // (each from the same stand: a turn, one at half the speed, and a walk)
      const w = Number(opt('turn', 0.012));
      for (const m of opt('moves', 'turn,half,walk').split(',')) {
        if (m === 'none') continue;
        await P.eval(pose(0));
        await P.step(30);
        if (m === 'walk') await P.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
        const go = (from, n) => P.eval(`__jc.step(${n}, { each: (i) => { if ('${m}' !== 'walk') __bc.game.cam.yaw = ${yaw} + ${m === 'half' ? w / 2 : w} * (i + 1 + ${from}); } })`);
        const n = m === 'walk' ? 45 : 24;
        await go(0, n);
        // (and the frames after it one by one, to see what an edge does from frame to frame)
        for (let i = 0; i < Number(opt('strip', 0)); i++) {
          await sleep(120);
          await shot(`${m}${i}`);
          await go(n + i, 1);
        }
        if (m === 'walk') await P.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
        await sleep(150);
        await shot(m);
      }
    }
    console.log(q || 'ships', await P.eval('`${__bc.game.gfx.width}x${__bc.game.gfx.height}`'), [...new Set(P.lines)].slice(0, 4).join(' | '));
    await P.close();
  }
} finally { await B.close(); }
