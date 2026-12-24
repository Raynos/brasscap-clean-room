// Clips for the rows about bodies and motion, frame by frame, with a number where the kit asks for one.
//   node docs/v3/checks/takes.mjs [hero] [moves] [blows] [hits] [outlines] [jobs] [gaits]
// The keys pressed are real; the lens is the judge's own and walks beside whoever is filmed.
// Checks may set a scene up (a place, a foe who stands still); the playing in the logs never uses this file.
// Kept in .shots/checks/takes/<set>/, one strip a take, and a sheet of the strips beside them.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, known, launch, load } from './lib/chrome.mjs';
import { hands } from './lib/player.mjs';

const OUT = join(HERE, '../../../..', '.shots/checks/takes');
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
known(want, ['hero', 'moves', 'blows', 'hits', 'outlines', 'jobs', 'gaits']);
const on = (id) => !want.length || want.includes(id);
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });

/** A flat, open piece of Main Street, and which way to run on it. */
const STREET = [228, 100, 0];

const LENS = `(() => {
  const g = __bc.game, k = __k, V = __bc.THREE.Vector3;
  const f = new V(), a = new V();
  // who: a function giving { p, yaw }; az: round them from their front, radians; the lens keeps its bearing if o.keep
  window.__beside = (who, o = {}) => {
    const y0 = who().yaw;
    window.__follow = () => {
      const { p, yaw } = who(), t = (o.keep ? y0 : yaw) + (o.az ?? Math.PI / 2), d = o.d ?? 3.2;
      a.set(p.x, p.y + (o.at ?? 0.95), p.z);
      f.set(p.x + Math.sin(t) * d, p.y + (o.h ?? 1.1), p.z + Math.cos(t) * d);
      g.cam.director.ask('judge', { rank: 'scene', from: f.clone(), subject: a.clone(), fov: o.fov ?? 40, fovTall: o.fov ?? 40, blend: 0 });
    };
    window.__follow();
    return 1;
  };
  window.__free = () => { window.__follow = null; g.cam.director.drop('judge'); return 1; };
  (function round() { window.__follow?.(); requestAnimationFrame(round); })();
  window.__me = () => ({ p: g.player.pos, yaw: g.player.yaw });
  const s = document.createElement('style'); s.textContent = '#ui, .hud, #hud { visibility: hidden !important; }'; document.head.append(s);
  window.__put = async (x, z, yaw = 0) => { g.player.mode = 'move'; k.at(x, k.ground(x, z) + 0.05, z, yaw); g.player.yaw = yaw; g.state.save.hp = g.state.maxHp; await k.run(0.6); };
})()`;

const fresh = (set) => { const d = join(OUT, set); rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); return d; };
const sheet = (set) => {
  const dir = join(OUT, set), files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort().map((f) => join(dir, f));
  // (one under another at one width; no labels: this ImageMagick has no font of its own, so the order is said below)
  if (files.length) execFileSync('magick', [...files, '-resize', '1600x', '-background', '#222', '-splice', '0x4', '-append', '-quality', '80', join(OUT, `${set}.jpg`)]);
  console.log(set, files.length, 'strips from the top:', files.map((f) => f.split('/').pop().replace('.jpg', '')).join(', '), '| load', load());
};

const open = async (q = '') => {
  const P = await B.page({ screen: 'desktop' });
  await P.open('play&opening=none&lvl=12&gear&horse&peace' + q);
  await P.eval(KIT);
  await P.eval(LENS);
  return { P, H: hands(P) };
};
/** n pictures, `gap` sixtieths apart, side by side in one strip */
const strip = async (P, dir, name, n, gap, px = 0.42) => {
  const files = [];
  for (let i = 0; i < n; i++) {
    files.push(await P.shot(join(dir, `_${name}-${String(i).padStart(2, '0')}.jpg`), { px, quality: 84 }));
    if (i < n - 1) await P.step(gap, gap);
  }
  // (the middle half of a wide picture: the body, not the street)
  execFileSync('magick', [...files, '-gravity', 'center', '-crop', '56%x100%+0+0', '+repage', '+append', '-quality', '84', join(dir, `${name}.jpg`)]);
  for (const f of files) rmSync(f);
};

