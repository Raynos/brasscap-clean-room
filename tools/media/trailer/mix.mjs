#!/usr/bin/env node
// Mixes a trailer's sound from the game's own recordings: one of its score
// tracks (public/audio/tune_*.mp3), cut into pieces that meet on a beat, and
// its recorded effects (public/audio, indexed by src/audio/bank.json), each
// laid with its attack on a beat. No browser. trailer/make.mjs runs it for an
// edit that has a `track`; an edit with `music` is rendered by render.mjs.
//
//   node tools/media/trailer/mix.mjs <edit> --out <wav> [--cues <wav>]
//
// In cuts.json the edit holds:
//   track   { file, gain (dB), segments: [[from, to, at], ...] }: seconds of
//           the track from..to, laid at film second `at`; a piece fades in
//           over 12 ms and out over 25 ms past its end, or over `[3]` seconds
//   clips   [{ at (beat) or t (seconds), clip, take, db, rate, pan, len, echo }]
//           rate below 1 is lower and longer; echo 0..1 is the canyon
// --cues is render.mjs's WAV: the effects the game makes in code (whistle,
// bells, roars), from the edit's `cues`. Writes 48 kHz 16-bit stereo.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEdit } from './edit.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..');
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf('--' + n); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const OUT = opt('out'), CUES = opt('cues'), [id] = args;
if (!id || !OUT) { console.error('usage: mix.mjs <edit> --out <wav> [--cues <wav>]'); process.exit(2); }
const E = loadEdit(HERE, id), e = E.edit, SR = 48000, N = Math.round(E.secs * SR);
const L = new Float32Array(N), R = new Float32Array(N), dB = (x) => 10 ** (x / 20);
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

/** a file as 48 kHz stereo samples, interleaved */
const heard = new Map();
function pcm(file) {
  if (!heard.has(file)) {
    const r = spawnSync(FFMPEG, ['-v', 'error', '-i', file, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 });
    if (r.status) throw new Error(`${file}: ${r.stderr}`);
    heard.set(file, new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~7))));
  }
  return heard.get(file);
}
/** add `src` from sample `a` (`n` of them, at `rate`) to the film at sample `at`; `env(k)` is its gain */
function lay(src, a, n, at, rate, pan, env) {
  const gl = Math.min(1, 1 - pan), gr = Math.min(1, 1 + pan), len = Math.floor(n / rate);
  for (let k = 0; k < len; k++) {
    const o = at + k;
    if (o < 0 || o >= N) continue;
    const x = a + k * rate, i = Math.floor(x), f = x - i, g = env(k, len);
    if (i < 0 || 2 * i + 3 >= src.length) continue;
    L[o] += g * gl * (src[2 * i] * (1 - f) + src[2 * i + 2] * f);
    R[o] += g * gr * (src[2 * i + 1] * (1 - f) + src[2 * i + 3] * f);
  }
}

// the score, piece by piece
const track = pcm(join(ROOT, e.track.file)), tg = dB(e.track.gain ?? 0), IN = 0.012 * SR;
for (const [from, to, at, out = 0.025] of e.track.segments) {
  const n = Math.round((to - from) * SR), o = Math.round(out * SR), long = out > 0.1;
  // a short fade runs past the end, under the next piece; a long one ends at it
  lay(track, Math.round(from * SR), long ? n : n + o, Math.round(at * SR), 1, 0, (k, len) => tg * (at > 0 && k < IN ? k / IN : 1) * Math.min(1, (len - k) / o));
}

// the effects, their attacks on the beat
const BANK = JSON.parse(readFileSync(join(ROOT, 'src/audio/bank.json'), 'utf8')).packs, HOME = {};
for (const p of Object.values(BANK)) for (const c of Object.keys(p.clips)) HOME[c] = p;
let laid = 0;
for (const [ci, c] of (e.clips || []).entries()) {
  const p = HOME[c.clip];
  if (!p) throw new Error(`no recorded clip ${c.clip} in bank.json`);
  const src = pcm(join(ROOT, 'public/audio', p.file)), takes = p.clips[c.clip];
  // the tick at the head of a pack says where the decoder put its start (src/audio/bank.ts)
  if (src.tick === undefined) { let best = 0.05, at = Math.round(0.05 * SR); for (let i = 0; i < 0.18 * SR; i++) { const v = Math.abs(src[2 * i]); if (v > best) { best = v; at = i; } } src.tick = at; }
  const [at, secs] = takes[(c.take ?? ci) % takes.length], a = src.tick + Math.round(at * SR), n = Math.round(Math.min(secs, c.len ?? secs) * SR);
  let peak = 0; for (let i = 0; i < 2 * n; i++) peak = Math.max(peak, Math.abs(src[2 * a + i] || 0));
  let on = 0; while (on < n && Math.abs(src[2 * (a + on)]) < 0.3 * peak && Math.abs(src[2 * (a + on) + 1]) < 0.3 * peak) on++;
  if (c.slow) on = 0;
  const rate = c.rate ?? 1, g = dB(c.db ?? 0), t = Math.round((c.t ?? E.secAt(c.at)) * SR) - Math.round(on / rate), tail = 0.04 * SR;
  const env = (k, len) => g * Math.min(1, (len - k) / tail) * (c.slow ? Math.min(1, k / (c.slow * SR)) : 1);
  lay(src, a, n, t, rate, c.pan ?? 0, env);
  if (c.echo) for (const [d, x, pan] of [[0.21, 0.3, -0.5], [0.37, 0.18, 0.5], [0.58, 0.09, -0.3]]) lay(src, a, n, t + Math.round(d * SR), rate * 0.98, pan, (k, len) => x * c.echo * env(k, len));
  laid++;
}
if (CUES) lay(pcm(resolve(CUES)), 0, N, 0, 1, 0, () => 1);

// down to a safe peak if the sum went over, then 16 bits
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const k = peak > 0.98 ? 0.98 / peak : 1, out = Buffer.alloc(44 + N * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { out.writeInt16LE(Math.round(L[i] * k * 32767), 44 + i * 4); out.writeInt16LE(Math.round(R[i] * k * 32767), 46 + i * 4); }
writeFileSync(OUT, out);
console.log(`${OUT}: ${E.secs} s, ${e.track.segments.length} pieces of ${e.track.file}, ${laid} effects${CUES ? ' and the cues' : ''}, peak ${(20 * Math.log10(peak)).toFixed(1)} dB${k < 1 ? ' (brought to -0.2)' : ''}`);
