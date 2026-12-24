// The section 4 checks that need the drawn game, on the frame clock of
// lib/clock.js. Keeps .shots/checks/live.json, a key a check.
//   node docs/v3/checks/live.mjs [hud|talk|fights ...] [--screen=phone]
//   node docs/v3/checks/live.mjs talk --require-talk   # all 262 or more valid approaches must offer Talk
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, known, launch, load, sleep } from './lib/chrome.mjs';

const ROOT = join(HERE, '../../../..');
const OUT = join(ROOT, '.shots/checks');
mkdirSync(OUT, { recursive: true });
const FILE = join(OUT, 'live.json');
const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
known(want, ['hud', 'talk', 'fights']);
const on = (id) => !want.length || want.includes(id);
const put = (id, v) => { const all = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}; all[id] = v; writeFileSync(FILE, JSON.stringify(all, null, 1)); console.log(`${id} [load ${load()}]`, JSON.stringify(v).slice(0, 2400)); };
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const J = (x) => JSON.stringify(x);
const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
const heard = [];
async function open(screen, query) {
  const P = await B.page({ screen });
  await P.open(query);
  await P.eval(KIT);
  P.done = async () => { heard.push(...P.lines.map((l) => `${screen}: ${l}`)); await P.close(); };
  return P;
}
const screens = opt('screen', '') ? [opt('screen', '')] : ['phone', 'desktop'];

