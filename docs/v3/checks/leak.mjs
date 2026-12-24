// What stays alive after its body has left the game, and what still holds it.
//   node docs/v3/checks/leak.mjs [--screen=phone] [--tours=2]
// Tours the camps as long.mjs does, asks Chromium for every scene object alive,
// and sorts the ones that hang from no scene by what they are; then counts the
// "dispose" listeners on each shape and look, which is where three keeps a drawn thing.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch, load } from './lib/chrome.mjs';
import { snapshot } from './lib/snapshot.mjs';

const OUT = join(HERE, '../../../..', '.shots/checks');
mkdirSync(OUT, { recursive: true });
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });

const SORT = `function () {
  const T = __bc.THREE, live = __bc.game.gfx.scene;
  const root = (o) => { while (o.parent) o = o.parent; return o; };
  const label = (o) => {
    let kids = 0, skin = 0; o.traverse((c) => { kids++; if (c.isSkinnedMesh) skin++; });
    return [o.type, o.name || '-', o.geometry?.name || '', o.material?.name || '', 'of ' + kids, skin ? skin + ' skinned' : ''].filter(Boolean).join(' ');
  };
  const roots = new Map(); let inScene = 0;
  for (const o of this) { if (!Object.hasOwn(o, "children")) continue; const r = root(o); if (r === live) { inScene++; continue; } roots.set(r, (roots.get(r) ?? 0) + 1); }
  const by = {};
  for (const [r, n] of roots) { const k = label(r); (by[k] ??= { roots: 0, things: 0 }).roots++; by[k].things += n; }
  return JSON.stringify({ alive: this.length, inScene, loose: this.length - inScene, kinds: Object.entries(by).sort((a, b) => b[1].things - a[1].things).slice(0, 14).map(([k, v]) => k + ': ' + v.roots + ' roots, ' + v.things + ' things') });
}`;
const LISTEN = `function () {
  const rows = this.filter((o) => Object.hasOwn(o, "uuid")).map((o) => [o._listeners?.dispose?.length ?? 0, o.type, o.name || '-', o.uuid.slice(0, 4)]).sort((a, b) => b[0] - a[0]);
  return JSON.stringify({ count: rows.length, listeners: rows.reduce((s, r) => s + r[0], 0), most: rows.slice(0, 8).map((r) => r.join(' ')) });
}`;

