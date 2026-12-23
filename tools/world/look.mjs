#!/usr/bin/env node
// Looks at the world from fixed lenses, in one page load a view: a picture of
// each, and what it costs (draws, triangles, the graphics memory the renderer
// counts). Made for before-and-after pairs of a change to rock, light or air.
//
//   node tools/world/look.mjs --out <dir> [--url http://127.0.0.1:5302]
//     [--view d,p] [--q extra&flags] [--cost] [--mem] [--wait frames] [lens ...]
//
//   lens   a golden id (main-street, needles, ...), "golden" for all of them,
//          a name from EXTRA below, "extra" for all of those, or
//          name=x,y,z:ax,ay,az:fov[:px,py,pz]  (the drifter parked at p), or
//          name=@px,py,pz:yaw[,pitch][:foe,ahead,aside]  (the game's own camera
//          behind him, yaw in degrees; a foe of that id before him, held)
//   --cost also writes <lens>-<view>.cost.txt, by pass and by source
//   --mem  also writes textures-<view>.tsv: every texture on the card at the end, the
//          largest first, with size, format, levels and samples as the card was asked
//   --dpr  how many pixels the desktop's screen has to each of the page's (1; most Macs have 2)
//   --opening leaves the opening's own dust storm blowing in the canyon, as a new
//          game has it until the first ride up (it is cleared otherwise)
//   --air  also measures the air: how far apart the light and the dark are within
//          15 m (5th to 95th part in a hundred, in L*, 0 to 100), the colour of
//          the shade (the darkest quarter within 60 m), of what stands past 60 m,
//          and of the sky, in sRGB
//
// d is the desktop tier at 1440x900, p the phone tier at 402x874 at 2x (a
// simulated phone: no phone draws this). Rows go to <dir>/stats.tsv. The
// counts are the median of the frames that redraw the near shadow map.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeSession, connect, browserUrl } from '../media/cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const URL0 = opt('url', 'http://127.0.0.1:5302').replace(/\/$/, '');
const OUT = resolve(opt('out', '.shots/look'));
const VIEWS = opt('view', 'd,p').split(',');
const Q = opt('q', '');
const WAIT = Number(opt('wait', 40));
const DPR = Number(opt('dpr', 1));
const COST = flag('cost');
const STORM = flag('storm'); // every lens in the dust storm
const OPENING = flag('opening');
const AIR = flag('air');
const MEM = flag('mem');
// (a browser of its own each run: two runs that shared one closed it under each other)
const SESSION = process.env.LOOK_SESSION || `world-${process.pid}`;
// (stopped half way it takes its browser with it: left open, one stood in the way of another project's measuring)
for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143]]) process.once(sig, () => closeSession(SESSION).finally(() => process.exit(code)));

