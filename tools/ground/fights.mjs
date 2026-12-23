// "Hero and foe both visible, blades: 95%" and "a killing blow nobody could
// see coming: 0" (docs/V3-MASTER-PLAN.md section 4), from drawn pictures.
//
//   node tools/ground/fights.mjs [phone|desktop] [folder for pictures]
//
// A bot with a blade walks at each camp's foes with the look thumb still (the
// camera has to do the work), and is kept alive. Four times a second the world
// is held and drawn small three times: whole, without him, without the foe the
// fight is with. The pixels that change are how much of each the picture
// shows, against how much their size and distance would give. Every fight is
// scored on its own. Buttons laid over the picture are not counted here.
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, sleep } from './page.mjs';

const screen = process.argv[2] ?? 'phone';
const out = process.argv[3];
/** name, x, z, height of the ground looked for from (null: the top), his level. */
const FIGHTS = [
  ['north_rustlers', 312, 12, null, 3],
  ['lift_rustlers', 206, 160, null, 3],
  ['pruitt_rustlers', 122, 98, null, 3],
  ['siege_south', 420, 300, null, 6],
  ['west_graves', 34, 236, null, 6],
  ['gate_cutthroats', 164, 226, null, 6],
  ['basin_camp', 354, 276, 21, 12],
  ['widows_bend', 264, 270, 21, 12],
  ['gate_rock', 128, 378, 21, 12],
  ['narrows', 392, 196, 21, 12],
];
const SECONDS = 14;
const only = process.env.FIGHT;

const PROBE = `(() => {
  const g = __bc.game, T = __bc.THREE, R = g.gfx.renderer, cam = g.gfx.camera;
  const W = innerWidth < innerHeight ? 100 : 218, H = innerWidth < innerHeight ? 218 : 136;
  const rt = new T.RenderTarget(W, H, { samples: 0 });
  const c = new T.PerspectiveCamera();
  const F = window.__F = { on: false, rows: [], hits: [], seenAt: new Map(), foes: 0 };
  const grab = async (hide) => {
    const off = [];
    if (hide) hide.traverse((o) => { if (o.layers.isEnabled(0)) { off.push(o); o.layers.disable(0); } });
    const was = R.getRenderTarget();
    R.setRenderTarget(rt);
    R.render(g.gfx.scene, c);
    R.setRenderTarget(was);
    for (const o of off) o.layers.enable(0);
    return R.readRenderTargetPixelsAsync(rt, 0, 0, W, H);
  };
  const v = new T.Vector3();
  const size = (p, h, r) => {
    const a = v.set(p.x, p.y, p.z).project(c), ay = a.y, z = a.z;
    const b = v.set(p.x, p.y + h, p.z).project(c), by = b.y;
    const d = c.position.distanceTo(new T.Vector3(p.x, p.y + h / 2, p.z));
    const m = (H / 2) / Math.tan(c.fov * Math.PI / 360) / d; // pixels a metre
    return z > 1 ? 0 : h * m * r * 2 * m * 0.45;
  };
  const diff = (a, b) => { let n = 0; for (let i = 0; i < W * H * 4; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; return n; };
  F.look = async () => {
    const fc = g.fightcam ?? g.systems.find((s) => s.constructor.name === 'FightCam');
    const pl = g.player;
    // the foe the fight is with: the one that means to hit him, else the nearest awake
    let foe = null, best = 1e9;
    for (const m of g.mobs.list) {
      if (m.dead || !m.aggro || m.burrowed) continue;
      const d = Math.hypot(m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z);
      if (d < 9 && d * (m.busy ? 0.7 : 1) < best) { best = d * (m.busy ? 0.7 : 1); foe = m; }
    }
    if (!foe) return null;
    const kept = fc && fc.foe;
    if (kept && !kept.dead) foe = kept;
    g.paused = true;
    c.copy(cam); c.updateMatrixWorld(true);
    const a = await grab(null), b = await grab(pl.human.root), d = await grab(foe.body.root);
    g.paused = false;
    const he = diff(a, b) / Math.max(4, size(pl.pos, 1.8, 0.28)), it = diff(a, d) / Math.max(4, size(foe.wpos, Math.max(0.8, foe.height), Math.max(0.28, foe.radius * 0.8)));
    if (it > 0.2) F.seenAt.set(foe, g.time);
    const row = { t: g.time, he: +he.toFixed(2), it: +it.toFixed(2), d: +Math.hypot(foe.wpos.x - pl.pos.x, foe.wpos.z - pl.pos.z).toFixed(1), id: foe.def.id, yaw: +g.cam.yaw.toFixed(2), b: +Math.atan2(foe.wpos.x - pl.pos.x, foe.wpos.z - pl.pos.z).toFixed(2), boom: +g.cam.curBoom.toFixed(1), crane: +g.cam.crane.toFixed(2) };
    F.rows.push(row);
    return row;
  };
  // every blow that lands: had he half a second of warning in the 1.5 s before it? Either the one who
  // threw it was in the picture (by place: in the lens's view, no rock or wall between), or the dart
  // round the drifter pointed at them (mobs.ts updateIncoming)
  const hurt = g.mobs.hurtPlayer.bind(g.mobs);
  const inView = (m) => { v.set(m.wpos.x, m.wpos.y + m.height * 0.6, m.wpos.z); const from = cam.position.clone(); const clear = g.physics.lineOfSight(from, v.clone()); v.project(cam); return clear && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; };
  g.mobs.hurtPlayer = (m, k, o) => { const r = hurt(m, k, o); if (r && F.on) { const w = (F.view.get(m) ?? []).filter((e) => g.time - e.t < 1.5); const sum = (k) => +w.filter((e) => e[k]).reduce((a, e) => a + e.dt, 0).toFixed(2); F.hits.push({ id: m.def.id, inPicture: sum('see'), warned: sum('any'), kind: o && o.kind }); } return r; };
  F.view = new Map();
  let was = 0, last = g.time;
  const bot = () => {
    requestAnimationFrame(bot);
    if (!F.on || g.paused) return;
    g.state.save.hp = g.state.maxHp;
    let foe = null, best = 1e9;
    const dt = g.time - last;
    last = g.time;
    const marked = new Set(g.mobs.incoming.map((i) => i.uid));
    for (const m of g.mobs.list) {
      if (m.dead || m.burrowed) continue;
      if (m.aggro) {
        const see = inView(m), any = see || marked.has(m.uid);
        let l = F.view.get(m);
        if (!l) F.view.set(m, (l = []));
        l.push({ t: g.time, dt, see, any });
        if (l.length > 200) l.splice(0, 100);
      }
      const d = Math.hypot(m.wpos.x - g.player.pos.x, m.wpos.z - g.player.pos.z);
      if (d < best && d < 25) { best = d; foe = m; }
    }
    F.foes = foe ? 1 : 0;
    if (!foe) { __bc.input.inject.move(0, 0); return; }
    const h = Math.atan2(foe.wpos.x - g.player.pos.x, foe.wpos.z - g.player.pos.z) - g.cam.yaw;
    const k = best > 1.7 ? 1 : 0;
    __bc.input.inject.move(-Math.sin(h) * k, Math.cos(h) * k);
    if (best < 2.4 && g.time - was > 0.45) { was = g.time; __bc.input.inject.tap('attack'); }
  };
  bot();
  return 1;
})()`;

