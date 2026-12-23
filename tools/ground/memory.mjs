// What the game holds on to: at Main Street, and after minutes of walking and
// riding (docs/V3-MASTER-PLAN.md section 4: nothing more after three tours).
//
//   node tools/ground/memory.mjs [phone|desktop] [--tours=3] [--who: what grew, by kind and by place of making] [--q=...]
//
// A tour is some 200 s: the town's streets on foot, seven roads in the saddle,
// the camps on the floor, the mines, a fight; then back to the same spot on
// Main Street, everything let go collected, and a reading:
//   script   the page's own objects
//   arrays   what those objects hold outside the heap: arrays, and Rapier's memory
//   buffers  graphics buffers made and not given back, counted as the page asks for them
//   textures the same for textures, every size and layer
// It counts what was asked for. What the driver adds, what Safari does with
// the same calls, and when iOS shuts the page, it cannot see. Ends 1 if the
// last tour left more than the one before it.
import { open } from './page.mjs';

const args = process.argv.slice(2);
const screen = args.find((a) => !a.startsWith('--')) ?? 'phone';
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? (args.includes(`--${n}`) ? true : d);
const TOURS = Number(opt('tours', 3));
/** Growth that counts, MB, from one tour to the next. */
const SLACK = 1.5;

const INIT = `(() => {
  const live = new Map(); let n = 0;
  const gone = new FinalizationRegistry((id) => live.delete(id));
  const BPP = { r8unorm: 1, r8uint: 1, r16float: 2, rg8unorm: 2, r32float: 4, r32uint: 4, rg16float: 4, rgba8unorm: 4, 'rgba8unorm-srgb': 4, bgra8unorm: 4, 'bgra8unorm-srgb': 4, rgb10a2unorm: 4, rg11b10ufloat: 4, rgb9e5ufloat: 4, depth16unorm: 2, depth24plus: 4, 'depth24plus-stencil8': 4, depth32float: 4, rg32float: 8, rgba16float: 8, rgba16uint: 8, rgba32float: 16 };
  const where = () => (new Error().stack || '').split('\\n').slice(3, 14).map((l) => (l.match(/at ([^ ]+)/) || [])[1]).filter((f) => f && !/^(http|https)/.test(f)).slice(0, 9).join(' < ');
  const wrap = (P, name, size, kind) => { const was = P[name]; P[name] = function (d) { const o = was.call(this, d); const id = ++n; live.set(id, { kind, bytes: size(d), label: d.label || '', at: window.__who ? where() : '' }); gone.register(o, id, o); o.__mem = id; return o; }; };
  const drop = (P) => { const was = P.destroy; P.destroy = function () { live.delete(this.__mem); return was.call(this); }; };
  if (!('GPUDevice' in window)) return;
  wrap(GPUDevice.prototype, 'createBuffer', (d) => d.size, 'buffers');
  wrap(GPUDevice.prototype, 'createTexture', (d) => {
    const s = d.size; const w = s.width ?? s[0], h = s.height ?? s[1] ?? 1, l = s.depthOrArrayLayers ?? s[2] ?? 1;
    let px = 0; for (let m = 0; m < (d.mipLevelCount ?? 1); m++) px += Math.max(1, w >> m) * Math.max(1, h >> m) * (d.dimension === '3d' ? Math.max(1, l >> m) : l);
    return px * (BPP[d.format] ?? 4) * (d.sampleCount ?? 1);
  }, 'textures');
  drop(GPUBuffer.prototype); drop(GPUTexture.prototype);
  window.__live = live;
  window.__gpu = () => { const s = { buffers: 0, textures: 0, nb: 0, nt: 0 }; for (const v of live.values()) { s[v.kind] += v.bytes; if (v.kind === 'buffers') s.nb++; else s.nt++; } return s; };
})()`;

const p = await open({ screen, query: `play&lvl=8&gear&horse&${opt('q', '')}`, init: `window.__who = ${!!opt('who', false)};` + INIT });

