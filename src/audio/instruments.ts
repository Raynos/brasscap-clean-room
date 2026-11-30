// Synth instruments shared by the music sequencer and the musical UI
// stingers. Every function takes an Fx group and a time relative to it, and
// multiplies frequencies by the group's pitch `S.p`.
import { Fx, mtof, type PluckKind } from './core';

export { mtof };

const FORMANTS = {
  ah: [[800, 7, 1], [1150, 8, 0.55], [2900, 11, 0.22]],
  oo: [[350, 6, 1], [800, 7, 0.35], [2500, 10, 0.08]],
  eh: [[530, 7, 1], [1850, 9, 0.45], [2500, 10, 0.2]],
} as const;
export type Vowel = keyof typeof FORMANTS;

/** Karplus-Strong guitar/banjo pluck. */
export function pluck(S: Fx, t: number, f: number, amp: number, kind: PluckKind = 'nylon', to?: AudioNode): GainNode {
  const { buf, rate } = S.core.pluck(f * S.p, kind);
  const src = S.buf(buf, t, rate);
  let head: AudioNode = src;
  if (kind === 'nylon') head = S.con(src, S.filter('peaking', 210, 1.2, 5), S.filter('lowpass', 3400));
  else if (kind === 'steel') head = S.con(src, S.filter('lowpass', 7500));
  else if (kind === 'electric') head = S.con(src, S.filter('peaking', 2400, 1, 6), S.shaper(1.8), S.filter('lowpass', 5200));
  const g = S.gain(amp);
  head.connect(g);
  g.connect(to ?? S.out);
  return g;
}

/** Guitar strum: notes staggered from low to high (or high to low). */
export function strum(S: Fx, t: number, midis: readonly number[], amp: number, kind: PluckKind = 'steel', spread = 0.02, down = true, to?: AudioNode): void {
  const ns = down ? midis : [...midis].reverse();
  ns.forEach((m, i) => pluck(S, t + i * spread * S.r(0.7, 1.3), mtof(m), amp * (1 - i * 0.06), kind, to));
}

/** Amplitude tremolo node (electric guitar / organ). */
export function tremolo(S: Fx, t: number, d: number, rate: number, depth: number, to?: AudioNode): GainNode {
  const g = S.gain(1 - depth / 2);
  S.lfo(rate, depth / 2, t, t + d).connect(g.gain);
  g.connect(to ?? S.out);
  return g;
}

/** Lonesome whistle / ocarina lead: sine + delayed vibrato + breath noise. */
export function whistle(S: Fx, t: number, f: number, d: number, amp: number, from?: number, to?: AudioNode, ocarina = false): void {
  const out = to ?? S.out;
  const fp = f * S.p;
  const end = t + d + 0.25;
  const o = S.osc('sine', (from ?? f) * S.p, t, end);
  if (from !== undefined) S.ramp(o.frequency, t, from * S.p, t + Math.min(0.09, d * 0.3), fp);
  const vib = S.lfo(S.r(5, 5.6), 0, t, end);
  vib.gain.setValueAtTime(0, S.at(t));
  vib.gain.linearRampToValueAtTime(fp * 0.013, S.at(t + Math.min(0.4, d * 0.7)));
  vib.connect(o.frequency);
  const env = S.ahr(t, 0.05, amp, Math.max(0, d - 0.05), 0.22);
  o.connect(env);
  if (ocarina) {
    const o2 = S.osc('triangle', fp * 2, t, end);
    vib.connect(o2.frequency);
    const g2 = S.gain(0.08);
    S.con(o2, g2, env);
  }
  env.connect(out);
  S.nz({ t, k: 'white', ft: 'bandpass', f, q: 6, a: 0.04, h: Math.max(0, d - 0.1), d: 0.2, amp: amp * 0.35, to: out });
}

