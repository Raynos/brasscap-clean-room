// The ending as a strip of pictures, on the frame clock: from the lever at
// Underhalt to the hand-in, a part at a time, one picture every few seconds.
//   node docs/v3/checks/ending-strip.mjs board|dark|calm|sight|hunt|lift|bore|stand|count|after [--screen=phone|mac|both] [--every=2.5] [--secs=60] [--at=3,4.5]
// The fighting is the kit's plain fighter with his health kept; `--hurt=0.3` also takes her down to that share at the start.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, launch } from './lib/chrome.mjs';

const args = process.argv.slice(2);
const part = args.find((a) => !a.startsWith('--')) ?? 'board';
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? d;
const OUT = join(HERE, '../../../../.shots/ending');
const KIT = readFileSync(join(HERE, 'kit.js'), 'utf8');
const EVERY = Number(opt('every', 2.5));
const tag = opt('tag', '');

/** Where each part begins: the quest's step, how often she has been driven off, metres along the line, and the seconds to film. */
const PARTS = {
  board: { step: 1, count: 0, secs: 48 },
  hunt: { step: 3, count: 0, s: 20, secs: 75 },
  dark: { step: 3, count: 0, s: 800, secs: 24 },
  calm: { step: 3, count: 0, s: 60, secs: 20 },
  sight: { step: 3, count: 0, s: 400, secs: 21 },
  lift: { step: 4, count: 0, s: 340, secs: 36 },
  bore: { step: 3, count: 1, s: 520, secs: 50 },
  stand: { step: 4, count: 0, s: 230, secs: 60 },
  count: { step: 5, count: 0, secs: 100 },
  after: { step: 6, count: 0, secs: 40 },
};
const F = PARTS[part];
const SECS = Number(opt('secs', F.secs));
const AT = opt('at', null)?.split(',').map(Number) ?? Array.from({ length: Math.floor(SECS / EVERY) + 1 }, (_, i) => +(i * EVERY).toFixed(2));

const save = JSON.parse(readFileSync(join(HERE, '../saves/quest-13.json'), 'utf8'));
save.quests.mq13 = F.step >= 6 ? { state: 'ready', objective: 6, count: 0 } : { state: 'active', objective: F.step, count: Number(opt('count', F.count)) };
for (const f of opt('seen', '').split(',').filter(Boolean)) save.flags[`script:scene:${f}`] = 1;
if (F.step >= 3) save.flags['script:scene:aboard'] = 1;

const HELP = `(() => { const g = __bc.game, T = __bc.THREE;
  const S = window.__s = {
    q: () => g.queen.mob && !g.queen.mob.dead ? g.queen.mob : null,
    // (a man who keeps his feet on the roofs, shoots at her when she is up, and does not die of it)
    each: (fight) => { if (!g.state.dead) g.state.save.hp = g.state.maxHp;
      if (!fight || g.state.sceneHeld || g.story.director.scene) { __bc.input.inject.move(0, 0); return; }
      const L = g.queen.lift, back = L.state === 'last' && L.told > 1 ? [...g.combat.gongs].find(([x]) => x.v === g.train.vehicles[7])?.[1] : null;
      __k.fight({ gong: L.target ?? back ?? undefined, boss: 'boss_silver_queen', keep: true, stay: true, far: 90 }); },
    run: (s, fight) => __jc.step(Math.max(1, Math.round(s * 60)), { draw: 30, each: () => { S.each(fight); } }),
    say: () => { const q = S.q(), p = g.player.pos, tr = g.train; return [
      's ' + tr.s.toFixed(0), 'v ' + tr.speed.toFixed(1), 'car ' + (tr.riding ? tr.vehicles.indexOf(tr.riding) : '-'),
      q ? 'her ' + (q.hp / q.maxHp).toFixed(2) + (q.burrowed ? ' under' : ' up') + ' ph' + (q.mem.phase ?? 1) + (q.body.act ? ' ' + q.body.act.kind : '') : 'no her',
      'step ' + g.rpg.quests.objectiveIndex('mq13'), g.story.director.scene ? 'scene ' + g.story.director.scene.id + ' ' + g.story.director.t.toFixed(1) : '',
      g.bossStage.playing ? 'piece ' + g.bossStage.playing.phase : '', 'tri ' + g.gfx.renderer.info.render.triangles + ' draws ' + (g.gfx.renderer.info.render.drawCalls ?? g.gfx.renderer.info.render.calls)].filter(Boolean).join(' | '); } };
  return 1; })()`;

