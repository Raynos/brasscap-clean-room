// The phone screen, counted and measured on the real page
// (docs/V3-MASTER-PLAN.md section 4): four thumb buttons at rest and seven
// with the guns, none over another; and every message, the job, the lesson,
// health and the bars in places of their own.
//
//   node tools/ground/screen.mjs [1|2|3: the layout] [folder for pictures]
//
// Both ways up, 402 x 874: a simulated phone. Ends 1 if anything fails.
import { open } from './page.mjs';

const hud = process.argv[2] ?? '1';
const out = process.argv[3];

/** What is on the glass: every visible piece with its box; which can be pressed by a thumb. */
const LOOK = `window.__look = () => {
  const W = innerWidth, H = innerHeight;
  const vis = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.06) return null;
    }
    return r;
  };
  const ui = document.getElementById('ui');
  const got = [];
  const add = (n, sel, press) => ui.querySelectorAll(sel).forEach((e) => { const r = vis(e); if (r) got.push({ n: n || [...e.classList].filter((c) => c.startsWith('b-')).pop(), x: r.x, y: r.y, w: r.width, h: r.height, press: !!press, round: getComputedStyle(e).borderRadius.startsWith('50%') }); });
  const wheel = ui.classList.contains('wheel-on');
  add('', '.actions .btn:not(.dim)', true);
  add('prompt', '.prompt.on .k', true);
  add('prompt words', '.prompt.on .tx');
  add('health', ':scope > .plate .bar-hp');
  add('job', '.tracker .q');
  add('map', '.mini');
  add('place name', '.region');
  add('rounds', '.ammo');
  add('boss', '.bossbar.on');
  add('foe', '.target.on');
  add('card', '.banner.on .bn-in');
  add('line', '.feed .t');
  add('lesson', '.coach.on');
  add('timed', '.xcard.on');
  const bad = [];
  // (one set of controls at a time: the wheel's things and its own button)
  if (wheel) ui.querySelectorAll('.btn:not(.wi):not(.b-wheel), .prompt').forEach((e) => { if (vis(e)) bad.push([...e.classList].join('.') + ' shows behind the wheel'); });
  const job = [...ui.querySelectorAll('.tracker .q p')].map((e) => e.textContent).join(' / ');
  const gap = (a, b) => {
    if (a.round && b.round) return Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) - a.w / 2 - b.w / 2;
    const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w), dy = Math.max(a.y - b.y - b.h, b.y - a.y - a.h);
    return Math.max(dx, dy);
  };
  for (let i = 0; i < got.length; i++) {
    const a = got[i];
    if (a.x < 0 || a.y < 0 || a.x + a.w > W + 0.5 || a.y + a.h > H + 0.5) bad.push(a.n + ' is off the glass');
    if (a.press && Math.min(a.w, a.h) < 44) bad.push(a.n + ' is under 44 px');
    // what a finger at its middle would press is itself
    if (a.press) { const e = document.elementFromPoint(a.x + a.w / 2, a.y + a.h / 2); const c = e && e.closest('.btn, .prompt'); if (!c || !(a.n === 'prompt' ? c.classList.contains('prompt') : c.classList.contains(a.n))) bad.push(a.n + ' has ' + (e ? e.className || e.tagName : 'nothing') + ' over it'); }
    for (let j = i + 1; j < got.length; j++) if (gap(a, got[j]) < 1) bad.push(a.n + ' over ' + got[j].n);
  }
  return { thumbs: got.filter((g) => g.press).map((g) => g.n), pieces: got.filter((g) => !g.press).map((g) => g.n), bad, job, open: ui.classList.contains('wheel-on') };
}`;

const SETUP = `(async () => {
  const g = __bc.game;
  window.G = g;
  setInterval(() => { if (g.state.save.hp < g.state.maxHp * 0.6) g.state.save.hp = Math.round(g.state.maxHp * 0.6); }, 60);
  window.__foes = (n, id = 'tin_cutthroat') => { window.F = []; const p = g.player.pos; for (let i = 0; i < n; i++) { const a = i * 0.7 - 0.7 + g.cam.yaw; const x = p.x + Math.sin(a) * 5, z = p.z + Math.cos(a) * 5; const m = g.mobs.spawn(id, x, p.y, z, a + 3.1, { camp: 't' + Math.random(), level: 3, rare: false }); m.hp = m.maxHp = 99999; m.setAggro(true); m.alerted = true; F.push(m); } };
  window.__clear = () => { for (const m of [...g.mobs.list]) g.mobs.despawn(m); };
})()`;

