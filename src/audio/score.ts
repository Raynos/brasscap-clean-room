// The recorded score. Twelve loops made with a music model on a Mac (MiniMax Music 3: docs/v3/build/licences.md), each
// in two layers that run in step: the tune, and its drums. A minute of stereo is 15 MB once decoded, so none is ever
// decoded whole: the small file is kept as it came, and four seconds of it at a time are decoded just ahead of the
// needle. tools/audio/score.py writes the files: every frame of them stands alone and is the same size, so any stretch
// can be cut out by counting, and the last frame runs into the first.
//
// Until a track is here, or for good if it never comes, the score written in code (music.ts) plays that occasion.
import { clamp } from './core';
import SCORE from './score.json';
import type { MadeState, MusicState } from './types';

/** MPEG-1 layer III: samples in a frame, and what the files run at. */
const FRAME = 1152;
const RATE = 32000;
const FS = FRAME / RATE;
/** Frames decoded at a time, and how many before them to warm the decoder up. */
const CHUNK = 112;
const WARM = 3;
/** One frame of overlap between two chunks: they hold the same sound there, so a straight crossfade is no fade at all. */
const LAP = 1;
/** Seconds of music kept decoded ahead. */
const AHEAD = 2.6;

interface LayerInfo {
  file: string;
  /** Bytes in a frame. */
  size: number;
  ch: number;
}
interface TrackInfo {
  frames: number;
  bpm: number;
  /** Seconds from the start to the first beat. */
  beat: number;
  /** Semitones from D that its key note is. */
  key: number;
  /** It has an end, and is not gone round again. */
  once?: true;
  base: LayerInfo;
  drums?: LayerInfo;
}
const TRACKS = SCORE.tracks as unknown as Record<string, TrackInfo>;

/** Shown in the menu, under the sound settings. */
export const MUSIC_CREDIT = Object.keys(TRACKS).length ? 'Music made with an AI model, MiniMax-Music3.' : '';

interface Cue {
  track: string | null;
  /** How much of the drums, at rest and in the thick of it. */
  drums: readonly [number, number];
  gain: number;
  /** Seconds to come in. */
  in: number;
  /** What the code plays when the track is not here. */
  made: MadeState;
  /** It always begins at its beginning: a fight does. The others go on from where they were left. */
  top?: true;
}

/** The occasions, and what is played on them. A null track: the code-made score has it, always. */
export const CUES: Record<MusicState, Cue> = {
  silence: { track: null, drums: [0, 0], gain: 0, in: 1.5, made: 'silence' },
  // the title, the opening and the ending: the main theme with everybody playing (out on the mesa it goes on without drums)
  // (it opens with the four notes nearly alone: no slow fade over the first of them)
  theme: { track: 'mesa', drums: [0.7, 1], gain: 0.9, in: 0.3, made: 'explore' },
  explore: { track: 'mesa', drums: [0, 1], gain: 0.8, in: 4, made: 'explore' },
  town: { track: 'brasscap', drums: [1, 1], gain: 0.75, in: 3, made: 'town' },
  canyon: { track: 'sorrow', drums: [0, 1], gain: 0.8, in: 5, made: 'explore' },
  graves: { track: 'boothill', drums: [1, 1], gain: 0.66, in: 5, made: 'explore' },
  mine: { track: 'hollow', drums: [0.8, 1], gain: 0.6, in: 4, made: 'mine' },
  combat: { track: 'handsup', drums: [0, 1], gain: 1, in: 0.5, made: 'combat', top: true },
  train: { track: 'train', drums: [1, 1], gain: 0.95, in: 1.2, made: 'combat', top: true },
  boss: { track: 'handsup', drums: [1, 1], gain: 1.05, in: 0.5, made: 'boss', top: true },
  flock: { track: 'flock', drums: [0.7, 1], gain: 1.05, in: 0.8, made: 'boss', top: true },
  tinplate: { track: 'tinplate', drums: [0.8, 1], gain: 1.05, in: 0.8, made: 'boss', top: true },
  queen: { track: 'queen', drums: [0.7, 1], gain: 1.1, in: 0.8, made: 'boss', top: true },
  // Old Thunder, Lariat Lou and Ma Hobb, who had none of their own
  thunder_fight: { track: 'thunder', drums: [0.7, 1], gain: 1.05, in: 0.5, made: 'boss', top: true },
  run: { track: 'everybodyout', drums: [0.8, 1], gain: 1.05, in: 0.6, made: 'combat', top: true },
  count: { track: 'count', drums: [1, 1], gain: 0.76, in: 1.5, made: 'explore', top: true },
  // (the lift and the walk home have the fight's and the theme's until their own are recorded)
  ending_lift: { track: 'queen', drums: [0.7, 1], gain: 1.1, in: 0.8, made: 'boss' },
  ending_hum: { track: 'hum', drums: [0, 0], gain: 0.5, in: 1.5, made: 'silence', top: true },
  ending_dark: { track: 'dark', drums: [0, 0], gain: 0.4, in: 2, made: 'silence', top: true },
  ending_home: { track: 'mesa', drums: [0.7, 1], gain: 0.9, in: 0.3, made: 'explore', top: true },
  duel: { track: null, drums: [0, 0], gain: 0, in: 1, made: 'duel' },
  victory: { track: null, drums: [0, 0], gain: 0, in: 0.4, made: 'victory' },
};

