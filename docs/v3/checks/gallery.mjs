// Pictures for the 56 rows: the same subjects, from the same places, on any build.
//   node docs/v3/checks/gallery.mjs [people] [foes] [sites] [regions] [panels] [cells] [--screen=phone] [--who=jim,wen] [--tag=before]
// Kept in .shots/checks/gallery/<set>/, with one sheet a set beside them.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, known, launch, load } from './lib/chrome.mjs';

const OUT = join(HERE, '../../../..', '.shots/checks/gallery', process.argv.find((a) => a.startsWith('--tag='))?.slice(6) ?? '');
const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
known(want, ['people', 'foes', 'sites', 'regions', 'panels', 'cells']);
const on = (id) => !want.length || want.includes(id);
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });

// The judge's own lens, laid by hand; the player stands behind it, out of the picture.
const LENS = `(() => {
  const g = __bc.game, k = __k, V = __bc.THREE.Vector3;
  window.__lens = async (from, at, fov = 40, stand = true, secs = 0.7) => {
    const f = new V(...from), a = new V(...at);
    if (stand) { const d = a.clone().sub(f).setY(0).normalize(); const x = f.x - d.x * 1.6, z = f.z - d.z * 1.6; g.player.mode = 'move'; k.at(x, k.ground ? Math.max(f.y - 1.6, -50) : f.y, z, Math.atan2(d.x, d.z)); }
    g.cam.director.ask('judge', { rank: 'scene', from: f, subject: a, fov, fovTall: fov, blend: 0 });
    g.state.save.hp = g.state.maxHp;
    await k.run(secs);
  };
  window.__free = () => g.cam.director.drop('judge');
  const s = document.createElement('style'); s.id = 'judge-hide'; s.textContent = '#ui, .hud, #hud { visibility: hidden !important; }';
  window.__hud = (yes) => { if (yes) s.remove(); else document.head.append(s); };
})()`;

const sheet = (set, cols, w) => {
  const dir = join(OUT, set);
  const files = readdirSync(dir).filter((f) => f.endsWith('.jpg') && !f.startsWith('_')).sort().map((f) => join(dir, f));
  if (files.length) execFileSync('magick', ['montage', ...files, '-tile', `${cols}x`, '-geometry', `${w}x+3+3`, '-background', '#222', '-quality', '84', join(OUT, `${set}.jpg`)]);
  console.log(set, files.length, 'pictures, load', load());
};
const fresh = (set) => { const d = join(OUT, set); rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); return d; };

