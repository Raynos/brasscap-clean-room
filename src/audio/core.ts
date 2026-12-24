// Shared synthesis primitives: cached noise buffers, waveshaper curves,
// Karplus-Strong pluck buffers, impulse responses, and the `Fx` node-group
// builder that every sound recipe uses.
import type { Bank } from './bank';

export type NoiseKind = 'white' | 'pink' | 'brown';
export type PluckKind = 'nylon' | 'steel' | 'electric' | 'banjo';

const PLUCK: Record<PluckKind, { bright: number; t60: number; dur: number }> = {
  nylon: { bright: 0.32, t60: 2.4, dur: 2.2 },
  steel: { bright: 0.72, t60: 3.2, dur: 2.6 },
  electric: { bright: 0.55, t60: 4.5, dur: 2.8 },
  banjo: { bright: 0.95, t60: 0.9, dur: 1.0 },
};

/** Pluck buffers are rendered at a reduced rate: half the memory, highs above 12 kHz are not needed. */
const KS_RATE = 24000;
const KS_CACHE = 44;

/** Errors swallowed by the engine (so a bad recipe never throws into the game). Tests assert this stays empty. */
export const audioErrors: unknown[] = [];
export function report(e: unknown): void {
  if (audioErrors.length < 50) audioErrors.push(e);
}

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** By context, the noises and rooms worked out for it: 15 ms of sums, so index.ts has them done while the game loads. */
const casts = new WeakMap<BaseAudioContext, Core>();

const drains = new WeakMap<BaseAudioContext, GainNode>();
/** Heard by nobody, and always at work. */
function drainOf(ctx: BaseAudioContext): GainNode {
  let d = drains.get(ctx);
  if (!d) {
    drains.set(ctx, (d = ctx.createGain()));
    d.gain.value = 0;
    d.connect(ctx.destination);
  }
  return d;
}

/**
 * Stop a source that still sounds, and unplug it. It runs to its end into a drain that nobody hears: pulled out in the
 * same breath as it is stopped, the browser never works it again, never learns that it ended, and keeps it (and what
 * it plays) for good.
 */
export function cutOff(s: AudioScheduledSourceNode, then?: () => void): void {
  try {
    s.disconnect();
    s.connect(drainOf(s.context));
    s.onended = () => {
      s.disconnect();
      then?.();
    };
    s.stop();
  } catch {
    /* it has ended */
    s.onended = null;
    s.disconnect();
    then?.();
  }
}

export class Core {
  readonly sr: number;
  private rooms = 0;
  readonly noise: Record<NoiseKind, AudioBuffer>;
  /** What a cavern gives back, and a music hall. */
  readonly cave: AudioBuffer;
  readonly hall: AudioBuffer;
  private curves = new Map<number, Float32Array<ArrayBuffer>>();
  private ks = new Map<string, { buf: AudioBuffer; rate: number }>();
  private waves = new Map<string, PeriodicWave>();
  /** Recorded clips, if there are any (bank.ts). */
  bank: Bank | null = null;

  constructor(readonly ctx: BaseAudioContext) {
    this.sr = ctx.sampleRate;
    const cast = casts.get(ctx);
    this.noise = cast?.noise ?? {
      white: this.makeNoise('white', 3),
      pink: this.makeNoise('pink', 3),
      brown: this.makeNoise('brown', 3),
    };
    this.cave = cast?.cave ?? this.ir(1.4, 2.6, { early: 10, dark: 0.55, pre: 0.008 });
    this.hall = cast?.hall ?? this.ir(2.8, 3, { early: 6, dark: 0.45, pre: 0.02 });
    if (cast) this.rooms = cast.rooms;
    casts.set(ctx, this);
    drainOf(ctx);
  }

  /** Decoded bytes the code-made sounds keep: noise, strings, rooms. */
  get bytes(): number {
    let n = this.rooms;
    for (const b of Object.values(this.noise)) n += b.length * 4;
    for (const k of this.ks.values()) n += k.buf.length * 4;
    return n;
  }