await p.eval(`(async () => {
  const g = __bc.game; window.G = g;
  // (the governor trades sharpness for speed, and a smaller picture would hide what is kept)
  for (const q of g.systems) if (q.constructor.name === 'Governor') q.update = () => {};
  g.gfx.resScale = 1; g.gfx.resize();
  const { ROADS } = await import('/src/world/roads.ts');
  const road = (id, back) => { const r = ROADS.find((q) => q.id === id || q.name === id); const pts = (r.pts ?? r.points).map((q) => [q[0], q.at(-1)]).filter(([x, z]) => x > 6 && z > 6 && x < 494 && z < 494); return back ? pts.reverse() : pts; };
  setInterval(() => { g.state.save.hp = g.state.maxHp; }, 200);
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const floor = (x, z, y) => y ?? g.terrain.heightAt(x, z);
  const at = async (x, z, yaw, y) => { if (g.horse.mounted) { g.horse.dismount(); await sleep(700); } __bc.input.inject.move(0, 0); g.player.teleport(x, floor(x, z, y) + 0.1, z, yaw, true); g.cam.yaw = yaw; g.cam.pitch = -0.1; await sleep(500); };
  // along a line of points, looking where he goes; put on from a snag after three seconds
  const along = async (pts, secs) => {
    let i = 1; const end = performance.now() + secs * 1000; let best = 1e9, since = performance.now();
    while (i < pts.length && performance.now() < end) {
      const P = g.player.pos; const dx = pts[i][0] - P.x, dz = pts[i][1] - P.z; const d = Math.hypot(dx, dz);
      if (d < 4) { i++; best = 1e9; since = performance.now(); continue; }
      if (d < best - 0.5) { best = d; since = performance.now(); }
      if (performance.now() - since > 3000) { window.__snags = (window.__snags ?? 0) + 1; i++; best = 1e9; since = performance.now(); continue; }
      const want = Math.atan2(dx, dz); g.cam.yaw += Math.atan2(Math.sin(want - g.cam.yaw), Math.cos(want - g.cam.yaw)) * 0.25;
      __bc.input.inject.move(0, 1); await sleep(50);
    }
    __bc.input.inject.move(0, 0);
  };
  const ride = async (id, secs, back) => { const pts = road(id, back); const yaw = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); await at(pts[0][0], pts[0][1], yaw); g.horse.call(); for (let i = 0; i < 80 && !g.horse.mounted; i++) { if (i % 6 === 5) g.horse.toggle(); await sleep(100); } window.__rode = (window.__rode ?? 0) + (g.horse.mounted ? 1 : 0); window.__legs = (window.__legs ?? 0) + 1; await along(pts, secs); };
  window.__home = async () => { await at(228, 72, 0); for (const m of [...g.mobs.list]) if (m.camp === 'mem') g.mobs.despawn(m); await sleep(6000); };
  window.__tour = async () => {
    for (const id of ['main_street', 'cross_west', 'mine_road', 'east_lane']) { const pts = road(id); await at(pts[0][0], pts[0][1], 0); await along(pts, 14); }
    await ride('rim_east', 22); await ride('draw_road', 24); await ride('coach_road', 16); await ride('coach_west', 20, false); await ride('boot_hill_road', 14); await ride('ranch_track', 18); await ride('stage_north', 18, true);
    for (const [x, z] of [[262, 272], [354, 276], [126, 372], [397, 193]]) { await at(x, z, 1); await along([[x, z], [x + 12, z + 8]], 6); }
    const D = await import('/src/game/data/dungeon-spawns.ts');
    const under = [...D.MINE_SPAWNS, ...D.MISSION_SPAWNS].flatMap((c) => c.at ?? c.spawns ?? [c]).filter((q) => q.y !== undefined);
    for (let i = 0; i < 4 && under.length; i++) { const q = under[Math.floor((i + 0.5) * under.length / 4)]; await at(q.x, q.z, 0, q.y); await sleep(3500); window.__below = (window.__below ?? 0) + 1; }
    await at(300, 60, 0);
    const P = g.player.pos; for (let i = 0; i < 4; i++) { const m = g.mobs.spawn(i % 2 ? 'tin_gunhand' : 'tin_cutthroat', P.x + i * 2 - 3, P.y, P.z + 7, 3.1, { camp: 'mem', level: 3, rare: false }); if (m) { m.setAggro(true); m.alerted = true; } }
    for (let i = 0; i < 24; i++) { __bc.input.inject.tap('attack'); await sleep(400); }
  };
})()`);