/** Choir pad: detuned saws through a vowel formant bank. */
export function choir(S: Fx, t: number, midis: readonly number[], d: number, amp: number, vowel: Vowel = 'ah', att = 1.2, rel = 1.5, to?: AudioNode): void {
  const end = t + att + d + rel;
  const sum = S.gain(0.5 / Math.sqrt(midis.length));
  const vib = S.lfo(4.6, 9, t, end);
  for (const m of midis) {
    for (const det of [-9, 8]) {
      const o = S.osc('sawtooth', mtof(m) * S.p, t, end, det + S.r(-3, 3));
      vib.connect(o.detune);
      o.connect(sum);
    }
  }
  const env = S.ahr(t, att, amp, d, rel);
  for (const [f, q, g] of FORMANTS[vowel]) S.con(sum, S.filter('bandpass', f, q), S.gain(g * 3), env);
  env.connect(to ?? S.out);
}

/** Saloon upright: two detuned partial-rich oscillators, hammer click. */
export function piano(S: Fx, t: number, f: number, d: number, amp: number, to?: AudioNode): void {
  const fp = f * S.p;
  const natural = Math.min(3, Math.max(0.35, 500 / fp));
  const dec = Math.min(natural, d + 0.18);
  const lp = S.filter('lowpass', Math.min(9000, fp * 10));
  S.ramp(lp.frequency, t, Math.min(9000, fp * 10), t + 0.5, Math.max(400, fp * 2.5));
  const w = S.core.wave('piano');
  for (const det of [-9, 10]) S.osc(w, fp, t, t + dec + 0.05, det + S.r(-2, 2)).connect(lp);
  const env = S.env(t, 0.002, amp * 0.5, dec);
  S.con(lp, env, to ?? S.out);
  S.nz({ t, ft: 'bandpass', f: 2600, q: 1.2, amp: amp * 0.12, a: 0.0005, d: 0.025, to });
}

/** Brass section voice: filter-swept detuned saws. */
export function brass(S: Fx, t: number, f: number, d: number, amp: number, to?: AudioNode): void {
  const fp = f * S.p;
  const end = t + d + 0.3;
  const lp = S.filter('lowpass', 300, 1.5);
  const p = lp.frequency;
  p.setValueAtTime(300, S.at(t));
  p.linearRampToValueAtTime(Math.min(7000, fp * 7), S.at(t + 0.05));
  p.setTargetAtTime(Math.min(5000, fp * 3.5), S.at(t + 0.05), 0.15);
  const vib = S.lfo(5.2, 0, t, end);
  vib.gain.setValueAtTime(0, S.at(t + 0.2));
  vib.gain.linearRampToValueAtTime(10, S.at(t + 0.6));
  for (const det of [-7, 6]) {
    const o = S.osc('sawtooth', fp, t, end, det);
    vib.connect(o.detune);
    o.connect(lp);
  }
  const env = S.ahr(t, 0.03, amp * 0.5, Math.max(0, d - 0.03), 0.18);
  S.con(lp, env, to ?? S.out);
}

/** Staccato low strings for the gallop. */
export function lowString(S: Fx, t: number, f: number, amp: number, d = 0.16, to?: AudioNode): void {
  const fp = f * S.p;
  const lp = S.filter('lowpass', 1100, 1);
  S.osc('sawtooth', fp, t, t + d + 0.05, -5).connect(lp);
  S.osc('sawtooth', fp * 2, t, t + d + 0.05, 6).connect(lp);
  const env = S.env(t, 0.008, amp * 0.5, d);
  S.con(lp, env, to ?? S.out);
}

