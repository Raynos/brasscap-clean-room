// Records what the running game really sounds like, muted on this Mac: the last node of the mix, and beside it the voice,
// the music and the world on their own, all four on one clock. listen.py then says what is in it. listen.sh runs both.
//   node tools/audio/listen.mjs street count crowe lines:0        (listen.mjs list: every stop there is)
//   node tools/audio/listen.mjs street --title | --mute           two ways it must fail: left on the title, and turned down
// Leaves .shots/audio/listen/<stop>.wav (four channels: all, voice, music, world; 12 kHz) and <stop>.json (what was asked for).
// The picture is not drawn once the sound runs, so that the game keeps its own speed on a busy Mac.
// Needs a dev server at GROUND_URL (listen.sh starts one).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from '../ground/page.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const OUT = `${root}.shots/audio/listen/`;
mkdirSync(OUT, { recursive: true });
const stands = readFileSync(`${root}tools/scenes/stands.js`, 'utf8');
const { STANDS } = new Function(stands + '\n;return { STANDS };')();
const VOICED = JSON.parse(readFileSync(`${root}src/story/voiced.json`, 'utf8'));

/** [x, z, seconds, y if it is not the ground, how to stand there] */
const PLACES = {
  street: [228, 84, 24], mesa: [400, 120, 30], rim: [400, 470, 22], graves: [146, 232, 40], canyon: [262, 255, 62, 19.5], mine: [150, 60, 44, 120.5], perdition: [196, 278, 22, 123.5],
  // (somebody speaks beside the fiddler, while he plays the tune the drifter bought)
  fiddle: [231, 92.5, 24, undefined, `setTimeout(() => g.sound.cue('fiddle_tune', g.player.pos.clone().set(229.9, g.player.pos.y + 1.6, 94.6), 1), 3000); audio.readySpeech(['/voice/2_27.mp3', '/voice/3_03.mp3']); setTimeout(() => audio.speak('/voice/2_27.mp3'), 7000); setTimeout(() => audio.speak('/voice/3_03.mp3'), 15000);`],
  train: [0, 0, 26, 0, 'const v = g.train.vehicles[5]; g.story.opening.put(v, g.player.pos.clone().set(0, v.model.decks[0].y + 0.06, 0));'],
};
/** Who is fought, set up as his scene leaves it; how much of him is left, and for how many seconds. */
const FIGHTS = {
  'fight-deacon': ['deacon', 'boss_deacon', 'mq05', 5], 'fight-bess': ['bess', 'boss_bess', 'mq08', 4], 'fight-hobb': ['hobb', 'boss_ma_hobb', 'mq09', 4],
  'fight-crowe': ['crowe', 'boss_crowe', 'mq12', 7], 'fight-queen': ['rises', 'silver_queen', 'mq13', 4],
};
const EACH = 14;
const ids = Object.keys(VOICED).filter((k) => !/-[12]$/.test(k));
const LINES = Object.fromEntries(Array.from({ length: Math.ceil(ids.length / EACH) }, (_, i) => [`lines:${i}`, ids.slice(i * EACH, (i + 1) * EACH)]));
const NOT_SCENES = new Set(['newgame', 'bench', 'saddle', 'bottles', 'roof', 'bore']);
const SCENES = Object.keys(STANDS).filter((s) => !NOT_SCENES.has(s));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const how = process.argv.find((a) => a === '--title' || a === '--mute') ?? '';
if (args[0] === 'list') {
  console.log([...Object.keys(PLACES), ...SCENES, ...Object.keys(FIGHTS), ...(args[1] === 'lines' ? Object.keys(LINES) : [])].join('\n'));
  process.exit(0);
}