/** name, what to do, how long to wait, how many thumb buttons there must be (null: no count). */
const STATES = [
  ['rest', `G.player.teleport(300, G.terrain.heightAt(300, 60) + 0.1, 60, 0, true); G.cam.yaw = 0; __clear(); G.state.save.hp = G.state.maxHp`, 5500, 3],
  ['lesson', `G.hud.reset(); const c = document.querySelector('.coach'); c.textContent = 'Under fire, keep moving. A gunman shoots wide of a running mark, and wider of a roll.'; c.classList.add('on')`, 700, 3],
  ['card', `document.querySelector('.coach').classList.remove('on'); G.hud.showBanner('Mission of the Brass Bell', 'The canyon floor, and nobody rings it', true)`, 1500, 3],
  ['line', `G.hud.reset(); G.hud.toast('The sheriff will want to hear about the coyotes on the stage road')`, 1200, 3],
  ['job card and line', `G.hud.reset(); __bc.bus.emit('quest:progress', { questId: 'mq01', objective: 0, count: 1 }); G.hud.toast('No horse will come down here. Whistle under open sky.', 'warn')`, 1200, 3],
  ['prompt', `const n = G.rpg.npcs.get('larkin'); const h = n.yaw; G.player.teleport(n.pos.x + Math.sin(h) * 1.8, n.pos.y + 0.1, n.pos.z + Math.cos(h) * 1.8, h + Math.PI, false); G.cam.yaw = h + Math.PI`, 1500, 4],
  ['blade fight', `G.player.teleport(300, G.terrain.heightAt(300, 60) + 0.1, 60, 0, true); G.cam.yaw = 0; __foes(3)`, 2600, null],
  ['guns', `__bc.input.inject.tap('ranged')`, 2600, 7],
  ['guns and a card', `G.hud.showBanner('Level 3', 'Two more points of grit', true)`, 1500, 7],
  ['guns and a lesson', `G.hud.reset(); document.querySelector('.coach').classList.add('on')`, 700, 7],
  ['guns, a boss, a line', `document.querySelector('.coach').classList.remove('on'); __bc.bus.emit('task', { by: 'bell', title: 'Mission of the Brass Bell', text: 'Shoot the bell down' }); const p = G.player.pos; const B = G.mobs.spawn('boss_hanged_judge', p.x, p.y, p.z + 8, 3.1, { camp: 'b', level: 5 }) ?? G.mobs.spawn('boss_deacon', p.x, p.y, p.z + 8, 3.1, { camp: 'b', level: 5 }); if (B) { B.hp = B.maxHp = 1e6; B.setAggro(true); B.alerted = true; }`, 1600, 7, 'Shoot the bell down'],
  ['guns, the task over', `__bc.bus.emit('task', { by: 'bell', text: null })`, 700, 7, 'Bring down The Hanged Judge'],
  ['guns, the boss gone', `__clear()`, 900, 7, '= as at rest'],
  ['guns by a person', `G.hud.reset(); __clear(); const n = G.rpg.npcs.get('larkin'); const h = n.yaw; G.player.teleport(n.pos.x + Math.sin(h) * 1.8, n.pos.y + 0.1, n.pos.z + Math.cos(h) * 1.8, h + Math.PI, false); G.cam.yaw = h + Math.PI`, 1800, 7],
  ['wheel by a person', `const b = document.querySelector('.b-wheel'), r = b.getBoundingClientRect(); for (const t of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20 }))`, 500, null],
  ['wheel', `const c = document.querySelector('.wheel-catch'); for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 78, pointerType: 'touch', clientX: 4, clientY: 300 })); G.player.teleport(300, G.terrain.heightAt(300, 60) + 0.1, 60, 0, true); const b = document.querySelector('.b-wheel'), r = b.getBoundingClientRect(); for (const t of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20 }))`, 500, null],
];

let bad = 0;
let atRest = '';
for (const screen of ['phone', 'phoneWide']) {
  const p = await open({ screen, query: `play&lvl=8&gear&hud=${hud}` });
  await p.eval(LOOK);
  await p.eval(SETUP);
  for (const [name, js, ms, want, job] of STATES) {
    await p.eval(`(() => { ${js}; })()`);
    await p.wait(ms);
    const r = JSON.parse(await p.eval('JSON.stringify(__look())'));
    if (want !== null && r.thumbs.length !== want) r.bad.unshift(`${r.thumbs.length} thumb buttons, not ${want}`);
    if (name === 'rest') atRest = r.job;
    if (job && !(job[0] === '=' ? r.job.includes(atRest) : r.job.includes(job))) r.bad.unshift(`the job slot says "${r.job}", not "${job}"`);
    if (r.bad.length) bad++;
    console.log(`${r.bad.length ? 'FAIL' : 'ok  '} ${screen}, ${name}: ${r.thumbs.length} buttons (${r.thumbs.join(' ')}), ${r.pieces.join(', ')}${r.bad.length ? '\n       ' + r.bad.join('\n       ') : ''}`);
    if (out) await p.save(`${out}/${screen}-${hud}-${name.replaceAll(' ', '-').replaceAll(',', '')}.jpg`);
  }
  await p.close();
}
console.log(bad ? `${bad} states fail` : 'every state passes');
process.exit(bad ? 1 : 0);