/** Long bowed string, swelling (duel). */
export function bowed(S: Fx, t: number, f: number, d: number, amp: number, att = 1.6, to?: AudioNode): void {
  const fp = f * S.p;
  const end = t + att + d + 2;
  const vib = S.lfo(5, 0, t, end);
  vib.gain.setValueAtTime(0, S.at(t));
  vib.gain.linearRampToValueAtTime(12, S.at(t + att + 0.5));
  const lp = S.filter('lowpass', Math.min(3000, fp * 5), 0.9);
  for (const det of [-6, 5, 0]) {
    const o = S.osc('sawtooth', fp, t, end, det);
    vib.connect(o.detune);
    o.connect(lp);
  }
  const env = S.ahr(t, att, amp * 0.35, d, 1.8);
  S.con(lp, S.filter('peaking', 1400, 1, 4), env, to ?? S.out);
}

export function tom(S: Fx, t: number, f: number, amp: number, to?: AudioNode): void {
  S.tone({ t, f: f * 1.7, f1: f, sw: 0.05, a: 0.001, d: 0.38, amp, to });
  S.tone({ t, type: 'triangle', f: f * 2.3, f1: f * 1.5, sw: 0.04, a: 0.001, d: 0.12, amp: amp * 0.3, to });
  S.nz({ t, ft: 'lowpass', f: 900, amp: amp * 0.35, a: 0.001, d: 0.06, to });
}

export function snare(S: Fx, t: number, amp: number, to?: AudioNode): void {
  S.nz({ t, ft: 'highpass', f: 1500, ft2: 'peaking', f2: 4000, amp, a: 0.001, d: 0.15, to });
  S.tone({ t, type: 'triangle', f: 210, f1: 170, a: 0.001, d: 0.07, amp: amp * 0.5, to });
}

export function timpani(S: Fx, t: number, f: number, amp: number, to?: AudioNode): void {
  S.tone({ t, f: f * 1.02, f1: f, sw: 0.25, a: 0.003, d: 2.0, amp, to });
  S.tone({ t, f: f * 1.5, a: 0.003, d: 0.9, amp: amp * 0.35, to });
  S.tone({ t, f: f * 1.99, a: 0.003, d: 0.5, amp: amp * 0.18, to });
  S.nz({ t, k: 'pink', ft: 'lowpass', f: 450, amp: amp * 0.6, a: 0.002, d: 0.14, to });
}

export function timpRoll(S: Fx, t: number, f: number, dur: number, a0: number, a1: number, to?: AudioNode): void {
  const n = Math.floor(dur / 0.055);
  for (let i = 0; i < n; i++) {
    const k = i / Math.max(1, n - 1);
    S.tone({ t: t + i * 0.055, f: f * S.r(0.995, 1.005), a: 0.002, d: 0.35, amp: a0 + (a1 - a0) * k, to });
  }
}

export function cymbalSwell(S: Fx, t: number, d: number, amp: number, to?: AudioNode): void {
  S.nz({ t, ft: 'highpass', f: 5500, ft2: 'peaking', f2: 9000, a: d, d: 0.5, amp, to });
}

export function cymbalCrash(S: Fx, t: number, amp: number, to?: AudioNode): void {
  S.nz({ t, ft: 'highpass', f: 4000, a: 0.002, d: 2.2, amp, to });
}

/** Tubular bell: near-harmonic partials, long ring. */
export function tubular(S: Fx, t: number, f: number, amp: number, d = 4, to?: AudioNode): void {
  S.metal({ t, f, r: [1, 2.0, 3.0, 4.16, 5.43, 6.8], amps: [1, 0.6, 0.45, 0.3, 0.2, 0.12], amp, d, to });
  S.nz({ t, ft: 'bandpass', f: f * 4, q: 2, amp: amp * 0.3, a: 0.0005, d: 0.03, to });
}

/** Church/mission bell: hum, prime, minor tierce, quint, nominal... */
export function churchBell(S: Fx, t: number, f: number, amp: number, d = 6, to?: AudioNode): void {
  S.metal({
    t, f,
    r: [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166],
    amps: [0.6, 1, 0.7, 0.35, 0.55, 0.25, 0.2, 0.15, 0.1],
    amp, d, to,
  });
  S.nz({ t, ft: 'bandpass', f: f * 3, q: 1.5, amp: amp * 0.5, a: 0.0005, d: 0.05, to });
}

