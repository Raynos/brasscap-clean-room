// Seven bosses fought by a plain fighter at the level the story brings (who
// rolls from about half of what is thrown), on the frame clock: how long, how
// many deaths, and the longest stretch with nothing he could do. "Nothing to
// do" is a stretch in which neither the boss nor any of its people can be hit
// from where he stands or walked to (under the ground, shut to blows, gone, or
// out of sight past 45 m).
//   node docs/v3/checks/bosses.mjs [deacon|bess|hobb|crowe|thunder|lou|queen ...] [--screen=phone] [--roll=0.5] [--max=300] [--lvl=20] [--crew]
// --hands=person: aims late and shoots wide two times in five, as a person does: how long a fight lasts is told by this. (Else it never misses.)
// --kit=below: the gear of four levels under; strong: three levels over, with the gear for that. (Else the kit a well-geared drifter has at the level.)
// --speed: at the wildest moments of it (WILD) the clock is let go for 2.5 s with no cap on the frame rate, and the frames
//   are counted in real time: use --screen=mac, a full window, through turn.sh.
// Bess is fought with nobody else aboard, from the red boxcar: the way up the train is its own fight. --crew: that too.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { HERE, launch, load, sleep } from './lib/chrome.mjs';

const ROOT = join(HERE, '../../../..');
const OUT = join(ROOT, '.shots/checks');
mkdirSync(OUT, { recursive: true });
const FILE = join(OUT, 'bosses.json');
const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const SCREEN = opt('screen', 'phone'), ROLL = Number(opt('roll', 0.5)), MAX = Number(opt('max', 300));
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const put = (id, v) => { const all = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}; all[id] = v; writeFileSync(FILE, JSON.stringify(all, null, 1)); };

/** The story as it stands when `upTo` is taken, by the quest log's own rules. */
const STORY = `window.__story = (upTo, take) => { const g = __bc.game, Q = g.rpg.quests, st = g.state; const M = ['mq01','mq02','mq03','mq04','mq05','mq06','mq07','mq08','mq09','mq10','mq11','mq12','mq13']; const xp = st.gainXp; st.gainXp = () => 0; try { for (const id of M.slice(0, M.indexOf(upTo))) { const d = Q.def(id); if (Q.stateOf(id) === 'done') continue; if (Q.stateOf(id) !== 'active') Q.start(d); Q.complete(d, undefined, true); } if (take) { const d = Q.def(upTo); if (Q.stateOf(upTo) !== 'active') Q.start(d); } } finally { st.gainXp = xp; } };`;
const FOES = {
  deacon: { id: 'boss_deacon', lvl: 7, at: [88.2, 336.2, 219.5, 1.57], story: 'mq05', flags: ['scene:deacon'], leash: [92.6, 219.2, 5] },
  hobb: { id: 'boss_ma_hobb', lvl: 12, at: [84.6, 18.5, 340, 3.14], story: 'mq09', floor: 16.5, leash: [84.7, 333.4, 5.6] },
  crowe: { id: 'boss_crowe', lvl: 16, at: [384, 6.3, 422, 1.57], story: 'mq12' },
  thunder: { id: 'boss_old_thunder', lvl: 20, at: [334, 251, 412, 1.57], flags: ['script:queen:wakes'], floor: 246 },
  lou: { id: 'elite_lariat_lou', lvl: 13, at: [370, 18, 226, 2.8], story: 'mq06' },
  bess: { id: 'boss_bess', lvl: 11, train: 7, story: 'mq08', steps: 2, crew: true },
  queen: { id: 'boss_silver_queen', lvl: 17, train: 5, story: 'mq13', steps: 2, tonic: 'tonic_strong' },
};

