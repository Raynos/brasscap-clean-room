/**
 * The trailer soundtrack, rendered offline from the game's own audio code: its
 * score, its effect recipes and its mix, on an OfflineAudioContext. Nothing
 * recorded, nothing from outside the game: src/audio's Engine (buses, canyon
 * echo, compressor), its score (src/audio/music.ts) and its effect recipes
 * (src/audio/sfx.ts).
 *
 * Served by a Vite dev server as /tools/media/trailer/audio.html;
 * trailer/render.mjs calls `renderEdit('trailer-30', postUrl)` and the page posts a
 * 48 kHz 16-bit stereo WAV to serve.mjs. The edit (tempo, score states and
 * effect cues by beat) is trailer/cuts.json.
 *
 * Wall-clock code in the game's audio (setTimeout, performance.now) does not
 * run offline: schedule everything on the context's clock.
 */
import { Engine } from '../../../src/audio/engine';
import { SFX_NAMES, type MusicState, type SfxName } from '../../../src/audio/types';

const SR = 48000;
/** a score state takes this long to start after it is set: switch this much early */
const LEAD = 0.06;

interface Cue { at: number; sfx: string; gain?: number; pm?: number }
interface Edit { beats: number; bpm?: number; beatAt?: number[]; music?: { at: number; state: string }[]; cues: Cue[] }

/** what the game's audio code must offer the renderer */
interface Sound {
  /** play effect `name` at `when` seconds on the context clock; false when it does not exist */
  cue(name: string, when: number, opts: { gain: number; pm: number }): boolean;
  /** switch the score to `state` now, and render it ahead until `until` seconds */
  music(state: string, until: number): void;
}

/**
 * The game's own mix on `ctx` (src/audio/engine.ts: buses, canyon echo,
 * compressor), at trailer levels: the score up from its in-game 0.55 so it
 * carries the cut, the effects a little under it.
 */
function buildSound(ctx: OfflineAudioContext): Sound {
  // the engine and the score read currentTime when they schedule: a clock wound by hand
  let t = 0;
  const clock = new Proxy(ctx, {
    get(target, k) {
      if (k === 'currentTime') return t;
      const v = Reflect.get(target, k, target);
      return typeof v === 'function' ? v.bind(target) : v;
    },
  }) as unknown as AudioContext;
  const eng = new Engine(clock);
  eng.setVolumes({ master: 0.9, sfx: 0.8, music: 0.9 });
  // The engine frees finished voices by stopping their sources "now", which
  // offline is the render's position, not the wound clock: a voice the wound
  // clock calls finished would be cut before it is heard. So the effects are
  // never swept (an edit has fewer cues than the voice cap) and the score is
  // pumped on the render's own clock, every 0.1 s, the way the game's frame
  // loop pumps it.
  (eng as unknown as { sweep(now: number): void }).sweep = () => {};
  const Q = 128 / SR, end = ctx.length / SR;
  const pump = (at: number): void => {
    const q = Math.round(at / Q) * Q;
    if (q >= end) return;
    // a renderEdit score switch may hold this quantum: take the next one
    ctx.suspend(q).then(() => { t = q; eng.update(); pump(q + 0.1); void ctx.resume(); }, () => pump(q + Q));
  };
  pump(0.1);
  return {
    cue(name, when, o) {
      if (!(SFX_NAMES as readonly string[]).includes(name)) return false;
      t = when;
      eng.play(name as SfxName, { vol: o.gain, pitch: o.pm });
      return true;
    },
    music(state) {
      t = ctx.currentTime;
      eng.setMusic(state as MusicState);
      eng.update();
    },
  };
}

async function renderEdit(id: string, post: string): Promise<string> {
  const cuts = await (await fetch('./cuts.json')).json();
  const e: Edit = cuts.edits[id], beat = 60 / (e.bpm ?? cuts.bpm), B = e.beatAt;
  /** seconds of beat `b`: from the edit's own list (a recorded track), or from the tempo */
  const sec = (b: number): number => { if (!B) return b * beat; const i = Math.min(Math.max(0, Math.floor(b)), B.length - 2); return B[i] + (B[i + 1] - B[i]) * (b - i); };
  const len = sec(e.beats);
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * len), SR);
  const snd = buildSound(ctx);
  const missing: string[] = [];
  for (const c of e.cues) if (!snd.cue(c.sfx, Math.max(0, sec(c.at)), { gain: c.gain ?? 1, pm: c.pm ?? 1 })) missing.push(c.sfx);
  // the score: each state from its beat to the next, switched on the audio clock
  const music = [...(e.music ?? [])].sort((a, b) => a.at - b.at);
  for (let i = 0; i < music.length; i++) {
    const m = music[i], at = Math.max(0, sec(m.at) - LEAD), until = i + 1 < music.length ? sec(music[i + 1].at) - LEAD : len;
    const go = (): void => snd.music(m.state, Math.max(until, at + 0.01));
    if (at <= 0) go();
    else void ctx.suspend((Math.round((at * SR) / 128) * 128) / SR).then(() => { go(); void ctx.resume(); });
  }
  const buf = await ctx.startRendering();
  // 16-bit PCM WAV
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, SR, true);
  out.setUint32(28, SR * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    out.setInt16(44 + i * 4, l * 32767, true); out.setInt16(46 + i * 4, r * 32767, true);
  }
  await fetch(post, { method: 'POST', body: new Blob([out.buffer]) });
  return JSON.stringify({ seconds: len, peakDb: Math.round(200 * Math.log10(peak + 1e-9)) / 10, missing });
}

(window as unknown as { renderEdit: typeof renderEdit }).renderEdit = renderEdit;
