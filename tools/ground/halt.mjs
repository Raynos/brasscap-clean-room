// The train at the Halt, as the opening leaves you there: stand still on the
// platform while it goes by, and count what gets between the lens and the
// drifter. (The Judge saw cars cut across the picture and a yellow slab fill
// the bottom third.) The page takes the counts itself, every frame drawn.
//
//   node tools/ground/halt.mjs [phone|phoneWide|desktop] [--turn=<radians>] [--at=<x>,<y>,<z>,<view>] [--before] [--out=<dir>]
//
// --at: stand there and look that way instead of where the opening ends (262.3,21.8,209.3,-3.11 was its end until the sixth merge).
// --before: without the rule that keeps the lens off a line with a train on it (src/game/gauge.ts).
import { mkdirSync } from 'node:fs';
import { open, sleep } from './page.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const screen = process.argv[2]?.startsWith('--') ? 'phone' : (process.argv[2] ?? 'phone');
const out = arg('out', null);
if (out) mkdirSync(out, { recursive: true });
const p = await open({ screen, query: 'new&opening=river' });
const until = async (js, secs) => {
  for (let i = 0; i < secs * 2; i++) {
    if (await p.eval(`!!(${js})`)) return;
    await sleep(500);
  }
  throw new Error(`never: ${js}`);
};
// (the bank, the river scene, and the stick given back)
await until(`__bc.game.story.director.scene?.id === 'river'`, 120);
await until(`!__bc.game.story.director.scene && __bc.input.enabled`, 180);
if (process.argv.includes('--before')) await p.eval(`(__bc.game.cam.keepOff = null)`);
await sleep(3000);
const spot = arg('at', null)?.split(',').map(Number);
if (spot) await p.eval(`(() => { const g = __bc.game; g.player.teleport(${spot[0]}, ${spot[1]}, ${spot[2]}, ${spot[3]}, true); g.cam.yaw = ${spot[3]}; })()`);
await p.eval(`__bc.game.cam.yaw += ${Number(arg('turn', 0))}`);
await sleep(1500);
await p.eval(`(() => {
  const g = __bc.game, T = __bc.THREE;
  const a = new T.Vector3(), b = new T.Vector3(), l = new T.Vector3(), ray = new T.Raycaster(), n2 = new T.Vector2(), box = new T.Box3(), size = new T.Vector3();
  const cars = g.train.vehicles.map((v) => { const m = []; v.node.traverse((o) => { const t = Array.isArray(o.material) ? o.material[0] : o.material; if (o.isMesh && o.visible && !(t.transparent && !t.depthWrite)) m.push(o); }); return { v, m }; });
  const log = (window.__halt = { frames: 0, inCar: 0, through: 0, big: 0, worst: 0, least: 9, most: 0, moved: 0, hid: 0, longest: 0, cars: 0, was: null, rows: [] });
  let hidT = 0, last = performance.now();
  // his head and hands, against every thumb's place: the buttons on the glass, the prompt, the stick
  const bones = [];
  g.player.human.root.traverse((o) => { if (o.isBone && /^(head|handL|handR)$/.test(o.name)) bones.push(o); });
  const places = () => [...document.querySelectorAll('#ui .btn, #ui .prompt.on .k, #ui .prompt.on .tx, #ui .stick-ring')]
    .filter((e) => { const c = getComputedStyle(e); return !e.classList.contains('off-glass') && !e.classList.contains('hide') && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05; })
    .map((e) => [String(e.className), e.getBoundingClientRect()]).filter(([, r]) => r.width > 4 && r.height > 4);
  let rects = places();
  setInterval(() => (rects = places()), 500);
  log.names = rects.map(([n, r]) => n + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
  log.full = g.gfx.camera.position.distanceTo(b.copy(g.player.pos).setY(g.player.pos.y + 1.2));
  log.short = 0; log.under = 0; log.off = 0; log.low = 0; log.who = {}; log.bones = bones.length;
  // (light is not a thing in the way: the lamp's beam is left out. What the lens mask fades is still counted here: look at the pictures)
  const tick = () => {
    const now = performance.now(), dt = (now - last) / 1000; last = now;
    const cam = g.gfx.camera, pl = g.player;
    cam.updateMatrixWorld(true);
    a.copy(cam.position); b.copy(pl.pos).y += 1.2;
    let near = null, nd = 1e9;
    for (const c of cars) { const d = c.v.pos.distanceTo(pl.pos); if (d < nd) { nd = d; near = c; } }
    const list = cars.filter((c) => c.v.pos.distanceTo(pl.pos) < 26).flatMap((c) => c.m);
    log.frames++;
    if (list.length) log.cars++;
    // the lens inside the length and breadth of a car, under its roof?
    let inside = false;
    for (const c of cars) { if (c.v.pos.distanceTo(a) > 16) continue; g.train.toLocal(c.v, a, l); if (Math.abs(l.x) < 1.35 && l.z < c.v.front && l.z > c.v.rear && l.y > 0.2 && l.y < 3.2) inside = true; }
    if (inside) log.inCar++;
    // a car between the lens and him
    ray.camera = cam; ray.set(a, l.copy(b).sub(a).normalize()); ray.far = a.distanceTo(b) - 0.35; ray.near = 0;
    const cut = list.length ? ray.intersectObjects(list, false).length > 0 : false;
    if (cut) { log.through++; hidT += dt; log.longest = Math.max(log.longest, hidT); } else hidT = 0;
    // the share of the picture that is car within 1.2 m
    let hit = 0, all = 0;
    if (list.length) for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) { all++; n2.set((i + 0.5) / 4 - 1, (j + 0.5) / 6 - 1); ray.setFromCamera(n2, cam); ray.near = 0; ray.far = 1.2; if (ray.intersectObjects(list, false).length) hit++; }
    const share = all ? hit / all : 0;
    if (share > 0.15) log.big++;
    log.worst = Math.max(log.worst, share);
    const arm = a.distanceTo(b);
    log.least = Math.min(log.least, arm); log.most = Math.max(log.most, arm);
    if (log.was) { const m = a.distanceTo(log.was); if (m > log.moved) { log.moved = m; log.movedAt = +(g.train.wrap(g.train.s - g.train.haltS)).toFixed(0); } }
    log.was = (log.was ?? a.clone()).copy(a);
    // (while the train holds the arm short; the ordinary stand is another matter)
    if (list.length && a.distanceTo(b) < log.full - 0.4) {
      log.short++;
      let under = false, off = false;
      for (const o of bones) {
        o.getWorldPosition(l).project(cam);
        const x = (l.x * 0.5 + 0.5) * innerWidth, y = (0.5 - l.y * 0.5) * innerHeight;
        if (x < 8 || x > innerWidth - 8 || y < 8 || y > innerHeight - 8) off = true;
        log.low = Math.max(log.low, y / innerHeight);
        for (const [n, r] of rects) if (x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 8) { under = true; const k = o.name + ' under ' + n; log.who[k] = (log.who[k] ?? 0) + 1; }
      }
      if (under) log.under++;
      if (off) log.off++;
    }
    if (inside || cut || share > 0.15) log.rows.push([+now.toFixed(0), inside, cut, +share.toFixed(2), +arm.toFixed(2)]);
    window.__now = { inside, cut, share, arm, nd };
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})()`);
if (out) await p.save(`${out}/0-before.jpg`, 0.5, 72);
const at = JSON.parse(await p.eval(`JSON.stringify({ at: __bc.game.player.pos.toArray().map((v) => +v.toFixed(1)), lens: __bc.game.gfx.camera.position.toArray().map((v) => +v.toFixed(1)), yaw: +__bc.game.cam.yaw.toFixed(2) })`));
console.log(`stands at ${at.at}, lens ${at.lens}, view ${at.yaw}`);
await p.eval(`(() => { const t = __bc.game.train; t.jump(t.haltS - 70); })()`);
let shots = 0;
for (let i = 0; i < 400; i++) {
  const s = JSON.parse(await p.eval(`JSON.stringify({ ...__now, by: +(__bc.game.train.wrap(__bc.game.train.s - __bc.game.train.haltS)).toFixed(0), v: +__bc.game.train.speed.toFixed(1) })`));
  if (out && (s.cut || s.inside || s.share > 0.15 || i % 8 === 0) && shots < 40) await p.save(`${out}/${String(++shots).padStart(2, '0')}-${s.by}m${s.cut ? '-cut' : ''}${s.inside ? '-inside' : ''}.jpg`, 0.5, 72);
  if (s.by > 130 && s.by < 1000) break;
  await sleep(150);
}
const r = JSON.parse(await p.eval(`JSON.stringify({ ...__halt, was: 0, rows: __halt.rows.slice(0, 12) })`));
console.log(`${screen}: ${r.frames} frames, ${r.cars} with a car near`);
console.log(`lens inside a car: ${r.inCar}; a car between the lens and him: ${r.through} (longest ${r.longest.toFixed(2)} s); a car within 1.2 m over 15% of the picture: ${r.big} (worst ${(r.worst * 100).toFixed(0)}%)`);
console.log(`arm ${r.least.toFixed(2)} to ${r.most.toFixed(2)} m; the lens's longest move in one frame ${r.moved.toFixed(2)} m (train at ${r.movedAt})`);
if (screen !== 'desktop') {
  console.log(`head or a hand within 8 px of a thumb's place: ${r.under} frames of the ${r.short} with the arm held short (${r.bones} bones watched); off the picture: ${r.off}; the lowest of them ${(r.low * 100).toFixed(0)}% down`);
  for (const [k, n] of Object.entries(r.who)) console.log(`  ${k}: ${n}`);
  console.log(`  places: ${r.names.join(' | ')}`);
}
for (const l of new Set(p.lines)) console.log('console:', l.slice(0, 200));
await p.close();
process.exit(r.inCar + r.through + r.big ? 1 : 0);