/** By name: the moments in which there is most to draw. */
const WILD = {
  thunder: { draws: `Y?.state === 'draw' && Y.hunt.t > 1.6`, stones: `S?.phase === 'intro' && g.bossStage.playing.t > 1.5 && Y?.state === 'turn'`, burst: `Y?.state === 'ride' && Y.crashes > 0`, fall: `S?.phase === 'blow'` },
  bess: { tear: `S?.phase === 'intro' && S.boss === 'boss_bess' && S.t > 0.6 && D.T - D.t0 > 5`, apart: `Y?.state === 'apart'`, blow: `S?.phase === 'blow'` },
  hobb: { row: `S?.phase === 'intro' && Y?.lit > 1.2`, fire: `Y?.gone > 1 && !S`, blow: `S?.phase === 'blow' && S.t > 1.4` },
  deacon: { bell: `S?.phase === 'intro' && S.t > 1`, below: `g.combat.gongs.size === 1 && g.mobs.list.some((m) => m.def.id === 'boss_deacon' && m.mem.met === 1)`, blow: `S?.phase === 'blow' && S.t > 1.2` },
  crowe: { turn: `S?.phase === 'intro' && Y?.state === 'turn' && S.t > 2.9`, dark: `Y?.state === 'dark' && Y.t > 1`, blow: `S?.phase === 'blow' && S.t > 0.9` },
  lou: { turn: `S?.phase === 'intro' && Y?.state === 'turn' && S.t > 1.4`, ring: `Y?.state === 'ring'`, pass: `Y?.state === 'pass' && Y.doing === 'cross'`, rope: `Y?.state === 'pull' && Y.doing === 'held'`, blow: `S?.phase === 'blow'` },
};
/** Where the set piece of each lives. */
const PIECE = { crowe: `g.systems.find((s) => s.boil)?.boil`, deacon: `null`, thunder: `g.systems.find((s) => s.crashes !== undefined)`, bess: `g.trainFight?.cut`, hobb: `g.systems.find((s) => s.gone !== undefined && s.lit !== undefined)`, lou: `g.systems.find((s) => s.constructor.name === 'LouRing' || (s.from !== undefined && s.way !== undefined))` };
const SPEED = args.includes('--speed');
// --rush: he is brought down as fast as his steps let him be, and it ends when every wild moment has been timed (for --speed)
const RUSH = args.includes('--rush');
// --nodraw: with a graphics chip that does nothing (tools/bots/nodraw.js): scripts only, no pictures, as many at once as you like (.github/workflows/bosses.yml)
const NODRAW = args.includes('--nodraw') ? readFileSync(join(ROOT, 'tools/bots/nodraw.js'), 'utf8') : '';
const PERSON = opt('hands') === 'person', GEAR = opt('kit', 'right');
/** What a well-geared drifter wears at a level, from the game's own tables. */
const kitAt = async (level) => {
  const { outputFiles: [f] } = await build({ stdin: { contents: `export { kitIds, wellGeared } from './src/game/data/kit';`, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const K = await import('data:text/javascript;base64,' + Buffer.from(f.text).toString('base64'));
  return K.kitIds(K.wellGeared(level)).join(',');
};
// (counts real frames while the clock is let go; under the clock's own requestAnimationFrame, so put in before it)
const FRAMES = `(() => { const raf = requestAnimationFrame.bind(window), now = performance.now.bind(performance); const M = (window.__fr = { on: false, at: [] }); let last = -1; window.requestAnimationFrame = (f) => raf((t) => { if (M.on && t !== last) { last = t; M.at.push(now()); } f(t); }); })();`;
const pick = (xs, k) => { const o = [...xs].sort((a, b) => a - b); return o.length ? +o[Math.min(o.length - 1, Math.floor(k * o.length))].toFixed(1) : 0; };

const B = await launch({ flags: SPEED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [] });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
try {
  for (const name of want.length ? want : Object.keys(FOES)) {
    const F = { ...FOES[name] };
    if (!args.includes('--crew') && F.crew) Object.assign(F, { train: 2, steps: 3, crew: false, alone: true });
    if (opt('lvl')) F.lvl = Number(opt('lvl'));
    if (GEAR === 'strong') F.lvl = Math.min(20, F.lvl + 3);
    const gear = GEAR === 'below' ? '=' + (await kitAt(F.lvl - 4)) : '';
    const tag = name + (SCREEN === 'phone' ? '' : '_' + SCREEN) + (GEAR === 'right' ? '' : '_' + GEAR) + (PERSON ? '_person' : '');
    const P = await B.page({ screen: SCREEN, first: NODRAW || (SPEED ? FRAMES : '') });
    try {
      await P.open(`play${args.includes('--shipped') ? '' : '&bosses=all'}&opening=none&lvl=${F.lvl}&gear${gear}`);
      await P.eval(KIT);
      await P.eval(STORY);
      await P.eval(`(() => { const g = __bc.game; ${F.story ? `__story('${F.story}', true); for (let i = 0; i < ${F.steps ?? 0}; i++) g.rpg.quests.advance('${F.story}');` : ''} for (const f of ${JSON.stringify(F.flags ?? [])}) g.state.setFlag(f, 1); g.state.save.level = ${F.lvl}; g.state.revive(1); g.state.giveItem('tonic_small', 6); ${F.tonic ? `g.state.giveItem('${F.tonic}', 5);` : ''} window.__D = { t0: 0, T: 0, wait: 0, longest: 0, waitAt: '', dead: false, deaths: 0, min: 1, kinds: {}, up: 0, seen: 0, under: 0, shut: 0, hits: 0, dmg: [], falls: 0, waits: [], hp: [] }; return 1; })()`);
      if (F.at) await P.eval(`(async () => { const k = __k; __bc.game.physics.ensureTerrain({ x: ${F.at[0]}, y: ${F.at[1]}, z: ${F.at[2]} }); k.at(${F.at.join(',')}); })()`);
      else await P.eval(`(() => { const g = __bc.game, v = g.train.vehicles[${F.train}]; g.player.teleport(v.pos.x, v.pos.y + 4.6, v.pos.z, v.yaw, true); g.cam.yaw = v.yaw; return 1; })()`);
      await P.eval(`(() => { const g = __bc.game, k = __k, D = __D, T = __bc.THREE, v = new T.Vector3(), w = new T.Vector3(); let seat = ${F.train ?? -1};
        D.boss = () => g.mobs.list.find((m) => m.def.id === '${F.id}');
        D.tick = () => {
          const dt = 1 / 60; D.T += dt;
          const b = D.boss(), p = g.player.pos;
          if (b && !D.on) { D.on = true; D.t0 = D.T; b.setAggro(true); b.alerted = true; }
          // the bosses' own shots (game/boss-stage.ts): an intro is watched, and the last blow is pressed as somebody new would
          const LS = g.queen?.lift?.state; if (LS && LS !== D.ls) { D.ls = LS; (D.stage ??= []).push(['lift ' + LS, +(D.T - (D.t0 ?? 0)).toFixed(1)]); }
          const S = g.bossStage?.playing;
          ${SPEED && WILD[name] ? `const Y = ${PIECE[name]}; D.did ??= {}; ${Object.entries(WILD[name]).map(([k, on]) => `if (!D.did.${k} && (${on})) { D.did.${k} = 1; D.wild = '${k}'; return false; }`).join(' ')}` : ''}
          if (S) { D.stage ??= []; const n = S.boss + ':' + S.phase; if (D.stage.at(-1)?.[0] !== n) D.stage.push([n, +(D.T - D.t0).toFixed(1)]); D.wait = 0; if (S.phase === 'hold' && S.t > 1.5) __bc.input.inject.tap('attack'); return; }
          // Bess has knocked him over the side: along the edge out from under the maul (a person sees it late), and up when it is stuck
          const V = g.trainFight?.cut?.side;
          if (V?.busy) {
            D.lostT = (D.lostT ?? 0) + dt; D.wait = 0;
            D.sees = V.blowT > (${PERSON} ? 0.4 : 0.15) ? D.sees ?? (V.mark > -0.3 ? V.mark - 1.1 : V.mark + 1.1) : undefined;
            __bc.input.inject.move(D.sees === undefined ? 0 : Math.max(-1, Math.min(1, (V.hands - D.sees) * 5)), 0);
            if (V.state === 'stuck' && V.t > 1) g.rpg.interact.get('bess:up').use();
            return;
          }
          const rope = ['bess:rope', 'thunder:rope', 'deacon_well'].map((id) => g.rpg.interact.get(id)).find((r) => r?.enabled());
          if (rope?.enabled()) { D.rope = (D.rope ?? 0) + 1; rope.use(); }
          if (g.state.dead) { if (!D.was) { D.deaths++; D.was = true; D.dmg.push('DIED ' + D.T.toFixed(0)); } return; }
          // sent to town by a death: back to the fight, and the boss starts again
          if (D.was) { D.was = false; const A = ${JSON.stringify(F.at ?? null)}; if (A) { k.at(...A); D.wait = 0; D.again = (D.again ?? 0) + 1; const x = D.boss(); if (x) { x.setAggro(true); x.alerted = true; /* (he had let them go, for whoever wakes far off and walks back) */ x.mem.letGo = 0; } } }
          ${F.train !== undefined ? `// off the train: back on where he was, and it is counted
          if (!g.train.riding) { D.off = (D.off ?? 0) + dt; if (D.off > 2.5) { D.falls++; D.off = 0; const c = g.train.vehicles[seat]; g.player.teleport(c.pos.x, c.pos.y + 4.6, c.pos.z, c.yaw, true); } } else { D.off = 0; seat = g.train.vehicles.indexOf(g.train.riding); }` : ''}
          // down off a deck: back up on it, and it is counted
          if (${F.floor ?? 0} && p.y < ${F.floor ?? 0}) { D.off = (D.off ?? 0) + dt; if (D.off > 4) { D.falls++; D.off = 0; k.at(${(F.at ?? []).join(',')}); } }
          // where everybody is, every ten seconds: for a fight that comes to nothing
          if (Math.floor(D.T / 10) !== Math.floor((D.T - dt) / 10)) (D.trace ??= []).push([+(D.T - D.t0).toFixed(0), b ? +(b.hp / b.maxHp).toFixed(2) : null, b?.state ?? null, b ? [b.wpos.x, b.wpos.y, b.wpos.z].map(Math.round).join(' ') : null, [p.x, p.y, p.z].map(Math.round).join(' '), g.state.hp, k.B.shots, S ? S.phase : g.state.sceneHeld ? 'scene' : g.player.mode, g.combat.stance].join('|'));
          // can he do anything? the boss or one of its people to be hit, with a clear line or a walk
          let can = false, bossUp = false, bossSeen = false;
          const e = g.gfx.camera.position;
          for (const m of g.mobs.list) {
            if (m.dead) continue;
            const mine = m === b;
            if (!mine && !m.aggro) continue;
            const ok = !m.burrowed && !m.invulnerable;
            const d = m.wpos.distanceTo(p);
            const line = d < 60 && g.physics.lineOfSight(w.set(p.x, p.y + 1.5, p.z), m.center(v).clone());
            if (mine) { bossUp = ok; bossSeen = ok && line; }
            if (ok && (line || d < 14) && d < 60) can = true;
          }
          if (g.queen?.lift?.target || g.queen?.lift?.state === 'last') can = true;
          if (D.on) {
            if (b?.burrowed) D.under += dt; if (b?.invulnerable) D.shut += dt; if (bossUp) D.up += dt; if (bossSeen) D.seen += dt;
            if (!can) { D.wait += dt; if (D.wait > D.longest) { D.longest = D.wait; D.waitAt = (b ? (b.burrowed ? 'under' : b.invulnerable ? 'shut' : 'out of sight') : 'gone') + ' at ' + (D.T - D.t0).toFixed(0) + ' s'; } }
            else { if (D.wait > 3) D.waits.push(+D.wait.toFixed(1)); D.wait = 0; }
            if (b?.cur && b.cur !== D.cur) { const n = b.cur.name ?? b.cur.id ?? b.cur.kind; D.kinds[n] = (D.kinds[n] ?? 0) + 1; }
            D.cur = b?.cur;
            if (Math.floor(D.T / 5) !== Math.floor((D.T - dt) / 5) && b) D.hp.push(+(b.hp / b.maxHp).toFixed(2));
            if (b?.dead || (!b && D.had)) D.dead = D.dead || (b?.dead ?? D.hpLast <= 0);
            if (b) { D.had = true; D.hpLast = b.hp; }
          }
          const L = ${JSON.stringify(F.leash ?? null)};
          const bell = g.rpg.interact.get('deacon_bell');
          if (bell?.enabled() && Math.hypot(p.x - 92, p.z - 243.4) < 3.8) { D.bell = (D.bell ?? 0) + 1; bell.use(); }
          // Old Thunder: down his throat, once the line on the glass has been read; and after the gun when he has it
          const H = ${name === 'thunder' || name === 'hobb'} ? ${PIECE[name] ?? 'null'} : null, how = {};
          D.mawT = H?.state === 'draw' ? (D.mawT ?? 0) + dt : 0;
          if (D.mawT > ${PERSON ? 1 : 0.4}) how.aim = H.hunt.maw;
          if (H?.state === 'lost') { how.run = H.hunt.gunAt; D.lostT = (D.lostT ?? 0) + dt; }
          if (H?.tricks?.now === 'chained') { how.run = H.tricks.butt; D.lostT = (D.lostT ?? 0) + dt; }
          // Crowe: a lamp post between them when he is shut, round to his back when his boiler runs over, and his silver when it beats
          if (${name === 'crowe'} && b && !b.dead && b.openT <= 0) {
            const room = g.systems.find((s) => s.posts && s.boil !== undefined), M = b.mem;
            const lee = (xs, r) => { const q = xs.filter((x) => !x.down).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0]; if (!q) return null; const d = Math.hypot(q.x - b.wpos.x, q.z - b.wpos.z) || 1; return { x: q.x + ((q.x - b.wpos.x) / d) * r, z: q.z + ((q.z - b.wpos.z) / d) * r }; };
            D.readT = M.heart === 1 || M.vent > 0 || M.pipes > 0 ? (D.readT ?? 0) + dt : 0;
            let to = null;
            if (M.heart === 1) to = lee(room?.boil?.shelter ?? [], 1.3);
            else if (M.vent > 0) to = lee(room?.posts ?? [], 2);
            else if (M.pipes > 0) { const at = Math.atan2(p.x - b.wpos.x, p.z - b.wpos.z), off = Math.atan2(Math.sin(b.yaw + Math.PI - at), Math.cos(b.yaw + Math.PI - at)); if (Math.abs(off) > 0.5) { const n = at + Math.max(-0.8, Math.min(0.8, off)); to = { x: b.wpos.x + Math.sin(n) * 5.5, z: b.wpos.z + Math.cos(n) * 5.5 }; } }
            if (to && D.readT > ${PERSON ? 2.5 : 1} && Math.hypot(to.x - p.x, to.z - p.z) > 0.5) how.run = to;
          }
          // Lou: off the line he is coming down, and out of his rope by two rolls
          if (${name === 'lou'}) {
            const Y = ${PIECE.lou ?? 'null'};
            D.ropeT = Y?.state === 'pull' && Y.doing === 'held' ? (D.ropeT ?? 0) + dt : 0;
            if (D.ropeT > 0.9 && Math.floor(D.ropeT * 60) % 50 === 0) __bc.input.inject.tap('dodge');
            D.gapT = Y?.state === 'pass' && Y.doing !== 'rest' ? (D.gapT ?? 0) + dt : 0;
            if (D.gapT > ${PERSON ? 0.75 : 0.5}) { const L = Y.lane, side = (p.x - L.x) * L.dz - (p.z - L.z) * L.dx; if (Math.abs(side) < 2.4) { const k = side < 0 ? -1 : 1; how.run = { x: p.x + L.dz * 3 * k, z: p.z - L.dx * 3 * k }; } }
          }
          if (${name === 'deacon'} && g.combat.lent === 'bare') { how.run = { x: 92, z: 243.4 }; D.lostT = (D.lostT ?? 0) + dt; }
          if (H && H.state !== D.st) { D.st = H.state; (D.states ??= []).push([H.state, +(D.T - D.t0).toFixed(1), g.state.hp]); }
          // the Queen: where she is torn open, once the line on the glass has been read; then the brass on the empty car
          const Q = ${name === 'queen'} ? g.queen?.lift : null;
          D.gripT = Q?.state === 'held' || Q?.state === 'last' ? (D.gripT ?? 0) + dt : 0;
          if (Q?.target && D.gripT > ${PERSON ? 2.5 : 0.5}) how.gong = Q.target;
          if (Q?.state === 'last') { D.lastT = (D.lastT ?? 0) + dt; if (D.lastT > ${PERSON ? 6 : 1}) for (const [x, y] of g.combat.gongs) if (x.v === g.train.vehicles[7]) { how.gong = y; break; } }
          k.fight({ ...how, boss: '${F.id}', roll: ${ROLL}, person: ${PERSON}, sight: ${F.train === undefined}, stand: 16, stay: ${F.train !== undefined && !F.crew}, far: 70, first: ${!F.crew} });
          ${F.crew ? `// forward along the roofs, when nobody is near
          const near = g.mobs.list.some((m) => !m.dead && m.aggro && !m.invulnerable && m.wpos.distanceTo(p) < 26); const c = g.train.riding; if (c && !near) { const y = c.yaw - g.cam.yaw; __bc.input.inject.look(-Math.max(-0.1, Math.min(0.1, Math.atan2(Math.sin(y), Math.cos(y)))), 0); __bc.input.inject.move(0, 1); D.gap = g.train.toLocal(c, p, v).z; const half = (c.model?.length ?? 9) / 2; if (D.gap > half - 1.6) __bc.input.inject.tap('jump'); }` : ''}
          if (L && !how.run && b?.mem.met !== 1 && Math.hypot(p.x - L[0], p.z - L[1]) > L[2]) { const y = g.cam.yaw, dx = L[0] - p.x, dz = L[1] - p.z, n = Math.hypot(dx, dz); __bc.input.inject.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n); }
        };
        return 1; })()`);
      if (F.alone) await P.eval(`(async () => { const g = __bc.game; await __k.run(1.5); for (const m of [...g.mobs.list]) if (m.def.id !== '${F.id}' && m.frame) g.mobs.despawn(m); return 1; })()`);
      let shots = 0, res;
      const speed = {};
      const t0 = Date.now();
      for (let t = 0; t < MAX; t += 5) {
        res = JSON.parse(await P.eval(`(async () => { await __jc.step(300, { draw: 4, each: () => { __k.watch(1 / 60); return __D.tick(); } }); const D = __D, b = D.boss(), g = __bc.game; return JSON.stringify({ on: D.on, dead: D.dead, secs: +(D.T - D.t0).toFixed(0), deaths: D.deaths, falls: D.falls, longest: +Math.max(D.longest, D.wait).toFixed(1), waitAt: D.waitAt, waits: D.waits, underShare: +(D.under / Math.max(1, D.T - D.t0)).toFixed(2), shutShare: +(D.shut / Math.max(1, D.T - D.t0)).toFixed(2), sightShare: +(D.seen / Math.max(1, D.T - D.t0)).toFixed(2), kinds: D.kinds, stage: D.stage, rope: D.rope, bell: D.bell, lost: +(D.lostT ?? 0).toFixed(1), states: D.states, hp: D.hp, hero: g.state.hp + '/' + g.state.maxHp, bossHp: b ? +(b.hp / b.maxHp).toFixed(2) : null, blows: __k.hits.length, unwarned: __k.hits.filter((h) => h.warned < 0.5).length, unwarnedBy: __k.hits.filter((h) => h.warned < 0.5).slice(0, 14).map((h) => [h.t, h.id, h.kind, 'strength ' + h.mult, 'warned ' + h.warned + ' s', 'at', ...h.me].join(' ')), at: g.player.pos.toArray().map(Math.round), rolls: __k.B.rolls, log: __k.log.slice(-6) }); })()`));
        if (RUSH) await P.eval(`(() => { const g = __bc.game, b = __D.boss(); g.state.save.hp = g.state.maxHp; if (b && !b.dead) for (let i = 0; i < 40 && b.hp > b.least + 1; i++) g.mobs.damage(b, b.hp, { kind: 'bullet', dir: g.player.pos.clone().sub(b.wpos).normalize(), flat: true }); return 1; })()`);
        const wild = SPEED && await P.eval('__D.wild ?? null');
        if (wild) {
          await P.eval('__D.wild = null, __fr.at.length = 0, __fr.on = true, __jc.go(), 1');
          await sleep(2500);
          const at = JSON.parse(await P.eval('__fr.on = false, __jc.hold(), JSON.stringify(__fr.at)'));
          const gap = at.slice(3).map((x, i) => x - at[i + 2]);
          speed[wild] = { fps: Math.round((gap.length * 1000) / gap.reduce((a, b) => a + b, 0)), gap: [pick(gap, 0.5), pick(gap, 0.95), pick(gap, 1)], size: await P.eval('__bc.game.gfx.width + "x" + __bc.game.gfx.height'), draws: await P.eval('__bc.game.gfx.stat.draws') };
          console.log('  ', wild, JSON.stringify(speed[wild]));
          // --lamp: Crowe's dark hall again without the silver's lamp on the drifter, and once more with it (crowe-boil.ts `rim`)
          if (args.includes('--lamp') && wild === 'dark') {
            for (const lamp of [0, 1, 0, 1]) {
              await P.eval(`(() => { const R = __bc.game.systems.find((s) => s.boil && s.posts).boil; __D.lamp ??= R.rim; const l = __D.lamp; if (l) l.radius = ${lamp} ? 4.2 : 0.001, l.intensity = ${lamp} ? 1.5 : 0; __fr.at.length = 0; __fr.on = true; __jc.go(); return 1; })()`);
              await sleep(2500);
              const at = JSON.parse(await P.eval('__fr.on = false, __jc.hold(), JSON.stringify(__fr.at)'));
              const gap = at.slice(3).map((x, i) => x - at[i + 2]);
              console.log('   lamp', lamp, JSON.stringify({ fps: Math.round((gap.length * 1000) / gap.reduce((a, b) => a + b, 0)), gap: [pick(gap, 0.5), pick(gap, 0.95), pick(gap, 1)] }));
            }
          }
        }
        if (!NODRAW && t % 15 === 0 && shots < 14) { shots++; await P.shot(join(OUT, 'bosses', `${name}-${String(t).padStart(3, '0')}.jpg`), { px: 1, quality: 72 }); }
        // (kept as it goes: a long fight may run out of its seat)
        put(tag, { ...res, wall: Math.round((Date.now() - t0) / 1000) });
        if (RUSH && WILD[name] && Object.keys(speed).length === Object.keys(WILD[name]).length) break;
        if (res.dead || res.deaths >= 3 || (!res.on && t > 40)) break;
      }
      if (SPEED) res.speed = speed;
      res.wall = Math.round((Date.now() - t0) / 1000); res.load = load(); res.lines = P.lines.filter((l) => !/favicon|index count of 0|solid crowds/.test(l)).slice(0, 5);
      put(tag, res);
      // Ma Hobb down: Wen Li is cut loose at the door of the cage, on foot and from outside, with the wharf as the fight left it
      if (name === 'hobb' && res.dead && !SPEED) {
        res.wen = await P.eval(`(async () => { try {
          const g = __bc.game, Q = g.rpg.quests, p = g.player.pos, inj = __bc.input.inject, q = () => g.state.save.quests.mq09;
          await __jc.step(60 * 12, { draw: 4 });
          for (let i = 0; i < 6 && q().objective < 4; i++) Q.advance('mq09');
          const from = q().objective, tr = [], shut = [];
          const walk = async (x, z, secs, near) => { for (let i = 0; i < secs * 10 && Math.hypot(x - p.x, z - p.z) > near; i++) { await __jc.step(6, { draw: 4, each: () => { const y = g.cam.yaw, dx = x - p.x, dz = z - p.z, n = Math.hypot(dx, dz) || 1; inj.move(-(dx * Math.cos(y) - dz * Math.sin(y)) / n, (dx * Math.sin(y) + dz * Math.cos(y)) / n); } }); } inj.move(0, 0); tr.push([p.x, p.y, p.z].map((v) => +v.toFixed(2)).join(' ')); };
          await walk(85, 338.2, 8, 0.6); await walk(89.6, 337.6, 8, 0.6); await walk(89.6, 335.6, 6, 0.5);
          await walk(87.5, 335.5, 3, 0.3); shut.push(+p.x.toFixed(2));
          await walk(89.6, 336.6, 4, 0.4); await walk(89.6, 335.6, 4, 0.4);
          const it = g.rpg.interact.get('wen_cage'), reach = it ? +Math.hypot(it.pos.x - p.x, it.pos.z - p.z).toFixed(2) : null, on = it?.enabled?.() ?? null;
          for (let i = 0; i < 4 && q().state === 'active' && q().objective === from; i++) { inj.tap('interact'); await __jc.step(60, { draw: 4 }); }
          return { from, walked: tr, doorHeldAt: shut[0], reach, on, after: [q().state, q().objective] };
        } catch (e) { return 'BROKE ' + e.message; } })()`);
        console.log('wen', JSON.stringify(res.wen));
      }
      res.trace = JSON.parse(await P.eval('JSON.stringify(__D.trace ?? [])'));
      console.log(tag, JSON.stringify(res));
      // (a fight nobody won is not a check that passed)
      // (put back up on a deck by this check more than once, nobody won anything)
      if ((!res.dead || res.falls > 1) && !SPEED) process.exitCode = 1;
    } catch (e) { console.log(name, 'BROKE', e.message); process.exitCode = 1; const had = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8'))[name] : null; put(name, { ...had, broke: e.message.slice(0, 300) }); if (had) console.log('so far', JSON.stringify(had)); }
    await P.close();
  }
} finally { await B.close(); }