const B = await launch();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
for (const SCREEN of opt('screen', 'both') === 'both' ? ['phone', 'mac'] : [opt('screen')]) {
  const t0 = Date.now();
  const DIR = join(OUT, `${part}${tag}-${SCREEN}`);
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  const files = [];
  let P;
  try {
    P = await B.page({ screen: SCREEN, before: `if (!sessionStorage.getItem('jput')) { sessionStorage.setItem('jput', '1'); localStorage.setItem('brasscap.save.v2', ${JSON.stringify(JSON.stringify(save))}); }` });
    await P.open(`opening=none&${opt('q', '')}`);
    await P.eval(KIT);
    await P.eval(HELP);
    await P.eval(`(async () => { await __s.run(0.5); if (__bc.game.combat.stance !== 'gun') __bc.input.inject.tap('ranged'); await __s.run(0.5); return 1; })()`);
    console.log(SCREEN, 'open', Math.round((Date.now() - t0) / 1000), 's', await P.eval('__s.say()'));
    if (part === 'board') await P.eval(`(async () => { const g = __bc.game, it = g.rpg.interact.get('deep_line_points'); const p = it.pos; __k.at(p.x, p.y + 0.3, p.z, 0); await __s.run(0.6); g.rpg.interact.get('deep_line_points').use(); return 1; })()`);
    if (F.s !== undefined) await P.eval(`(async () => { const g = __bc.game, v = g.train.vehicles[${opt('car', 5)}]; g.train.jump(${opt('s', F.s)}); g.player.teleport(v.pos.x, v.pos.y + 4.2, v.pos.z, v.yaw, true); g.cam.yaw = v.yaw; await __s.run(0.4); return 1; })()`);
    if (opt('js', '')) await P.eval(`(async () => { const g = __bc.game; ${opt('js', '')}; return 1; })()`);
    const boarded = { done: part !== 'board' };
    let t = 0;
    // (`--do=12:code~20.5:code`: done at those seconds, with the game as `g`)
    const acts = opt('do', '').split('~').filter(Boolean).map((x) => [Number(x.slice(0, x.indexOf(':'))), x.slice(x.indexOf(':') + 1)]);
    for (const at of AT) {
      while (acts.length && acts[0][0] <= at) {
        const [when, code] = acts.shift();
        await P.eval(`__s.run(${Math.max(0.02, when - t)}, false).then(() => 1)`);
        t = Math.max(t, when);
        await P.eval(`(() => { const g = __bc.game; ${code}; return 1; })()`);
      }
      if (at > t) await P.eval(`__s.run(${at - t}, ${part !== 'board' && !args.includes('--idle')}).then(() => 1)`);
      t = at;
      if (!boarded.done && t > 18) { boarded.done = true; await P.eval(`(async () => { const g = __bc.game; const it = g.rpg.interact.get('train:4'); if (it.enabled()) it.use(); else { const v = g.train.vehicles[5]; g.player.teleport(v.pos.x, v.pos.y + 4.2, v.pos.z, v.yaw, true); } return 1; })()`); }
      const f = join(DIR, `${String(files.length).padStart(2, '0')}.jpg`);
      await P.shot(f, { px: SCREEN === 'mac' ? 1 : 1, quality: 80 });
      const say = await P.eval('__s.say()');
      files.push('-label', `${at} s`, f);
      console.log(at, say);
      if (Date.now() - t0 > Number(opt('most', 88)) * 1000) { console.log('time is up'); break; }
    }
    console.log(P.lines.filter((l) => !/favicon|AudioContext/.test(l)).slice(0, 8).join('\n'));
  } catch (e) { console.log('BROKE', e.message.slice(0, 900)); process.exitCode = 1; }
  await P?.close();
  const out = join(OUT, `${part}${tag}-${SCREEN}.jpg`);
  if (files.length) execFileSync('montage', ['-font', '/System/Library/Fonts/Helvetica.ttc', '-pointsize', '18', '-fill', '#ddd', ...files, '-tile', SCREEN === 'phone' ? '8x' : '4x', '-geometry', SCREEN === 'phone' ? '240x+4+4' : '480x+4+4', '-background', '#111', out]);
  console.log(out, `${Math.round((Date.now() - t0) / 1000)} s`);
}
await B.close();
