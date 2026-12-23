// What the game throws away each frame, and who throws it
// (docs/V3-MASTER-PLAN.md section 4: 50 KB a frame at most).
//
//   node tools/ground/garbage.mjs [phone|desktop] [--by=12: lines of who] [--stack: with callers] [--only=walk] [--area] [--in=physics: only that area's lines] [--warm=6]
//
// The browser's own sampling allocation profiler, everything already cleaned
// up counted in: bytes given out over a stretch of play, over the frames it
// drew. It counts JavaScript's heap; what the graphics driver takes on its
// side, and what a real iPhone's Safari makes of the same code, it cannot see.
// Ends 1 if any stretch is over the limit.
import { open } from './page.mjs';

const args = process.argv.slice(2);
const screen = args.find((a) => !a.startsWith('--')) ?? 'phone';
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? (args.includes(`--${n}`) ? true : d);
const TOP = Number(opt('by', 12));
const LIMIT = 50 * 1024;
const only = opt('only', '');

const p = await open({ screen, query: `play&lvl=8&gear&${opt('q', '')}` });
await p.eval(`(() => {
  const g = __bc.game; window.G = g;
  setInterval(() => { if (g.state.save.hp < g.state.maxHp * 0.6) g.state.save.hp = Math.round(g.state.maxHp * 0.6); }, 500);
  window.__at = (x, z, yaw) => { g.player.teleport(x, g.terrain.heightAt(x, z) + 0.1, z, yaw, true); g.cam.yaw = yaw; };
  window.__clear = () => { for (const m of [...g.mobs.list]) g.mobs.despawn(m); };
})()`);

/** Building something new. */
const ONCE = /^(buildHumanoid|buildSteed|buildCreature|build|createNodeBuilder|_createNodeBuilder|setupNode|getForRenderInternal|createProgram|createRenderPipeline|getNodeBuilderState|getPipeline|ensureTerrain|addChunk) /;

const STRETCHES = [
  ['stand', `__at(300, 60, 0)`],
  ['walk', `__at(228, 72, 0); __bc.input.inject.move(0, 1)`],
  ['town', `const n = G.rpg.npcs.get('larkin'); G.player.teleport(n.pos.x + 9, n.pos.y + 0.1, n.pos.z + 4, -1.6, true); G.cam.yaw = -1.6; __bc.input.inject.move(0, 0)`],
  ['fight', `__bc.input.inject.move(0, 0); __at(300, 60, 0); const p = G.player.pos; for (let i = 0; i < 4; i++) { const a = i * 0.7 - 1; const x = p.x + Math.sin(a) * 6, z = p.z + Math.cos(a) * 6; const m = G.mobs.spawn(i % 2 ? 'tin_gunhand' : 'tin_cutthroat', x, p.y, z, a + 3.1, { camp: 't', level: 3, rare: false }); m.hp = m.maxHp = 99999; m.setAggro(true); m.alerted = true; } window.__hit = setInterval(() => __bc.input.inject.tap('attack'), 400)`],
  ['ride', `clearInterval(__hit); __clear(); __at(228, 72, 0); G.state.save.flags && 0; try { G.horse.own?.(); } catch {}`],
];

let bad = 0;
const all = new Map();
for (const [name, js] of STRETCHES) {
  if (only && only !== name) continue;
  await p.eval(`(() => { ${js}; })()`);
  await p.wait(Number(opt('warm', 6)) * 1000);
  await p.eval('gc()');
  await p.P.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const f0 = await p.eval('__bc.game.frames');
  await p.wait(8000);
  const f1 = await p.eval('__bc.game.frames');
  const { profile } = await p.P.send('HeapProfiler.stopSampling');
  const frames = f1 - f0;
  let total = 0;
  let once = 0;
  const by = new Map();
  const areas = new Map();
  const walk = (n, path) => {
    const c = n.callFrame;
    const at = `${c.functionName || '(nameless)'} ${c.url.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '')}:${c.lineNumber + 1}`;
    if (n.selfSize) {
      // people, beasts and shaders made as they come near: once each, not each frame
      if (ONCE.test(at) || path.some((k) => ONCE.test(k))) {
        once += n.selfSize;
        for (const k of n.children) walk(k, [at, ...path]);
        return;
      }
      total += n.selfSize;
      const chain = [at, ...path];
      const own = chain.find((k) => / \/src\//.test(k)) ?? 'the browser and libraries';
      const area = /renderObject|_renderScene|three_webgpu|three\.nodes/.test(at) || chain.slice(0, 6).some((k) => /_renderScene|_renderObjects|renderObject/.test(k)) ? 'three.js drawing' : own.replace(/^.* \/src\//, '').replace(/:\d+$/, '');
      areas.set(area, (areas.get(area) ?? 0) + n.selfSize);
      if (opt('in', '') && !area.includes(opt('in', ''))) {
        for (const k of n.children) walk(k, [at, ...path]);
        return;
      }
      const key = opt('stack', false) ? [at, ...path.slice(0, 3)].join('\n           < ') : at;
      by.set(key, (by.get(key) ?? 0) + n.selfSize);
      all.set(at, (all.get(at) ?? 0) + n.selfSize / frames);
    }
    for (const k of n.children) walk(k, [at, ...path]);
  };
  walk(profile.head, []);
  const per = total / frames;
  if (per > LIMIT) bad++;
  console.log(`${per > LIMIT ? 'FAIL' : 'ok  '} ${screen}, ${name}: ${(per / 1024).toFixed(0)} KB a frame (${frames} frames), and ${(once / 1024 / 1024).toFixed(1)} MB once for what came near`);
  if (opt('area', false)) {
    for (const [k, v] of [...areas].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`     ${(v / frames / 1024).toFixed(1).padStart(7)} KB  ${k}`);
    console.log('');
  }
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`     ${(v / frames / 1024).toFixed(1).padStart(7)} KB  ${k}`);
}
await p.close();
process.exit(bad ? 1 : 0);