try {
  const P = await B.page({ screen: opt('screen', 'phone') });
  await P.open('play&opening=none&lvl=8&gear&horse');
  await P.eval(KIT);
  const ask = async (proto, fn) => {
    const { result } = await P.send('Runtime.evaluate', { expression: proto });
    const { objects } = await P.send('Runtime.queryObjects', { prototypeObjectId: result.objectId, objectGroup: 'leak' });
    const r = await P.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: fn, returnByValue: true });
    await P.send('Runtime.releaseObjectGroup', { objectGroup: 'leak' });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
    return JSON.parse(r.result.value);
  };
  const camps = JSON.parse(await P.eval(`JSON.stringify([...new Map(__bc.game.mobs.spawns.filter((s) => s.s.camp && s.s.y == null).map((s) => [s.s.camp.split('.')[0], [s.s.camp, s.s.x, s.s.z]])).values()])`));
  if (camps.length < 5) throw new Error(`a tour of ${camps.length} camps is no tour`);
  const look = async (name) => {
    await P.eval(`(() => { const g = __bc.game, k = __k; k.at(228, k.ground(228, 72) + 0.1, 72); __bc.input.inject.move(0, 0); })()`);
    // (counted twice: as he walks away, and once any sweep of the game's own has had its time: render/letgo.ts waits 25 s, looking every 3)
    await P.eval('__k.run(8)');
    await P.eval('new Promise((r) => { gc(); gc(); __jc.go(); setTimeout(() => { gc(); __jc.hold(); r(1); }, 1500); })');
    const soon = await ask('__bc.THREE.Object3D.prototype', SORT), soonHeap = +(await P.eval('performance.memory.usedJSHeapSize / 1048576')).toFixed(1);
    await P.eval('__k.run(32)');
    await P.eval('new Promise((r) => { gc(); gc(); __jc.go(); setTimeout(() => { gc(); __jc.hold(); r(1); }, 1500); })');
    const row = { name, load: load(), at8s: { heap: soonHeap, loose: soon.loose, kinds: soon.kinds.slice(0, 3) }, heap: +(await P.eval('performance.memory.usedJSHeapSize / 1048576')).toFixed(1), mobs: await P.eval('__bc.game.mobs.list.length'), things: await ask('__bc.THREE.Object3D.prototype', SORT), shapes: await ask('__bc.THREE.BufferGeometry.prototype', LISTEN), looks: await ask('__bc.THREE.Material.prototype', LISTEN) };
    console.log(JSON.stringify(row, null, 1));
    return row;
  };
  const rows = [await look('start')];
  for (let tour = 1; tour <= +opt('tours', 2); tour++) {
    for (const [camp, x, z] of camps) await P.eval(`(async () => { const g = __bc.game, k = __k; g.player.mode = 'move'; k.at(${x} + 6, k.ground(${x} + 6, ${z}) + 0.1, ${z}, -1.57); g.state.save.hp = g.state.maxHp; for (const m of g.mobs.list) if (m.camp === '${camp}') m.setAggro(true); await k.run(9, () => k.fight({ keep: true, blade: g.time % 6 < 3 })); __bc.input.inject.move(0, 1); await k.run(5); })()`);
    rows.push(await look('tour ' + tour));
  }
  // who holds three of the loose bodies: the shortest chain from the page to each
  const { result: all } = await P.send('Runtime.evaluate', { expression: '__bc.THREE.Object3D.prototype' });
  const { objects } = await P.send('Runtime.queryObjects', { prototypeObjectId: all.objectId, objectGroup: 'pick' });
  const ids = [];
  for (const n of [0, 0.5, 0.95]) {
    const one = await P.send('Runtime.callFunctionOn', { objectId: objects.objectId, objectGroup: 'pick', functionDeclaration: `function (n) { const live = __bc.game.gfx.scene, set = new Set(); for (const o of this) { if (!Object.hasOwn(o, 'children')) continue; let r = o; while (r.parent) r = r.parent; if (r !== live && r.type === 'Group') { let k = 0; r.traverse(() => k++); if (k > 20) set.add(r); } } const a = [...set]; return a[Math.floor(n * a.length)]; }`, arguments: [{ value: n }] });
    if (one.result.objectId) { const tag = '__loose' + ids.length; await P.send('Runtime.callFunctionOn', { objectId: one.result.objectId, functionDeclaration: 'function (t) { this[t] = { t }; }', arguments: [{ value: tag }] }); ids.push(tag); }
  }
  await P.send('Runtime.releaseObjectGroup', { objectGroup: 'pick' });
  const S = await snapshot(P);
  const chains = ids.map((id) => ({ id, path: S.path(id), holders: S.holders(id) }));
  console.log(JSON.stringify({ name: 'chains', nodes: S.count, chains }, null, 1));
  rows.push({ name: 'chains', chains });
  // the proof: each loose mesh says 'dispose' for itself, which is all three asks for, and count again
  const SAY = `function () { const live = __bc.game.gfx.scene; let n = 0; for (const o of this) { if (!Object.hasOwn(o, 'children') || !o.isMesh) continue; let r = o; while (r.parent) r = r.parent; if (r === live || r.type !== 'Group') continue; o.dispatchEvent({ type: 'dispose' }); n++; } return JSON.stringify(n); }`;
  const said = await ask('__bc.THREE.Object3D.prototype', SAY);
  await P.eval('new Promise((r) => { __jc.go(); gc(); gc(); setTimeout(() => { gc(); __jc.hold(); r(1); }, 1500); })');
  const after = { name: 'said dispose', said, heap: +(await P.eval('performance.memory.usedJSHeapSize / 1048576')).toFixed(1), things: await ask('__bc.THREE.Object3D.prototype', SORT) };
  console.log(JSON.stringify(after, null, 1));
  rows.push(after);
  writeFileSync(join(OUT, 'leak.json'), JSON.stringify(rows, null, 1));
} finally { await B.close(); }