const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.k = Math.round(sampleRate / 12000); this.s = [0, 0, 0, 0]; this.n = 0; this.out = []; this.top = 0; this.t = -1; }
  process(ins) { if (this.t < 0) this.t = currentTime;
    for (let j = 0; j < 128; j++) {
      for (let i = 0; i < 4; i++) { const c = ins[i]; let v = 0; for (const x of c) v += x[j]; if (c.length) this.s[i] += v / c.length; if (!i) for (const x of c) this.top = Math.max(this.top, Math.abs(x[j])); }
      if (++this.n === this.k) { for (let i = 0; i < 4; i++) { this.out.push(Math.round(32000 * Math.max(-1, Math.min(1, this.s[i] / this.k)))); this.s[i] = 0; } this.n = 0; } }
    if (this.out.length >= 24000) { const a = Int16Array.from(this.out); this.port.postMessage({ t: this.t, top: this.top, a }, [a.buffer]); this.out = []; this.top = 0; }
    return true; } });`;
const INIT = `window.__l = { t0: 0, top: 0, parts: [], ev: [], rows: [] };
{ const f = AudioNode.prototype.connect; let e = null, wait = [], done = new WeakSet(), buses = 0;
  const lay = (node, i) => { if (e) f.call(node, e, 0, i); else wait.push([node, i]); };
  AudioNode.prototype.connect = function (to, ...r) { const out = f.call(this, to, ...r);
    // (world, music, voice: the order they meet in at the desk's way out, mixer.ts)
    if (to instanceof DynamicsCompressorNode && to.threshold.value === -14 && buses < 3) lay(this, [3, 2, 1][buses++]);
    if (to === this.context.destination && !(this instanceof AudioBufferSourceNode) && !done.has(this) && !(this.context instanceof OfflineAudioContext)) { done.add(this); const c = this.context;
      if (!__l.ctx) { __l.ctx = c; c.audioWorklet.addModule(URL.createObjectURL(new Blob([${JSON.stringify(TAP)}], { type: 'text/javascript' }))).then(() => {
        e = new AudioWorkletNode(c, 'tap', { numberOfInputs: 4, numberOfOutputs: 0 }); e.port.onmessage = (m) => { __l.t0 ||= m.data.t; __l.top = Math.max(__l.top, m.data.top); __l.parts.push(m.data.a); };
        for (const [n, i] of wait) f.call(n, e, 0, i); }); }
      lay(this, 0); }
    return out; }; }`;

function wav(file, pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(4, 22); h.writeUInt32LE(12000, 24); h.writeUInt32LE(96000, 28);
  h.writeUInt16LE(8, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(file, Buffer.concat([h, pcm]));
}

let failed = 0;
for (const id of args) {
  const fight = FIGHTS[id], place = PLACES[id], lines = LINES[id], stand = fight?.[0] ?? id;
  if (!place && !lines && !STANDS[stand]) { console.log(`${id}: there is no such stop`); failed++; continue; }
  const p = await open({ sound: true, screen: process.env.REC_SCREEN ?? 'desktop', query: place || lines ? 'new&opening=none&peace' : STANDS[stand].query, session: 'bc-listen', init: INIT });
  const secs = (n) => sleep(n * 1000);
  let got;
  try {
    if (how === '--title') { await p.P.open((process.env.GROUND_URL ?? 'http://127.0.0.1:5301/')); await secs(6); await p.touch(); await secs(8); } else {
      await p.eval(`(async () => {
        const { audio, audioStats } = await import('/src/audio/index.ts');
        const g = __bc.game, now = () => (__l.ctx ? __l.ctx.currentTime : 0);
        for (const k of ['speak', 'call', 'remark', 'music', 'play']) { const f = audio[k]; if (!f) continue; let was = '';
          audio[k] = function (...a) { const what = k === 'music' ? a[0] : typeof a[0] === 'string' ? a[0].split('/').pop().replace('.mp3', '') : null;
            if (k !== 'music' || what !== was) __l.ev.push([now(), k, (was = what)]); return f.apply(audio, a); }; }
        ${how === '--mute' ? 'audio.setVolumes({ master: 0 }); audio.setVolumes = () => undefined;' : ''}
        const look = () => { const d = g.story.director; __l.rows.push([now(), g.time, d.scene?.id ?? '', d.scene ? d.t : 0, g.story.page.line ?? '', g.mobs?.inCombat ? 1 : 0, audioStats().state]); setTimeout(look, 100); };
        look();
        ${place ? `g.player.teleport(${place[0]}, ${place[3] ?? `g.terrain.heightAt(${place[0]}, ${place[1]}) + 0.3`}, ${place[1]}, 0); ${place[4] ?? ''}` : ''}
        window.STANDS = (() => {${stands}\nreturn STANDS; })();
        return 1; })()`);
      if (place) { await secs(1.5); await p.eval('__bc.game.gfx.render = () => undefined; 1'); await secs(place[2]); }
      else if (lines) {
        await p.eval('__bc.game.gfx.render = () => undefined; 1');
        await p.eval(`(async () => { const { audio } = await import('/src/audio/index.ts'); const wait = (s) => new Promise((ok) => setTimeout(ok, 1000 * s)); __bc.game.player.teleport(228, __bc.game.terrain.heightAt(228, 84) + 0.3, 84, 0);
          const L = ${JSON.stringify(lines.map((k) => [k, VOICED[k].secs]))}; await wait(5);
          for (const [k, s] of L) { audio.readySpeech(['/voice/' + k + '.mp3']); await wait(0.5); audio.speak('/voice/' + k + '.mp3'); await wait(s + 0.7); } return 1; })()`);
      } else {
        await p.eval(`(async () => { let on = true; const go = () => { if (on && __bc.game.story.director.scene?.id === '${stand}') { on = false; __bc.game.gfx.render = () => undefined; } else if (on) requestAnimationFrame(go); }; go(); await STANDS['${stand}'].setup(__bc.game); return 1; })()`);
        for (let i = 0; i < 150; i++) { await sleep(500); if (!(await p.eval(`!!__bc.game.story.director.scene`))) break; if (stand === 'count' && (await p.eval('__bc.game.story.director.waiting ? 1 : 0'))) { await secs(1.5); await p.eval('__bc.input.inject.tap("interact"); 1'); } }
        await secs(fight ? 1 : 3);
        if (fight) {
          await p.eval(`(() => { const g = __bc.game; __bc.game.gfx.render = () => undefined; let last = 0; const keep = () => { g.state.revive(1); if (!g.story.director.scene && performance.now() - last > 850) { last = performance.now(); g.sound.cue('shot_revolvers', g.player.pos); } requestAnimationFrame(keep); }; keep(); return 1; })()`);
          for (const [share, n] of [[0.95, 9], [0.6, 9], [0.34, 9], [0, 8]]) {
            await p.eval(`(() => { const g = __bc.game, m = g.mobs.list.find((x) => x.def.id === '${fight[1]}') ?? g.queen?.mob; if (!m) return 0; m.aggro = true; ${share ? `m.hp = m.maxHp * ${share};` : `m.hp = 1; g.mobs.damage(m, 50, { dir: new __bc.THREE.Vector3(0, 0, 1), kind: 'bullet', flat: true });`} return 1; })()`);
            await secs(n);
          }
        }
      }
    }
    got = JSON.parse(await p.eval(`(() => { const L = __l, front = document.querySelector('[data-front]'); return JSON.stringify({ t0: L.t0, top: L.top, ev: L.ev, rows: L.rows, sounding: L.ctx?.state ?? 'no sound was ever made', title: !(window.__bc?.game?.frames > 30) || !!front?.offsetParent }); })()`));
    const chunks = [];
    const n = await p.eval('__l.parts.length');
    for (let i = 0; i < n; i += 24) chunks.push(Buffer.from(await p.eval(`(() => { let s = ''; for (const a of __l.parts.slice(${i}, ${i + 24})) { const b = new Uint8Array(a.buffer); for (let j = 0; j < b.length; j += 8192) s += String.fromCharCode(...b.subarray(j, j + 8192)); } return btoa(s); })()`), 'base64'));
    wav(`${OUT}${id.replace(':', '-')}.wav`, Buffer.concat(chunks));
    writeFileSync(`${OUT}${id.replace(':', '-')}.json`, JSON.stringify({ id, kind: place ? 'place' : lines ? 'lines' : fight ? 'fight' : 'scene', ...got }));
    console.log(`${id}: ${(Buffer.concat(chunks).length / 96000).toFixed(0)} s written down`);
  } catch (e) { failed++; console.log(`${id}: ${String(e).slice(0, 200)}`); } finally { await p.close(); }
}
process.exit(failed ? 1 : 0);
