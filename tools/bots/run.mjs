// The honest bot (player.js) in a browser of its own, with a diary: the same
// run as player.sh, by the checks' own Chrome (docs/v3/checks/lib/chrome.mjs),
// so it can be small, muted, and stopped by its PID.
// --nodraw: with a graphics chip that does nothing (nodraw.js): scripts only, no pictures; for many at once, or where there is none.
//   JUDGE_URL=http://127.0.0.1:5365/ node tools/bots/run.mjs [--minutes=240] [--save=file] [--tag=whole] [--screen=small|phone] [--also=sq_old_thunder]
// --soak: the --minutes are what is asked for: when the bot has finished (or given up), the page is kept and he is sent from camp to camp until they are over.
// --count: what the page holds, once a minute (--count=15: every 15 s), in counts.jsonl (flat.mjs reads it).
// --drifter=0..2: who a new game is played as. --fps=120: with --nodraw, a faster screen. --until=mq05: no further than that quest. --also: side quests to do after the thirteenth. --jump=mq13.3: over the side of the train once, on that step. Without --save it is a new game from the title. In .shots/run/<tag>/: log.txt (what the bot says, the page's
// own console, everything new a player met), <step>.json (the game's save at each new step), stall-*.jpg.
// At the end: a table of the quests, and every gap over a minute with nothing new in it. Ends 1 unless the game's own quest
// log has done what was asked: the quest of --until, else all thirteen and --also, and the --jump (verdict.ts).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, launch, sleep } from '../../docs/v3/checks/lib/chrome.mjs';
import { counter } from './count.mjs';
import { asked, wrongs } from './verdict.ts';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ROOT = join(import.meta.dirname, '../..');
const tag = arg('tag', 'whole');
const DIR = join(ROOT, '.shots/run', tag);
const screen = arg('screen', 'small');
const END = Date.now() + Number(arg('minutes', 240)) * 60000;
mkdirSync(DIR, { recursive: true });
const say = (s) => { console.log(s); appendFileSync(join(DIR, 'log.txt'), s + '\n'); };
const BOT = readFileSync(join(ROOT, 'tools/bots/player.js'), 'utf8');
const NODRAW = process.argv.includes('--nodraw') ? `window.__rate = ${Number(arg('fps', 0))};\n${readFileSync(join(ROOT, 'tools/bots/nodraw.js'), 'utf8')}` : '';
const THUMBS = readFileSync(join(ROOT, 'tools/bots/thumbs.js'), 'utf8');
/** What a player meets for the first time, by the game's own news. */
const DIARY = `(() => {
  const { bus, game: g } = __bc, seen = new Set(), out = (window.__new = []);
  const first = (k, what) => { if (!seen.has(k)) { seen.add(k); out.push(what ?? k); } };
  const on = (e, f) => bus.on(e, (p) => { const k = f(p); if (k) first(k); });
  on('enemy:killed', (p) => (p.boss || p.elite ? 'beat ' : 'killed a ') + p.defId);
  on('enemy:aggro', (p) => 'met a ' + p.defId);
  on('item:gained', (p) => 'got ' + p.itemId);
  on('region:entered', (p) => 'came to ' + p.regionId);
  on('poi:discovered', (p) => 'found ' + p.poiId);
  on('npc:talked', (p) => 'talked to ' + p.npcId + ' in ' + __pl.now);
  on('happening:started', (p) => 'happening ' + p.id);
  on('chest:opened', (p) => 'opened ' + p.id);
  on('collectible:found', (p) => 'found ' + p.id);
  on('ride:started', (p) => 'rode ' + p.id);
  on('player:levelup', (p) => 'level ' + p.level);
  on('quest:objective', (p) => 'did ' + p.questId + '.' + p.objective);
  on('quest:accepted', (p) => 'took ' + p.questId);
  on('quest:completed', (p) => 'handed in ' + p.questId);
  on('script', (p) => p.key === 'say' || p.key === 'shout' ? 'heard ' + p.value : null);
  const s = g.story, bark = s.bark.bind(s);
  s.bark = (id) => { first('heard ' + id); return bark(id); };
  setInterval(() => { const c = g.story.director.scene; if (c) first('scene ' + c.id); }, 300);
})()`;