/** The feet, watched: how far each slides over the ground while it is down. */
const FEET = `(() => {
  const g = __bc.game, V = __bc.THREE.Vector3;
  const feet = [13, 16].map((b) => ({ b, low: 9, at: null, worst: 0, sum: 0, downs: 0, d: 0 }));
  window.__feet = { feet, on: true };
  const p = new V();
  (function watch() {
    if (!window.__feet?.on) return;
    const h = g.player.human;
    for (const f of feet) {
      h.rig.bones[f.b].getWorldPosition(p);
      const over = p.y - g.player.pos.y;
      f.low = Math.min(f.low, over);
      if (over < f.low + 0.02) { if (!f.at) { f.at = p.clone(); f.downs++; f.d = 0; } f.d = Math.max(f.d, Math.hypot(p.x - f.at.x, p.z - f.at.z)); f.worst = Math.max(f.worst, f.d); }
      else if (f.at) { f.sum += f.d; f.at = null; }
    }
    requestAnimationFrame(watch);
  })();
})()`;
const feet = (P) => P.eval(`(() => { const w = window.__feet; w.on = false; return w.feet.map((f) => f.downs + ' steps, worst slide ' + (f.worst * 100).toFixed(0) + ' cm, mean ' + (f.sum / Math.max(1, f.downs) * 100).toFixed(0)).join('; '); })()`);

