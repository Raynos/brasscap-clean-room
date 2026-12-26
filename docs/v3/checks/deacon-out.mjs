// The Deacon's flood, for whoever does not ring the bell: can they always get out, and are they ever put back?
// Fights him down to the water, then walks up the stair (or down it) and says where they are, every half second.
//   node docs/v3/checks/deacon-out.mjs [up|down|wait] [--screen=desktop]
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { HERE, launch } from './lib/chrome.mjs';
const ROOT = join(HERE, '../../../..'), OUT = join(ROOT, '.shots/checks/deacon-out');
mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2), way = args.find((a) => !a.startsWith('--')) ?? 'up';
const { outputFiles: [f] } = await build({ stdin: { contents: `export { stairPath, STAIR, OCULUS, MISSION } from './src/world/mission';`, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
const W = await import('data:text/javascript;base64,' + Buffer.from(f.text).toString('base64'));
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const B = await launch();
try {
  const P = await B.page({ screen: args.find((a) => a.startsWith('--screen='))?.split('=')[1] ?? 'desktop' });
  await P.open('play&opening=none&lvl=9&gear');
  await P.eval(KIT);
  await P.eval(`(async () => { const g = __bc.game, Q = g.rpg.quests, M = ['mq01','mq02','mq03','mq04']; const xp = g.state.gainXp; g.state.gainXp = () => 0; for (const id of M) { const d = Q.def(id); if (Q.stateOf(id) === 'done') continue; if (Q.stateOf(id) !== 'active') Q.start(d); Q.complete(d, undefined, true); } Q.start(Q.def('mq05')); g.state.gainXp = xp; g.state.setFlag('scene:deacon', 1); g.state.setFlag('mission:gate_open', 1); g.physics.ensureTerrain({ x: 88.2, y: 336.2, z: 219.5 }); __k.at(88.2, 336.2, 219.5, 1.57); return 1; })()`);
  const say = async (n = '') => { const r = JSON.parse(await P.eval(`(() => { const g = __bc.game, b = g.mobs.list.find((m) => m.def.id === 'boss_deacon'), s = g.systems.find((x) => x.state !== undefined && x.shots !== undefined && x.gong), p = g.player.pos; return JSON.stringify({ at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), st: s?.state, water: s?.shots?.drowning, deep: +(s?.shots?.depth ?? 0).toFixed(2), stage: g.bossStage.playing, lent: g.combat.lent, stance: g.combat.stance, hp: g.state.hp, boss: b ? [+(b.hp / b.maxHp).toFixed(2), b.aggro, b.state, b.dead, b.mem.met, [b.wpos.x, b.wpos.y, b.wpos.z].map(Math.round).join(' ')] : null, mode: g.player.mode, told: s?.told, inter: g.rpg.interact.get('deacon_bell').enabled() }); })()`)); console.log(n, JSON.stringify(r)); return r; };
  const run = (s, each = '') => P.eval(`__jc.step(${Math.round(s * 60)}, { draw: 6, each: () => { const g = __bc.game, p = g.player.pos, inj = __bc.input.inject; if (!g.state.dead) g.state.save.hp = g.state.maxHp; const go = (x, z) => { const y = g.cam.yaw, dx = x - p.x, dz = z - p.z, n = Math.hypot(dx, dz) || 1; inj.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n); }; ${each} } })`);
  await run(2, `const b = g.mobs.list.find((m) => m.def.id === 'boss_deacon'); if (b) { b.setAggro(true); b.alerted = true; }`);
  await say('nave');
  const HURT = `const b = g.mobs.list.find((m) => m.def.id === 'boss_deacon'); if (b && !b.invulnerable && !b.dead && b.hp > b.least + 1) g.mobs.damage(b, b.hp, { kind: 'bullet', dir: p.clone().sub(b.wpos).normalize(), flat: true });`;
  for (let i = 0; i < 40; i++) { await run(0.5, HURT); const r = await P.eval(`(() => { const w = __bc.game.rpg.interact.get('deacon_well'); if (w.enabled()) { w.use(); return 1; } return 0; })()`); if (r) break; }
  await say('well');
  for (let i = 0; i < 60; i++) { await run(0.5, HURT); const r = await say(); if (r.water === 'deep') break; }
  await P.shot(join(OUT, 'deep.jpg'));
  if (way === 'wait') { for (let i = 0; i < 100; i++) { await run(0.5); if (i % 4 === 0) await say(i / 2); } }
  else {
    // the stair's own line, from the pool out: up to the cloister, or down to the gate
    const line = W.stairPath().pts ?? W.STAIR; const S = W.STAIR;
    let k = S.reduce((b, p, i) => (Math.hypot(p[0] - 92, p[1] - 318, p[2] - 248) < Math.hypot(S[b][0] - 92, S[b][1] - 318, S[b][2] - 248) ? i : b), 0);
    void line;
    const pts = way === 'up' ? S.slice(k) : S.slice(0, k + 1).reverse();
    await P.eval(`(() => { window.__way = ${JSON.stringify(pts.map((p) => [p[0], p[1], p[2]]))}; window.__at = 0; return 1; })()`);
    for (let i = 0; i < 120; i++) { await run(0.5, `const w = __way[Math.min(__at, __way.length - 1)]; if (Math.hypot(w[0] - p.x, w[2] - p.z) < 1.1) __at++; go(w[0], w[2]);`); const r = await say(i / 2 + ' way ' + await P.eval('__at')); if (i % 10 === 0) await P.shot(join(OUT, `${way}-${String(i).padStart(3, '0')}.jpg`)); if (i > 24) break; }
    // and from there he can be killed
    for (let i = 0; i < 40; i++) { await run(0.5, HURT); const r = await say('shooting'); if (!r.boss || r.boss[3]) { console.log('dead'); break; } }
    await run(4); await say('after');
  }
  await P.shot(join(OUT, `${way}-end.jpg`));
  console.log(P.lines.slice(0, 8));
} finally { await B.close(); }