let C = null, counted = 0, roams = false;
let B = null, P = null, conTold = 0, begun = 0;
const until = arg('until', ''), also = arg('also', '').split(',').filter(Boolean), jump = arg('jump', '');
/** The quests asked for, as the game's own log has them; null: the page does not answer. */
const states = async () => { try { return JSON.parse(await P.eval(`JSON.stringify(Object.fromEntries(${JSON.stringify(asked({ until, also }))}.map((id) => [id, __bc.game.rpg.quests.def(id) ? __bc.game.rpg.quests.stateOf(id) : null])))`, 2500)); } catch { return null; } };
let first = null, jumped = false, gone = 0, done = null;
const stop = async (why, { cut = false, timeUp = false } = {}) => {
  say(`-- ${why}`);
  const bad = wrongs({ until, also, jump, soak: process.argv.includes('--soak'), first, last: await states(), jumped, cut, timeUp, done });
  try { await sum(); } catch (e) { say(`(no sum: ${e.message})`); }
  if (gone) say(`the page went away ${gone} times`);
  say(bad.length ? `-- FAILED: ${bad.join('; ')}` : '-- it did what was asked');
  try { await B?.close(); } catch { /* gone */ }
  process.exit(bad.length ? 1 : 0);
};
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { setTimeout(() => process.exit(1), 4000); void stop('stopped from outside', { cut: true }); });

const news = []; // [secs, what]
const T0 = Date.now();
const secs = () => (Date.now() - T0) / 1000;
let last = {};
async function sum() {
  if (P) last = JSON.parse(await Promise.race([P.eval('JSON.stringify({ done: __pl.done, now: __pl.now, deaths: __pl.deaths, unstuck: __pl.unstuck ?? 0, stalls: __pl.stalls, steps: __pl.steps })'), sleep(2500).then(() => JSON.stringify(last))]));
  say(JSON.stringify(last));
  const gaps = news.map(([t, w], i) => [t - (news[i - 1]?.[0] ?? 0), news[i - 1]?.[1] ?? 'the start', w, t]).filter(([d]) => d > 60);
  say(`gaps over a minute with nothing new: ${gaps.length ? '' : 'none'}`);
  for (const [d, a, b, t] of gaps) say(`  ${d.toFixed(0)} s, to ${t.toFixed(0)} s: after "${a}", before "${b}"`);
}

/** Into the game: from the title, or from a save. */
async function begin(save) {
  if (B) await B.close().catch(() => {});
  // (nobody presses a real key here: without this the browser keeps the sound back and complains of it every second)
  B = await launch({ flags: ['--autoplay-policy=no-user-gesture-required'] });
  P = await B.page({ screen, clock: false, before: NODRAW });
  conTold = 0;
  if (save) {
    await P.send('Page.navigate', { url: BASE + '__dist' });
    await sleep(700);
    await P.eval(`localStorage.setItem('brasscap.save.v2', ${JSON.stringify(readFileSync(save, 'utf8'))}), 1`);
    await P.open('opening=none', { frames: 20 });
  } else await P.front({ hold: false, drifter: Number(arg('drifter', 0)) });
  say(`== ${new Date().toLocaleString('sv')} ${save ?? 'a new game'} on ${await (await fetch(BASE + '__dist')).text()}, browser ${B.pid}`);
  if (P.touch) await P.eval(THUMBS);
  await P.eval(DIARY + ', 1').catch(() => P.eval(DIARY));
  await P.eval(`window.__plo = ${JSON.stringify({ also, jump })}, 1`);
  first ??= await states();
  await P.eval(BOT);
  begun = secs();
  roams = false;
  C = process.argv.some((a) => a.startsWith('--count')) ? await counter(P) : null;
}

const LOOK = `(() => { const p = JSON.parse(__pl.poll()); p.fresh = __new.splice(0); p.stalled = __pl.stalls.reduce((n, s) => n + s.times, 0); if (window.__plk !== p.now) { window.__plk = p.now; __bc.game.rpg.saveNow(); p.save = localStorage.getItem('brasscap.save.v2'); } p.frames = __bc.game.frames; return JSON.stringify(p); })()`;