const read = async () => {
  await p.eval('__home()', 60000);
  for (let i = 0; i < 3; i++) await p.P.send('HeapProfiler.collectGarbage');
  await p.wait(400);
  const h = await p.P.send('Runtime.getHeapUsage');
  const g = JSON.parse(await p.eval('JSON.stringify(__gpu())'));
  const i = JSON.parse(await p.eval(`JSON.stringify({ geo: G.gfx.renderer.info.memory.geometries, tex: G.gfx.renderer.info.memory.textures, prog: G.gfx.renderer.info.memory.programs ?? null, mobs: G.mobs.list.length, bodies: G.physics.world.bodies.len(), colliders: G.physics.world.colliders.len(), dom: document.getElementsByTagName('*').length })`));
  const MB = (v) => v / 1048576;
  return { script: MB(h.usedSize), arrays: MB(h.backingStorageSize ?? 0), buffers: MB(g.buffers), textures: MB(g.textures), nb: g.nb, nt: g.nt, ...i };
};
/** How many of each kind of thing the page still holds, whoever holds it. */
const KINDS = ['BufferGeometry', 'Skeleton', 'SkinnedMesh', 'Mesh', 'InstancedMesh', 'Group', 'Material', 'DataTexture', 'BufferAttribute', 'Texture'];
const count = async () => {
  const of = {};
  for (const k of [...KINDS, 'Float32Array', 'Map']) {
    const { result } = await p.P.send('Runtime.evaluate', { expression: k === 'Float32Array' || k === 'Map' ? `${k}.prototype` : `__bc.THREE.${k}.prototype` });
    const q = await p.P.send('Runtime.queryObjects', { prototypeObjectId: result.objectId, objectGroup: 'count' });
    const r = await p.P.send('Runtime.callFunctionOn', { objectId: q.objects.objectId, functionDeclaration: k === 'Float32Array' ? 'function () { let s = 0; const by = new Map(); for (const b of this) { s += b.byteLength; const e = by.get(b.byteLength) ?? 0; by.set(b.byteLength, e + 1); } return { n: this.length, mb: s / 1048576, big: [...by].map(([b, n]) => [b, n]).sort((a, b) => b[0] * b[1] - a[0] * a[1]).slice(0, 14) }; }' : 'function () { return this.length; }', returnByValue: true });
    of[k] = r.result.value;
    await p.P.send('Runtime.releaseObjectGroup', { objectGroup: 'count' });
  }
  return of;
};
const rows = [];
const say = (name, r) => {
  const all = r.script + r.arrays + r.buffers + r.textures;
  const was = rows[rows.length - 1];
  r.all = all;
  console.log(`${name.padEnd(12)} script ${r.script.toFixed(1)}, arrays ${r.arrays.toFixed(1)}, buffers ${r.buffers.toFixed(1)} (${r.nb}), textures ${r.textures.toFixed(1)} (${r.nt}): ${all.toFixed(1)} MB${was ? `, ${all - was.all >= 0 ? '+' : ''}${(all - was.all).toFixed(1)}` : ''} | geometries ${r.geo}, colliders ${r.colliders}, bodies ${r.bodies}, elements ${r.dom}, foes ${r.mobs}`);
  rows.push(r);
};
console.log(`${screen === 'desktop' ? 'desktop' : 'simulated phone'}, Main Street, MB`);
say('at the start', await read());
for (let t = 1; t <= TOURS; t++) {
  const t0 = Date.now();
  await p.eval('__tour()', 900000);
  say(`after tour ${t}`, await read());
  // (what is made on the first tour is mostly things seen for the first time: what grows after that is the fault)
  if (opt('who', false)) {
    console.log('             ' + JSON.stringify(await count()));
    if (t === Number(opt('from', 1))) await p.eval('window.__mark = new Set(__live.keys()); 1');
  }
  console.log(`             ${((Date.now() - t0) / 1000).toFixed(0)} s, ${await p.eval('(window.__rode ?? 0) + " of " + (window.__legs ?? 0) + " roads ridden, " + (window.__snags ?? 0) + " snags, " + (window.__below ?? 0) + " stops under the ground"')}`);
}
if (opt('who', false)) {
  console.log(await p.eval(`(() => { const by = new Map(); for (const [id, v] of __live) if (!__mark.has(id)) { const k = v.kind + ' | ' + v.label.slice(0, 30) + ' | ' + v.at.slice(0, 160); const e = by.get(k) ?? [0, 0]; e[0] += v.bytes; e[1]++; by.set(k, e); } return 'made since the first tour and still held:\\n' + [...by].sort((a, b) => b[1][0] - a[1][0]).slice(0, 25).map(([k, [b, n]]) => (b / 1048576).toFixed(2).padStart(7) + ' MB x' + n + ' ' + k).join('\\n'); })()`));
}
for (const l of [...new Set(p.lines)]) console.log('console: ' + l);
await p.close();
const last = rows.length > 2 ? rows[rows.length - 1].all - rows[rows.length - 2].all : 0;
console.log(last > SLACK ? `the last tour left ${last.toFixed(1)} MB` : 'the last tour left nothing');
process.exit(last > SLACK ? 1 : 0);
