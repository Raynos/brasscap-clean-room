// Is what is drawn the short way (src/render/still.ts) drawn right? The game is played with it on and stopped at one
// instant after another; there the same frame is drawn with it off, on and off again, and the three are laid
// over each other. On against off must differ no more than off against off.
//   JUDGE_PORT=5346 node docs/v3/checks/still.mjs [--dist=dist] [--part=hands|many|town|opening]
// (hands: things changed by hand on one still frame, without the anti-aliasing, so that a dot out of place shows; --traa keeps it;
//  many: the same for what is drawn many at once, src/render/bunch.ts)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.env.JUDGE_PORT ?? '5310';
const theirs = !!process.env.JUDGE_URL; // (a build that is already served)
process.env.JUDGE_URL ??= `http://127.0.0.1:${PORT}/`;
const { HERE, SCREENS, launch, load } = await import('./lib/chrome.mjs');

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const PART = opt('part', 'town');
const byHand = PART === 'hands' || PART === 'many';
const OUT = join(HERE, '../../../..', '.shots/checks/still');
mkdirSync(OUT, { recursive: true });
SCREENS.small = { w: 480, h: 300, dpr: 1, touch: false };
const srv = theirs ? null : spawn(process.execPath, [join(HERE, 'serve.mjs')], { env: { ...process.env, JUDGE_PORT: PORT, JUDGE_DIST: opt('dist', 'dist') }, stdio: ['ignore', 'pipe', 'inherit'] });
if (srv) await new Promise((ok) => srv.stdout.once('data', ok));
const B = await launch();
console.log(`load ${load()}`);
let bad = 0;
try {
  const P = await B.page({ screen: 'small' });
  // (the passes are drawn once to a frame of three's own count, which only its loop moves on)
  const draw = (n) => P.eval(`(async () => { for (let i = 0; i < ${n}; i++) { __bc.game.gfx.renderer._nodes.nodeFrame.update(); __bc.game.gfx.draw(performance.now()); await new Promise((r) => setTimeout(r, 0)); } return 1; })()`);
  const shot = async () => (await P.send('Page.captureScreenshot', { format: 'png' })).data;
  const LAY = `window.__lay = async (a, b) => { const px = async (d) => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob()); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; }; const [p, q] = [await px(a), await px(b)]; let far = 0, most = 0, sum = 0; for (let i = 0; i < p.length; i += 4) { const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); sum += d; if (d > 12) far++; if (d > most) most = d; } return { far, most, mean: +(sum / (p.length / 4)).toFixed(3) }; }, 1`;
  const lay = (a, b) => P.eval(`__lay(${JSON.stringify(a)}, ${JSON.stringify(b)})`);
  /** This very instant, on, off and off again. */
  let last = null;
  /** `changed`: something was just changed by hand, so the picture must not be the last one again (or nothing was tried). */
  const look = async (name, changed = false) => {
    const way = async (on, n = 24) => { await P.eval(`__still.on = ${on}, __still.drawn = __still.whole = 0, 1`); await draw(n); return shot(); };
    // (the first is thrown away: the anti-aliasing is still settling after whatever moved)
    await way(true, 40);
    const short = await P.eval('Math.round(100 * __still.drawn / (__still.drawn + __still.whole))');
    const off0 = await way(false), on = await way(true), off = await way(false);
    await P.eval('__still.on = true, 1');
    const d = await lay(on, off), n = await lay(off0, off);
    const wrong = d.far > n.far * 1.5 + 30 || d.mean > n.mean * 1.3 + 0.05;
    const c = changed && last ? await lay(last, on) : null;
    const idle = c && c.far <= (n.mean ? n.far * 1.5 + 30 : 0);
    last = on;
    if (wrong || idle) bad++;
    console.log(`${wrong ? 'DIFFERS' : 'same   '} ${name.padEnd(26)} on/off: ${d.far} dots differ, most ${d.most}, mean ${d.mean}   off/off: ${n.far}, ${n.most}, ${n.mean}   ${short}% drawn the short way${c ? `   since the last picture: ${c.far} dots${idle ? ' (NOTHING CHANGED: no proof)' : ''}` : ''}`);
    writeFileSync(join(OUT, `${name}-on.png`), Buffer.from(on, 'base64'));
    writeFileSync(join(OUT, `${name}-off.png`), Buffer.from(off, 'base64'));
  };
  const put = (x, z, yaw) => P.eval(`(() => { const g = __bc.game; g.player.teleport(${x}, g.terrain.heightAt(${x}, ${z}) + 0.2, ${z}, ${yaw}, true); g.cam.yaw = ${yaw}; g.cam.pitch = -0.08; return 1; })()`);
  if (PART === 'opening') {
    // the opening's cutscene and the ride after it
    await P.open('play&new');
    await P.eval(LAY);
    for (const [i, n] of [60, 150, 150, 200, 200, 300, 300, 300].entries()) { await P.step(n, 3); await look(`opening-${i}`); }
  } else {
    await P.open('play&opening=none&lvl=8&gear&horse' + (byHand && !process.argv.includes('--traa') ? '&notraa' : ''));
    await P.eval(LAY);
    await put(228, 72, 0);
    await P.step(150, 3);
    await look('street');
    if (byHand) {
    // a door swung: half way, then shut
    const door = await P.eval(`(() => { const h = __bc.game.world.dresser.hinges, p = __bc.game.player.pos; let best = null, bd = 1e9; for (const [k, list] of h.bound) for (const b of list) { const q = b.hung?.pin ?? b.span?.hung?.pin; if (!q) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = [k, q.x, q.z, d]; } } window.__door = best?.[0]; return best; })()`);
    console.log('  door', JSON.stringify(door));
    if (door && PART === 'hands') {
      await put(door[1] + 3, door[2] + 3, Math.PI * 1.25);
      await P.step(120, 3);
      await look('door-as-it-was');
      for (const t of [0.5, 1, 0]) { await P.eval(`__bc.game.world.dresser.hinges.close(__door, ${t}), 1`); await look(`door-${t}`); }
    }
    await put(228, 72, 0);
    await P.step(60, 3);
    await look('before-the-changes');
    // things changed by hand while everything stands still, and has been drawn the short way for a while
    const seen = `(() => { const g = __bc.game, V = __bc.THREE.Vector3, v = new V(), out = []; g.gfx.scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); const d = v.distanceTo(g.gfx.camera.position); v.project(g.gfx.camera); if (v.z < 1 && Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.8 && d < 40) out.push([-o.geometry.boundingSphere.radius / Math.max(d, 3), o]); }); return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]); })()`;
    await P.eval(`window.__seen = ${seen}, 1`);
    const hand = async (name, on, off) => {
      console.log(`  ${name}:`, await P.eval(on));
      await look(name, true);
      await P.eval(`(() => { ${off}; return 1; })()`);
      await look(`${name}-put-back`, true);
    };
    if (PART === 'hands') {
    await hand('flash', `(() => { window.__m = [...new Set(__seen.flatMap((o) => o.material))].filter((m) => m.uniforms?.uFlash); for (const m of __m) m.uniforms.uFlash.value = 1; return __m.length + ' materials'; })()`, 'for (const m of __m) m.uniforms.uFlash.value = 0');
    await hand('tint', `(() => { window.__m = [...new Set(__seen.flatMap((o) => o.material))].filter((m) => m.uniforms?.uTint?.value?.isColor); window.__was = __m.map((m) => m.uniforms.uTint.value.clone()); for (const m of __m) m.uniforms.uTint.value.setRGB(0.2, 1, 0.2); return __m.length + ' materials'; })()`, '__m.forEach((m, i) => m.uniforms.uTint.value.copy(__was[i]))');
    await hand('sun', `(() => { window.__m = []; __bc.game.gfx.scene.traverse((o) => o.isDirectionalLight && __m.push([o, o.intensity])); for (const [o] of __m) o.intensity *= 0.3; return __m.length + ' suns'; })()`, 'for (const [o, i] of __m) o.intensity = i');
    await hand('lamp', `(() => { const g = __bc.game, at = g.player.pos; let p = null; g.gfx.scene.traverse((o) => { if (o.isPointLight && o.visible && (!p || o.position.distanceTo(at) < p.position.distanceTo(at))) p = o; }); if (!p) return 'no lamp'; window.__m = [p, p.intensity, p.position.clone(), p.distance]; p.position.set(at.x, at.y + 3, at.z); p.intensity = 300; p.distance = 30; p.updateMatrixWorld(true); return 'one lamp, brought near'; })()`, '__m[0].intensity = __m[1]; __m[0].position.copy(__m[2]); __m[0].distance = __m[3]');
    await hand('hidden', `(() => { window.__m = __seen.filter((o) => !o.isSkinnedMesh).slice(0, 12); for (const o of __m) o.visible = false; return __m.length + ' things'; })()`, 'for (const o of __m) o.visible = true');
    await hand('moved', `(() => { window.__m = __seen.filter((o) => !o.isSkinnedMesh && !o.isInstancedMesh && o.matrixAutoUpdate).slice(0, 12); for (const o of __m) o.position.y += 0.6; return __m.length + ' things'; })()`, 'for (const o of __m) o.position.y -= 0.6');
    await hand('reshaped', `(() => { window.__m = __seen.filter((o) => !o.isSkinnedMesh && !o.isInstancedMesh && !o.geometry.attributes.position.isInterleavedBufferAttribute).slice(0, 4); for (const o of __m) { const p = o.geometry.attributes.position; o.__p = p.array.slice(); for (let i = 1; i < p.array.length; i += 3) p.array[i] *= 1.15; p.needsUpdate = true; } return __m.length + ' things'; })()`, 'for (const o of __m) { const p = o.geometry.attributes.position; p.array.set(o.__p); p.needsUpdate = true; }');
    }
    // things that are drawn many at once (src/render/bunch.ts, where it is on): the one that stands for them is still, they are not
    const many = PART === 'many' && await P.eval(`(() => { const r = __bc.game.gfx.renderer, be = r.backend, own = be.draw; if (!r.bunchRoom) return null; window.__n = { short: 0, whole: 0, seen: new Set() }; let was = __still.drawn; be.draw = function (ro, i) { if (ro.object.runs) { __still.drawn > was ? __n.short++ : __n.whole++; if (!ro.material.isShadowPassMaterial) for (const m of ro.object.members) __n.seen.add(m); } was = __still.drawn; return own.call(this, ro, i); }; return 1; })()`);
    if (many) {
      await P.eval('__still.why.clear(), __still.ask = true, 1');
      await draw(24);
      console.log('  the ones that stand for many:', await P.eval("__still.ask = false, `${__n.short} drawn the short way, ${__n.whole} the whole way`"));
      console.log('  why the whole way:', await P.eval("[...__still.why].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, n]) => `${n} ${k.slice(0, 110)}`).join('\\n    ')"));
      // (what was put together for the picture itself, the nearest first)
      await P.eval(`(() => { const V = __bc.THREE.Vector3, v = new V(), at = __bc.game.gfx.camera.position; const far = (o) => { const b = o.boundingSphere ?? o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); return v.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(at) - b.radius; }; window.__near = [...__n.seen].map((o) => [far(o), o]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return 1; })()`);
      const pick = (test, n) => `window.__m = __near.filter((o) => ${test}).slice(0, ${n})`;
      await hand('piece-hidden', `(() => { ${pick('o.bunch && !o.bunch.all', 30)}; for (const o of __m) o.visible = false; return __m.length + ' pieces'; })()`, 'for (const o of __m) o.visible = true');
      await hand('piece-reshaped', `(() => { ${pick('o.bunch && !o.bunch.all', 30)}; for (const o of __m) { const p = o.geometry.attributes.position; o.__p = p.array.slice(); for (let i = 1; i < p.array.length; i += 3) p.array[i] += 1; p.needsUpdate = true; } return __m.length + ' pieces'; })()`, 'for (const o of __m) { const p = o.geometry.attributes.position; p.array.set(o.__p); p.needsUpdate = true; }');
      await hand('copies-hidden', `(() => { ${pick('o.bunch && o.bunch.all', 30)}; for (const o of __m) o.visible = false; return __m.length + ' batches'; })()`, 'for (const o of __m) o.visible = true');
      await hand('copies-moved', `(() => { ${pick('o.bunch && o.bunch.all', 30)}; for (const o of __m) { const a = o.instanceMatrix; for (let i = 13; i < o.count * 16; i += 16) a.array[i] += 1; a.needsUpdate = true; } return __m.length + ' batches'; })()`, 'for (const o of __m) { const a = o.instanceMatrix; for (let i = 13; i < o.count * 16; i += 16) a.array[i] -= 1; a.needsUpdate = true; }');
      await hand('small-moved', `(() => { ${pick('o.seat', 12)}; for (const o of __m) { o.__a = [o.matrixAutoUpdate, o.matrix.clone()]; o.matrixAutoUpdate = false; o.matrix.elements[13] += 0.5; o.matrixWorldNeedsUpdate = true; } return __m.length + ' small things'; })()`, 'for (const o of __m) { o.matrix.copy(o.__a[1]); o.matrixAutoUpdate = o.__a[0]; o.matrixWorldNeedsUpdate = true; }');
      await hand('small-hidden', `(() => { ${pick('o.seat', 12)}; for (const o of __m) o.visible = false; return __m.length + ' small things'; })()`, 'for (const o of __m) o.visible = true');
      await hand('other-paint', `(() => { ${pick('(o.bunch && !o.bunch.all) || o.seat', 30)}; const of = [...new Set(__seen.filter((o) => !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.transparent).map((o) => o.material))]; for (const o of __m) { o.__q = o.material; const like = of.find((m) => m !== o.material && m.type === o.material.type); if (like) o.material = like; } return __m.length + ' things, of ' + of.length + ' paints'; })()`, 'for (const o of __m) o.material = o.__q');
    }
    } else {
    await P.eval('__bc.input.inject.move(0, 1), 1');
    for (let i = 0; i < 3; i++) { await P.step(100, 2); await look(`walking-${i}`); }
    await P.eval('__bc.input.inject.move(0, 0), 1');
    // struck and flashing, sparks and lamps of a tenth of a second
    await P.eval(`(() => { const g = __bc.game, p = g.player.pos; for (let i = 0; i < 4; i++) { const m = g.mobs.spawn('gang_cutthroat', p.x + Math.sin(i - 1) * 4, p.y, p.z + Math.cos(i - 1) * 4); m && g.mobs.alert(m, 1); } return 1; })()`);
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 4; k++) { await P.eval('__bc.input.inject.tap("attack"), __bc.game.state.save.hp = __bc.game.state.maxHp, 1'); await P.step(9 + i, 1); }
      await look(`fight-${i}`);
    }
    // under the ground and out again: other lamps, other rooms, blocks let go and brought back
    for (const [name, x, z, yaw] of [['needles', 400, 64, 0.4], ['ranch', 146, 236, 1.6], ['back-on-the-street', 228, 72, 3.1]]) { await put(x, z, yaw); await P.step(100, 3); await look(name); }
    }
  }
  console.log(P.lines.length ? 'console: ' + [...new Set(P.lines)].slice(0, 6).join(' | ') : 'no line in the console');
} finally { await B.close(); srv?.kill(); }
console.log(bad ? `${bad} differ` : 'all the same');