/** Pocket-watch / music-box chime. */
export function musicBox(S: Fx, t: number, f: number, amp: number, to?: AudioNode): void {
  S.tone({ t, f, a: 0.001, d: 1.6, amp, to });
  S.tone({ t, f: f * 3.01, a: 0.001, d: 0.5, amp: amp * 0.25, to });
  S.tone({ t, f: f * 5.43, a: 0.001, d: 0.15, amp: amp * 0.12, to });
  S.nz({ t, ft: 'highpass', f: 6000, amp: amp * 0.15, a: 0.0003, d: 0.01, to });
}

export function anvil(S: Fx, t: number, amp: number, to?: AudioNode): void {
  S.metal({ t, f: S.r(1180, 1300), r: [1, 2.41, 3.86, 5.13, 6.9], amp, d: 1.1, click: amp * 0.7, to });
}

/** Heartbeat lub-dub. */
export function heart(S: Fx, t: number, amp: number, to?: AudioNode): void {
  S.tone({ t, f: 62, f1: 38, a: 0.006, d: 0.2, amp, drive: 1.5, to });
  S.nz({ t, k: 'brown', ft: 'lowpass', f: 140, a: 0.005, d: 0.12, amp: amp * 0.6, to });
  S.tone({ t: t + 0.17, f: 56, f1: 36, a: 0.006, d: 0.18, amp: amp * 0.65, drive: 1.5, to });
}

export function brushSwish(S: Fx, t: number, amp: number, to?: AudioNode): void {
  S.nz({ t, ft: 'bandpass', f: 4200, q: 0.6, a: 0.035, d: 0.16, amp, to });
}
export function brushTick(S: Fx, t: number, amp: number, to?: AudioNode): void {
  S.nz({ t, ft: 'highpass', f: 6500, a: 0.001, d: 0.03, amp, to });
}

/** Dark mine drone: root+fifth saws through a slowly breathing lowpass. */
export function drone(S: Fx, t: number, f: number, d: number, amp: number, to?: AudioNode): void {
  const fp = f * S.p;
  const end = t + 2.5 + d + 3.5;
  const lp = S.filter('lowpass', 240, 2);
  S.lfo(0.07, 110, t, end).connect(lp.frequency);
  S.osc('sawtooth', fp, t, end, -4).connect(lp);
  S.osc('sawtooth', fp, t, end, 5).connect(lp);
  S.osc('sawtooth', fp * 1.5, t, end, 2).connect(lp);
  S.osc('sine', fp * 0.5, t, end).connect(lp);
  const env = S.ahr(t, 2.5, amp * 0.5, d, 3.5);
  S.con(lp, env, to ?? S.out);
}

/** Bowed metal: inharmonic partials with beating, slow swell. */
export function bowedMetal(S: Fx, t: number, f: number, d: number, amp: number, to?: AudioNode): void {
  const fp = f * S.p;
  const end = t + 1.4 + d + 3;
  const env = S.ahr(t, 1.4, amp, d, 3);
  const r = [1, 2.32, 4.25, 6.63];
  r.forEach((k, i) => {
    const g = S.gain(1 / (1 + i));
    S.osc('sine', fp * k, t, end).connect(g);
    S.osc('sine', fp * k + 0.4 + i * 0.3, t, end).connect(g);
    g.connect(env);
  });
  S.nz({ t, ft: 'bandpass', f: f * 2.32, q: 25, a: 1.2, h: d, d: 2, amp: amp * 2, to: env });
  env.connect(to ?? S.out);
}

/** Expand a chord (root midi + intervals) into a voicing inside [lo, hi]. */
export function voicing(root: number, iv: readonly number[], lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let o = -36; o <= 36; o += 12) for (const i of iv) {
    const m = root + i + o;
    if (m >= lo && m <= hi) out.push(m);
  }
  return out.sort((a, b) => a - b);
}