  private makeNoise(kind: NoiseKind, seconds: number): AudioBuffer {
    const n = Math.floor(this.sr * seconds);
    const buf = this.ctx.createBuffer(1, n, this.sr);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w;
      else if (kind === 'pink') {
        // Paul Kellet's refined pink filter.
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last;
      }
    }
    // Normalise peak, and crossfade the seam so looping is click-free.
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
    const k = peak > 0 ? 0.95 / peak : 1;
    const fade = Math.floor(this.sr * 0.05);
    for (let i = 0; i < n; i++) d[i] *= k;
    for (let i = 0; i < fade; i++) {
      const a = i / fade;
      d[n - fade + i] = d[n - fade + i] * (1 - a) + d[i] * a;
    }
    return buf;
  }

  /** tanh soft-clip curve, cached by drive. */
  curve(drive: number): Float32Array<ArrayBuffer> {
    const key = Math.round(drive * 10);
    let c = this.curves.get(key);
    if (!c) {
      const n = 1024;
      c = new Float32Array(n);
      const k = Math.max(0.1, key / 10);
      const norm = Math.tanh(k);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        c[i] = Math.tanh(k * x) / norm;
      }
      this.curves.set(key, c);
    }
    return c;
  }

  /** Karplus-Strong string, pre-rendered once per (pitch, kind) and cached. */
  pluck(freq: number, kind: PluckKind): { buf: AudioBuffer; rate: number } {
    const f = clamp(freq, 30, 3000);
    const key = kind + ':' + Math.round(f * 4);
    const hit = this.ks.get(key);
    if (hit) {
      this.ks.delete(key);
      this.ks.set(key, hit);
      return hit;
    }
    const pre = PLUCK[kind];
    const sr = KS_RATE;
    const N = Math.max(2, Math.floor(sr / f - 0.5));
    const actual = sr / (N + 0.5);
    const rate = f / actual;
    const len = Math.floor(sr * pre.dur);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const ring = new Float32Array(N);
    // Excitation: lowpassed noise burst (brightness), DC removed.
    let y = 0, mean = 0;
    for (let i = 0; i < N; i++) {
      y += pre.bright * (Math.random() * 2 - 1 - y);
      ring[i] = y;
      mean += y;
    }
    mean /= N;
    let peak = 0;
    for (let i = 0; i < N; i++) {
      ring[i] -= mean;
      peak = Math.max(peak, Math.abs(ring[i]));
    }
    if (peak > 0) for (let i = 0; i < N; i++) ring[i] /= peak;
    const loss = Math.pow(0.001, 1 / (pre.t60 * f));
    let idx = 0;
    for (let n = 0; n < len; n++) {
      const cur = ring[idx];
      const nxt = ring[idx + 1 === N ? 0 : idx + 1];
      out[n] = cur;
      ring[idx] = loss * 0.5 * (cur + nxt);
      idx = idx + 1 === N ? 0 : idx + 1;
    }
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) out[len - fade + i] *= 1 - i / fade;
    const res = { buf, rate };
    this.ks.set(key, res);
    if (this.ks.size > KS_CACHE) {
      const first = this.ks.keys().next().value;
      if (first !== undefined) this.ks.delete(first);
    }
    return res;
  }

  /** Cached periodic waves for instrument timbres. */
  wave(name: 'piano' | 'reed' | 'organ'): PeriodicWave {
    let w = this.waves.get(name);
    if (!w) {
      const n = 24;
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      for (let h = 1; h < n; h++) {
        if (name === 'piano') im[h] = Math.pow(h, -1.25) * (h % 7 === 0 ? 0.3 : 1);
        else if (name === 'reed') im[h] = (h % 2 ? 1 : 0.35) / h;
        else im[h] = h === 1 || h === 2 || h === 4 || h === 8 ? 1 / Math.sqrt(h) : 0;
      }
      w = this.ctx.createPeriodicWave(re, im);
      this.waves.set(name, w);
    }
    return w;
  }

  /**
   * Stereo impulse response: decaying noise that darkens over time, with
   * optional sparse early reflections.
   */
  ir(seconds: number, decay: number, opts: { early?: number; dark?: number; pre?: number } = {}): AudioBuffer {
    const sr = this.sr;
    const n = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(2, n, sr);
    this.rooms += n * 8;
    const pre = Math.floor(sr * (opts.pre ?? 0.01));
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < n; i++) {
        const t = (i - pre) / sr;
        const env = Math.pow(1 - (i - pre) / (n - pre), decay);
        // Coefficient falls over time: later reflections lose highs.
        const k = clamp(0.9 - (opts.dark ?? 0.5) * (t / seconds) * 1.6, 0.05, 0.95);
        lp += k * (Math.random() * 2 - 1 - lp);
        d[i] = lp * env;
      }
      const early = opts.early ?? 0;
      for (let e = 0; e < early; e++) {
        const at = pre + Math.floor(sr * (0.008 + Math.random() * 0.09));
        if (at < n) d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.6 - e * 0.04);
      }
    }
    return buf;
  }
}