/**
 * One track hands over to the next on a beat of its own, at least 0.35 s from `now` (what comes has to be decoded). A
 * fight then begins with its first beat; the rest go on from the beat where they were left (`left`: seconds into the
 * loop), so that a walk that a fight broke off is not begun again each time. `at` is that beat, and `t0` when frame 0 of
 * the new one was, or is.
 */
export function handOver(now: number, from: { t0: number; beat: number; bpm: number } | null, to: { beat: number; bpm: number }, left: number | undefined, top: boolean): { at: number; t0: number } {
  let at = now + 0.35;
  if (from) {
    const b = 60 / from.bpm;
    const first = from.t0 + from.beat;
    at = first + Math.ceil((at - first) / b - 1e-6) * b;
  }
  if (top || left === undefined) return { at, t0: at - to.beat };
  const b = 60 / to.bpm;
  return { at, t0: at - to.beat - Math.max(0, Math.round((left - to.beat) / b)) * b };
}

type Fetch = (url: string) => Promise<ArrayBuffer>;
const web: Fetch = (url) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`))));

/** Frames [from, from + n) of a loop, going round its end, as one run of bytes; past the end of a tune played `once`, its last, silent one. */
export function cutFrames(file: Uint8Array, size: number, frames: number, from: number, n: number, once = false): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n * size);
  for (let i = 0; i < n; ) {
    const f = once ? Math.max(0, Math.min(from + i, frames - 1)) : (((from + i) % frames) + frames) % frames;
    const run = once && (from + i < 0 || f === frames - 1) ? 1 : Math.min(n - i, frames - f);
    out.set(file.subarray(f * size, (f + run) * size), i * size);
    i += run;
  }
  return out;
}

/** One layer of one track: keeps a few seconds of itself decoded ahead of the clock. */
class Strip {
  readonly out: GainNode;
  private next = -1;
  private busy = false;
  private readonly live = new Set<AudioBufferSourceNode>();
  bytes = 0;

  constructor(private readonly ctx: BaseAudioContext, private readonly file: Uint8Array, private readonly info: LayerInfo, private readonly frames: number, private readonly once: boolean, to: AudioNode, private readonly wait: (p: Promise<void>) => void) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(to);
  }

  /** `t0`: when frame 0 of the first time round sounds. */
  pump(now: number, t0: number): void {
    if (this.busy) return;
    const span = (CHUNK - LAP) * FS;
    const at = Math.floor((now + 0.05 - t0) / span);
    if (this.next < at) this.next = Math.max(0, at);
    if (this.once && this.next * (CHUNK - LAP) >= this.frames) return;
    if (t0 + this.next * span > now + AHEAD) return;
    const n = this.next++;
    this.busy = true;
    const from = n * (CHUNK - LAP) - WARM;
    const cut = cutFrames(this.file, this.info.size, this.frames, from, CHUNK + WARM + 1, this.once);
    const p = new OfflineAudioContext(this.info.ch, 1, RATE)
      .decodeAudioData(cut.buffer)
      .then((buf) => this.lay(buf, t0 + n * span))
      .catch(() => undefined)
      .finally(() => (this.busy = false));
    this.wait(p);
  }

  private lay(buf: AudioBuffer, at: number): void {
    const now = this.ctx.currentTime;
    const dur = CHUNK * FS;
    if (at + dur < now + 0.05) return;
    const late = Math.max(0, now + 0.01 - at);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const g = this.ctx.createGain();
    const p = g.gain;
    const lap = LAP * FS;
    if (late > 0) {
      p.setValueAtTime(0, now);
      p.linearRampToValueAtTime(1, at + late + 0.02);
    } else {
      p.setValueAtTime(0, at);
      p.linearRampToValueAtTime(1, at + lap);
    }
    p.setValueAtTime(1, at + dur - lap);
    p.linearRampToValueAtTime(0, at + dur);
    s.connect(g);
    g.connect(this.out);
    s.start(at + late, WARM * FS + late, dur - late);
    const bytes = buf.length * buf.numberOfChannels * 4;
    this.bytes += bytes;
    this.live.add(s);
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      this.bytes -= bytes;
      this.live.delete(s);
    };
  }

  end(): void {
    for (const s of this.live) {
      try {
        s.stop();
      } catch {
        /* it has */
      }
    }
    this.out.disconnect();
  }
}

interface Playing {
  name: string;
  info: TrackInfo;
  t0: number;
  bus: GainNode;
  base: Strip;
  drums: Strip | null;
  dieAt: number;
}

export class Score {
  private readonly files = new Map<string, { base: Uint8Array; drums: Uint8Array | null; used: number }>();
  private readonly coming = new Map<string, Promise<void>>();
  private readonly retry = new Map<string, number>();
  private readonly pending = new Set<Promise<void>>();
  private on: Playing | null = null;
  private readonly leaving: Playing[] = [];
  /** How far into its loop each was when it was left. */
  private readonly left = new Map<string, number>();
  private state: MusicState = 'silence';
  private push = 0;
  private bore = 0;
  private readonly veil: BiquadFilterNode;
  private readonly out: GainNode;
  fetched = 0;

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode, private readonly made: (s: MadeState) => void, private readonly get: Fetch = web, private readonly base = `${import.meta.env?.BASE_URL ?? '/'}audio/`) {
    // a storm closes over it
    this.veil = ctx.createBiquadFilter();
    this.veil.type = 'lowpass';
    this.veil.frequency.value = 18000;
    this.veil.Q.value = 0.5;
    this.out = ctx.createGain();
    // (the files are levelled to -20 LUFS; the desk's music fader takes it from there)
    this.out.gain.value = 1.5;
    this.veil.connect(this.out);
    this.out.connect(out);
  }

  /** The key note of what is playing, semitones from D (the code-made calls are pitched to it). */
  get key(): number {
    return this.on ? this.on.info.key : 0;
  }
  get bytes(): number {
    let n = 0;
    for (const p of [this.on, ...this.leaving]) if (p) n += p.base.bytes + (p.drums?.bytes ?? 0);
    return n;
  }
  /** Bytes of small files kept. */
  get kept(): number {
    let n = 0;
    for (const f of this.files.values()) n += f.base.byteLength + (f.drums?.byteLength ?? 0);
    return n;
  }
  get playing(): string | null {
    return this.on?.name ?? null;
  }

  /** `push`: 0 at rest, 1 in the thick of it. */
  set(state: MusicState, push: number, now: number): void {
    const was = this.state;
    this.state = state;
    this.push = clamp(push, 0, 1);
    const cue = CUES[state];
    const ready = !!cue.track && this.files.has(cue.track);
    if (cue.track && !ready) void this.want(cue.track);
    if (!ready) {
      if (state !== was || this.on) this.made(cue.made);
      this.leave(now, cue.in);
      return;
    }
    this.play(cue, now, state !== was);
  }

  /** Fetch a track ahead of need. */
  want(track: string): Promise<void> {
    const now = this.ctx.currentTime;
    const info = TRACKS[track];
    if (!info || this.files.has(track) || (this.retry.get(track) ?? 0) > now) return Promise.resolve();
    let p = this.coming.get(track);
    if (!p) {
      p = Promise.all([this.get(this.base + info.base.file), info.drums ? this.get(this.base + info.drums.file) : null])
        .then(([b, d]) => {
          this.fetched += b.byteLength + (d?.byteLength ?? 0);
          this.files.set(track, { base: new Uint8Array(b), drums: d ? new Uint8Array(d) : null, used: this.ctx.currentTime });
          // the four last played are kept
          const old = [...this.files].sort((x, y) => x[1].used - y[1].used).filter(([k]) => k !== this.on?.name && k !== track);
          while (this.files.size > 4 && old.length) this.files.delete(old.shift()![0]);
        })
        .catch(() => void this.retry.set(track, this.ctx.currentTime + 45))
        .finally(() => this.coming.delete(track));
      this.coming.set(track, p);
    }
    return p;
  }

  private play(cue: Cue, now: number, changed: boolean): void {
    const name = cue.track!;
    const f = this.files.get(name)!;
    f.used = now;
    if (this.on?.name !== name) {
      const was = this.on;
      const info = TRACKS[name]!;
      const { at, t0 } = handOver(now, was && { t0: was.t0, beat: was.info.beat, bpm: was.info.bpm }, info, this.left.get(name), !!cue.top);
      // (what was playing goes on until then: no hole before a fight)
      this.leave(now, cue.in, at);
      this.made('silence');
      const bus = this.ctx.createGain();
      bus.gain.setValueAtTime(0, now);
      bus.connect(this.veil);
      const wait = (p: Promise<void>) => {
        this.pending.add(p);
        void p.finally(() => this.pending.delete(p));
      };
      this.on = {
        name, info, bus, t0, dieAt: 0,
        base: new Strip(this.ctx, f.base, info.base, info.frames, !!info.once, bus, wait),
        drums: f.drums && info.drums ? new Strip(this.ctx, f.drums, info.drums, info.frames, !!info.once, bus, wait) : null,
      };
      changed = true;
    }
    this.levels(cue, now, changed ? cue.in : 0.8);
  }

  private levels(cue: Cue, now: number, secs: number): void {
    const o = this.on!;
    // a layer comes in on the beat
    const beat = 60 / o.info.bpm;
    const at = Math.max(now, o.t0);
    const on = o.t0 + o.info.beat + Math.ceil((at - o.t0 - o.info.beat) / beat) * beat;
    const drums = cue.drums[0] + (cue.drums[1] - cue.drums[0]) * this.push;
    o.bus.gain.setTargetAtTime(cue.gain, now, secs / 3);
    // in a tunnel only the drums are left
    o.base.out.gain.setTargetAtTime(1 - 0.94 * this.bore, now, 0.15);
    o.drums?.out.gain.setTargetAtTime(Math.max(drums, this.bore), drums > 0 ? on : now, drums > 0 ? 0.04 : 0.7);
  }

  private leave(now: number, secs: number, at = now): void {
    const o = this.on;
    if (!o) return;
    this.on = null;
    const loop = o.info.frames * FS;
    this.left.set(o.name, (((now - o.t0) % loop) + loop) % loop);
    const s = Math.max(0.5, Math.min(3.5, secs));
    o.bus.gain.cancelScheduledValues(now);
    o.bus.gain.setTargetAtTime(0, at, s / 3);
    o.dieAt = at + s * 1.7;
    this.leaving.push(o);
  }

  /** `storm` closes a filter over it; `bore` (a tunnel) takes everything but the drums. */
  weather(storm: number, bore: number, now: number): void {
    this.veil.frequency.setTargetAtTime(18000 * Math.pow(0.075, clamp(storm, 0, 1)), now, 0.5);
    const b = bore > 0.5 ? 1 : 0;
    if (b === this.bore) return;
    this.bore = b;
    if (this.on) this.levels(CUES[this.state], now, 0.8);
  }

  update(now: number): void {
    // it has come while the code was playing for it
    const cue = CUES[this.state];
    if (cue.track && this.on?.name !== cue.track && this.files.has(cue.track)) this.play(cue, now, true);
    else if (cue.track && !this.files.has(cue.track)) void this.want(cue.track);
    for (const p of [this.on, ...this.leaving]) {
      p?.base.pump(now, p.t0);
      p?.drums?.pump(now, p.t0);
    }
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const p = this.leaving[i]!;
      if (now < p.dieAt) continue;
      p.base.end();
      p.drums?.end();
      p.bus.disconnect();
      this.leaving.splice(i, 1);
    }
  }

  async settled(): Promise<void> {
    while (this.coming.size || this.pending.size) await Promise.all([...this.coming.values(), ...this.pending]);
  }
}

export const TRACK_NAMES: readonly string[] = Object.keys(TRACKS);
