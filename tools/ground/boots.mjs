// What the drifter stands on is never taken out of the picture. He is put on the roof or the deck of each car of the
// opening's train, and on two pitched roofs of Main Street; the world is stopped and the camera's fades are forced full
// on. The picture round his boots is then held against the same picture with no fade at all: under `MOST` of it may
// differ. (The old rule, that knew nothing of his boots, is drawn too, to show that the check can fail.)
//   node tools/ground/boots.mjs [phone|desktop] [folder for the pictures]
import { mkdirSync, readFileSync } from 'node:fs';
import { open, sleep } from './page.mjs';
const MOST = 0.03;
const screen = process.argv[2] ?? 'phone';
const dir = process.argv[3] ?? 'tmp/boots';
mkdirSync(dir, { recursive: true });
const p = await open({ screen, query: 'new&opening=roof', session: 'bc-solid-boots' });
// (the page's own copy of the module: after an edit the server hands out a second one under the plain name)
const js = (s) =>
  p.eval(`(async () => { const g = __bc.game, pl = g.player, tr = g.train, T = __bc.THREE;
    const own = performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/render/atmosphere.ts')).at(0) ?? '/src/render/atmosphere.ts';
    const { atmo } = await import(own); ${s} })()`);
const until = async (what) => {
  for (let i = 0; i < 240; i++) {
    if (await p.eval(`!!window.__bc?.game?.player && __bc.input.enabled && ${what}`)) return;
    await sleep(500);
  }
  throw new Error(`never came: ${what}`);
};
let bad = 0;
let seen = 0;

/** Stop the world, draw the three pictures, and say how much is gone round his boots. */
async function judge(tag) {
  await js('g.paused = true;');
  await sleep(150);
  // where his boots are in the picture, and how wide a metre is there
  const at = JSON.parse(
    await js(`const cam = g.cam.camera, q = pl.pos, n = window.__foot; cam.updateMatrixWorld(true);
      const a = q.clone().project(cam), r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(1.1).add(q).project(cam);
      return JSON.stringify({ x: (a.x + 1) / 2, y: (1 - a.y) / 2, w: (r.x - a.x) / 2, foot: n[0] * q.x + n[1] * q.z + n[2], feet: q.y, arm: g.cam.curBoom });`),
  );
  const urls = {};
  for (const [name, set] of [
    ['none', 'atmo.uLensFade.value.set(0, 0, 0); atmo.uLensAt.value.w = 0; atmo.uLensFoot.value.fromArray(window.__foot);'],
    ['old', 'atmo.uLensFade.value.set(1, 1, 1.2); atmo.uLensAt.value.w = 1; atmo.uLensFoot.value.set(0, 0, -1e4);'],
    ['now', 'atmo.uLensFade.value.set(1, 1, 1.2); atmo.uLensAt.value.w = 1; atmo.uLensFoot.value.fromArray(window.__foot);'],
  ]) {
    await js(set);
    await sleep(350);
    const file = `${dir}/${screen}-${tag}-${name}.jpg`;
    await p.save(file, 0.35, 90);
    urls[name] = `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`;
  }
  const share = (a, b) =>
    p.eval(`(async () => {
    const get = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    const p = await get(${JSON.stringify(a)}), q = await get(${JSON.stringify(b)});
    const X = ${at.x} * p.width, Y = ${at.y} * p.height, W = ${at.w} * p.width;
    let n = 0, off = 0;
    for (let y = Math.max(0, Math.round(Y - W * 0.2)); y < Math.min(p.height, Y + W * 0.8); y++) for (let x = Math.max(0, Math.round(X - W)); x < Math.min(p.width, X + W); x++) {
      const k = (y * p.width + x) * 4;
      n++;
      if (Math.abs(p.data[k] - q.data[k]) + Math.abs(p.data[k + 1] - q.data[k + 1]) + Math.abs(p.data[k + 2] - q.data[k + 2]) > 90) off++;
    }
    return off / Math.max(1, n);
  })()`);
  const old = await share(urls.none, urls.old);
  const now = await share(urls.none, urls.now);
  const wrong = now > MOST || Math.abs(at.foot - at.feet) > 0.3;
  if (wrong) bad++;
  if (old > MOST) seen++;
  console.log(`${screen} ${tag}: gone round his boots ${(old * 100).toFixed(1)}% by the old rule, ${(now * 100).toFixed(1)}% now${wrong ? '  BAD' : ''}; arm ${at.arm.toFixed(1)} m, the plane at ${at.foot.toFixed(2)} for boots at ${at.feet.toFixed(2)}`);
  await js('g.paused = false;');
}