export interface NzOpts {
  t?: number;
  k?: NoiseKind;
  ft?: BiquadFilterType;
  f?: number;
  /** Sweep the filter to this frequency over `fd` (default: whole sound). */
  f1?: number;
  fd?: number;
  q?: number;
  ft2?: BiquadFilterType;
  f2?: number;
  q2?: number;
  a?: number;
  h?: number;
  d: number;
  amp: number;
  rate?: number;
  to?: AudioNode;
}

export interface ToneOpts {
  t?: number;
  type?: OscillatorType | PeriodicWave;
  f: number;
  f1?: number;
  /** Duration of the pitch sweep (default: whole sound). */
  sw?: number;
  a?: number;
  h?: number;
  d: number;
  amp: number;
  detune?: number;
  lp?: number;
  drive?: number;
  to?: AudioNode;
}

export interface SmpOpts {
  t?: number;
  amp?: number;
  rate?: number;
  /** Start this far into the clip, and play this much of it. */
  from?: number;
  d?: number;
  /** Seconds to die away in at the end. */
  out?: number;
  /** A given take, and not the next one. */
  take?: number;
  ft?: BiquadFilterType;
  f?: number;
  q?: number;
  to?: AudioNode;
}

export interface MetalOpts {
  t?: number;
  f: number;
  r?: readonly number[];
  amps?: readonly number[];
  amp: number;
  d: number;
  click?: number;
  to?: AudioNode;
}

const PLATE = [1, 2.76, 5.4, 8.93] as const;

/**
 * A short-lived group of nodes scheduled from time `t`. All times passed to
 * methods are relative to `t`. Composite helpers (nz/tone/metal) apply the
 * group's pitch multiplier `p` to every frequency; raw helpers do not.
 */
export class Fx {
  readonly nodes: AudioNode[] = [];
  private srcs: AudioScheduledSourceNode[] = [];
  /** When each of them is over; never, for one that goes round. */
  private ends: number[] = [];
  readonly ctx: BaseAudioContext;
  out: AudioNode;
  end: number;

  constructor(readonly core: Core, out: AudioNode | null, readonly t: number, public p = 1, public v = Math.random()) {
    this.ctx = core.ctx;
    this.end = t;
    this.out = out ?? this.gain(1);
  }

  /**
   * How far each layer of a sound may stray from its recipe, 0..1: no two blows land alike, so no two plays have the
   * same balance of thump, crack and grit, or quite the same timing. 0 for whatever has a tune.
   */
  loose = 0;
  private stray(v: number, by: number): number {
    return this.loose ? v * Math.pow(2, (Math.random() * 2 - 1) * by * this.loose) : v;
  }