try {
  if (on('hero')) {
    const d = fresh('hero');
    for (const who of [0, 1, 2]) {
      const { P, H } = await open('&drifter=' + who);
      await P.eval(`__put(${STREET})`);
      const views = [];
      for (const [n, az] of [['front', 0], ['side', 1.57], ['back', 3.14], ['talk', 0.5]]) {
        await P.eval(`__beside(__me, { az: ${az}, d: ${n === 'talk' ? 1.5 : 3.2}, h: ${n === 'talk' ? 1.6 : 1.2}, at: ${n === 'talk' ? 1.5 : 0.95}, fov: ${n === 'talk' ? 28 : 40} })`);
        await P.step(20, 10);
        views.push(await P.shot(join(d, `_${who}-${n}.jpg`), { px: 0.6, quality: 86 }));
      }
      execFileSync('magick', [...views, '-gravity', 'center', '-crop', '50%x100%+0+0', '+repage', '+append', '-quality', '86', join(d, `${who}-still.jpg`)]);
      for (const f of views) rmSync(f);
      await P.eval(`__beside(__me, { az: 1.57 })`);
      await H.down('ShiftLeft'); await H.down('KeyW'); await H.run(1.2);
      await strip(P, d, `${who}-sprint`, 8, 4);
      await H.up('KeyW'); await H.up('ShiftLeft'); await H.run(0.8);
      await P.close();
    }
    sheet('hero');
  }

  if (on('moves')) {
    const d = fresh('moves'), { P, H } = await open();
    const go = async (name, before, n, gap, o = '{ az: 1.57, keep: true }') => {
      await P.eval(`__put(${STREET})`);
      await P.eval(`__beside(__me, ${o})`);
      await H.run(0.3);
      await P.eval(FEET);
      await before();
      await strip(P, d, name, n, gap);
      console.log(name, '|', await feet(P));
    };
    for (const k of [1, 2]) await go('start-' + k, async () => { await H.down('KeyW'); }, 10, 4);
    await H.up('KeyW'); await H.run(1);
    for (const k of [1, 2]) await go('stop-' + k, async () => { if (k === 2) await H.down('ShiftLeft'); await H.down('KeyW'); await H.run(1.3); await H.up('KeyW'); await H.up('ShiftLeft'); }, 10, 4);
    await go('about-turn', async () => { await H.down('KeyW'); await H.run(1.1); await H.up('KeyW'); await H.down('KeyS'); }, 10, 4);
    await H.up('KeyS'); await H.run(1);
    await go('jump', async () => { await H.down('KeyW'); await H.run(0.9); await H.key('Space', 0.06); }, 10, 5);
    await H.up('KeyW'); await H.run(1);
    await go('roll', async () => { await H.down('KeyW'); await H.run(0.7); await H.key('KeyC', 0.06); }, 10, 4);
    await H.up('KeyW'); await H.run(1);
    // (the draw is first person in play: seen from outside, as others see it)
    await go('draw', async () => { await H.key('Digit2', 0.05); }, 10, 3, '{ az: -0.7, d: 2.2, keep: true }');
    await H.key('Digit1', 0.05);
    await P.close();
    sheet('moves');
  }

  const CONTACT = `(() => {
    const g = __bc.game, mobs = g.mobs, V = __bc.THREE.Vector3, was = mobs.damage.bind(mobs);
    window.__gaps = [];
    const gapOf = (w, t) => {
      g.gfx.scene.updateMatrixWorld(true);
      const p = w.base.clone().applyMatrix4(w.mesh.matrixWorld), q = w.tip.clone().applyMatrix4(w.mesh.matrixWorld);
      let best = 9;
      for (let i = 0; i <= 20; i++) { const c = p.clone().lerp(q, i / 20); const dy = Math.max(0, t.wpos.y - c.y, c.y - (t.wpos.y + t.height)); best = Math.min(best, Math.hypot(Math.max(0, Math.hypot(c.x - t.wpos.x, c.z - t.wpos.z) - t.radius), dy)); }
      return best;
    };
    mobs.damage = (t, n, o) => { const w = g.combat.held; if (w?.base && g.combat.stance !== 'gun') window.__gaps.push(+(gapOf(w, t) * 100).toFixed(0)); return was(t, n, o); };
  })()`;
  /** a man who stands still, `x`, `z` metres off, seen from the side; the drifter faces him */
  const dummy = (id, dx, dz, hp, turn = 'back') => `(async () => {
    const g = __bc.game, k = __k; __free(); k.clear();
    await __put(${STREET});
    const p = g.player.pos, m = g.mobs.spawn('${id}', p.x + ${dx}, k.ground(p.x + ${dx}, p.z + ${dz}), p.z + ${dz}, ${turn === 'back' ? 0 : turn === 'front' ? Math.PI : turn === 'left' ? Math.PI / 2 : -Math.PI / 2}, { camp: 'judge', level: 8, rare: false });
    if (!m) return 'nobody';
    window.__him = m; m.def = { ...m.def, aggroRange: 0, sight: 0 }; if (${hp}) { m.maxHp = ${hp}; m.hp = ${hp}; }
    await k.run(0.3);
    // (nearer him than the drifter: he is who the row is about)
    __beside(() => ({ p: { x: p.x + (m.wpos.x - p.x) * 0.7, y: p.y, z: p.z + (m.wpos.z - p.z) * 0.7 }, yaw: 0 }), { az: 1.57, d: 4, at: 0.85, fov: 42, keep: true });
    await k.run(0.1);
    return m.state + ' ' + m.wpos.distanceTo(p).toFixed(2);
  })()`;

  if (on('blows')) {
    const d = fresh('blows'), { P, H } = await open();
    await P.eval(CONTACT);
    await H.key('Digit1', 0.05); await H.run(0.6);
    let i = 0;
    for (const [dx, dz] of [[0, 1.3], [0.5, 1.8], [-1.1, 1.4], [0, 2.6]]) {
      const was = await P.eval(dummy('tin_cutthroat', dx, dz, 1e6, 'front'));
      await P.eval('__gaps.length = 0, 1');
      for (let n = 0; n < 3; n++) {
        await H.press('left', 0.05);
        if (n === 0) await strip(P, d, `${i}-first-cut`, 9, 2); else await H.run(0.55);
      }
      console.log(`blows from ${dx},${dz} (${was}): blade to body at the hit, cm: ${await P.eval('JSON.stringify(__gaps)')}`);
      i++;
    }
    await P.eval(dummy('tin_cutthroat', 0, 1.6, 1e6, 'front'));
    await P.eval('__gaps.length = 0, 1');
    // a heavy one: held down, then let go
    await P.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 360, button: 'left', clickCount: 1 });
    await strip(P, d, 'heavy-a-drawn-back', 6, 6);
    await P.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 360, button: 'left', clickCount: 1 });
    await strip(P, d, 'heavy-b-down', 9, 2);
    await H.run(0.5);
    console.log('heavy: blade to body, cm:', await P.eval('JSON.stringify(__gaps)'));
    await P.close();
    sheet('blows');
  }

  if (on('hits')) {
    const d = fresh('hits'), { P, H } = await open();
    await H.key('Digit1', 0.05); await H.run(0.6);
    for (const turn of ['front', 'left', 'right', 'back']) {
      await P.eval(dummy('tin_cutthroat', 0, 1.4, 1e6, turn));
      await H.press('left', 0.05); await H.run(0.12);
      await strip(P, d, `hit-${turn}`, 9, 4);
    }
    for (const turn of ['front', 'left', 'right', 'back']) {
      await P.eval(dummy('tin_cutthroat', 0, 1.4, 1, turn));
      await H.press('left', 0.05); await H.run(0.12);
      await strip(P, d, `fall-${turn}`, 10, 8);
      console.log(`fall from the ${turn}: dead ${await P.eval('__him.dead')}`);
    }
    for (const id of ['coyote', 'wyrmling', 'cave_bat', 'deep_crawler']) {
      const was = await P.eval(dummy(id, 0, 1.6, 1, 'front'));
      if (was === 'nobody') { console.log(id, 'is not called that'); continue; }
      await H.press('left', 0.05); await H.run(0.1);
      await strip(P, d, `fall-of-${id}`, 10, 8);
      console.log(id, was, 'dead', await P.eval('__him.dead'));
    }
    await P.close();
    sheet('hits');
  }

  if (on('outlines')) {
    const d = fresh('outlines'), { P } = await open();
    const all = JSON.parse(await P.eval(`JSON.stringify(__bc.game.rpg.npcs.list.map((n) => ({ id: n.def.id, p: [n.pos.x, n.pos.y, n.pos.z], yaw: n.yaw })))`));
    for (const [i, n] of all.entries()) {
      const [x, y, z] = n.p, t = n.yaw + 0.5;
      // at thirty metres, nothing between, black on white: only the shape is left
      await P.eval(`(async () => {
        const g = __bc.game, k = __k, T = __bc.THREE, V = T.Vector3, S = g.gfx.scene; __free();
        g.player.mode = 'move'; k.at(${x - Math.sin(t) * 6}, ${y}, ${z - Math.cos(t) * 6}, 0); await k.run(0.9);
        const npc = g.rpg.npcs.list[${i}], root = npc.human?.root; if (!root) return;
        // (where they stand now: far off they are put down before the ground is; and high enough that no rise is in the lens)
        const q = npc.pos, rise = Math.max(1.5, ...[6, 12, 18, 24, 30].map((r) => k.ground(q.x + Math.sin(${t}) * r, q.z + Math.cos(${t}) * r) - q.y + 1));
        const up = rise > 5 ? 1.5 : rise; // (more than that is a roof, and a roof is not in the picture)
        g.cam.director.ask('judge', { rank: 'scene', from: new V(q.x + Math.sin(${t}) * 30, q.y + up, q.z + Math.cos(${t}) * 30), subject: new V(q.x, q.y + 0.95, q.z), fov: 5, fovTall: 5, blend: 0 });
        // (the shape alone by a layer of its own: what is hidden by hand the world shows again next frame)
        const cam = g.gfx.camera, L = cam.layers.mask; root.traverse((o) => o.layers.enable(9)); cam.layers.set(9);
        window.__back = () => { cam.layers.mask = L; root.traverse((o) => o.layers.disable(9)); S.overrideMaterial = null; S.background = bg; S.backgroundNode = bn; S.fogNode = fn; S.fog = fg; };
        const bg = S.background, bn = S.backgroundNode, fn = S.fogNode, fg = S.fog;
        S.backgroundNode = null; S.background = new T.Color(1, 1, 1); S.fogNode = null; S.fog = null;
        S.overrideMaterial = new T.MeshBasicMaterial({ color: 0 });
        await __jc.step(2);
      })()`);
      await P.shot(join(d, `_${String(i).padStart(2, '0')}-${n.id}.jpg`), { px: 0.5, quality: 84 });
      await P.eval('window.__back?.(), 1');
    }
    // (numbered, not named: whoever reads the shapes guesses first, and the key is in the log)
    const files = readdirSync(d).filter((f) => f.startsWith('_')).sort();
    for (let i = 0; i < files.length; i += 6) execFileSync('magick', [...files.slice(i, i + 6).map((f) => join(d, f)), '-gravity', 'center', '-crop', '45%x100%+0+0', '+repage', '+append', '-gravity', 'west', '-background', '#222', '-extent', '1944x450', '-quality', '84', join(d, `row-${i / 6}.jpg`)]);
    for (const f of files) rmSync(join(d, f));
    console.log('key:', all.map((n, i) => `${i}=${n.id}`).join(' '));
    await P.close();
    sheet('outlines');
  }

  if (on('jobs')) {
    const d = fresh('jobs'), { P } = await open();
    const all = JSON.parse(await P.eval(`JSON.stringify(__bc.game.rpg.npcs.list.map((n) => ({ id: n.def.id, p: [n.pos.x, n.pos.y, n.pos.z] })))`));
    for (const [i, n] of all.entries()) {
      const [x, y, z] = n.p;
      await P.eval(`(async () => { const g = __bc.game, k = __k; __free(); g.player.mode = 'move'; k.at(${x} - 5, ${y} + 0.1, ${z} - 5, 0); await k.run(3); const n = g.rpg.npcs.list[${i}]; __beside(() => ({ p: n.pos, yaw: n.yaw }), { az: 0.9, d: 2.6, h: 1.4, at: 1.05 }); await k.run(0.2); })()`);
      await strip(P, d, `${String(i).padStart(2, '0')}-${n.id}`, 8, 24);
    }
    await P.close();
    sheet('jobs');
  }

  if (on('gaits')) {
    const d = fresh('gaits'), { P, H } = await open();
    const HOOF = `(() => {
      const g = __bc.game, V = __bc.THREE.Vector3, PASTERN = [15, 18, 22, 26], p = new V();
      const w = (window.__hoof = { on: true, worst: [0, 0, 0, 0], downs: [0, 0, 0, 0], beats: [], speed: [] });
      const land = [0, 1, 2, 3].map(() => new V()); let mask = 0;
      (function watch() {
        if (!w.on) return;
        const s = g.horse.body; w.speed.push(g.horse.speed);
        for (let k = 0; k < 4; k++) {
          const bit = 1 << k;
          if (!(s.contacts & bit)) { mask &= ~bit; continue; }
          p.set(0, -0.15, k < 2 ? 0.045 : 0.035).applyMatrix4(s.rig.bones[PASTERN[k]].matrixWorld);
          if (mask & bit) w.worst[k] = Math.max(w.worst[k], Math.hypot(p.x - land[k].x, p.z - land[k].z)); else { land[k].copy(p); w.downs[k]++; w.beats.push(['near fore', 'off fore', 'near hind', 'off hind'][k]); mask |= bit; }
        }
        requestAnimationFrame(watch);
      })();
    })()`;
    // the flat of the stage road, and a slope
    for (const [ground, x, z, yaw] of [['flat', 300, 82, Math.PI / 2], ['slope', 330, 300, 0]]) {
      await P.eval(`(async () => { const g = __bc.game, k = __k; __free(); g.player.mode = 'move'; k.at(${x}, k.ground(${x}, ${z}) + 0.1, ${z}, ${yaw}); await k.run(0.5); g.horse.call(); await k.run(5); g.horse.mount(); await k.run(1.6); })()`);
      if (!(await P.eval('__bc.game.player.mode === "ride"'))) { console.log(ground, 'not in the saddle'); continue; }
      for (const [gait, keys, secs] of [['trot', ['KeyW'], 2.5], ['gallop', ['KeyW', 'ShiftLeft'], 3]]) {
        for (const k of keys) await H.down(k);
        await H.run(secs);
        await P.eval(`__beside(() => ({ p: __bc.game.horse.pos, yaw: __bc.game.horse.yaw }), { az: 1.57, d: 5.2, h: 1.2, at: 1.15 })`);
        await P.eval(HOOF);
        await strip(P, d, `${ground}-${gait}`, 10, 4);
        console.log(ground, gait, await P.eval(`(() => { const w = __hoof; w.on = false; return 'speed ' + (w.speed.reduce((a, b) => a + b, 0) / w.speed.length).toFixed(1) + ' m/s, worst slide of a planted hoof, cm: ' + w.worst.map((v) => (v * 100).toFixed(0)).join(' ') + ', landings ' + w.downs.join(' ') + ', order ' + w.beats.slice(0, 12).join(', '); })()`));
        for (const k of keys) await H.up(k);
        await P.eval('__free()');
        await H.run(1.5);
      }
    }
    await P.close();
    sheet('gaits');
  }
} finally { await B.close(); }
