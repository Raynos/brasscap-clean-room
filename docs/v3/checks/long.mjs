// Garbage a frame, memory over three tours, and every line the console says,
// on the frame clock of lib/clock.js and the built game.
//   node docs/v3/checks/long.mjs [garbage] [memory] [--screen=phone]
// Keeps .shots/checks/long.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, known, launch, load } from './lib/chrome.mjs';

const ROOT = join(HERE, '../../../..');
const OUT = join(ROOT, '.shots/checks');
mkdirSync(OUT, { recursive: true });
const FILE = join(OUT, 'long.json');
const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
known(want, ['garbage', 'memory']);
const on = (id) => !want.length || want.includes(id);
const put = (id, v) => { const all = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}; all[id] = v; writeFileSync(FILE, JSON.stringify(all, null, 1)); console.log(`${id} [load ${load()}]`, JSON.stringify(v).slice(0, 3000)); };
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const METER = readFileSync(join(HERE, 'meter.js'), 'utf8');
const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
const heard = new Map();
const hear = (P, at) => { for (const l of P.lines.splice(0)) { const k = l.replace(/[\d.]{3,}/g, '#').slice(0, 160); const h = heard.get(k) ?? { times: 0, eg: l.slice(0, 400), at }; h.times++; heard.set(k, h); } };
const FOES = `(n) => { const g = __bc.game, p = g.player.pos; for (let i = 0; i < n; i++) { const a = i * 0.7 - 1, x = p.x + Math.sin(a) * 6, z = p.z + Math.cos(a) * 6; const m = g.mobs.spawn(i % 2 ? 'tin_gunhand' : 'tin_cutthroat', x, g.terrain.heightAt(x, z), z, a + 3.1, { camp: 't' + i, level: 3, rare: false }); m.hp = m.maxHp = 99999; m.setAggro(true); m.alerted = true; } }`;
const screens = opt('screen', '') ? [opt('screen', '')] : ['phone', 'desktop'];
try {
  if (on('garbage')) for (const screen of screens) {
    const P = await B.page({ screen });
    await P.open('play&opening=none&lvl=8&gear&horse');
    await P.eval(KIT);
    await P.eval(`setInterval(() => { __bc.game.state.save.hp = __bc.game.state.maxHp; }, 200), 1`);
    const out = {};
    const stretch = async (name, setup, each) => {
      await P.eval(`(() => { const g = __bc.game, k = __k; ${setup} })()`);
      await P.eval(`__jc.step(420, { draw: 2, each: () => { ${each} } })`);
      await P.eval('gc()');
      await P.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
      await P.eval(`__jc.step(480, { draw: 1, each: () => { ${each} } })`);
      const { profile } = await P.send('HeapProfiler.stopSampling');
      let total = 0;
      const by = new Map();
      const walk = (n) => { const c = n.callFrame; if (n.selfSize && !/clock\.js|__jc/.test(c.url)) { total += n.selfSize; const k = `${c.functionName || '(nameless)'} ${c.url.replace(/^.*\//, '').replace(/-[\w-]{8}\.js/, '')}:${c.lineNumber + 1}:${c.columnNumber}`; by.set(k, (by.get(k) ?? 0) + n.selfSize); } for (const k of n.children) walk(k); };
      walk(profile.head);
      out[name] = { kbAFrame: +(total / 480 / 1024).toFixed(0), top: [...by].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${(v / 480 / 1024).toFixed(1)}`) };
    };
    await stretch('stand', `k.clear(); k.at(300, k.ground(300, 60) + 0.1, 60)`, '');
    await stretch('walk', `k.at(228, k.ground(228, 40) + 0.1, 40); __bc.input.inject.move(0, 1)`, '');
    await stretch('fight', `k.at(300, k.ground(300, 60) + 0.1, 60); (${FOES})(4)`, '__k.fight({ blade: true, keep: true })');
    await stretch('guns', `k.clear(); k.at(300, k.ground(300, 60) + 0.1, 60); (${FOES})(4)`, '__k.fight({ keep: true })');
    await stretch('ride', `k.clear(); k.at(300, k.ground(300, 60) + 0.1, 60); const p = g.player.pos; g.horse.warp(p.x + 1.4, p.y, p.z, 0); __bc.input.inject.move(0, 0); setTimeout(() => __bc.input.inject.tap('mount'), 400); setTimeout(() => __bc.input.inject.move(0, 1), 2500)`, '');
    out.mounted = await P.eval('__bc.game.horse.mounted');
    if (!out.mounted) throw new Error('no number for ride: he never got into the saddle');
    hear(P, 'garbage ' + screen);
    put('garbage_' + screen, out);
    await P.close();
  }

  if (on('memory')) for (const screen of screens) {
    const P = await B.page({ screen, before: METER });
    await P.open('play&opening=none&lvl=8&gear&horse');
    await P.eval(KIT);
    const camps = JSON.parse(await P.eval(`JSON.stringify([...new Map(__bc.game.mobs.spawns.filter((s) => s.s.camp && s.s.y == null).map((s) => [s.s.camp.split('.')[0], [s.s.camp, s.s.x, s.s.z]])).values()])`));
    if (camps.length < 5) throw new Error(`a tour of ${camps.length} camps is no tour`);
    const mem = async (name) => {
      await P.eval(`(() => { const g = __bc.game, k = __k; k.at(228, k.ground(228, 72) + 0.1, 72); __bc.input.inject.move(0, 0); })()`);
      await P.eval('__k.run(40)');
      await P.eval('new Promise((r) => { gc(); gc(); __jc.go(); setTimeout(() => { gc(); __jc.hold(); r(1); }, 1500); })');
      // how many of each kind are still alive anywhere, reachable or not from the game itself
      const alive = async (proto) => {
        const { result } = await P.send('Runtime.evaluate', { expression: proto });
        if (!result.objectId) return null;
        const { objects } = await P.send('Runtime.queryObjects', { prototypeObjectId: result.objectId, objectGroup: 'count' });
        const n = await P.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function () { return this.length; }', returnByValue: true });
        await P.send('Runtime.releaseObjectGroup', { objectGroup: 'count' });
        return n.result.value;
      };
      await P.eval(`window.__mobProto ??= Object.getPrototypeOf(__bc.game.mobs.list[0] ?? {}), 1`);
      const kinds = { foes: await alive('__mobProto'), things: await alive('__bc.THREE.Object3D.prototype'), shapes: await alive('__bc.THREE.BufferGeometry.prototype'), looks: await alive('__bc.THREE.Material.prototype'), pictures: await alive('__bc.THREE.Texture.prototype') };
      const { nodes, jsEventListeners } = await P.send('Memory.getDOMCounters');
      const m = JSON.parse(await P.eval(`JSON.stringify({ heap: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), chip: +((__m.buf + __m.tex) / 1048576).toFixed(1), buffers: __m.nBuf, textures: __m.nTex, geometries: __bc.game.gfx.renderer.info.memory.geometries, peak: +(__m.peak / 1048576).toFixed(0), mobs: __bc.game.mobs.list.length })`));
      return { name, ...m, ...kinds, dom: nodes, hears: jsEventListeners };
    };
    const rows = [await mem('start')];
    let most = 0;
    for (let tour = 1; tour <= 3; tour++) {
      for (const [camp, x, z] of camps) {
        await P.eval(`(() => { const g = __bc.game, k = __k; g.player.mode = 'move'; k.at(${x} + 6, k.ground(${x} + 6, ${z}) + 0.1, ${z}, -1.57); g.state.save.hp = g.state.maxHp; for (const m of g.mobs.list) if (m.camp === '${camp}') m.setAggro(true); })()`);
        most = Math.max(most, await P.eval(`(async () => { await __k.run(9, () => __k.fight({ keep: true, blade: __bc.game.time % 6 < 3 })); __bc.input.inject.move(0, 1); await __k.run(5); return performance.memory.usedJSHeapSize / 1048576; })()`));
        hear(P, `tour ${tour}, ${camp}, ${screen}`);
      }
      // every window of the book, opened and shut
      for (const a of ['bags', 'character', 'quests', 'map']) await P.eval(`(async () => { __bc.input.inject.tap('${a}'); await __jc.step(40, { draw: 8 }); __bc.input.inject.tap('${a}'); await __jc.step(30, { draw: 8 }); })()`);
      rows.push(await mem('tour ' + tour));
      console.log(JSON.stringify(rows.at(-1)));
    }
    put('memory_' + screen, { places: camps.length, minutesATour: +((camps.length * 14) / 60).toFixed(1), growth1to3: { heap: +(rows[3].heap - rows[1].heap).toFixed(1), chip: +(rows[3].chip - rows[1].chip).toFixed(1) }, highest: Math.round(most), rows });
    await P.close();
  }
  put('console_long', [...heard.values()]);
} finally { await B.close(); }
