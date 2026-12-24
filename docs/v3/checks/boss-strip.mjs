// The set pieces of a boss as a strip of pictures, on the frame clock: how it
// comes in, the turn, the moment and the last blow, one row a phone, one a desk.
// Several in one run: they are filmed in that order, each step says when it was, and what there is when the
// seat's time is up is still put together.
//   node docs/v3/checks/boss-strip.mjs bess|thunder|hobb|deacon|lou ... [--screen=both|phone|desktop] [--from=turn|cross|finish]
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch } from './lib/chrome.mjs';
import { goTo, PLACES, STRIPS } from './lib/strip-foes.mjs';

const args = process.argv.slice(2);
const NAMES = args.filter((a) => !a.startsWith('--'));
if (!NAMES.length) NAMES.push('bess');
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const FROM = opt('from', 'turn');
const OUT = join(HERE, '../../../../.shots/strip');
// (the one picture that says what this boss is: whole, for a wall)
const POSTERS = { bess: 'turn-2.5', thunder: 'teeth-3.1', hobb: 'last-1.55', deacon: 'last-0.2', lou: ['leap-0.3', 'held-1'], crowe: ['boil-4.4', 'heart-2.5'] };
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');

const HELP = `(() => { const g = __bc.game, T = __bc.THREE;
  const S = window.__s = { boss: (id) => g.mobs.list.find((m) => m.def.id === id && !m.dead),
    hurt: (id, f) => { const b = S.boss(id); if (b) for (let i = 0; i < 40 && b.hp > Math.max(b.least, f * b.maxHp) + 1; i++) g.mobs.damage(b, b.hp - f * b.maxHp, { kind: 'bullet', dir: new T.Vector3(0, 0, 1), flat: true }); },
    // (S.face: whom they keep their eyes on, as a person does)
    each: () => { if (!g.state.dead) g.state.save.hp = g.state.maxHp; const b = S.face && !g.bossStage.active && S.boss(S.face); if (b) { const p = g.player.pos, y = Math.atan2(b.wpos.x - p.x, b.wpos.z - p.z) + (S.aside ?? 0) - g.cam.yaw; g.cam.yaw += Math.atan2(Math.sin(y), Math.cos(y)) * 0.12; } },
    run: (s, f) => __jc.step(Math.round(s * 60), { draw: 4, each: () => { S.each(); return f?.(); } }),
    until: async (f, most) => { for (let t = 0; t < most; t += 0.1) { if (f()) return +t.toFixed(1); await S.run(0.1); } throw new Error('not in ' + most + ' s: ' + f + ' ' + S.say()); },
    her: () => { const b = g.mobs.list.find((m) => m.def.boss); if (!b) return null; const o = b.body.root, h = o.getObjectByName('hips'), w = new T.Vector3(); o.updateMatrixWorld(true); const d = (n) => { n?.getWorldDirection(w); return n ? +(Math.atan2(w.x, w.z)).toFixed(2) : null; }; return { yaw: +b.yaw.toFixed(2), root: d(o), hips: d(h), head: d(o.getObjectByName('head')), held: b.held, st: b.state, own: b.body.own === 'on', lying: !!b.body.lying, at: [b.pos.x, b.pos.z].map((v) => +v.toFixed(1)) }; },
    say: () => JSON.stringify({ her: S.her(), cut: g.trainFight.cut.state, t: +g.trainFight.cut.t.toFixed(1), gap: +g.trainFight.cut.gap.toFixed(1), stage: g.bossStage.playing, on: g.train.riding ? g.train.vehicles.indexOf(g.train.riding) : null, pos: g.player.pos.toArray().map((v) => +v.toFixed(1)), held: g.state.sceneHeld, scene: g.story?.director?.scene?.id }) };
  return 1; })()`;