/** From camp to camp, all over the land: he walks and swings where he is set down, and is never worn out. */
const ROAM = `(() => { const g = __bc.game, i = __bc.input.inject, all = __pl.spawns.filter((s) => s.y === undefined || s.y > 60); let n = 0;
  setInterval(() => { const s = all[(n += 7) % all.length]; g.state.save.hp = g.state.maxHp; if (g.state.dead) return; g.player.teleport(s.x, g.terrain.heightAt(s.x, s.z) + 0.2, s.z, n, true); i.move(0, 1); setTimeout(() => i.move(0, 0), 2500); }, 11000);
  setInterval(() => { i.look(0.35, 0); i.tap('attack'); g.state.save.hp = g.state.maxHp; }, 700); })()`;
const soak = process.argv.includes('--soak');
await begin(arg('save', null));
const heard = new Map();
const met = new Set();
let was, lost = 0, still = { at: [0, 0, 0], t: 0, told: false }, shots = 0, polled = 0;
while (Date.now() < END) {
  await sleep(1500);
  let v;
  try {
    v = JSON.parse(await P.eval(LOOK, 20000));
    lost = 0;
  } catch (e) {
    if (++lost < 4) continue;
    say(`-- the page went away (${e.message.slice(0, 120)}): on from the last save`);
    lost = 0;
    gone++;
    const s = join(DIR, 'last.json');
    await begin(existsSync(s) ? s : arg('save', null));
    continue;
  }
  if (v.done && soak) {
    if (!roams) {
      say(`${secs().toFixed(0).padStart(6)} |${v.done}; from camp to camp until the time is up`);
      await P.eval(ROAM);
    }
    roams = true;
    v.done = null;
  }
  const t = secs();
  for (const l of v.out) { say(`${t.toFixed(0).padStart(6)} |${l}`); if (/over the side at .*, on purpose/.test(l)) jumped = true; }
  for (const w of v.fresh) { news.push([t, w]); say(`${t.toFixed(0).padStart(6)} |            new: ${w}`); }
  for (const l of P.lines.slice(conTold)) {
    const n = (heard.get(l) ?? 0) + 1;
    heard.set(l, n);
    if (n === 1 || n === 10 || n % 100 === 0) say(`${t.toFixed(0).padStart(6)} |CONSOLE ${n > 1 ? `(${n} times) ` : ''}${l}`);
  }
  conTold = P.lines.length;
  if (v.save && v.now) for (const n of [v.now, 'last']) writeFileSync(join(DIR, n + '.json'), v.save);
  // stood on one spot for half a minute: a picture of it, and what it is about
  if (Math.hypot(...v.pos.map((x, i) => x - still.at[i])) > 3) still = { at: v.pos, t, told: false };
  else if (t - still.t > 30 && !still.told) {
    still.told = true;
    const f = join(DIR, `stall-${String(++shots).padStart(2, '0')}-${v.now}.jpg`);
    await P.shot(f).catch(() => {});
    say(`${t.toFixed(0).padStart(6)} |STOOD 30 s at ${v.pos} on ${v.now}, health ${v.hp}: ${f}`);
  }
  if (t - polled > 300) {
    if (polled) say(`${t.toFixed(0).padStart(6)} |(${((v.frames - (was ?? v.frames)) / (t - polled) || 0).toFixed(0)} frames a second, ${v.now} at ${v.pos})`);
    polled = t;
    was = v.frames;
  }
  if (C && t - counted >= Number(arg('count', 60))) {
    counted = t;
    await C.take().then((c) => appendFileSync(join(DIR, 'counts.jsonl'), JSON.stringify({ minute: +(t / 60).toFixed(1), at: v.now, ...c }) + '\n')).catch((e) => say(`(no count: ${e.message.slice(0, 120)})`));
  }
  done = v.done;
  if (v.done || (until && v.now && !v.now.startsWith(until) && [...met].some((k) => k.startsWith(until)))) break;
  met.add(v.now ?? '');
}
await stop(`the end, ${((secs() - begun) / 60).toFixed(1)} minutes of play`, { timeUp: Date.now() >= END && !done });
