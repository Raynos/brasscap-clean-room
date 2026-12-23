// A picture of every straight run that ended stopped, so a person can say
// whether it was a wall or a snag. Each run is made again in the drawn game,
// from the same post on the same heading, then looked at twice: as the player
// sees it, and from the side.
//   node_modules/.bin/tsx docs/v3/checks/world.ts spots     (writes .shots/stops.json)
//   node docs/v3/checks/stops.mjs [foot] [mare]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch, load } from './lib/chrome.mjs';

const ROOT = join(HERE, '../../../..');
const OUT = join(ROOT, '.shots/checks/stops');
mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2);
const D = JSON.parse(readFileSync(join(ROOT, '.shots/stops.json'), 'utf8'));
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
const all = {};
try {
  for (const who of ['foot', 'mare']) {
    if (want.length && !want.includes(who)) continue;
    const P = await B.page({ screen: 'desktop' });
    await P.open('play&opening=none&lvl=8&gear&horse');
    await P.eval(KIT);
    const rows = [];
    for (const [i, s] of D[who].entries()) {
      // (the mare drifts on a long run, so hers starts five metres short of the stop)
      const a = (s.deg * Math.PI) / 180, near = who === 'mare', back = Math.min(5, Math.hypot(s.x - D.spots[s.post][0], s.z - D.spots[s.post][2]));
      const at = near ? [s.x - Math.sin(a) * back, s.y, s.z - Math.cos(a) * back] : D.spots[s.post];
      const r = JSON.parse(await P.eval(`(async () => {
        const g = __bc.game, k = __k, inp = __bc.input, mare = ${who === 'mare'}, h = g.horse;
        const yaw = ${(s.deg * Math.PI) / 180}, dx = Math.sin(yaw), dz = Math.cos(yaw);
        k.clear();
        if (h.mounted) h.leapFrom();
        g.player.mode = 'move';
        g.state.save.hp = g.state.maxHp;
        k.at(${at[0]}, ${at[1]} + 0.5, ${at[2]}, yaw);
        inp.inject.move(0, 0);
        if (mare) { const p = g.player.pos; h.warp(p.x, p.y + 0.1, p.z, yaw); h.sit(); }
        await k.run(0.6);
        // (the stick held to the heading in the world, wherever the lens has got to)
        const hold = () => { const y = g.cam.yaw; inp.inject.move(-(dx * Math.cos(y) - dz * Math.sin(y)), dx * Math.sin(y) + dz * Math.cos(y)); };
        const xs = []; const p = mare ? h.pos : g.player.pos; let stopped = 0; let t = 0;
        const speed = mare ? 9 : 6;
        await k.run(${near ? 2.6 : Math.min(7, s.secs + 0.6)}, () => { hold(); t += 1 / 60; xs.push([p.x, p.z]); const n = xs.length; if (!stopped && n > 60) { const a = xs[n - 37], b = xs[n - 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < speed * 0.6 * 0.2) stopped = t; } });
        window.__hold = hold;
        return JSON.stringify({ mounted: h.mounted, stopped: +stopped.toFixed(1), at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)) });
      })()`));
      const name = `${who}-${String(i).padStart(2, '0')}-${s.post}-${s.deg}`;
      await P.shot(join(OUT, name + '-a.jpg'), { px: 0.6, quality: 78 });
      // from the side: the lens round to his shoulder and up a little, the stick still held
      await P.eval(`(async () => { const g = __bc.game; const y = ${(s.deg * Math.PI) / 180}; await __k.run(0.5, () => { g.cam.yaw = y + 1.15; g.cam.pitch = -0.3; __hold(); }); })()`);
      await P.shot(join(OUT, name + '-b.jpg'), { px: 0.6, quality: 78 });
      rows.push({ i, post: s.post, deg: s.deg, rule: s.kind, high: s.high, want: [s.x, s.y, s.z], ...r, miss: +Math.hypot(r.at[0] - s.x, r.at[2] - s.z).toFixed(1) });
      console.log(JSON.stringify(rows.at(-1)));
    }
    all[who] = rows;
    writeFileSync(join(OUT, 'stops.json'), JSON.stringify(all, null, 1));
    await P.close();
  }
  console.log('load', load());
} finally { await B.close(); }