try {
  await until('__bc.game.train?.riding && !__bc.game.story.director.scene');
  // (no scene may take the lens off him: the first run of this check looked at a stoker in the cab)
  await js(`const sd = g.story.director; if (sd.scene) sd.cancel(); sd.play = () => false; g.mobs.update = () => {}; document.querySelector('#ui').style.visibility = 'hidden';
  const cam = g.cam, was = cam.update.bind(cam);
  cam.update = (dt, who) => {
    const q = window.__on;
    if (q) {
      const v = tr.vehicles[q.car], w = tr.toWorld(v, new T.Vector3(q.x, q.y, q.z), new T.Vector3());
      if (Math.hypot(w.x - pl.pos.x, w.z - pl.pos.z) > 0.6) { pl.placeUnchecked(w.x, w.y, w.z); pl.mode = 'move'; tr.riding = v; }
      cam.yaw = v.yaw; cam.pitch = -0.2;
    }
    was(dt, who);
    window.__foot = atmo.uLensFoot.value.toArray();
  };`);
  const cars = JSON.parse(await js(`return JSON.stringify(tr.vehicles.map((v, i) => { const d = v.model.decks.reduce((a, b) => (b.y > a.y ? b : a)); return { i, kind: v.model.kind, y: d.y, z: d.minZ + (d.maxZ - d.minZ) * 0.4 }; }))`));
  for (const c of cars.filter((k) => k.kind !== 'loco')) {
    await js(`for (const w of [...(g.cam.director.asks?.keys?.() ?? [])]) g.cam.director.drop(w); window.__on = { car: ${c.i}, x: 0.3, y: ${c.y + 0.05}, z: ${c.z} };`);
    await sleep(1500);
    await judge(`${c.i}-${c.kind}`);
  }

  // the pitched roofs: he looks up the slope, down it, and along the ridge
  await p.go('play&opening=none');
  await until('true');
  await js(`document.querySelector('#ui').style.visibility = 'hidden'; const cam = g.cam, was = cam.update.bind(cam);
  cam.update = (dt, who) => { if (window.__yaw !== undefined) { cam.yaw = window.__yaw; cam.pitch = -0.2; } was(dt, who); window.__foot = atmo.uLensFoot.value.toArray(); };`);
  for (const [x, z] of [[212, 86.5], [245, 109]]) {
    for (const [side, turn] of [['up', 0], ['down', Math.PI], ['along', Math.PI / 2]]) {
      const pitch = await js(`const h = g.terrain.heightAt(${x}, ${z}); g.physics.ensureTerrain({ x: ${x}, y: h, z: ${z} });
      const y = (a, b) => g.physics.groundY(a, h + 14, b, 14.5), gx = y(${x} + 0.5, ${z}) - y(${x} - 0.5, ${z}), gz = y(${x}, ${z} + 0.5) - y(${x}, ${z} - 0.5);
      window.__yaw = Math.atan2(gx, gz) + ${turn}; pl.teleport(${x}, y(${x}, ${z}) + 0.05, ${z}, window.__yaw, false); return Math.hypot(gx, gz).toFixed(2);`);
      await sleep(1500);
      await judge(`roof-${x}-${z}-pitch-${pitch}-${side}`);
    }
  }
  for (const l of new Set(p.lines)) console.log('console:', l.slice(0, 200));
} finally {
  await p.close();
}
if (!seen) console.log('BAD: not even the old rule took anything away, so this says nothing');
console.log(bad ? `${bad} BAD` : 'nothing he stands on is gone');
process.exitCode = bad || !seen ? 1 : 0;