const golden = {};
for (const l of execFileSync('node', [join(HERE, '../budget-lenses.mjs')], { encoding: 'utf8' }).trim().split('\n')) {
  const [id, from, at, fov, park, dat, dfov, weather] = l.split('|');
  const n = (s) => s.split(',').map(Number);
  golden[id] = { from: n(from), at: n(at), fov: +fov, park: n(park), dat: n(dat), dfov: +dfov, storm: weather === 'storm' };
}
/** more places to look at rock and far land from: eye height at posts, roads and rims */
const L = (from, at, fov = 60, park) => ({ from, at, fov, park: park ?? [from[0], from[1] - 1.7, from[2]], dat: at, dfov: fov });
const EXTRA = {
  'street-east': L([236, 252.2, 60], [462, 285, 290]),
  'lazy-k-anvil': L([425, 252.4, 262], [466, 285, 296]),
  'anvil-foot': L([436, 253, 312], [470, 275, 300]),
  'rim-foot': L([300, 252.4, 424], [345, 300, 470]),
  'needles-foot': L([450, 252.4, 88], [450, 330, 30]),
  'gulch': L([420, 178, 412], [380, 150, 365]),
  'draw': L([150, 178, 172], [200, 160, 205]),
  'canyon-floor': L([250, 21, 300], [330, 60, 210]),
  'canyon-east': L([360, 22, 190], [470, 60, 140]),
  'bench-perdition': L([200, 125, 262], [300, 120, 200]),
  'preacher': L([60, 252.4, 262], [30, 320, 296]),
  'west-plain': L([40, 254, 120], [-400, 262, 40]),
  'north-plain': L([250, 254, 20], [300, 262, -500]),
  'rim-east': L([462, 376, 460], [900, 290, 300]),
  'rim-south': L([330, 375, 492], [250, 290, 1200]),
};
// The golden lens at the Needles hangs in the air: it stood over a ledge of the uncarved rock, and the
// drifter parked there now falls out of the frame. For judging the look, this one: the north rim by the
// Longrope, boots on the ground at three quarters down, both spires whole in either shape of screen.
EXTRA['needles-air'] = golden.needles;
EXTRA.needles = { from: [341, 251.8, 88], at: [400, 262, 270], fov: 62, park: [343.2, 249, 95.4], dat: [425, 260, 250], dfov: 60 };
/** The game's own camera behind the drifter, who stands at `park` facing `yaw` degrees; a foe before him, up in arms. */
const own = (park, yaw = 0, pitch, foe = null) => {
  const a = (yaw * Math.PI) / 180;
  const from = [park[0] - Math.sin(a) * 5, park[1] + 2.4, park[2] - Math.cos(a) * 5];
  return { ...L(from, [park[0] + Math.sin(a) * 9, park[1] + 1.4, park[2] + Math.cos(a) * 9], 60, park), own: { yaw: a, pitch, foe } };
};
const names = [];
const lens = { ...golden, ...EXTRA };
// (nobody plays Main Street through the golden lens on a phone: it hangs 22 m behind him, and he is a
// hundred pixels tall. The phone's picture is the one the game's own camera takes; the count of what it
// costs keeps the golden lens, in tools/budget-lenses.mjs. `street-high` is that lens on both.)
lens['street-high'] = golden['main-street'];
lens['main-street'] = { ...golden['main-street'], phone: own([228, 250.4, 50], 0) };
for (const a of args.length ? args : ['golden']) {
  if (a === 'golden') names.push(...Object.keys(golden));
  else if (a === 'extra') names.push(...Object.keys(EXTRA));
  else if (a.includes('=@')) {
    const [name, rest] = a.split('=@');
    const [p, look, foe] = rest.split(':');
    const [id, dist, side] = (foe ?? '').split(',');
    const [yaw, pitch] = look.split(',').map(Number);
    lens[name] = own(p.split(',').map(Number), yaw, pitch, id ? { id, dist: +(dist ?? 5), side: +(side ?? 0) } : null);
    names.push(name);
  }
  else if (a.includes('=')) {
    const [name, rest] = a.split('=');
    const [from, at, fov, park] = rest.split(':').map((s) => s.split(',').map(Number));
    lens[name] = L(from, at, fov?.[0] ?? 60, park);
    names.push(name);
  } else if (lens[a]) names.push(a);
  else { console.error('no lens', a, '\n', Object.keys(lens).join(' ')); process.exit(1); }
}