try {
  const page = async (screen) => {
    const P = await B.page({ screen });
    await P.open('play&opening=none&lvl=12&gear&horse');
    await P.eval(KIT);
    await P.eval(LENS);
    await P.eval(`__hud(false)`);
    return P;
  };
  const snap = (P, dir, name) => P.shot(join(dir, name.replace(/[^\w-]+/g, '_') + '.jpg'), { px: 0.7, quality: 82 });

  if (['people', 'foes', 'sites', 'regions', 'cells'].some(on)) {
    const P = await page('desktop');
    if (on('people')) {
      const d = fresh('people');
      const all = JSON.parse(await P.eval(`JSON.stringify(__bc.game.rpg.npcs.list.map((n) => ({ id: n.def.id, p: [n.pos.x, n.pos.y, n.pos.z], yaw: n.yaw })))`)).filter((n) => !opt('who', '') || opt('who', '').split(',').includes(n.id));
      for (const n of all) {
        const [x, y, z] = n.p, s = Math.sin(n.yaw), c = Math.cos(n.yaw);
        const see = (dist, h, at, fov, side = 0) => P.eval(`__lens([${x + (s * Math.cos(side) + c * Math.sin(side)) * dist}, ${y + h}, ${z + (c * Math.cos(side) - s * Math.sin(side)) * dist}], [${x}, ${y + at}, ${z}], ${fov})`);
        await see(3.4, 1.3, 0.95, 40, 0.35); await snap(P, d, `${n.id}-1-whole`);
        await see(3.2, 1.62, 1.55, 10, 0.25); await snap(P, d, `${n.id}-2-face`);
      }
      sheet('people', 6, 420);
    }
    if (on('foes')) {
      const d = fresh('foes');
      const ids = JSON.parse(await P.eval(`JSON.stringify([...new Set(__bc.game.mobs.spawns.map((s) => s.s.mob ?? s.s.def ?? s.s.id ?? s.s.enemy))])`));
      console.log('foes', ids.join(' '));
      for (const id of ids) {
        const r = await P.eval(`(async () => { const g = __bc.game, k = __k; k.clear(); __free(); k.at(300, k.ground(300, 28) + 0.1, 28); await k.run(0.3); let m; try { m = g.mobs.spawn('${id}', 300, k.ground(300, 68), 68, Math.PI, { camp: 'judge', level: 3, rare: false }); } catch (e) { return 'no: ' + e.message; } await k.run(0.3); m.setAggro(false); if (m.burrowed) { m.burrow(false); await k.run(0.6); } const p = m.wpos, h = m.height; window.__foe = m; const w = Math.max(h, 1.1); await __lens([p.x + 0.8 * w + 1.2, p.y + h * 0.7 + 0.5, p.z - (2.2 * w + 3.4)], [p.x, p.y + h * 0.5, p.z], 24, false, 0.1); return 'ok ' + h.toFixed(1); })()`);
        await snap(P, d, id);
        console.log(id, r);
      }
      await P.eval('__k.clear()');
      sheet('foes', 6, 420);
    }
    if (on('sites')) {
      const d = fresh('sites');
      // a wall at two metres, each way round, from the places people go
      const spots = [['telegraph_office', 246, 52], ['bank', 214, 98], ['saloon', 242, 74], ['livery', 200, 106], ['depot', 236, 126], ['lazy_k', 430, 250], ['boot_hill', 146, 232], ['hollis', 300, 432], ['candlewick', 132, 52, 120], ['underhalt', 330, 470, 20], ['perdition', 196, 278, 123], ['halt', 264, 206, 19], ['mission', 92, 236, 336]];
      for (const [name, x, z, y] of spots) {
        const hits = JSON.parse(await P.eval(`(async () => { const g = __bc.game, k = __k, V = __bc.THREE.Vector3; __free(); g.player.mode = 'move'; k.at(${x}, ${y ?? `k.ground(${x}, ${z})`} + 0.6, ${z}); await k.run(1.2); const p = g.player.pos, out = []; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, from = new V(p.x, p.y + 1.6, p.z), to = new V(p.x + Math.sin(a) * 9, p.y + 1.4, p.z + Math.cos(a) * 9); const h = g.physics.raycast(from, to.clone().sub(from).normalize(), 9); const t = typeof h === 'number' ? h : h?.dist ?? h?.toi ?? h?.distance ?? h?.t ?? null; if (t > 1.2) out.push([i, t]); } return JSON.stringify({ p: p.toArray(), out: out.sort((a, b) => a[1] - b[1]).slice(0, 3) }); })()`));
        for (const [i, t] of hits.out) {
          const a = (i * Math.PI) / 4, [px, py, pz] = hits.p, back = Math.max(0, t - 2);
          await P.eval(`__lens([${px + Math.sin(a) * back}, ${py + 1.55}, ${pz + Math.cos(a) * back}], [${px + Math.sin(a) * t}, ${py + 1.25}, ${pz + Math.cos(a) * t}], 45, false)`);
          await snap(P, d, `${name}-${i}`);
        }
        if (!hits.out.length) console.log(name, 'nothing within nine metres of', hits.p.map((v) => v.toFixed(0)).join(','));
      }
      sheet('sites', 6, 420);
    }
    if (on('regions')) {
      const d = fresh('regions');
      const spots = [['stage_road', 250, 8], ['brasscap', 228, 100], ['telegraph_hill', 78, 32], ['needles', 416, 52], ['lazy_k', 420, 262], ['boot_hill', 146, 236], ['high_rim', 400, 478], ['sorrow', 292, 250, 19], ['perdition', 196, 278, 123], ['hollow', 150, 60, 120], ['underhalt', 330, 470, 20], ['mother_lode', 394, 422, 6]];
      for (const [name, x, z, y] of spots) for (const [what, pitch, turn] of [['ground', -0.7, 0], ['skyline', 0.1, 0], ['skyline2', 0.1, 2.1]]) {
        await P.eval(`(async () => { const g = __bc.game, k = __k; __free(); g.player.mode = 'move'; k.at(${x}, ${y ?? `k.ground(${x}, ${z})`} + 0.6, ${z}); await k.run(1); const p = g.player.pos, a = ${0.6 + turn}; await __lens([p.x, p.y + 2, p.z], [p.x + Math.sin(a) * 5, p.y + 2 + ${Math.tan(pitch) * 5}, p.z + Math.cos(a) * 5], 50, false); })()`);
        await snap(P, d, `${name}-${what}`);
      }
      sheet('regions', 6, 420);
    }
    if (on('cells')) {
      const d = fresh('cells');
      // the same 24 cells of 20 m each time, a full turn at each
      let seed = 41;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 24; i++) {
        const x = 20 + Math.floor(rand() * 23) * 20 + 10, z = 20 + Math.floor(rand() * 23) * 20 + 10;
        await P.eval(`(async () => { const g = __bc.game, k = __k; __free(); g.player.mode = 'move'; k.at(${x}, k.ground(${x}, ${z}) + 0.4, ${z}); await k.run(1); })()`);
        for (let q = 0; q < 4; q++) {
          const a = (q * Math.PI) / 2 + 0.3;
          await P.eval(`(async () => { const p = __bc.game.player.pos; await __lens([p.x, p.y + 2.1, p.z], [p.x + ${Math.sin(a) * 6}, p.y + 1.5, p.z + ${Math.cos(a) * 6}], 60, false); })()`);
          await snap(P, d, `${String(i).padStart(2, '0')}-${x}-${z}-${q}`);
        }
      }
      sheet('cells', 8, 330);
    }
    await P.close();
  }

  if (on('panels')) for (const screen of opt('screen', '') ? [opt('screen', '')] : ['phone', 'desktop']) {
    const P = await page(screen), set = 'panels-' + screen, d = fresh(set);
    await P.eval(`__hud(true)`);
    const pic = (n) => P.shot(join(d, n + '.jpg'), { px: P.touch ? 1 : 0.9, quality: 84 });
    await P.eval(`(async () => { const g = __bc.game, k = __k; k.at(228, k.ground(228, 72) + 0.1, 72); await k.run(2); })()`);
    await pic('0-rest');
    await P.eval(`(async () => { __bc.input.inject.tap('ranged'); await __k.run(1.5); })()`);
    await pic('1-guns');
    await P.eval(`(async () => { __bc.input.inject.tap('ranged'); await __k.run(1); })()`);
    for (const n of ['bags', 'character', 'quests', 'map', 'pause']) {
      await P.eval(`(async () => { __bc.input.inject.tap('${n}'); await __jc.step(60, { draw: 6 }); })()`);
      await pic('2-' + n);
      await P.eval(`(async () => { const c = document.querySelector('.sheet .close, .panel .close, [data-act="close"]'); if (c) c.click(); else __bc.input.inject.tap('${n}'); await __jc.step(40, { draw: 8 }); })()`);
    }
    sheet(set, screen === 'phone' ? 7 : 3, screen === 'phone' ? 300 : 800);
    await P.close();
  }
} finally { await B.close(); }
