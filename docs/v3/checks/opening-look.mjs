// The roof of the train, looked at: the same seconds of the ride, on the frame clock, so two builds can be laid
// side by side. What stands further off than `--hide=<metres>` is taken out of a second picture of the same frame,
// and how much of the picture changed is printed: how near the line a thing must stand to be seen in the storm.
//   JUDGE_URL=http://127.0.0.1:5373/ node docs/v3/checks/opening-look.mjs [--screen=mac|phone] [--at=0,4,10,20,30] [--hide=60,120] [--tag=x]
import { join } from 'node:path';
import { HERE, launch, load, sleep } from './lib/chrome.mjs';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const nums = (s) => s.split(',').filter(Boolean).map(Number);
const screen = opt('screen', 'mac'), tag = opt('tag', 'look'), at = nums(opt('at', '0,4,10,20,30')), hide = nums(opt('hide', ''));
const turns = nums(opt('turns', '0'));
const out = join(HERE, '../../../..', '.shots/look');
const b = await launch();
try {
  const P = await b.page({ screen });
  await P.front();
  let now = 0;
  const shot = (n, px) => P.shot(join(out, `${tag}-${screen}-${n}.jpg`), { px: px ?? (screen === 'phone' ? 1.5 : 1), quality: 85 });
  for (const t of at) {
    if (t > now) await P.step((t - now) * 60, 6);
    now = Math.max(now, t);
    for (const turn of turns) {
      if (turns.length > 1) { await P.eval(`(() => { const g = __bc.game; window.__yaw ??= g.cam.yaw; g.cam.yaw = (g.train.riding ?? g.train.vehicles[7]).yaw + ${turn} * Math.PI / 180; })()`); await P.step(2); }
      const n = `${t}${turns.length > 1 ? 'y' + turn : ''}`;
      await shot(n);
      console.log(n, await P.eval(`(() => { const g = __bc.game, c = g.gfx.camera.position; return JSON.stringify({ s: Math.round(g.train.s), cam: c.toArray().map(Math.round), draws: g.gfx.stat.draws, tris: g.gfx.stat.tris, chunks: g.terrain.chunks.length, pending: !!g.terrain.finishGround }); })()`), 'load', load());
      for (const d of hide) {
        const gone = await P.eval(`(() => { const g = __bc.game, T = __bc.THREE, c = g.gfx.camera.position, s = new T.Sphere(), hid = window.__hid = []; let n = 0;
          g.world.group.traverse((o) => { if (!o.isMesh || !o.visible) return; const q = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (!q || q.radius > 900) return; s.copy(q).applyMatrix4(o.matrixWorld); if (s.center.distanceTo(c) - s.radius > ${d}) { const was = o.layers.mask; o.layers.mask = 0; hid.push([o, was]); n++; } });
          return n; })()`);
        await P.step(1);
        await shot(n + 'h' + d);
        await P.eval(`(() => { for (const [o, m] of window.__hid) o.layers.mask = m; })()`);
        console.log('  hidden past', d, gone);
      }
    }
  }
  console.log(P.lines.slice(0, 5).join('\n'));
} finally { await b.close(); }