/** What the air does to a picture, by how far off each part of it is. */
function airOf(file, { nx, ny, d }) {
  const px = execFileSync('magick', [file, '-filter', 'box', '-resize', `${nx * 3}x${ny * 3}!`, '-sample', `${nx}x${ny}!`, '-depth', '8', 'rgb:-'], { maxBuffer: 1 << 26 });
  const lin = (b) => (b / 255 <= 0.04045 ? b / 255 / 12.92 : ((b / 255 + 0.055) / 1.055) ** 2.4);
  const all = d.map((far, i) => {
    const c = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
    const y = 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    return { far, c, l: y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y };
  }).sort((a, b) => a.l - b.l);
  const mean = (a) => (a.length ? [0, 1, 2].map((k) => Math.round(a.reduce((s, p) => s + p.c[k], 0) / a.length)).join(',') : 'none');
  const near = all.filter((p) => p.far <= 15);
  const mid = all.filter((p) => p.far <= 60);
  const at = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))]?.l ?? 0;
  return `air: near ${(at(near, 0.95) - at(near, 0.05)).toFixed(1)} L* (${near.length} points), shade ${mean(mid.slice(0, mid.length >> 2))}, past 60 m ${mean(all.filter((p) => p.far > 60 && p.far < 400))}, sky ${mean(all.filter((p) => p.far >= 400))}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const rows = [];
const P = await connect(browserUrl(SESSION));
const logs = [];
/** How many values a shader may hand from the corners to a pixel: a card takes sixteen, and one more draws nothing at all. */
const PASSED = 15;
let broken = false;
await P.initScript(`{
  window.__passed = {};
  const D = window.GPUDevice && GPUDevice.prototype, make = D && D.createShaderModule;
  if (make) D.createShaderModule = function (d) {
    const outs = d.code.includes('@vertex') ? d.code.split('struct ').filter((s) => /^[^}]*@builtin\\(\\s*position/.test(s)) : [];
    for (const s of outs) __passed[d.label || 'unnamed'] = Math.max(__passed[d.label || 'unnamed'] || 0, s.split('}')[0].split('@location').length - 1);
    return make.call(this, d);
  };
}`);
/** Bytes of one texel, or of a block of a compressed one, [bytes, block's side]. */
const TEXEL = { r8unorm: 1, rg8unorm: 2, r16float: 2, rg16float: 4, r32float: 4, rgba16float: 8, rgba32float: 16, rg32float: 8, depth24plus: 4, 'depth24plus-stencil8': 4, depth32float: 4, 'depth32float-stencil8': 8, depth16unorm: 2 };
if (MEM) await P.initScript(`{
  window.__tex = new Set();
  const D = window.GPUDevice && GPUDevice.prototype, make = D && D.createTexture;
  if (make) D.createTexture = function (d) {
    const t = make.call(this, d), z = d.size, q = { label: d.label || '', w: z.width ?? z[0], h: z.height ?? z[1] ?? 1, n: z.depthOrArrayLayers ?? z[2] ?? 1, format: d.format, levels: d.mipLevelCount ?? 1, samples: d.sampleCount ?? 1, use: d.usage };
    __tex.add(q);
    const end = t.destroy.bind(t);
    t.destroy = () => { __tex.delete(q); end(); };
    return t;
  };
}`);
const bytesOf = (q) => {
  const block = /^astc-(\d+)x(\d+)/.exec(q.format);
  let sum = 0;
  for (let i = 0; i < q.levels; i++) {
    const [w, h] = [Math.max(1, q.w >> i), Math.max(1, q.h >> i)];
    sum += block ? Math.ceil(w / block[1]) * Math.ceil(h / block[2]) * 16 : w * h * (TEXEL[q.format] ?? 4);
  }
  return sum * q.n * q.samples;
};
P.on((m) => {
  if (m.method === 'Runtime.consoleAPICalled' && /error|warning/.test(m.params.type)) logs.push(m.params.type + ': ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  if (m.method === 'Runtime.exceptionThrown') logs.push('exception: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
});
try {
  for (const v of VIEWS) {
    const [w, h, dpr] = v === 'p' ? [402, 874, 2] : [1440, 900, DPR];
    await P.viewport(w, h, dpr);
    const f = lens[names[0]];
    const url = `${URL0}/?new&peace${v === 'p' ? '&touch&tier=phone' : '&tier=desktop'}${COST ? '&cost' : ''}${Q ? '&' + Q : ''}&fly=${f.from.join(',')},${f.fov}&look=${f.at.join(',')}&at=${f.park.join(',')},0`;
    await P.open(url);
    for (let i = 0; ; i++) {
      if (await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 30)').catch(() => false)) break;
      if (i > 400) throw new Error('the game never started: ' + (await P.eval('document.body.innerText.slice(0, 800)').catch(() => '')) + logs.join('\n'));
      await sleep(250);
    }
    const tier = await P.eval('__base.tier + " " + __base.backend');
    console.log(`${v}: ${tier}`);
    for (const name of names) {
      const s = (v === 'p' && lens[name].phone) || lens[name];
      const at = v === 'd' ? s.dat : s.at;
      const fov = v === 'd' ? s.dfov : s.fov;
      const st = await P.eval(`(async () => {
        const g = __bc.game, f = ${JSON.stringify([...s.from])}, a = ${JSON.stringify(at)};
        const dx = a[0] - f[0], dy = a[1] - f[1], dz = a[2] - f[2];
        g.fly = [...f, Math.atan2(dx, dz) * 180 / Math.PI, Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI, ${fov}];
        const park = ${JSON.stringify(s.park)};
        g.physics.ensureTerrain?.({ x: park[0], y: park[1], z: park[2] });
        const own = ${JSON.stringify(s.own ?? null)};
        g.player.teleport(park[0], park[1], park[2], own ? own.yaw : 0);
        if (window.__foe) { g.mobs.despawn(window.__foe); window.__foe = null; }
        if (own) {
          g.fly = null;
          g.cam.yaw = own.yaw;
          if (own.pitch !== undefined && own.pitch !== null) g.cam.pitch = own.pitch;
          if (own.foe) {
            const c = Math.cos(own.yaw), n = Math.sin(own.yaw), F = own.foe;
            const x = park[0] + n * F.dist + c * F.side, z = park[2] + c * F.dist - n * F.side;
            const gy = g.physics.groundHeight?.(x, park[1] + 1.5, z) ?? park[1];
            const m = (window.__foe = g.mobs.spawn(F.id, x, gy, z, own.yaw + Math.PI, { level: 5 }));
            g.state.damage = () => 0;
            // (it hangs in its stance, as after a perfect dodge; a boss that comes up out of the ground is let up first)
            g.mobs.reprieve = 0;
            const rise = m.def.boss ? 150 : 2;
            for (let i = 0; i < rise; i++) { m.setAggro?.(true); await new Promise((r) => requestAnimationFrame(r)); }
            g.mobs.reprieve = 1e9;
            g.player.teleport(park[0], park[1], park[2], own.yaw);
            g.cam.yaw = own.yaw;
            if (!window.__foeHook) { window.__foeHook = 1; const u = g.mobs.update.bind(g.mobs); g.mobs.update = (dt) => { u(dt); if (window.__foe) { window.__foe.aggro = true; g.mobs.focus = window.__foe; } }; }
          }
        }
        // the resolution governor must not judge a shared browser
        for (const s of g.systems) if ('warm' in s && 'phone' in s && 'span' in s) s.update = () => {};
        g.gfx.resScale = 1; g.gfx.resize();
        const hap = g.extras?.happenings;
        window.__storm = ${!!s.storm || STORM};
        if (hap && !window.__stormHook) { window.__stormHook = 1; const u = hap.update.bind(hap); hap.update = (dt) => { u(dt); hap.storm = window.__storm ? 1 : 0; }; }
        if (hap) { hap.nextAuto = Infinity; }
        // (a new game's canyon floor lies in the opening's own storm until the first ride up)
        const op = g.story?.opening;
        if (op && !op.on && !window.__calm && !${OPENING}) { window.__calm = 1; if (op.rain) op.storm(false); op.update = () => {}; }
        const G = g.gfx, sh = G.shadows;
        if (!sh.__hook) { const p0 = sh.place.bind(sh); sh.place = (t, ...r) => { p0(t, ...r); if (t.def.radius > 0) sh.__near = 1; }; sh.__hook = 1; }
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < ${WAIT}${s.storm || STORM ? ' + 120' : ''}; i++) await frame();
        G.cost?.reset();
        const D = [], T = [], T0 = [];
        // (an ordinary frame first; then the dearest, the still shadow map drawn with the moving one)
        for (let i = 0; i < 12; i++) { sh.__near = 0; await frame(); if (sh.__near) T0.push(G.stat.tris); }
        sh.eager = true; G.cost?.reset(); await frame(); await frame();
        for (let i = 0; i < 24; i++) { sh.__near = 0; await frame(); if (sh.__near) { D.push(G.stat.draws); T.push(G.stat.tris); } }
        const med = (x) => x.sort((p, q) => p - q)[x.length >> 1] ?? 0;
        sh.eager = false;
        const mem = G.renderer.info.memory;
        let far = null;
        if (${AIR}) {
          // how far off each part of the picture is, 96 across
          const c = G.camera, nx = 96, ny = Math.round((96 * innerHeight) / innerWidth), V = c.position.constructor;
          const dirs = new Float32Array(nx * ny * 3), out = new Float32Array(nx * ny);
          c.updateMatrixWorld();
          for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k += 3) {
            const d = new V(((i + 0.5) / nx) * 2 - 1, 1 - ((j + 0.5) / ny) * 2, 0.5).unproject(c).sub(c.position).normalize();
            dirs[k] = d.x; dirs[k + 1] = d.y; dirs[k + 2] = d.z;
          }
          g.cam.director.drawn.cast(c.position, dirs, nx * ny, 400, out);
          far = { nx, ny, d: [...out].map((v) => +v.toFixed(1)) };
        }
        return { far, usual: med(T0), draws: med(D), tris: med(T), n: D.length, mem: JSON.parse(JSON.stringify(mem)), cost: G.cost ? G.cost.table() : '' };
      })()`, 120000);
      writeFileSync(join(OUT, `${name}-${v}.jpg`), await P.shot(w, h, v === 'p' ? 0.75 : 1, 88));
      if (COST) writeFileSync(join(OUT, `${name}-${v}.cost.txt`), st.cost + '\n');
      const MB = (b) => (b === undefined ? '' : (b / 1048576).toFixed(1));
      rows.push([v, name, st.draws, st.tris, MB(st.mem.total), MB(st.mem.texturesSize), MB(st.mem.attributesSize), st.usual].join('\t'));
      console.log(rows[rows.length - 1]);
      if (st.far) console.log('  ' + airOf(join(OUT, `${name}-${v}.jpg`), st.far));
    }
    const passed = Object.entries(await P.eval('window.__passed')).sort((a, b) => b[1] - a[1]);
    console.log(`${v}: values handed from corner to pixel, at most ${passed[0]?.[1] ?? 'unknown'} of 16 (${passed.slice(0, 3).map(([l, n]) => `${l} ${n}`).join(', ')}; ${passed.length} shaders)`);
    if (!passed.length || passed[0][1] > PASSED) { broken = true; console.error(`${v}: FAILED: ${passed.length ? `more than ${PASSED}` : 'no shader was counted'}`); }
    if (MEM) {
      const all = (await P.eval('[...window.__tex]')).map((q) => ({ ...q, mb: bytesOf(q) / 1048576 })).sort((a, b) => b.mb - a.mb);
      writeFileSync(join(OUT, `textures-${v}.tsv`), 'MB\tsize\tlayers\tlevels\tsamples\tformat\tname\n' + all.map((q) => [q.mb.toFixed(2), `${q.w}x${q.h}`, q.n, q.levels, q.samples, q.format, q.label].join('\t')).join('\n') + '\n');
      console.log(`${v}: ${all.length} textures on the card, ${all.reduce((n, q) => n + q.mb, 0).toFixed(1)} MB`);
    }
    writeFileSync(join(OUT, `mem-${v}.json`), JSON.stringify(await P.eval('JSON.parse(JSON.stringify(__bc.game.gfx.renderer.info.memory))'), null, 1));
  }
} finally {
  writeFileSync(join(OUT, 'stats.tsv'), 'view\tlens\tdraws\ttris\tMB\ttexMB\tbufMB\n' + rows.join('\n') + '\n');
  const seen = new Map();
  for (const l of logs) seen.set(l, (seen.get(l) ?? 0) + 1);
  if (seen.size) console.log('console:\n' + [...seen].map(([l, n]) => `  ${n}x ${l}`).join('\n'));
  const failed = [...seen.keys()].filter((l) => /pipeline creation failed|exceeds the maximum|Invalid (Render)?Pipeline|Invalid ShaderModule/i.test(l));
  if (failed.length) console.error('FAILED: something is not drawn, its shader was refused:\n  ' + failed.join('\n  '));
  if (failed.length || broken) process.exitCode = 1;
  P.close();
  if (!process.env.LOOK_KEEP) await closeSession(SESSION);
}
