// Loads every save a run of run.mjs left (one at each step) and looks at what a
// player would find: the same step, close to where they were, on their feet, with
// a mark to go to, nobody at their throat, and a quiet console.
//   JUDGE_URL=http://127.0.0.1:5365/ node tools/bots/reload.mjs --tag=whole [--from=mq05.3] [--secs=90]
// It stops after --secs and says where to go on from. Findings go to .shots/run/<tag>/reload.txt too.
// Ends 1 if there is anything to look at, or nothing was loaded.
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, launch, sleep } from '../../docs/v3/checks/lib/chrome.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = join(import.meta.dirname, '../../.shots/run', arg('tag', 'whole'));
const END = Date.now() + Number(arg('secs', 90)) * 1000;
const say = (s) => { console.log(s); appendFileSync(join(DIR, 'reload.txt'), s + '\n'); };
const order = (f) => { const [, q, s] = /^(mq\d+|sq_\w+|bounty_\w+)\.(\w+)\.json$/.exec(f) ?? []; return q ? q + '.' + (/^\d+$/.test(s) ? s.padStart(2, '0') : s === 'available' ? '-' : 'z') : null; };
const all = readdirSync(DIR).filter(order).sort((a, b) => (order(a) < order(b) ? -1 : 1));
const from = arg('from', null);
if (from && !all.includes(from + '.json')) throw new Error(`no save ${from}.json in ${DIR}`);
const todo = from ? all.slice(Math.max(0, all.indexOf(from + '.json'))) : all;

const SEE = `(() => {
  const g = __bc.game, p = g.player, s = g.state.save, Q = g.rpg.quests;
  const m = Q.waypoints()[0];
  return JSON.stringify({ quests: Object.fromEntries(Object.entries(s.quests).map(([k, q]) => [k, q.state + '.' + q.objective + '.' + q.count])), pos: [p.pos.x, p.pos.y, p.pos.z], mode: p.mode, grounded: p.grounded, riding: !!g.train.riding, dead: g.state.dead, hp: g.state.hp / g.state.maxHp, mark: !!m, foes: g.mobs.list.filter((x) => x.aggro && !x.dead).map((x) => x.def.id), scene: g.story.director.scene?.id ?? null, money: s.money, level: s.level, bags: s.bags.length });
})()`;

const B = await launch({ flags: ['--autoplay-policy=no-user-gesture-required'] });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { await B.close().catch(() => {}); process.exit(0); });
let bad = 0, n = 0, i = 0;
for (; i < todo.length && Date.now() < END - 12000; i++) {
  const key = todo[i].replace('.json', '');
  const text = readFileSync(join(DIR, todo[i]), 'utf8');
  const was = JSON.parse(text);
  const P = await B.page({ screen: 'small', clock: false });
  const wrong = [];
  try {
    await P.send('Page.navigate', { url: BASE + '__dist' });
    await sleep(500);
    await P.eval(`localStorage.setItem('brasscap.save.v2', ${JSON.stringify(text)}), 1`);
    await P.open(key === 'mq01.0' ? '' : 'opening=none', { frames: 20 });
    const a = JSON.parse(await P.eval(SEE, 20000));
    await sleep(3500);
    const b = JSON.parse(await P.eval(SEE, 20000));
    for (const [k, q] of Object.entries(was.quests)) {
      const w = `${q.state}.${q.objective}.${q.count}`;
      if (b.quests[k] !== w) wrong.push(`${k} was ${w}, is ${b.quests[k]}`);
    }
    const far = Math.hypot(...a.pos.map((x, j) => x - was.pos[j]));
    if (far > 6) wrong.push(`put down ${far.toFixed(0)} m from where it was saved`);
    if (b.pos[1] < a.pos[1] - 3 && !b.riding && !a.scene && !b.scene) wrong.push(`fell ${(a.pos[1] - b.pos[1]).toFixed(1)} m in 3.5 s`);
    if (b.dead) wrong.push('dead');
    else if (b.hp < 0.5 && was.hp > 1) wrong.push(`health ${(b.hp * 100).toFixed(0)} %`);
    if (!b.scene && b.mode === 'move' && !b.grounded) wrong.push('not on their feet');
    if (!b.mark) wrong.push('nowhere to go: no mark');
    if (b.foes.length) wrong.push(`${b.foes.length} at them: ${b.foes.join(' ')}`);
    if (b.money !== was.money || b.level !== was.level) wrong.push(`money ${was.money} to ${b.money}, level ${was.level} to ${b.level}`);
    for (const l of new Set(P.lines)) if (!/favicon/.test(l)) wrong.push(l.slice(0, 200));
    say(`${key.padEnd(18)} ${a.pos.map((x) => x.toFixed(0))} ${b.scene ? `scene ${b.scene} ` : ''}${wrong.length ? 'LOOK: ' + wrong.join('; ') : 'well'}`);
  } catch (e) {
    wrong.push(e.message);
    say(`${key.padEnd(18)} LOOK: ${e.message.slice(0, 200)}`);
  }
  n++;
  if (wrong.length) bad++;
  await P.close();
}
say(`-- ${n} loaded, ${bad} to look at${i < todo.length ? `; go on with --from=${todo[i].replace('.json', '')}` : '; that was all'}`);
if (!n) say('-- FAILED: no save was loaded');
await B.close();
process.exit(bad || !n ? 1 : 0);