const STORY = `(() => { const g = __bc.game, Q = g.rpg.quests, st = g.state; const M = ['mq01','mq02','mq03','mq04','mq05','mq06','mq07']; const xp = st.gainXp; st.gainXp = () => 0; try { for (const id of M) { const d = Q.def(id); if (Q.stateOf(id) !== 'active' && Q.stateOf(id) !== 'done') Q.start(d); if (Q.stateOf(id) !== 'done') Q.complete(d, undefined, true); } Q.start(Q.def('mq08')); for (let i = 0; i < 3; i++) Q.advance('mq08'); } finally { st.gainXp = xp; } st.setFlag('scene:bess', 1); st.save.level = 11; st.revive(1); return Q.objectiveIndex('mq08'); })()`;

const B = await launch();
let sum = () => {};
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { console.log('time is up'); sum(); void B.close().finally(() => process.exit(130)); });
const t0 = Date.now();
const say = (what) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`, what);
for (const name of NAMES) {
// (the first is their portrait, the second the fight's five words, where there are two: poster-<name>-<screen>-2.jpg)
const POSTER = [POSTERS[name]].flat();
for (const SCREEN of opt('screen', 'both') === 'both' ? ['phone', 'desktop'] : [opt('screen')]) {
const DIR = join(OUT, `${name}-${SCREEN}-${FROM}`);
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
// (nobody is to look at yesterday's)
rmSync(join(OUT, `${name}-${SCREEN}-${FROM}.jpg`), { force: true });
const files = [];
sum = () => {
  if (!files.length) return;
  execFileSync('montage', [...files, '-tile', SCREEN === 'phone' ? '7x' : '4x', '-geometry', SCREEN === 'phone' ? '300x+4+4' : '480x+4+4', '-background', '#111', join(OUT, `${name}-${SCREEN}-${FROM}.jpg`)]);
  POSTER.forEach((label, i) => {
    const poster = files.find((f) => f.endsWith(`-${label}.jpg`));
    if (poster) copyFileSync(poster, join(OUT, `poster-${name}-${SCREEN}${i ? '-' + (i + 1) : ''}.jpg`));
  });
  say(join(OUT, `${name}-${SCREEN}-${FROM}.jpg`));
};
let P;
try {
  P = await B.page({ screen: SCREEN });
  const shot = async (label) => { const f = join(DIR, `${String(files.length).padStart(2, '0')}-${label}.jpg`); await P.shot(f, { px: 1, quality: POSTER.includes(label) ? 92 : 78 }); files.push(f); console.log(label, await P.eval('__s.say()')); };
  /** Pictures at these seconds from now. */
  const film = async (label, at) => { let t = 0; for (const s of at) { await P.eval(`__s.run(${s - t}).then(() => 1)`); t = s; await shot(`${label}-${s}`); } };
  const F = PLACES[name];
  await P.open(`play&bosses=all&opening=none&lvl=${F?.lvl ?? 11}&gear`);
  say(`${name} ${SCREEN}: the game is up`);
  await P.eval(KIT);
  await P.eval(HELP);
  if (F) {
    await goTo(P, F);
    // (what is made ready ahead is made beside the game, and nobody comes to a boss seven seconds after the page)
    await new Promise((r) => setTimeout(r, 7000));
    await P.eval(`__s.run(3).then(() => 1)`);
    say('there');
    await STRIPS[name](P, F, film, FROM);
  } else if (name === 'bess') {
  console.log('step', await P.eval(STORY));
    await P.eval('__bc.game.hud?.messages?.clear?.(), 1');
    await P.eval(`(async () => { const g = __bc.game, v = g.train.vehicles[1]; g.story.commit?.('bess'); g.player.teleport(v.pos.x, v.pos.y + 3.2, v.pos.z, v.yaw, true); g.cam.yaw = v.yaw; await __s.run(1.5); for (const m of [...g.mobs.list]) if (m.def.id !== 'boss_bess' && g.trainFight.isCrew(m)) g.mobs.despawn(m); await __s.until(() => __s.boss('boss_bess'), 6); __s.boss('boss_bess').setAggro(true); await __s.until(() => !g.state.sceneHeld, 12); return 1; })()`);
    if (FROM === 'turn') await P.eval(`(async () => { __s.hurt('boss_bess', 0.55); await __s.until(() => __s.boss('boss_bess').mem.perch === 1, 5); await __s.run(1.5); return 1; })()`);
    else await P.eval(`(async () => { const b = __s.boss('boss_bess'); b.mem.phase = 2; b.hp = Math.round(b.maxHp * 0.43); await __s.run(1); return 1; })()`);
    // a little short of the long trestle, where she does it
    await P.eval(`(async () => { const g = __bc.game, v = g.train.vehicles[2]; g.train.s = 262; await __s.run(0.1); g.player.teleport(v.pos.x, v.pos.y + 4.1, v.pos.z, v.yaw, true); g.cam.yaw = v.yaw; await __s.run(0.6); return 1; })()`);
    if (FROM === 'turn') await shot('before');
    await P.eval(`(async () => { __s.hurt('boss_bess', 0); await __s.until(() => __bc.game.trainFight.cut.state === 'turn', 9); return 1; })()`);
    if (FROM === 'turn') { await film('turn', [0.35, 0.95, 1.15, 1.4, 1.9, 2.5, 2.9]); await film('apart', [0.6, 1.5]); }
    else await P.eval(`(async () => { __bc.input.inject.tap('attack'); await __s.until(() => __bc.game.trainFight.cut.state === 'apart', 6); __bc.game.cam.yaw = __bc.game.train.vehicles[2].yaw; await __s.run(2.6); return 1; })()`);
    await P.eval(`(async () => { await __s.until(() => __bc.game.rpg.interact.get('bess:rope').enabled(), 12); return 1; })()`);
    if (FROM !== 'finish') { await shot('rope'); await P.eval(`__bc.game.rpg.interact.get('bess:rope').use()`); await film('zip', [0.2, 0.45, 0.65, 0.85, 1.05, 1.5, 1.9, 2.3, 3.5]); }
    else { await P.eval(`(async () => { __bc.game.rpg.interact.get('bess:rope').use(); await __s.until(() => __bc.game.trainFight.cut.state === 'won', 4); await __s.run(3); return 1; })()`); }
    if (FROM !== 'cross') {
      await P.eval(`(async () => { const V = __bc.game.trainFight.cut.side; if (!V) return 0; await __s.until(() => { __s.hurt('boss_bess', 0); return V.state === 'knocked'; }, 8); return 1; })()`);
      await film('knock', [0.4, 0.75, 1, 1.4, 2]);
      await P.eval(`(async () => { const V = __bc.game.trainFight.cut.side; await __s.until(() => V.state === 'hangs', 5); return 1; })()`);
      await film('hangs', [0.8, 1.7, 2.2]);
      await P.eval(`(async () => { const V = __bc.game.trainFight.cut.side; await __s.until(() => { const to = V.mark > -0.3 ? V.mark - 1.1 : V.mark + 1.1; __bc.input.inject.move(Math.max(-1, Math.min(1, (V.hands - to) * 5)), 0); return V.state === 'stuck'; }, 16); __bc.input.inject.move(0, 0); return 1; })()`);
      await film('stuck', [0.4]);
      await P.eval(`(async () => { __bc.game.rpg.interact.get('bess:up').use(); return 1; })()`);
      await film('climbs', [0.3, 0.8]);
      await P.eval(`(async () => { await __s.until(() => { __s.hurt('boss_bess', 0); return __bc.game.bossStage.playing?.phase === 'hold'; }, 9); return 1; })()`);
      await film('hold', [0.9, 1.6]);
      await P.eval(`__bc.input.inject.tap('attack')`);
      await film('last', [0.45, 0.9, 1.4, 2, 2.6, 3, 3.3, 4, 5, 8]);
    }
  }
  console.log(P.lines.filter((l) => !/favicon/.test(l)).slice(0, 8).join('\n'));
} catch (e) { say('BROKE ' + e.message.slice(0, 900)); process.exitCode = 1; }
await P?.close();
sum();
sum = () => {};
}
}
await B.close();