const p = await open({ screen, query: 'play' });
await p.wait(800);
await p.eval(PROBE);
let bad = 0;
let blind = 0;
const all = [];
for (const [name, x, z, from, level] of FIGHTS) {
  if (only && only !== name) continue;
  await p.eval(`(() => { const g=__bc.game,F=__F; F.rows=[]; F.hits=[]; F.seenAt.clear(); g.state.save.level=${level}; const r=7,a=2.1; const sx=${x}+Math.sin(a)*r, sz=${z}+Math.cos(a)*r; const top=g.terrain.heightAt(sx,sz); const y=${from === null} ? top : Math.max(-50, g.physics.groundY(sx,${from ?? 0}+4,sz,12)); g.player.teleport(sx,(y>-49?y:top)+0.1,sz,a+Math.PI,true); g.cam.yaw=a+Math.PI; g.cam.pitch=-0.12; F.on=true; })()`);
  await p.wait(1200);
  const until = Date.now() + SECONDS * 1000;
  let n = 0;
  while (Date.now() < until) {
    const row = await p.eval('__F.look().then((r) => r && JSON.stringify(r))');
    if (out && row && ++n % 8 === 0) {
      mkdirSync(out, { recursive: true });
      await p.save(`${out}/${screen}-${name}-${n}.jpg`);
    }
    await sleep(row ? 160 : 300);
  }
  const { rows, hits } = JSON.parse(await p.eval('__F.on=false, JSON.stringify({rows:__F.rows,hits:__F.hits})'));
  const ok = (r) => r.he > 0.3 && r.it > 0.2;
  const share = rows.length ? rows.filter(ok).length / rows.length : NaN;
  const unseen = hits.filter((h) => h.warned < 0.5).length;
  blind += unseen;
  if (rows.length < 8) console.log(`${name}: only ${rows.length} looks: no fight there`);
  else if (share < 0.95) bad++;
  all.push({ name, looks: rows.length, both: +share.toFixed(3), noHim: rows.filter((r) => r.he <= 0.3).length, noFoe: rows.filter((r) => r.it <= 0.2).length, blows: hits.length, outOfPicture: hits.filter((h) => h.inPicture < 0.5).length, unwarned: unseen });
  console.log(JSON.stringify(all.at(-1)));
  if (out) {
    mkdirSync(out, { recursive: true });
    writeFileSync(`${out}/${screen}-${name}.json`, JSON.stringify({ rows, hits }));
  }
}
const errors = p.lines.filter((l) => !/favicon/.test(l));
await p.close();
console.log(`${screen}${screen === 'desktop' ? '' : ' (simulated)'}: ${bad} of ${all.length} fights under 95%, ${blind} blows with under half a second of warning; ${errors.length} console lines`);
process.exit(bad || blind ? 1 : 0);
