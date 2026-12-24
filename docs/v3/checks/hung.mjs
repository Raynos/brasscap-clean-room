// What hangs in the real scene and was made never to be left out (`frustumCulled` false: fires, ropes, kegs, sparks), and is
// it left alone? src/render/movers.ts gives every body a sphere about its bones, and what the body wears the same sphere. A
// thing it takes for clothing and is not is left out by where some body stands: gone, in full view. So in the game, for each
// mesh: what is culled by a sphere it was given must be a body with bones, or hang on such a body, and be inside that sphere.
//   node docs/v3/checks/hung.mjs [street|lou|bess|hobb|deacon|crowe|thunder|queen ...] [--screen=phone]
// JUDGE_URL: the server. A foe the story has not brought there yet is put beside him. Ends with 1 if anything is wrong. Headless it cannot be: only the rock and the boxes are built there.
import { launch } from './lib/chrome.mjs';

const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const SCREEN = args.find((a) => a.startsWith('--screen='))?.slice(9) ?? 'phone';
const PLACES = {
  street: [228, null, 72],
  lou: [309, 17.4, 233, 'elite_lariat_lou', 10],
  hobb: [84.6, 18.5, 346, 'boss_ma_hobb', 12],
  deacon: [84, 336.2, 219.2, 'boss_deacon', 7],
  crowe: [384, 6.3, 422, 'boss_crowe', 16],
  thunder: [334, 251, 412, 'boss_old_thunder', 20],
  bess: [7, null, null, 'boss_bess', 11],
  queen: [5, null, null, 'boss_silver_queen', 17],
};

/** In the page: every mesh of the scene that is judged by a sphere of its own, and every one that is never left out. */
const LOOK = `(() => {
  const { scene } = __bc.game.gfx, V = __bc.THREE.Vector3, at = new V(), c = new V(), wrong = [], free = {};
  let bodies = 0, worn = 0;
  const name = (o) => { const n = []; for (let p = o; p && p !== scene; p = p.parent) n.unshift(p.name || p.type); return n.slice(-3).join('/') + ' (' + (o.material?.name || o.material?.type || '') + ')'; };
  const boned = (o) => o.isSkinnedMesh && o.skeleton?.bones.length > 0;
  scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine) return;
    const top = o.parent === scene;
    if (!o.frustumCulled) { if (top) free[name(o)] = (free[name(o)] ?? 0) + 1; return; }
    const own = Object.hasOwn(o, 'boundingSphere') && o.boundingSphere;
    if (o.isSkinnedMesh) {
      bodies++;
      if (!own) return;
      if (!boned(o)) return void wrong.push('no bones, and culled: ' + name(o));
      if (top) wrong.push('a body straight on the scene, all beside it is its clothing: ' + name(o));
      return;
    }
    if (!own || o.isInstancedMesh || o.isBatchedMesh) return;
    // (one of each kind, held up so that its program is ready: src/game/samples.ts)
    for (let p = o.parent; p; p = p.parent) if (p.name === 'samples') return;
    worn++;
    let body = null;
    for (let p = o.parent; p && p !== scene && !body; p = p.parent) body = p.children.find(boned);
    if (!body) return void wrong.push('nobody wears it, and it goes by a body: ' + name(o));
    if (o.geometry.isInstancedBufferGeometry) wrong.push('many in one, judged as one small thing: ' + name(o));
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    c.copy(own.center).applyMatrix4(o.matrixWorld); at.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    // (nothing measured yet)
    if (own.radius < 0) return;
    const r = own.radius * o.matrixWorld.getMaxScaleOnAxis();
    // (a body is measured a frame late)
    if (c.distanceTo(at) > r + 1) wrong.push('is ' + c.distanceTo(at).toFixed(1) + ' m from a sphere of ' + r.toFixed(1) + ': ' + name(o));
  });
  return { bodies, worn, wrong, free };
})()`;

let bad = 0;
const B = await launch({ flags: [] });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
try {
  for (const place of want.length ? want : ['street']) {
    const [x, y, z, foe, lvl = 8] = PLACES[place];
    const P = await B.page({ screen: SCREEN, clock: false });
    await P.open(`play&bosses=all&opening=none&lvl=${lvl}&gear`, { hold: false, frames: 30 });
    await P.eval(`(() => { const g = __bc.game; ${
      z === null
        ? `const v = g.train.vehicles[${x}]; g.player.teleport(v.pos.x, v.pos.y + 4.6, v.pos.z, v.yaw, true);`
        : `const y = ${y} ?? g.terrain.heightAt(${x}, ${z}) + 0.2; g.physics.ensureTerrain({ x: ${x}, y, z: ${z} }); g.player.teleport(${x}, y, ${z}, 0, true);`
    } return 1; })()`);
    // the fight is begun, or its fires and ropes are not there; and looked at more than once, since things come and go
    const wrong = new Set();
    let last;
    for (let i = 0; i < 6; i++) {
      await P.eval(`(async () => { const g = __bc.game, p = g.player.pos; let b = ${foe ? `g.mobs.list.find((m) => m.def.id === '${foe}')` : 'null'}; if (!b && ${i === 1 && !!foe}) b = g.mobs.spawn('${foe}', p.x + 6, p.y + 0.3, p.z); if (b) { b.setAggro(true); b.alerted = true; } await new Promise((ok) => setTimeout(ok, 2000)); return 1; })()`);
      last = JSON.parse(await P.eval(`JSON.stringify(${LOOK})`));
      for (const w of last.wrong) wrong.add(w);
    }
    const here = foe ? await P.eval(`+!!__bc.game.mobs.list.find((m) => m.def.id === '${foe}')`) : 1;
    console.log(`${place}: ${last.bodies} bodies, ${last.worn} worn; ${here ? '' : 'THE FOE IS NOT HERE; '}${wrong.size} wrong`);
    for (const w of wrong) console.log('  WRONG', w);
    console.log('  never left out, on the scene itself:', Object.entries(last.free).map(([n, c]) => (c > 1 ? `${c} ` : '') + n).join(', ') || 'nothing');
    bad += wrong.size + (here ? 0 : 1);
    await P.close?.();
  }
} finally {
  await B.close();
}
process.exitCode = bad ? 1 : 0;
