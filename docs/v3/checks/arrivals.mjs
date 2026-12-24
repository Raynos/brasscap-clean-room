// Does anything come late? What is new to the picture is drawn a few frames late if it is small and far (render/firsts.ts);
// what the player looks at or fights may not be. Each part brings in something new and keeps a picture every tenth frame.
//   node docs/v3/checks/arrivals.mjs [--only=new,gallop,guns,foes,talk,scene,travel] [--q=] [--tag=x] [--screen=desktop] [--slow=4] [--bare]
// Says, for each part: what had no program when it had to be drawn (`held a frame`), the longest frame, and the console.
// Pictures: .shots/checks/arrivals/<tag>/<part>.jpg, in rows of six from the top left.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, HERE, launch, load, sleep } from './lib/chrome.mjs';

const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const has = (n) => process.argv.includes('--' + n);
const parts = opt('only', 'gallop,guns,foes,talk,scene,travel').split(',');
const OUT = join(HERE, '../../../..', '.shots/checks/arrivals', opt('tag', 'x'));
mkdirSync(OUT, { recursive: true });
const ROOT = join(HERE, '../../../..');
const one = (file, re) => [...readFileSync(join(ROOT, file), 'utf8').matchAll(re)];
/** a weapon of each class, and every foe there is */
const guns = [...new Map(one('src/game/data/weapons.ts', /^  w\('(\w+)', '(\w+)'/gm).map((m) => [m[1], m[2]])).values()];

const GAPS = `(() => { const G = window.__gaps = []; let t = 0; const go = (n) => { if (t) G.push(n - t); t = n; requestAnimationFrame(go); }; requestAnimationFrame(go); })()`;
const B = await launch();
const wrong = []; // (what was to be looked at and did not come about: then the picture and the count are of something else)
let bad = 0;
try {
  const P = await B.page({ screen: opt('screen', 'desktop'), clock: false, before: GAPS });
  const s = P.send;
  let film = null;
  P.hear((m) => {
    if (m.method !== 'Page.screencastFrame') return;
    film?.push(m.params.data);
    s('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {});
  });
  const key = (type, code) => s('Input.dispatchKeyEvent', { type, code, key: code.replace(/^Key|^Digit/, '').toLowerCase(), windowsVirtualKeyCode: code === 'ShiftLeft' ? 16 : code.at(-1).charCodeAt(0) });
  const tap = async (code) => { await key('rawKeyDown', code); await sleep(70); await key('keyUp', code); };
  const take = async (part, act) => {
    await P.eval(`(() => { __gaps.length = 0; const f = window.__bc?.game?.gfx.renderer.firsts; if (f) f.missed.length = 0; return 1; })()`);
    film = [];
    await s('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 640, maxHeight: 640, everyNthFrame: Number(opt('nth', 10)) });
    await act();
    await s('Page.stopScreencast');
    const dir = join(OUT, part);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const files = film.slice(0, 90).map((data, i) => { const f = join(dir, `${String(i).padStart(3, '0')}.jpg`); writeFileSync(f, Buffer.from(data, 'base64')); return f; });
    film = null;
    if (files.length) execFileSync('magick', ['montage', ...files, '-tile', '6x', '-geometry', '420x+2+2', '-background', '#222', '-quality', '82', join(OUT, `${part}.jpg`)]);
    const r = JSON.parse(await P.eval(`JSON.stringify({ gaps: __gaps, missed: __bc.game.gfx.renderer.firsts?.missed ?? null })`));
    bad += r.missed?.length ?? 0;
    if (r.missed === null) wrong.push(`${part}: the game does not say what held a frame`);
    if (!r.gaps.length || !files.length) wrong.push(`${part}: nothing was drawn`);
    const long = r.gaps.filter((g) => g > 33.4).sort((a, b) => b - a);
    console.log(`${part.padEnd(8)} ${files.length} pictures, ${r.gaps.length} frames, over 33 ms: ${long.length} (${long.slice(0, 6).map(Math.round).join(', ')})  held a frame: ${r.missed === null ? 'not known' : r.missed.length ? r.missed.join(', ') : 'none'}`);
  };
  const t0 = Date.now();
  if (parts.includes('new')) {
    let begun;
    await P.front({ hold: false, at: (n) => { if (n === 'who') begun = Date.now(); } });
    console.log(`new game: ready ${Date.now() - begun} ms after the drifter was chosen, load ${load()}`);
    await take('new', () => sleep(Number(opt('secs', 14)) * 1000));
  } else {
    await P.open(['play', 'opening=none', 'lvl=20', 'gear', 'horse', ...opt('q', '').split('+').filter(Boolean)].join('&'), { hold: false, frames: 1 });
    console.log(`ready in ${Date.now() - t0} ms, load ${load()}`);
  }
  await P.eval(readFileSync(join(HERE, 'kit.js'), 'utf8'));
  if (has('bare')) await P.eval(`(() => { const e = document.createElement('style'); e.textContent = '#ui { visibility: hidden !important } #ui * { visibility: inherit !important }'; document.head.append(e); return 1; })()`); // (at a small size the action bar is over the gun)
  await P.slow(Number(opt('slow', 1)));
  if (parts.includes('gallop')) {
    await P.eval(`(() => { const g = __bc.game, k = __k; k.at(300, k.ground(300, 82) + 0.1, 82, -Math.PI / 2); return 1; })()`);
    await sleep(1500);
    await tap('KeyV'); await sleep(1500);
    for (let i = 0; i < 8 && !(await P.eval(`__bc.game.player.mode === 'ride'`)); i++) { await P.eval(`(() => { const g = __bc.game, h = g.horse.pos ?? g.horse.body.root.position; __k.at(h.x + 1.2, h.y + 0.1, h.z, g.cam.yaw); return 1; })()`); await sleep(250); await tap('KeyV'); await sleep(700); }
    const mode = await P.eval('__bc.game.player.mode');
    if (mode !== 'ride') wrong.push('gallop: he is not in the saddle');
    await P.eval(`(() => { const g = __bc.game; g.cam.yaw = Math.atan2(232 - g.player.pos.x, 90 - g.player.pos.z); return 1; })()`);
    await take('gallop', async () => { await key('rawKeyDown', 'ShiftLeft'); await key('rawKeyDown', 'KeyW'); await sleep(7000); await key('keyUp', 'KeyW'); await key('keyUp', 'ShiftLeft'); });
    console.log(`   (${mode}, ended at ${await P.eval('[__bc.game.player.pos.x, __bc.game.player.pos.z].map(Math.round).join()')})`);
    await P.eval(`(() => { __bc.game.player.mode = 'move'; return 1; })()`);
  }
  // (what is laid out to be made ready ahead, src/game/samples.ts, has had its few seconds: whoever plays gets here later)
  if (has('settle')) {
    const t = Date.now();
    let still = 0;
    while (still < 5 && Date.now() - t < 40000) {
      await sleep(300);
      still = (await P.eval(`(() => { const g = __bc.game, f = g.gfx.renderer.firsts, s = g.gfx.scene.getObjectByName('samples'); return !f || (!!s?.userData.all && !f.waiting); })()`)) ? still + 1 : 0;
    }
    console.log(`   (all that is made ready ahead was, ${((Date.now() - t) / 1000).toFixed(1)} s later${still < 5 ? ': NOT' : ''})`);
  }
  const open = (x, z) => P.eval(`(() => { const k = __k; k.clear(); k.at(${x}, k.ground(${x}, ${z}) + 0.1, ${z}); return 1; })()`);
  if (parts.includes('guns')) {
    await open(300, 28); await sleep(1500);
    await take('guns', async () => {
      for (const id of guns) {
        await P.eval(`(() => { const st = __bc.game.state; st.save.level = 20; st.giveItem('${id}'); return JSON.stringify(st.equip('${id}')); })()`);
        await sleep(60);
        const melee = /^(knife|sabre|hatchet|pick|maul)/.test(id);
        await tap(melee ? 'Digit1' : 'Digit2'); await sleep(350);
        await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: 600, y: 400, button: 'left', clickCount: 1 }); await sleep(80);
        await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 600, y: 400, button: 'left', clickCount: 1 }); await sleep(450);
      }
      for (const k of ['KeyG', 'KeyQ', 'KeyE', 'KeyT']) { await tap(k); await sleep(700); }
    });
    console.log(`   (${guns.join(' ')})`);
  }
  if (parts.includes('foes')) {
    await open(300, 28); await sleep(1500);
    const ids = JSON.parse(await P.eval(`JSON.stringify([...new Set(__bc.game.mobs.spawns.map((s) => s.s.mob ?? s.s.def ?? s.s.id ?? s.s.enemy))])`));
    const said = [];
    await take('foes', async () => {
      for (const id of ids) {
        said.push(await P.eval(`(() => { const g = __bc.game, k = __k; k.clear(); g.state.save.hp = g.state.maxHp; g.cam.yaw = 0; try { const m = g.mobs.spawn('${id}', 302.6, k.ground(302.6, 35), 35, Math.PI, { camp: 'judge', level: 3, rare: false }); m?.setAggro?.(false); return m ? 'ok' : '${id} not spawned'; } catch (e) { return '${id}: ' + e.message; } })()`));
        await sleep(330);
      }
    });
    if (!said.includes('ok')) wrong.push('foes: none of them came');
    console.log(`   (${ids.join(' ')}) ${said.filter((x) => x !== 'ok').join(', ')}`);
    await P.eval('__k.clear(), 1');
  }
  if (parts.includes('talk')) {
    const at = JSON.parse(await P.eval(`(() => { const n = __bc.game.rpg.npcs.list.find((n) => n.def.shop); return JSON.stringify([n.pos.x, n.pos.y, n.pos.z, n.yaw, n.def.id]); })()`));
    // (out of the saddle first: from up there the key gets him down)
    if (await P.eval(`!!__bc.game.horse?.mounted`)) { await P.eval(`(() => { __bc.game.horse.dismount(); return 1; })()`); await sleep(2500); }
    let talking = false;
    await take('talk', async () => {
      await P.eval(`(() => { __k.at(${at[0]} + Math.sin(${at[3]}) * 2, ${at[1]} + 0.1, ${at[2]} + Math.cos(${at[3]}) * 2, ${at[3]} + Math.PI); return 1; })()`);
      await sleep(1200); await tap('KeyF'); await sleep(4000);
      talking = await P.eval(`!!__bc.game.rpg.talkWith`);
    });
    console.log(`   (${at[4]})`);
    if (!talking) { wrong.push('talk: it did not open'); console.log('   the talk did not open: these pictures show nothing of it'); }
    else { await tap('Escape'); await sleep(500); }
  }
  for (const id of opt('scene', 'ledger,wakes').split(',')) if (parts.includes('scene')) {
    let ok;
    await take(`scene-${id}`, async () => { ok = await P.eval(`(() => { try { return __bc.game.story.play('${id}'); } catch { return false; } })()`); await sleep(Number(opt('secs', 7)) * 1000); });
    if (!ok) wrong.push(`scene ${id}: it did not start`);
    console.log(`   (${id} ${ok ? 'played' : 'did not start'})`);
    await P.eval(`(() => { const d = __bc.game.story.director; d.skip?.(); if (d.scene) d.cancel?.(); return 1; })()`); await sleep(1200);
  }
  if (parts.includes('travel')) {
    for (const [name, x, z] of [['needles', 400, 64], ['mission', 92, 236], ['lazy_k', 420, 262]]) await take(`travel-${name}`, async () => { await open(x, z); await sleep(2500); });
  }
  const said = [...new Set(P.lines ?? [])];
  console.log(said.length ? `console: ${said.slice(0, 8).join('\n   ')}` : 'console: nothing');
  console.log(bad ? `${bad} things held a frame` : 'nothing held a frame');
  if (wrong.length) console.log(`NOT DONE: ${wrong.join('; ')}`);
  if (bad || wrong.length) process.exitCode = 1;
} finally {
  await B.close();
}
