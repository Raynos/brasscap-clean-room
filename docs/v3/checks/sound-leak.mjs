// Which sound is never let go? Every kind of thing that sounds is done many times over in the running game, without a
// picture, and after each the live sound nodes are counted: those still held by the script (by who made them) and
// those the browser itself still has. What does not come back leaks.
// `all`: every kind but the music at once, when a turn in the browser is short.
//   JUDGE_URL=http://127.0.0.1:5374/ node docs/v3/checks/sound-leak.mjs [sfx loops ..]
// Ends 1 if a kind of thing leaves more than a node for every ten times it was done, or made fewer nodes than times it was done.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOOP_NAMES, MUSIC_STATES, SFX_NAMES } from '../../../src/audio/types.ts';
import { HERE, launch, sleep } from './lib/chrome.mjs';

const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const NODRAW = readFileSync(join(HERE, '../../../../tools/bots/nodraw.js'), 'utf8');
/** Every maker of nodes remembers what it made (weakly) and for whom. */
const WRAP = `(() => { const all = (window.__made = []), P = BaseAudioContext.prototype;
  for (const k of Object.getOwnPropertyNames(P)) if (/^create/.test(k) && !/Buffer$|PeriodicWave/.test(k)) { const own = P[k];
    P[k] = function (...a) { const n = own.apply(this, a); all.push({ k: k.slice(6), n: new WeakRef(n), by: new Error().stack.split('\\n').slice(2, 6).map((l) => l.trim().replace(/^at /, '').replace(/\\(?https?:.*\\/([^/]+)\\)?$/, '$1')).join(' < ') }); return n; }; }
  window.__alive = () => { const m = {}; let n = 0; for (let i = all.length - 1; i >= 0; i--) { if (!all[i].n.deref()) { all.splice(i, 1); continue; } n++; const w = all[i].k + ' by ' + all[i].by; m[w] = (m[w] ?? 0) + 1; } return JSON.stringify({ n, m }); };
})();`;
const B = await launch({ flags: ['--autoplay-policy=no-user-gesture-required'] });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { await B.close().catch(() => {}); process.exit(1); });
let bad = 0;
try {
  const P = await B.page({ screen: 'small', clock: false, before: NODRAW + '\n' + WRAP });
  const nodes = new Map();
  let made = 0;
  await P.send('WebAudio.enable');
  P.hear((m) => {
    if (m.method === 'WebAudio.audioNodeCreated') { made++; nodes.set(m.params.node.nodeId, m.params.node.nodeType); }
    if (m.method === 'WebAudio.audioNodeWillBeDestroyed') nodes.delete(m.params.nodeId);
  });
  await P.open('opening=none&at=228,60&peace', { frames: 20 });
  await P.eval(`(() => { const g = __bc.game, s = g.sound; __bc.audio = s.audio; s.audio.unlock(); g.sound.update = () => {}; s.audio.music('silence'); s.audio.setTrain(null); })()`);
  await sleep(4000);
  // (the ears where he stands by now: with the game's own update stopped they stayed 200 m off, out of reach of every call)
  await P.eval('__bc.audio.setListener(__bc.game.player.pos, { x: 1, y: 0, z: 0 }), 1');
  const count = async () => {
    for (let i = 0; i < 3; i++) { await P.send('HeapProfiler.collectGarbage'); await sleep(120); }
    return { js: JSON.parse(await P.eval('__alive()')), has: nodes.size, kinds: [...nodes.values()].reduce((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {}), stats: JSON.parse(await P.eval('JSON.stringify(__bc.game.sound.stats())')) };
  };
  const run = (times, every, code) => P.eval(`new Promise((done) => { const a = __bc.audio, p = __bc.game.player.pos, at = (d = 4) => ({ x: p.x + d, y: p.y, z: p.z }); let i = 0; const t = setInterval(() => { if (i >= ${times}) { clearInterval(t); return done(1); } try { ${code} } catch (e) { window.__oops = e.message; } i++; }, ${every}); })`);
  const LINES = ['1_01', '1_02', '1_03'].map((l) => `voice/${l}.mp3`);
  const DO = {
    nothing: [1, 100, ''],
    // (the browser alone: a context made to decode one piece, and never started. The music makes one for every few seconds of itself)
    decode: [100, 20, `const wav = new Uint8Array(44 + 640), v = new DataView(wav.buffer), w = (o, t) => [...t].forEach((c, k) => (wav[o + k] = c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 676, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 32000, true); v.setUint32(28, 64000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, 640, true); void new OfflineAudioContext(1, 1, 32000).decodeAudioData(wav.buffer);`],
    sfx: [SFX_NAMES.length * 3, 12, `a.play(${JSON.stringify(SFX_NAMES)}[i % ${SFX_NAMES.length}], { pos: at() });`],
    loops: [LOOP_NAMES.length * 8, 30, `const l = a.loop(${JSON.stringify(LOOP_NAMES)}[i % ${LOOP_NAMES.length}], { pos: at() }); setTimeout(() => l.stop(0.1), 200);`],
    lines: [60, 60, `a.speak(${JSON.stringify(LINES)}[i % 3]);`],
    calls: [60, 60, `void a.call(${JSON.stringify(LINES)}[i % 3], at()); void a.remark(${JSON.stringify(LINES)}[i % 3], at(6));`],
    music: [MUSIC_STATES.length * 4, 120, `a.music(${JSON.stringify(MUSIC_STATES)}[i % ${MUSIC_STATES.length}], i % 2);`],
    places: [60, 60, `a.setAmbience(i % 2 ? { wind: 0, insects: 0, birds: 0, cave: 0, storm: 0 } : { wind: 1, insects: 1, birds: 1, cave: 1, storm: 1 }, i % 4 === 0); a.setSpace({ taps: [], tail: (i % 5) / 5 });`],
    train: [60, 90, `a.setTrain(i % 3 ? { loco: at(5), car: at(3), speed: 14, riding: i % 2 === 0, bore: 0, hid: 0, open: 1, rail: 3, trucks: 8 } : null);`],
    stings: [60, 90, `a.sting(['hold', 'thunder_turn', 'thunder_finish', 'hobb_turn', 'hobb_finish', 'lou_turn', 'lou_finish'][i % 7], i % 2 === 0);`],
    hands: [100, 20, `a.unlock();`],
    all: [100, 0, ''],
  };
  const strange = want.filter((k) => !DO[k]);
  if (strange.length) throw new Error(`no such kind: ${strange.join(' ')} (there are: ${Object.keys(DO).join(' ')})`);
  let was = await count();
  console.log(`before: ${was.js.n} held by the script, ${was.has} in the browser ${JSON.stringify(was.stats)}`);
  for (const [k, [times, every, code]] of Object.entries(DO)) {
    if (want.length ? !want.includes(k) : k === 'all') continue;
    const before = made;
    if (k === 'all') await Promise.all(Object.entries(DO).filter(([o]) => !['nothing', 'decode', 'all', 'music'].includes(o)).map(([, d]) => run(...d)));
    else await run(times, every, code);
    await P.eval(`(() => { const a = __bc.audio; a.music('silence'); a.setTrain(null); a.speak(null); a.sting('hold', false); a.setAmbience({ wind: 0, insects: 0, birds: 0, cave: 0, storm: 0 }, true); a.strike(true); })()`);
    await sleep(k === 'nothing' ? 500 : 5000);
    let now, js, has, leaks;
    // (a train that whistles just then is 57 nodes: what is only sounding is gone at the second count, what leaks is not)
    for (let look = 0; look < 2; look++) {
      if (look) {
        // (and what has ended is cleared away by the engine's own update, which nobody calls here)
        await P.eval('__bc.audio.strike(true), 1');
        await sleep(2000);
        await P.eval('__bc.audio.update(0.016), 1');
        await sleep(500);
      }
      now = await count(), js = now.js.n - was.js.n, has = now.has - was.has;
      leaks = Math.max(js, has) > Math.max(8, times / 10);
      if (!leaks) break;
    }
    // (`decode` is not ours: it says why src/audio/decode.ts keeps one context. Chrome kept all of a hundred on 24 Dec 2026)
    if (leaks && k !== 'decode') bad++;
    console.log(`${!leaks ? 'ok   ' : k === 'decode' ? 'known' : 'LEAKS'} ${k} x ${times}: ${js >= 0 ? '+' : ''}${js} held by the script, ${has >= 0 ? '+' : ''}${has} in the browser; voices ${now.stats.voices}, loops ${now.stats.loops}, music ${now.stats.music}${leaks ? '\n        ' + JSON.stringify(Object.fromEntries(Object.entries(now.kinds).map(([w, n]) => [w, n - (was.kinds[w] ?? 0)]).filter(([, n]) => n))) + '\n        ' + Object.entries(now.js.m).map(([w, n]) => [w, n - (was.js.m[w] ?? 0)]).filter(([, n]) => n > 2).sort((x, y) => y[1] - x[1]).slice(0, 7).map(([w, n]) => `${n} ${w}`).join('\n        ') : ''}`);
    // (what never sounded leaves nothing behind either. 477 sounds made 12000 nodes, 477 that were none made 57)
    if (['sfx', 'loops', 'lines', 'calls', 'music', 'all'].includes(k) && made - before < times) { bad++; console.log(`SILENT ${k}: only ${made - before} nodes were made`); }
    was = now;
  }
  const oops = await P.eval('window.__oops ?? ""');
  if (oops) { bad++; console.log(`something threw: ${oops}`); }
} finally { await B.close(); }
process.exit(bad ? 1 : 0);