  r(a = 0, b = 1): number {
    return a + Math.random() * (b - a);
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  at(rel: number): number {
    return this.t + rel;
  }
  ext(rel: number): void {
    const a = this.t + rel;
    if (a > this.end) this.end = a;
  }

  gain(v = 1): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = v;
    this.nodes.push(g);
    return g;
  }
  filter(type: BiquadFilterType, f: number, q = 0.707, gainDb = 0): BiquadFilterNode {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = clamp(f, 10, 20000);
    b.Q.value = q;
    if (gainDb) b.gain.value = gainDb;
    this.nodes.push(b);
    return b;
  }
  pan(p: number): StereoPannerNode {
    const s = this.ctx.createStereoPanner();
    s.pan.value = clamp(p, -1, 1);
    this.nodes.push(s);
    return s;
  }
  shaper(drive: number): WaveShaperNode {
    const w = this.ctx.createWaveShaper();
    w.curve = this.core.curve(drive);
    this.nodes.push(w);
    return w;
  }
  delay(sec: number): DelayNode {
    const d = this.ctx.createDelay(Math.max(1, sec + 0.1));
    d.delayTime.value = sec;
    this.nodes.push(d);
    return d;
  }

  /** Raw oscillator; `t1` undefined means it runs until dispose(). */
  osc(type: OscillatorType | PeriodicWave, f: number, t0: number, t1?: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    if (typeof type === 'string') o.type = type as OscillatorType;
    else o.setPeriodicWave(type);
    o.frequency.value = clamp(f, 0.01, 20000);
    if (detune) o.detune.value = detune;
    o.start(this.at(t0));
    if (t1 !== undefined) {
      const e = Math.max(t1, t0 + 0.005);
      o.stop(this.at(e));
      this.ext(e);
    }
    this.nodes.push(o);
    this.srcs.push(o);
    this.ends.push(t1 === undefined ? Infinity : this.at(Math.max(t1, t0 + 0.005)));
    return o;
  }
  buf(b: AudioBuffer, t0: number, rate = 1, t1?: number, loop = false, offset = 0): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    s.loop = loop;
    s.playbackRate.value = rate;
    s.start(this.at(t0), offset);
    if (t1 !== undefined) {
      const e = Math.max(t1, t0 + 0.005);
      s.stop(this.at(e));
      this.ext(e);
    } else if (!loop) this.ext(t0 + b.duration / Math.max(0.01, rate));
    this.nodes.push(s);
    this.srcs.push(s);
    this.ends.push(t1 !== undefined ? this.at(Math.max(t1, t0 + 0.005)) : loop ? Infinity : this.at(t0 + b.duration / Math.max(0.01, rate)));
    return s;
  }
  noise(k: NoiseKind, t0: number, t1?: number, rate = 1): AudioBufferSourceNode {
    const b = this.core.noise[k];
    return this.buf(b, t0, rate, t1, true, Math.random() * (b.duration - 0.1));
  }

  /** Gain envelope: linear attack, hold, exponential decay to silence. */
  env(t0: number, a: number, peak: number, d: number, h = 0): GainNode {
    const g = this.gain(0);
    const p = g.gain;
    const pk = Math.max(peak, 0.00011);
    p.setValueAtTime(0, this.at(t0));
    p.linearRampToValueAtTime(pk, this.at(t0 + Math.max(a, 0.0005)));
    if (h > 0) p.setValueAtTime(pk, this.at(t0 + a + h));
    p.exponentialRampToValueAtTime(0.0001, this.at(t0 + a + h + Math.max(d, 0.002)));
    p.setValueAtTime(0, this.at(t0 + a + h + d + 0.001));
    this.ext(t0 + a + h + d + 0.01);
    return g;
  }
  /** Pad envelope: linear attack, hold, smooth exponential release. */
  ahr(t0: number, a: number, peak: number, h: number, r: number): GainNode {
    const g = this.gain(0);
    const p = g.gain;
    p.setValueAtTime(0, this.at(t0));
    p.linearRampToValueAtTime(peak, this.at(t0 + Math.max(a, 0.001)));
    p.setValueAtTime(peak, this.at(t0 + a + Math.max(h, 0)));
    p.setTargetAtTime(0, this.at(t0 + a + Math.max(h, 0)), Math.max(r, 0.01) / 4);
    this.ext(t0 + a + Math.max(h, 0) + r + 0.05);
    return g;
  }
  ramp(param: AudioParam, t0: number, v0: number, t1: number, v1: number, exp = true): void {
    param.setValueAtTime(v0, this.at(t0));
    if (exp && v0 > 0 && v1 > 0) param.exponentialRampToValueAtTime(v1, this.at(Math.max(t1, t0 + 0.001)));
    else param.linearRampToValueAtTime(v1, this.at(Math.max(t1, t0 + 0.001)));
  }
  con(...ns: AudioNode[]): AudioNode {
    for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]);
    return ns[ns.length - 1];
  }
  /** LFO output (osc -> gain(depth)) to connect into an AudioParam. */
  lfo(rate: number, depth: number, t0: number, t1?: number, type: OscillatorType = 'sine'): GainNode {
    const o = this.osc(type, rate, t0, t1);
    const g = this.gain(depth);
    o.connect(g);
    return g;
  }

  // ---- composites (pitch-scaled)

  nz(o: NzOpts): GainNode {
    if (this.loose) {
      const k = this.stray(1, 0.75);
      o = { ...o, f: o.f && o.f * k, f1: o.f1 && o.f1 * k, d: this.stray(o.d, 0.8), amp: this.stray(o.amp, 1.1), t: (o.t ?? 0) + Math.random() * 0.009 * this.loose };
    }
    const t = o.t ?? 0;
    const a = o.a ?? 0.002;
    const h = o.h ?? 0;
    const src = this.noise(o.k ?? 'white', t, t + a + h + o.d + 0.02, o.rate ?? 1);
    const g = this.env(t, a, o.amp, o.d, h);
    let head: AudioNode = src;
    if (o.ft) {
      const f0 = (o.f ?? 1000) * this.p;
      const fl = this.filter(o.ft, f0, o.q ?? 0.707);
      if (o.f1 !== undefined) this.ramp(fl.frequency, t, f0, t + (o.fd ?? a + h + o.d), clamp(o.f1 * this.p, 10, 20000));
      head.connect(fl);
      head = fl;
    }
    if (o.ft2) {
      const fl = this.filter(o.ft2, (o.f2 ?? 1000) * this.p, o.q2 ?? 0.707);
      head.connect(fl);
      head = fl;
    }
    head.connect(g);
    g.connect(o.to ?? this.out);
    return g;
  }

  tone(o: ToneOpts): OscillatorNode {
    if (this.loose) {
      const k = this.stray(1, 0.35);
      o = { ...o, f: o.f * k, f1: o.f1 && o.f1 * this.stray(k, 0.2), d: this.stray(o.d, 0.6), amp: this.stray(o.amp, 0.8) };
    }
    const t = o.t ?? 0;
    const a = o.a ?? 0.002;
    const h = o.h ?? 0;
    const f0 = o.f * this.p;
    const osc = this.osc(o.type ?? 'sine', f0, t, t + a + h + o.d + 0.02, o.detune ?? 0);
    if (o.f1 !== undefined) this.ramp(osc.frequency, t, f0, t + (o.sw ?? a + h + o.d), o.f1 * this.p);
    const g = this.env(t, a, o.amp, o.d, h);
    let head: AudioNode = osc;
    if (o.drive) {
      const s = this.shaper(o.drive);
      head.connect(s);
      head = s;
    }
    if (o.lp) {
      const l = this.filter('lowpass', o.lp * this.p);
      head.connect(l);
      head = l;
    }
    head.connect(g);
    g.connect(o.to ?? this.out);
    return osc;
  }

  /** The next take of a recorded clip. False, and nothing is played, when it is not here (yet). */
  smp(clip: string, o: SmpOpts = {}): boolean {
    const c = this.core.bank?.take(clip, o.take);
    if (!c) return false;
    const t = o.t ?? 0;
    const from = Math.min(o.from ?? 0, c.len * 0.9);
    const rate = Math.max(0.1, (o.rate ?? 1) * this.p);
    const len = Math.min(o.d ?? c.len, c.len - from);
    const real = len / rate;
    const s = this.ctx.createBufferSource();
    s.buffer = c.buf;
    s.playbackRate.value = rate;
    s.start(this.at(t), c.at + from, len);
    this.nodes.push(s);
    this.srcs.push(s);
    this.ends.push(this.at(t + real));
    const g = this.gain(0);
    const p = g.gain;
    const amp = o.amp ?? 1;
    // (the edge of a clip is cut at nothing, or eased: never a click)
    const into = o.from ? 0.006 : 0.0015;
    const out = Math.min(o.out ?? 0.03, real * 0.5);
    p.setValueAtTime(0, this.at(t));
    p.linearRampToValueAtTime(amp, this.at(t + into));
    p.setValueAtTime(amp, this.at(t + Math.max(into, real - out)));
    p.linearRampToValueAtTime(0, this.at(t + real));
    let head: AudioNode = s;
    if (o.ft) {
      const fl = this.filter(o.ft, o.f ?? 1000, o.q ?? 0.707);
      head.connect(fl);
      head = fl;
    }
    head.connect(g);
    g.connect(o.to ?? this.out);
    this.ext(t + real + 0.02);
    return true;
  }

  /** A recorded bed, going round and round, wide: one stretch of it in each ear. False when it is not here. */
  wide(clip: string, amp: number, to?: AudioNode, rate = 1): boolean {
    const c = this.core.bank?.take(clip);
    if (!c) return false;
    const fade = this.gain(0);
    fade.gain.setValueAtTime(0, this.at(0));
    fade.gain.linearRampToValueAtTime(amp, this.at(1.2));
    fade.connect(to ?? this.out);
    const from = Math.random() * c.len;
    for (const [side, r, off] of [[-0.75, rate, 0], [0.75, rate * 0.985, 0.43]] as const) {
      const s = this.ctx.createBufferSource();
      s.buffer = c.buf;
      s.loop = true;
      s.loopStart = c.at;
      s.loopEnd = c.at + c.len;
      s.playbackRate.value = r;
      s.start(this.at(0), c.at + ((from + off * c.len) % c.len));
      this.nodes.push(s);
      this.srcs.push(s);
      this.ends.push(Infinity);
      const p = this.pan(side);
      s.connect(p);
      p.connect(fade);
    }
    return true;
  }

  metal(o: MetalOpts): void {
    const r = o.r ?? PLATE;
    const t = o.t ?? 0;
    for (let i = 0; i < r.length; i++) {
      const amp = o.amp * (o.amps ? o.amps[i] ?? 0.2 : 1 / (1 + i * 0.8));
      this.tone({ t, f: o.f * r[i] * this.r(0.997, 1.003), amp, a: 0.0008, d: o.d / (1 + i * 0.45), to: o.to });
    }
    if (o.click) this.nz({ t, ft: 'highpass', f: 3000, amp: o.click, a: 0.0004, d: 0.025, to: o.to });
  }

  /** Stop sources and disconnect every node this group created. */
  dispose(): void {
    const now = this.ctx.currentTime;
    const sounding = this.srcs.filter((_, i) => this.ends[i]! > now);
    for (const n of this.nodes) {
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
    for (const s of sounding) cutOff(s);
    this.srcs.length = 0;
    this.ends.length = 0;
    this.nodes.length = 0;
  }
}