try {
  // ------------------------------------------------------------ thumb buttons
  if (on('hud')) {
    const COUNT = `(() => { const ui = document.getElementById('ui'); const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.left > innerWidth) return false; let o = 1; for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden') return false; o *= +s.opacity; } return o > 0.06; }; const all = [...ui.querySelectorAll('.actions .btn, .prompt.on .k')].filter(vis); return JSON.stringify(all.map((e) => ([...e.classList].filter((c) => c.startsWith('b-')).join('.') || 'prompt'))); })()`;
    const out = {};
    for (const screen of ['phone', 'phoneWide']) {
      const P = await open(screen, 'play&lvl=8&gear');
      const go = async (name, js, secs) => { await P.eval(`(() => { ${js} })()`); await P.eval(`__k.run(${secs})`); out[`${screen} ${name}`] = JSON.parse(await P.eval(COUNT)); await P.shot(join(OUT, `hud-${screen}-${name.replaceAll(' ', '-')}.jpg`)); };
      await go('rest', `__k.clear(); __k.at(300, __k.ground(300, 60) + 0.1, 60)`, 7);
      await go('by a person', `const n = __bc.game.rpg.npcs.get('larkin'); const h = n.yaw; __k.at(n.pos.x + Math.sin(h) * 1.8, n.pos.y + 0.1, n.pos.z + Math.cos(h) * 1.8, h + Math.PI)`, 2);
      await go('blade fight', `__k.at(300, __k.ground(300, 60) + 0.1, 60); const g = __bc.game; for (let i = 0; i < 3; i++) { const m = g.mobs.spawn('tin_cutthroat', 298 + i * 2, g.terrain.heightAt(298 + i * 2, 66), 66, 3.1, { camp: 't' + i, level: 3, rare: false }); m.hp = m.maxHp = 99999; m.setAggro(true); m.alerted = true; } setInterval(() => { g.state.save.hp = g.state.maxHp; }, 100)`, 2.5);
      await go('guns', `__bc.input.inject.tap('ranged')`, 2.5);
      await go('guns with the mare by', `const g = __bc.game; g.state.setFlag('has_horse', 1); const p = g.player.pos; g.horse.warp?.(p.x + 1.5, p.y + 0.1, p.z, 0)`, 1.5);
      await P.done();
    }
    put('hud', { rest: Math.max(...['phone rest', 'phoneWide rest'].map((k) => out[k].length)), guns: Math.max(...Object.keys(out).filter((k) => /guns/.test(k)).map((k) => out[k].length)), out });
  }

  // ------------------------------------------------------------ "Talk" mounts the mare
  if (on('talk')) {
    const P = await open('phone', 'play&lvl=8&gear');
    const r = await P.eval(`(async () => {
      const g = __bc.game, k = __k; k.clear(); g.state.setFlag('has_horse', 1);
      const ids = g.rpg.npcs.list.map((n) => n.def.id);
      const out = { people: 0, tries: 0, talk: 0, mare: 0, other: 0, none: 0, bad: [] };
      let s = 3; const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (const id of ids) {
        const n = g.rpg.npcs.get(id);
        if (!n || !n.pos || n.free === false) continue; // (Wen in her cage is not to be talked to)
        let any = 0;
        for (const d of [1.2, 1.8, 2.4]) for (let q = 0; q < 6; q++) {
          const h = (n.yaw ?? 0) + (q - 2.5) * 0.45;
          const x = n.pos.x + Math.sin(h) * d, z = n.pos.z + Math.cos(h) * d;
          const y = g.physics.groundY(x, n.pos.y + 1.2, z, 3);
          if (!(y > -1e6) || Math.abs(y - n.pos.y) > 0.8) continue;
          k.at(x, y + 0.05, z, h + Math.PI);
          const a = rand() * 6.28, r = 0.9 + rand() * 1.8;
          const put = () => { const H = g.horse; if (H.warp) H.warp(x + Math.sin(a) * r, y + 0.05, z + Math.cos(a) * r, a); H.state = 'idle'; H.speed = 0; };
          put();
          await __jc.step(12, { draw: 12 });
          put();
          await __jc.step(4, { draw: 12 });
          if (g.player.pos.distanceTo(n.pos) > 3) continue;
          const it = g.rpg.prompted;
          out.tries++; any++;
          if (!it) out.none++;
          else if (it.id === 'npc:' + id) out.talk++;
          else if (/horse|mare|mount/.test(it.id)) { out.mare++; out.bad.push(id + ' ' + d + ' m'); }
          else { out.other++; out.bad.push(id + ' ' + d + ' m: ' + it.id); }
        }
        if (any) out.people++;
      }
      out.bad = out.bad.slice(0, 20);
      out.mareThere = !!g.horse.present;
      return JSON.stringify(out);
    })()`);
    const result = JSON.parse(r);
    if (!result.tries) throw new Error('nobody could be walked up to: nothing was tried');
    put('talk', result);
    await P.done();
    if (args.includes('--require-talk') && (!result.mareThere || result.tries < 262 || result.talk !== result.tries))
      throw Error('Missing talk prompts or incomplete approach coverage: ' + r);
  }

  // ------------------------------------------------------------ blades: both in sight; blows seen coming; near surfaces
  if (on('fights')) for (const screen of screens) for (const thumb of [false, true]) {
    const P = await open(screen, 'play&opening=none');
    const camps = JSON.parse(await P.eval(`(() => { const g = __bc.game, by = new Map(); for (const st of g.mobs.spawns) { const s = st.s; if (!s.camp || /boss|train/.test(s.def)) continue; const c = by.get(s.camp) ?? { camp: s.camp, n: 0, x: 0, z: 0, y: s.y ?? null, defs: [] }; c.n++; c.x += s.x; c.z += s.z; c.defs.push(s.def); by.set(s.camp, c); } return JSON.stringify([...by.values()].filter((c) => c.n > 1).map((c) => ({ ...c, x: c.x / c.n, z: c.z / c.n }))); })()`));
    const N = Number(opt('camps', 18));
    if (opt('only', '')) camps.splice(0, camps.length, ...camps.filter((c) => new RegExp(opt('only', '')).test(c.camp)));
    const step = Math.max(1, camps.length / N);
    const rows = [];
    for (let i = 0; i < Math.min(N, camps.length); i++) {
      const k = camps[Math.min(camps.length - 1, Math.floor(i * step + (thumb ? step / 2 : 0)))];
      const there = JSON.parse(await P.eval(`(async () => {
        const g = __bc.game, k = __k; k.rows = []; k.hits = []; k.seen = new WeakMap(); k.level(8);
        for (let q = 0; q < 40 && (g.state.dead || g.rpg.panels.isOpen); q++) { __bc.input.inject.tap('confirm'); await k.run(0.5); }
        const a = ${(i * 2.1).toFixed(2)}, x = ${k.x} + Math.sin(a) * 7, z = ${k.z} + Math.cos(a) * 7;
        // (the ground under a cave or the canyon floor is only made solid once he is near it)
        k.at(x, (${k.y} ?? g.terrain.heightAt(x, z)) + 0.6, z, a + Math.PI);
        await k.run(0.5);
        const y = k.ground(x, z, ${k.y});
        if (!(y > -49)) return '{"none":"no ground"}';
        k.at(x, y + 0.1, z, a + Math.PI);
        k.f = () => k.fight({ blade: true, keep: true, thumb: ${thumb} });
        await k.run(1.5, k.f);
        let n = 0;
        for (const m of g.mobs.list) if (!m.dead && Math.hypot(m.wpos.x - x, m.wpos.z - z) < 16) { n++; m.setAggro(true); m.alerted = true; m.maxHp = m.hp = Math.max(m.hp, 400); }
        return JSON.stringify({ n, dead: g.state.dead, fell: +(g.player.pos.y - y).toFixed(1) });
      })()`));
      const r = { rows: [], hits: [], near: [] };
      let kept = 0;
      for (let q = 0; q < 56 && there.n; q++) {
        const o = JSON.parse(await P.eval(`(async () => { const k = __k; await k.run(0.25, k.f); const l = await k.look(9); return JSON.stringify({ l, near: ${q % 2} ? await k.near(1) : null }); })()`));
        if (o.near !== null) r.near.push(o.near);
        const bad = o.l && !o.l.fresh && !(o.l.he > 0.3 && o.l.it > 0.2);
        if ((bad || o.near > 0.15) && kept < 4) {
          kept++;
          const why = (bad ? `-he${o.l.he}-it${o.l.it}` : '') + (o.near > 0.15 ? `-near${o.near}` : '');
          await P.shot(join(OUT, 'fights', `${screen}-${thumb ? 'thumb' : 'still'}-${k.camp.replace(/\W/g, '_')}-${q}${why}.jpg`), { px: 1, quality: 70 });
        }
      }
      Object.assign(r, JSON.parse(await P.eval('JSON.stringify({ rows: __k.rows, hits: __k.hits })')));
      r.rows = r.rows.filter((q) => !q.fresh);
      if (r.rows.length < 8) { rows.push({ camp: k.camp, looks: r.rows.length, none: there }); console.log(J(rows.at(-1))); continue; }
      const ok = (q) => q.he > 0.3 && q.it > 0.2;
      rows.push({ camp: k.camp, looks: r.rows.length, both: +(r.rows.filter(ok).length / r.rows.length).toFixed(2), noHim: r.rows.filter((q) => q.he <= 0.3).length, noFoe: r.rows.filter((q) => q.it <= 0.2).length, blows: r.hits.length, unwarned: r.hits.filter((h) => h.warned < 0.5).length, near15: r.near.filter((n) => n > 0.15).length, nearLooks: r.near.length, nearWorst: Math.max(...r.near) });
      console.log(J(rows.at(-1)));
    }
    const f = rows.filter((r) => !r.none);
    if (!f.length) throw new Error(`no fight came about at any of ${rows.length} camps (${screen})`);
    const sum = (q) => f.reduce((a, r) => a + r[q], 0);
    put(`fights_${screen}_${thumb ? 'thumb' : 'still'}`, { fights: f.length, under95: f.filter((r) => r.both < 0.95).length, least: Math.min(...f.map((r) => r.both)), mean: +(f.reduce((a, r) => a + r.both * r.looks, 0) / sum('looks')).toFixed(3), blows: sum('blows'), unwarned: sum('unwarned'), near15: sum('near15'), nearLooks: sum('nearLooks'), nearWorst: Math.max(...f.map((r) => r.nearWorst)), rows });
    await P.done();
  }
} finally {
  if (heard.length) { const n = {}; for (const h of heard) { const k = h.replace(/[\d.-]+/g, '#'); n[k] ??= { times: 0, eg: h }; n[k].times++; } put('console_' + (want.join('_') || 'all'), Object.values(n)); }
  await B.close();
}
void sleep;
