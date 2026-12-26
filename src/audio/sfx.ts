// One-shot sound recipes. Each recipe writes into `S.out`; frequencies given
// to the composite helpers are scaled by the per-play pitch automatically.
import { Fx } from './core';
import { REC, recorded, ring, ticktock } from './recorded';
import type { SfxName } from './types';
import {
  brass, churchBell, cymbalCrash, heart, mtof, piano, pluck, strum, timpani, timpRoll, tom, tubular, whistle, choir,
} from './instruments';

/** Notes for the fiddle: which, and how many eighths. Both ours. The reel is what they dance to in the street; the tune is the one that is bought: slower, in three, and it comes home. */
type Bowed = readonly (readonly [note: number, eighths: number])[];
const REEL: Bowed = [
  [74, 1], [78, 1], [81, 1], [78, 1], [83, 1], [81, 1], [78, 1], [74, 1], [76, 1], [79, 1], [83, 1], [79, 1], [81, 1], [79, 1], [76, 2],
  [74, 1], [78, 1], [81, 1], [86, 1], [85, 1], [83, 1], [81, 1], [79, 1], [78, 1], [81, 1], [76, 1], [79, 1], [74, 2], [74, 2],
  [86, 1], [85, 1], [86, 1], [88, 1], [86, 1], [83, 1], [81, 2], [83, 1], [81, 1], [83, 1], [85, 1], [83, 1], [79, 1], [76, 2],
  [78, 1], [79, 1], [81, 1], [83, 1], [81, 1], [78, 1], [74, 1], [78, 1], [76, 1], [73, 1], [69, 1], [73, 1], [74, 4],
];
const TUNE: Bowed = [
  [69, 1], [74, 3], [76, 1], [78, 2], [81, 4], [78, 2], [79, 3], [78, 1], [76, 2], [74, 5], [69, 1],
  [71, 3], [74, 1], [76, 2], [78, 4], [81, 2], [83, 3], [81, 1], [78, 2], [76, 5], [76, 1],
  [78, 3], [81, 1], [86, 2], [85, 4], [81, 2], [83, 3], [81, 1], [78, 2], [81, 5], [79, 1],
  [78, 3], [76, 1], [74, 2], [71, 4], [73, 2], [74, 3], [76, 1], [73, 2], [74, 7],
];

/** One string bowed through a whole tune: a saw with the box's three hums on it, the hand shaking on the long notes, the bow turning at each. */
function fiddle(S: Fx, notes: Bowed, eighth: number): void {
  const all = notes.reduce((n, [, k]) => n + k, 0) * eighth;
  const string = S.osc('sawtooth', mtof(notes[0]![0]) * S.p, 0, all + 0.2);
  const under = S.osc('sawtooth', mtof(62) * S.p, 0, all + 0.2, 4);
  const [bow, drone, out] = [S.gain(0), S.gain(0), S.gain(0.5)];
  const shake = S.lfo(5.6, 1, 0, all + 0.2);
  const hand = S.gain(0);
  shake.connect(hand);
  hand.connect(string.detune);
  string.connect(bow);
  under.connect(drone);
  for (const [f, q, db] of [[470, 1.1, 7], [1150, 1.6, 5], [2900, 1.3, 4]] as const) {
    const hum = S.filter('peaking', f, q, db);
    S.con(bow, hum, out);
    if (f < 1000) S.con(drone, hum);
  }
  S.con(out, S.filter('lowpass', 5200, 0.6), S.filter('highpass', 210, 0.6), S.out);
  let t = 0;
  notes.forEach(([note, k], i) => {
    const d = k * eighth;
    const f = mtof(note) * S.p;
    // (a finger comes down a little under the note and is on it at once; every other long one takes in the string below)
    string.frequency.setValueAtTime(f * (k > 1 ? 0.985 : 1), S.at(t));
    string.frequency.linearRampToValueAtTime(f, S.at(t + 0.045));
    const loud = (k > 2 ? 0.2 : 0.16) * (i % 2 ? 0.9 : 1);
    bow.gain.setTargetAtTime(loud, S.at(t), 0.018);
    bow.gain.setTargetAtTime(loud * 0.32, S.at(t + d * 0.86), 0.022);
    hand.gain.setTargetAtTime(k > 1 ? 13 : 3, S.at(t + 0.12), 0.09);
    drone.gain.setTargetAtTime(k > 2 && i % 2 ? 0.045 : 0, S.at(t), 0.05);
    t += d;
  });
  bow.gain.setTargetAtTime(0, S.at(t), 0.06);
  drone.gain.setTargetAtTime(0, S.at(t), 0.06);
  S.ext(t + 0.4);
}

/** When, which note, how long, how loud: stride bass in the left hand, a tune in the right that comes round to where it began. */
const PIANO_ROLL: readonly (readonly [number, number, number, number])[] = (() => {
  const beat = 0.29;
  const out: [number, number, number, number][] = [];
  // root, and the chord over it, two beats each
  const bass: [number, number[]][] = [[36, [60, 64, 67]], [43, [59, 62, 65]], [45, [60, 64, 69]], [40, [59, 64, 67]], [41, [60, 65, 69]], [36, [60, 64, 67]], [38, [60, 62, 66]], [43, [59, 62, 65]]];
  const tune: (readonly [number, number])[][] = [
    [[76, 0], [79, 0.5], [76, 1], [72, 1.5], [74, 2.5], [76, 3]], [[74, 0], [71, 0.5], [74, 1.5], [79, 2], [77, 3]],
    [[76, 0], [72, 0.5], [69, 1], [72, 1.5], [76, 2.5], [81, 3]], [[79, 0], [76, 1], [71, 1.5], [76, 2], [79, 3]],
    [[81, 0], [77, 0.5], [81, 1], [84, 1.5], [81, 2.5], [77, 3]], [[79, 0], [76, 0.5], [72, 1.5], [76, 2], [79, 3]],
    [[78, 0], [74, 0.5], [78, 1], [81, 1.5], [78, 2.5], [74, 3]], [[79, 0], [77, 0.5], [74, 1], [71, 1.5], [72, 2.5]],
  ];
  bass.forEach(([root, chord], bar) => {
    const at = bar * 4 * beat;
    for (const [k, low] of [[0, root], [2, root + 7 > 48 ? root - 5 : root + 7]] as const) {
      out.push([at + k * beat, low, 0.3, 0.22]);
      for (const n of chord) out.push([at + (k + 1) * beat, n, 0.18, 0.07]);
    }
    for (const [n, k] of tune[bar]!) out.push([at + k * beat + 0.006, n, 0.26, 0.2]);
  });
  const end = 32 * beat;
  for (const n of [36, 48, 64, 67, 72]) out.push([end, n, 0.9, 0.16]);
  return out;
})();

type Recipe = (S: Fx) => void;

export interface SfxDef {
  fn: Recipe;
  /** A tune: it is played in the key of whatever music is on. */
  tuned?: boolean;
  /** 0..10, higher steals lower when the voice cap is hit. */
  prio: number;
  /** Metres; beyond this the sound is skipped. */
  range: number;
  /** Metres at which attenuation starts. */
  ref: number;
  /** Send to the echo/reverb network. */
  send: number;
  vol: number;
  /** Random pitch variation (+-). */
  pv: number;
  /** Duck music by this fraction. */
  duck: number;
  /** How much of it is left while somebody speaks: a cry and a blow at your own ear are made of the same notes as words. */
  yields?: number;
  /** How far one play strays from the next, 0..1 (Fx.loose). */
  loose: number;
}

// ---------------------------------------------------------------- helpers

function click(S: Fx, t: number, f: number, amp: number, d = 0.012, to?: AudioNode): void {
  S.nz({ t, ft: 'bandpass', f, q: 1.4, a: 0.0003, d, amp, to });
}

function thud(S: Fx, t: number, f0: number, f1: number, d: number, amp: number, to?: AudioNode): void {
  S.tone({ t, f: f0, f1, sw: d * 0.5, a: 0.002, d, amp, to });
  S.nz({ t, k: 'brown', ft: 'lowpass', f: f0 * 2.5, a: 0.002, d: d * 0.6, amp: amp * 0.6, to });
}

/**
 * What a blow sounds like on a small speaker. A phone plays nothing under about 400 Hz, so a thump alone is not there
 * at all: this is its knock, two short bands where a phone is loudest, driven a little so that they have an edge.
 */
function body(S: Fx, f: number, d: number, amp: number, t = 0, to?: AudioNode): void {
  S.nz({ t, k: 'pink', ft: 'bandpass', f, f1: f * 0.6, q: 1.6, a: 0.001, d, amp: amp * 1.5, to });
  S.nz({ t, ft: 'bandpass', f: f * 2.7, f1: f * 1.7, q: 1.2, a: 0.0006, d: d * 0.45, amp: amp * 0.55, to });
}

function whoosh(S: Fx, t: number, d: number, f0: number, fm: number, f1: number, amp: number, q = 1.2, to?: AudioNode): void {
  const src = S.noise('white', t, t + d + 0.03);
  const bp = S.filter('bandpass', f0 * S.p, q);
  bp.frequency.setValueAtTime(f0 * S.p, S.at(t));
  bp.frequency.exponentialRampToValueAtTime(fm * S.p, S.at(t + d * 0.45));
  bp.frequency.exponentialRampToValueAtTime(f1 * S.p, S.at(t + d));
  S.con(src, bp, S.env(t, d * 0.45, amp, d * 0.55), to ?? S.out);
}

function creak(S: Fx, t: number, d: number, f0: number, amp: number, to?: AudioNode): void {
  const o = S.osc('sawtooth', f0, t, t + d + 0.05);
  const fr = o.frequency;
  fr.setValueAtTime(f0, S.at(t));
  for (let i = 1; i <= 6; i++) fr.linearRampToValueAtTime(f0 * S.r(0.55, 1.7), S.at(t + (d * i) / 6));
  const hp = S.filter('highpass', 250);
  const g = S.env(t, d * 0.25, amp, d * 0.5, d * 0.25);
  o.connect(hp);
  S.con(hp, S.filter('bandpass', S.r(550, 850) * S.p, 9), S.gain(2.5), g);
  S.con(hp, S.filter('bandpass', S.r(1200, 1700) * S.p, 11), S.gain(1.5), g);
  g.connect(to ?? S.out);
}

function debris(S: Fx, t0: number, dur: number, n: number, amp: number, lo: number, hi: number, to?: AudioNode): void {
  for (let i = 0; i < n; i++) {
    const k = Math.pow(Math.random(), 1.6);
    S.nz({
      t: t0 + dur * k, k: 'pink', ft: 'bandpass', f: S.r(lo, hi), q: S.r(1.5, 4),
      a: 0.0005, d: S.r(0.02, 0.07), amp: amp * (1 - k * 0.8) * S.r(0.4, 1), to,
    });
  }
}

function bubbles(S: Fx, t0: number, dur: number, n: number, amp: number): void {
  for (let i = 0; i < n; i++) {
    const f = S.r(450, 1400);
    S.tone({ t: t0 + Math.random() * dur, f, f1: f * S.r(1.5, 2.4), sw: 0.04, a: 0.002, d: S.r(0.03, 0.07), amp: amp * S.r(0.4, 1) });
  }
}

function sparkle(S: Fx, t0: number, n: number, amp: number): void {
  const notes = [86, 88, 90, 93, 95, 98];
  for (let i = 0; i < n; i++) S.tone({ t: t0 + i * 0.05 + S.r(0, 0.02), f: mtof(S.pick(notes)), a: 0.001, d: 0.3, amp });
}

type Formant = readonly [number, number, number];
const F_AH: Formant[] = [[750, 5, 1], [1200, 6, 0.55], [2600, 8, 0.2]];
const F_UH: Formant[] = [[500, 5, 1], [1000, 6, 0.5], [2400, 8, 0.18]];
const F_OH: Formant[] = [[450, 5, 1], [800, 6, 0.6], [2600, 8, 0.15]];
const F_EH: Formant[] = [[600, 5, 1], [1800, 7, 0.5], [2500, 8, 0.25]];

interface VoxOpts {
  t?: number;
  /** Pitch contour: [time, hz] pairs (first at t=0). */
  c: readonly (readonly [number, number])[];
  d: number;
  amp: number;
  form: readonly Formant[];
  breath?: number;
  type?: OscillatorType;
  /** Vibrato/jitter: [rate Hz, depth Hz]. */
  vib?: readonly [number, number];
  /** Amplitude modulation: [rate Hz, depth 0..1]. */
  am?: readonly [number, number];
  drive?: number;
  a?: number;
  /** Extra oscillators at these frequency ratios. */
  extra?: readonly number[];
  to?: AudioNode;
}

/** Formant "voice": the basis for creatures, horses and people. */
function vox(S: Fx, o: VoxOpts): void {
  const t = o.t ?? 0;
  const d = o.d;
  const end = t + d + 0.05;
  const src = S.gain(1);
  const ratios = [1, ...(o.extra ?? [])];
  const oscs = ratios.map((k, i) => {
    const f0 = o.c[0][1] * k * S.p;
    const osc = S.osc(o.type ?? 'sawtooth', f0, t, end, i ? S.r(-8, 8) : 0);
    osc.frequency.setValueAtTime(f0, S.at(t));
    for (let j = 1; j < o.c.length; j++) osc.frequency.exponentialRampToValueAtTime(o.c[j][1] * k * S.p, S.at(t + o.c[j][0]));
    if (i) S.con(osc, S.gain(0.5 / i), src);
    else osc.connect(src);
    return osc;
  });
  if (o.vib) {
    const l = S.lfo(o.vib[0], o.vib[1] * S.p, t, end);
    for (const x of oscs) l.connect(x.frequency);
  }
  let head: AudioNode = src;
  if (o.drive) head = S.con(src, S.shaper(o.drive));
  if (o.am) {
    const g = S.gain(1 - o.am[1] / 2);
    S.lfo(o.am[0], o.am[1] / 2, t, end).connect(g.gain);
    head.connect(g);
    head = g;
  }
  const env = S.env(t, o.a ?? Math.min(0.05, d * 0.2), o.amp, d * 0.5, d * 0.4);
  const fs = Math.sqrt(S.p);
  for (const [f, q, g] of o.form) S.con(head, S.filter('bandpass', f * fs, q), S.gain(g * 2.5), env);
  if (o.breath) {
    const n = S.noise('white', t, end);
    S.con(n, S.filter('bandpass', o.form[Math.min(1, o.form.length - 1)][0] * fs, 1.2), S.gain(o.breath), env);
  }
  env.connect(o.to ?? S.out);
}

interface Gun {
  click: number;
  /** body thump: f0, f1, dur, amp */
  th: readonly [number, number, number, number];
  /** crack: f, dur, amp */
  crack: readonly [number, number, number];
  /** boom: f, dur, amp */
  boom: readonly [number, number, number];
  /** tail: dur, amp */
  tail: readonly [number, number];
  drive: number;
}

/** Layered gunshot: click + thump + crack + boom through saturation, then the air. What it comes back from is space.ts's. */
function gun(S: Fx, g: Gun): void {
  // black powder measured by hand: one shot cracks, the next one booms
  const hot = S.r(0.62, 1.38);
  const slow = 2 - hot;
  const sat = S.shaper(g.drive);
  const low = S.gain(0.5);
  S.con(sat, S.filter('highpass', 45), low, S.out);
  S.nz({ ft: 'highpass', f: 2200, amp: g.click * hot, a: 0.0003, d: 0.014, to: sat });
  S.tone({ f: g.th[0], f1: g.th[1], sw: g.th[2] * 0.5, amp: g.th[3] * slow, a: 0.001, d: g.th[2], to: sat });
  S.tone({ type: 'triangle', f: g.th[0] * 0.5, f1: g.th[1] * 0.6, sw: g.th[2] * 0.6, amp: g.th[3] * 0.55 * slow, a: 0.002, d: g.th[2] * 1.3, to: sat });
  S.nz({ ft: 'bandpass', f: g.crack[0] * S.r(0.9, 1.1), q: 0.6, amp: g.crack[2] * hot, a: 0.0005, d: g.crack[1], to: sat });
  S.nz({ k: 'pink', ft: 'lowpass', f: g.boom[0], f1: g.boom[0] * 0.3, amp: g.boom[2], a: 0.002, d: g.boom[1], to: sat });
  S.nz({ t: 0.01, k: 'brown', ft: 'lowpass', f: 750, f1: 180, amp: g.tail[1] * 0.8, a: 0.02, d: g.tail[0] });
  // the part of it a phone has: the report itself, above its thump, and outside the squeeze so that it stays uneven
  const hard = S.shaper(1.6);
  hard.connect(S.out);
  body(S, (500 + g.crack[0] * 0.09) * Math.sqrt(hot), 0.05 + g.boom[1] * 0.3 * slow, 1 + g.boom[2] * 1.1, 0.001, hard);
  S.nz({ ft: 'bandpass', f: g.crack[0] * 0.8, q: 0.7, amp: g.crack[2] * 0.75 * hot, a: 0.0004, d: g.crack[1] * 1.2, to: hard });
  // and the ground under the shooter gives it straight back
  body(S, S.r(420, 900), 0.05, S.r(0.15, 0.7), S.r(0.014, 0.045));
}

function explosionCore(S: Fx, scale: number): void {
  const sat = S.shaper(3.5);
  const bus = S.gain(0.8);
  S.con(sat, bus, S.out);
  S.nz({ ft: 'highpass', f: 1200, a: 0.0005, d: 0.06, amp: 1.0 * scale, to: sat });
  S.tone({ f: 78, f1: 22, sw: 0.8, a: 0.003, d: 1.4, amp: 1.2 * scale, to: sat });
  S.nz({ k: 'brown', ft: 'lowpass', f: 1800, f1: 120, fd: 2, a: 0.005, d: 2.6, amp: 1.2 * scale, to: sat });
  S.nz({ k: 'pink', ft: 'lowpass', f: 3800, f1: 400, fd: 0.8, a: 0.003, d: 0.9, amp: 0.85 * scale, to: sat });
  body(S, 620, 0.7, 1.4 * scale);
}

function rollingEchoes(S: Fx, times: readonly number[], amp: number, f: number, d: number): void {
  times.forEach((t, i) => {
    const side = S.pan(i % 2 ? 0.6 : -0.6);
    side.connect(S.out);
    S.nz({ t: t + S.r(-0.05, 0.05), k: 'brown', ft: 'lowpass', f: f - i * 60, a: 0.03, d, amp: amp * Math.pow(0.7, i), to: side });
  });
}

// ---------------------------------------------------------------- recipes

/** One tooth of the crank gun's ratchet going by under its pawl. */
function pawl(S: Fx, t: number, amp: number, k = 1): void {
  click(S, t, 2700 * k, amp, 0.008);
  S.metal({ t, f: 1500 * k, r: [1, 2.35], amp: amp * 0.16, d: 0.035 });
}
/** Brass going round on its bearing, from one speed to another: what is heard of the works when they are not firing. */
function whirr(S: Fx, d: number, f0: number, f1: number, amp: number, rise: boolean): void {
  const g = S.env(0, rise ? d * 0.8 : 0.02, amp, rise ? 0.09 : d);
  const o = S.osc('triangle', f0 * S.p, 0, d + 0.12);
  const o2 = S.osc('sawtooth', f0 * 2.02 * S.p, 0, d + 0.12);
  for (const [x, k] of [[o, 1], [o2, 2.02]] as const) {
    x.frequency.setValueAtTime(f0 * k * S.p, S.at(0));
    x.frequency.exponentialRampToValueAtTime(f1 * k * S.p, S.at(d));
  }
  const lp = S.filter('lowpass', 1700, 0.8);
  S.con(o, S.gain(0.5), lp);
  S.con(o2, S.gain(0.22), lp);
  S.con(lp, g, S.out);
}
/** The drum's own voice: a thin round tin with the rounds shifting in it (`full`), or without. */
function drum(S: Fx, t: number, amp: number, full: boolean): void {
  S.metal({ t, f: S.r(610, 660), r: [1, 1.62, 2.41, 3.3], amp: amp * 0.32, d: full ? 0.1 : 0.24 });
  if (full) for (let i = 0; i < 5; i++) S.metal({ t: t + 0.012 + i * S.r(0.012, 0.022), f: S.r(3300, 4700), r: [1, 1.5], amp: amp * 0.05, d: 0.05 });
}

/** G, B flat and E flat: her three pipes, in the key of the main theme, which plays while she blows. */
const WHISTLE = [392, 466, 622] as const;
/** The train's own tune, on its top pipe: C, E flat, F, G, and under each two more of C minor, the key of the main theme. */
const TUNED = [[311, 392, 523], WHISTLE, [415, 523, 698], [466, 587, 784]] as const;
/** One pull of the engine's chime whistle: `notes` for `d` seconds. */
function chime(S: Fx, t: number, notes: readonly number[], d: number): void {
  const bus = S.ahr(t, 0.12, 1, d, 0.4);
  const lp = S.filter('lowpass', 2600 * S.p, 0.8);
  S.con(lp, bus, S.out);
  for (const f0 of notes) {
    const f = f0 * S.p;
    for (const [type, g] of [['triangle', 0.13], ['square', 0.025]] as const) {
      const o = S.osc(type, f * 0.94, t, t + d + 0.6);
      o.frequency.setValueAtTime(f * 0.94, S.at(t));
      o.frequency.exponentialRampToValueAtTime(f, S.at(t + 0.15));
      o.frequency.setValueAtTime(f, S.at(t + d - 0.1));
      o.frequency.exponentialRampToValueAtTime(f * 0.965, S.at(t + d + 0.4));
      S.con(o, S.gain(g), lp);
    }
    S.nz({ t, ft: 'bandpass', f: f0, q: 14, a: 0.1, h: d, d: 0.4, amp: 0.22, to: lp });
  }
  S.nz({ t, ft: 'highpass', f: 3000, a: 0.05, h: d, d: 0.3, amp: 0.05 });
}

const R: Record<SfxName, Recipe> = {
  // ---- guns
  shot_revolver: (S) => {
    gun(S, { click: 0.7, th: [200, 52, 0.14, 1.0], crack: [3000, 0.09, 0.85], boom: [1100, 0.32, 0.75], tail: [1.5, 0.32], drive: 2.5 });
    S.metal({ t: 0.004, f: S.r(2900, 3300), r: [1, 1.5, 2.2], amp: 0.04, d: 0.12 });
  },
  shot_lever: (S) => {
    gun(S, { click: 0.8, th: [170, 48, 0.17, 1.05], crack: [4200, 0.075, 1.0], boom: [1300, 0.36, 0.7], tail: [1.9, 0.38], drive: 3 });
    S.metal({ t: 0.004, f: S.r(3900, 4300), r: [1, 1.38, 2.4], amp: 0.035, d: 0.15 });
  },
  shot_coachgun: (S) => {
    gun(S, { click: 0.6, th: [125, 36, 0.26, 1.25], crack: [1900, 0.16, 1.0], boom: [850, 0.6, 1.05], tail: [2.4, 0.5], drive: 4 });
    S.nz({ t: 0.004, ft: 'highpass', f: 4500, amp: 0.3, a: 0.002, d: 0.3 });
  },
  shot_buffalo: (S) => {
    S.nz({ ft: 'highpass', f: 6500, amp: 0.7, a: 0.0002, d: 0.01 });
    gun(S, { click: 1.0, th: [150, 27, 0.42, 1.3], crack: [5200, 0.06, 1.1], boom: [720, 0.85, 1.15], tail: [3.4, 0.6], drive: 5 });
    S.tone({ f: 48, f1: 24, sw: 0.8, a: 0.003, d: 1.1, amp: 0.6 });
    S.nz({ t: 0.3, k: 'brown', ft: 'lowpass', f: 300, a: 0.4, d: 2.5, amp: 0.3 });
  },
  // (eight or nine of these a second: each is over before the third after it, and what is left of the air is the canyon's)
  shot_crank: (S) => {
    gun(S, { click: 0.6, th: [188, 64, 0.075, 0.9], crack: [3400, 0.05, 0.85], boom: [1250, 0.11, 0.62], tail: [0.2, 0.14], drive: 2.6 });
    ring(S);
  },
  crank_up: (S) => {
    whirr(S, 0.33, 70, 255, 0.16, true);
    // (the teeth come quicker as it does)
    for (const [i, t] of [0, 0.095, 0.17, 0.232, 0.285, 0.33].entries()) pawl(S, t, 0.16 + i * 0.02, 0.9 + i * 0.03);
  },
  crank_down: (S) => {
    whirr(S, 0.62, 250, 58, 0.15, false);
    for (const [i, t] of [0.03, 0.09, 0.16, 0.245, 0.35, 0.485, 0.66].entries()) pawl(S, t, 0.2 - i * 0.016, 1.05 - i * 0.03);
    thud(S, 0.67, 240, 150, 0.05, 0.12);
  },
  drum_catch: (S) => {
    click(S, 0, 2100, 0.42);
    S.metal({ f: 1950, r: [1, 1.7, 2.6], amp: 0.09, d: 0.09 });
    S.tone({ t: 0.012, f: 880, f1: 1240, sw: 0.05, d: 0.07, amp: 0.035 });
    click(S, 0.055, 3100, 0.22);
  },
  // the empty one: off its post with a scrape, and it rings, having nothing in it
  drum_off: (S) => {
    S.nz({ ft: 'bandpass', f: 1500, f1: 2500, q: 2.2, a: 0.05, d: 0.09, amp: 0.2 });
    click(S, 0.1, 1700, 0.3);
    drum(S, 0.1, 0.5, false);
  },
  // the full one: weight first, then the catch, then the rounds settling
  drum_seat: (S) => {
    S.nz({ ft: 'bandpass', f: 2300, f1: 1400, q: 2, a: 0.02, d: 0.04, amp: 0.12 });
    thud(S, 0.045, 260, 110, 0.1, 0.55);
    body(S, 640, 0.05, 0.5, 0.045);
    drum(S, 0.045, 0.6, true);
    click(S, 0.13, 2300, 0.5);
    S.metal({ t: 0.13, f: 1650, r: [1, 2.2, 3.1], amp: 0.1, d: 0.12 });
  },
  // a turn to bring the first round up: four barrels' worth of teeth, and the last one stops
  drum_wind: (S) => {
    whirr(S, 0.36, 90, 150, 0.08, true);
    for (const [i, t] of [0.02, 0.12, 0.21, 0.31].entries()) pawl(S, t, 0.3 + i * 0.05, 0.86 + i * 0.05);
    click(S, 0.36, 1500, 0.35);
    thud(S, 0.36, 300, 170, 0.05, 0.2);
  },
  // all of it at once, for whoever is heard doing it and not seen
  reload_crank: (S) => {
    click(S, 0, 2100, 0.4);
    S.metal({ f: 1950, r: [1, 1.7, 2.6], amp: 0.09, d: 0.09 });
    drum(S, 0.3, 0.5, false);
    thud(S, 1.1, 260, 110, 0.1, 0.5);
    drum(S, 1.1, 0.6, true);
    click(S, 1.19, 2300, 0.5);
    for (const [i, t] of [1.6, 1.7, 1.79, 1.89].entries()) pawl(S, t, 0.3 + i * 0.05, 0.86 + i * 0.05);
  },
  // a mallet on a block, in a court with a high ceiling: over the guns, so short and hard
  gavel: (S) => {
    S.tone({ type: 'triangle', f: 940, f1: 860, sw: 0.02, a: 0.0006, d: 0.075, amp: 0.55 });
    S.tone({ f: 2210, a: 0.0006, d: 0.035, amp: 0.22 });
    body(S, 1050, 0.04, 0.9);
    thud(S, 0, 330, 170, 0.09, 0.4);
  },
  shot_watch: (S) => {
    gun(S, { click: 0.65, th: [205, 60, 0.11, 0.95], crack: [3200, 0.07, 0.85], boom: [1150, 0.2, 0.7], tail: [0.35, 0.22], drive: 2.5 });
    ticktock(S);
  },
  dry_fire: (S) => {
    click(S, 0, 3200, 0.5, 0.01);
    S.metal({ f: 2600, r: [1, 1.7, 2.9], amp: 0.08, d: 0.08 });
    click(S, 0.014, 1500, 0.15);
  },
  hammer_cock: (S) => {
    click(S, 0, 1800, 0.35);
    S.metal({ f: 2200, r: [1, 1.6], amp: 0.05, d: 0.05 });
    click(S, 0.03, 2600, 0.1, 0.006);
    click(S, 0.05, 2600, 0.1, 0.006);
    click(S, 0.075, 3600, 0.5);
    S.metal({ t: 0.075, f: 3000, r: [1, 1.5, 2.3], amp: 0.08, d: 0.07 });
  },
  lever_cycle: (S) => {
    whoosh(S, 0, 0.08, 1500, 3000, 2500, 0.2, 2);
    click(S, 0.085, 2400, 0.5);
    S.metal({ t: 0.085, f: 1500, r: [1, 2.1, 3.2], amp: 0.12, d: 0.12 });
    thud(S, 0.085, 300, 150, 0.05, 0.2);
    whoosh(S, 0.13, 0.08, 2600, 3200, 1600, 0.18, 2);
    click(S, 0.22, 2800, 0.55);
    S.metal({ t: 0.22, f: 1800, r: [1, 2.1, 3.2], amp: 0.12, d: 0.12 });
  },
  reload_revolver: (S) => {
    click(S, 0, 2500, 0.35);
    S.metal({ f: 2800, r: [1, 1.5], amp: 0.05, d: 0.05 });
    for (const t of [0.15, 0.2, 0.26, 0.33]) S.metal({ t: t + S.r(0, 0.03), f: S.r(4000, 6000), r: [1, 1.42, 2.13], amp: 0.06, d: 0.1 });
    for (const t of [0.55, 0.78, 1.0]) {
      S.nz({ t, ft: 'bandpass', f: 2000, q: 2, a: 0.01, d: 0.04, amp: 0.1 });
      click(S, t + 0.04, 3000, 0.25);
    }
    click(S, 1.18, 2200, 0.4);
    for (let i = 0; i < 8; i++) click(S, 1.25 + i * 0.026 * (1 + i * 0.08), 3400, 0.12 * (1 - i * 0.1), 0.005);
  },
  reload_lever: (S) => {
    for (const t of [0, 0.38]) {
      S.nz({ t, ft: 'bandpass', f: 1800, f1: 2600, q: 2, a: 0.03, d: 0.08, amp: 0.15 });
      click(S, t + 0.09, 2600, 0.35);
      S.tone({ t: t + 0.09, f: 700, f1: 500, d: 0.04, amp: 0.05 });
    }
  },
  reload_coachgun: (S) => {
    click(S, 0, 1400, 0.5);
    thud(S, 0, 260, 160, 0.08, 0.35);
    S.metal({ f: 900, r: [1, 2.3, 3.1], amp: 0.12, d: 0.15 });
    for (const t of [0.16, 0.2]) {
      S.tone({ t, f: 900, f1: 600, d: 0.05, amp: 0.08 });
      S.nz({ t, ft: 'bandpass', f: 1200, q: 2, d: 0.04, amp: 0.15 });
    }
    for (const t of [0.45, 0.52]) S.tone({ t, f: S.r(650, 750), d: 0.04, amp: 0.05 });
    for (const t of [0.62, 0.82]) {
      S.nz({ t, ft: 'bandpass', f: 900, q: 1.5, a: 0.02, d: 0.06, amp: 0.15 });
      click(S, t + 0.06, 1800, 0.2);
      thud(S, t + 0.06, 400, 250, 0.05, 0.1);
    }
    click(S, 1.05, 2000, 0.7);
    thud(S, 1.05, 200, 90, 0.1, 0.45);
    S.metal({ t: 1.05, f: 1200, r: [1, 2.3, 3.1], amp: 0.15, d: 0.2 });
  },
  reload_buffalo: (S) => {
    click(S, 0, 1700, 0.5);
    S.metal({ f: 800, r: [1, 2.2, 3.3], amp: 0.15, d: 0.2 });
    thud(S, 0, 250, 140, 0.07, 0.25);
    S.metal({ t: 0.25, f: 3800, r: [1, 1.4, 2.2], amp: 0.1, d: 0.15 });
    S.nz({ t: 0.22, ft: 'bandpass', f: 2200, q: 2, a: 0.02, d: 0.06, amp: 0.1 });
    S.nz({ t: 0.6, ft: 'bandpass', f: 1500, f1: 1900, q: 2, a: 0.1, d: 0.1, amp: 0.15 });
    click(S, 0.85, 1200, 0.3);
    click(S, 1.05, 1900, 0.6);
    S.metal({ t: 1.05, f: 950, r: [1, 2.2, 3.3], amp: 0.15, d: 0.25 });
    thud(S, 1.05, 220, 110, 0.08, 0.3);
    click(S, 1.3, 1800, 0.3);
    click(S, 1.37, 3600, 0.45);
  },
  shell_drop: (S) => {
    const base = S.r(3800, 5000);
    const ts = [0, 0.1 + S.r(0, 0.05), 0.18 + S.r(0, 0.06)];
    ts.forEach((t, i) => S.metal({ t, f: base * (1 + i * 0.02), r: [1, 1.42, 2.13, 2.9], amp: [0.22, 0.11, 0.05][i], d: 0.2 - i * 0.05, click: 0.05 }));
  },
  bullet_whiz: (S) => {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const p = S.pan(-dir * 0.8);
    p.pan.setValueAtTime(-dir * 0.8, S.at(0));
    p.pan.linearRampToValueAtTime(dir * 0.8, S.at(0.22));
    p.connect(S.out);
    S.nz({ ft: 'bandpass', f: 3200, f1: 1100, q: 3, a: 0.07, d: 0.16, amp: 0.5, to: p });
    S.tone({ f: S.r(2400, 2900), f1: 850, a: 0.07, d: 0.16, amp: 0.08, to: p });
  },
  ricochet: (S) => {
    S.nz({ ft: 'highpass', f: 2500, a: 0.0005, d: 0.02, amp: 0.4 });
    const f = S.r(2800, 3800);
    const o = S.tone({ t: 0.01, f, f1: f * 0.38, sw: 0.55, a: 0.005, d: 0.6, amp: 0.14 });
    S.lfo(S.r(25, 40), f * 0.04 * S.p, 0, 0.7).connect(o.frequency);
    S.tone({ t: 0.01, type: 'triangle', f: f * 1.5, f1: f * 0.55, sw: 0.5, a: 0.005, d: 0.4, amp: 0.04 });
    S.nz({ t: 0.01, ft: 'bandpass', f: 2500, f1: 1200, q: 2, a: 0.01, d: 0.3, amp: 0.08 });
  },
  impact_flesh: (S) => {
    thud(S, 0, 110, 50, 0.12, 0.4);
    // three ways to be hit: a smack, a dull one, one through a coat
    const way = S.r();
    body(S, way < 0.4 ? 820 : way < 0.75 ? 520 : 650, way < 0.4 ? 0.07 : 0.11, 1.15);
    S.nz({ t: 0.01, ft: 'bandpass', f: 1600, f1: 500, q: 4, a: 0.003, d: 0.08, amp: 0.4 });
    if (way > 0.75) S.nz({ t: 0.012, ft: 'bandpass', f: 2700, q: 1, a: 0.004, d: 0.07, amp: 0.25 });
    if (way < 0.3) debris(S, 0.02, 0.12, 2, 0.1, 1500, 3500);
  },
  impact_tin: (S) => {
    const f = S.r(480, 620);
    S.metal({ f, r: [1, 1.59, 2.14, 2.83, 3.9, 5.2], amp: 0.35, d: 0.9, click: 0.5 });
    thud(S, 0, 300, 200, 0.05, 0.2);
    S.metal({ t: 0.06, f: f * 1.07, r: [1, 2.14], amp: 0.08, d: 0.3 });
  },
  impact_rock: (S) => {
    S.nz({ ft: 'highpass', f: 2200, a: 0.0005, d: 0.03, amp: 0.6 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 900, q: 1, a: 0.001, d: 0.12, amp: 0.5 });
    thud(S, 0, 180, 90, 0.08, 0.3);
    debris(S, 0.02, 0.35, 5, 0.12, 2000, 6000);
  },
  impact_wood: (S) => {
    S.nz({ ft: 'bandpass', f: 560, q: 3, a: 0.001, d: 0.12, amp: 0.8 });
    S.tone({ f: 240, f1: 170, d: 0.1, amp: 0.25 });
    S.nz({ ft: 'bandpass', f: S.r(1100, 1700), q: 4, d: 0.05, amp: 0.7 });
    // the plank splits, or only takes it
    debris(S, 0.008, S.r(0.08, 0.22), 2 + Math.floor(S.r(0, 5)), 0.28, 1800, 5000);
  },

  // ---- melee
  swing_light: (S) => whoosh(S, 0, 0.2, 500, 2600, 900, 0.35, 1.4),
  swing_heavy: (S) => {
    whoosh(S, 0, 0.38, 250, 1300, 400, 0.5, 1.0);
    S.nz({ k: 'brown', ft: 'lowpass', f: 300, a: 0.15, d: 0.25, amp: 0.25 });
  },
  hit_slash: (S) => {
    S.nz({ ft: 'highpass', f: 2500, a: 0.001, d: 0.1, amp: 0.45 });
    S.tone({ f: S.r(4200, 5200), f1: S.r(3000, 3500), d: 0.25, amp: 0.06 });
    thud(S, 0, 140, 70, 0.08, 0.3);
    body(S, 780, 0.07, 0.45);
  },
  hit_blunt: (S) => {
    const sat = S.shaper(2.5);
    sat.connect(S.out);
    thud(S, 0, 120, 48, 0.16, 0.22, sat);
    body(S, S.r(460, 720), 0.13, 2);
    S.nz({ t: 0.005, ft: 'bandpass', f: 1500, q: 2, d: 0.06, amp: 0.7 });
    // now and then something gives
    if (S.v > 0.65) debris(S, 0.012, 0.07, 4, 0.3, 900, 2600);
  },
  hit_pick: (S) => {
    S.metal({ f: 1900, r: [1, 2.3, 3.7], amp: 0.25, d: 0.25, click: 0.4 });
    thud(S, 0, 160, 70, 0.1, 0.45);
    debris(S, 0.01, 0.2, 3, 0.1, 2500, 6000);
  },
  maul_slam: (S) => {
    const sat = S.shaper(3);
    sat.connect(S.out);
    thud(S, 0, 95, 30, 0.4, 0.45, sat);
    body(S, 480, 0.26, 2.2);
    S.nz({ k: 'pink', ft: 'lowpass', f: 1500, f1: 200, a: 0.002, d: 0.5, amp: 0.9, to: sat });
    S.metal({ f: 310, r: [1, 2.1, 3.3, 4.9], amp: 0.25, d: 0.8, click: 0.6 });
    debris(S, 0.03, 0.8, 10, 0.2, 1200, 5000);
    S.nz({ t: 0.05, k: 'brown', ft: 'lowpass', f: 200, a: 0.05, d: 1.2, amp: 0.4 });
  },
  block_clang: (S) => {
    S.metal({ f: S.r(1000, 1200), r: [1, 1.48, 2.31, 3.12, 4.4, 5.9], amp: 0.4, d: 1.0, click: 0.7 });
    S.nz({ ft: 'highpass', f: 6000, a: 0.001, d: 0.2, amp: 0.15 });
    S.tone({ f: 3400, f1: 3000, d: 0.6, amp: 0.05 });
  },

  // ---- movement
  step_sand: (S) => {
    // heel, then toe; how much sand is dragged is never the same
    const toe = S.r(0.025, 0.07);
    S.nz({ k: 'pink', ft: 'bandpass', f: S.r(1000, 1700), q: 0.9, a: 0.005, d: 0.06, amp: 0.36 });
    S.nz({ t: toe, ft: 'bandpass', f: S.r(2000, 3400), q: 1.1, a: S.r(0.004, 0.02), d: S.r(0.04, 0.1), amp: 0.19 });
    S.nz({ k: 'brown', ft: 'lowpass', f: 230, a: 0.003, d: 0.06, amp: 0.28 });
    // a stone turns under it
    if (S.v > 0.6) debris(S, S.r(0, 0.04), 0.09, 1 + Math.floor(S.r(0, 3)), 0.12, 2400, 5200);
  },
  step_rock: (S) => {
    S.nz({ ft: 'highpass', f: 2500, a: 0.0005, d: 0.02, amp: 0.25 });
    S.nz({ k: 'pink', ft: 'bandpass', f: S.r(850, 1300), q: 1.5, a: 0.002, d: 0.05, amp: 0.42 });
    S.tone({ f: 160, f1: 110, d: 0.05, amp: 0.14 });
    S.nz({ t: S.r(0.03, 0.07), ft: 'bandpass', f: S.r(1800, 3000), q: 1.2, a: 0.003, d: 0.04, amp: 0.16 });
    debris(S, 0.01, 0.09, Math.floor(S.r(0, 4)), 0.09, 3000, 7000);
  },
  step_wood: (S) => {
    // each plank has a note of its own
    const plank = S.pick([0.84, 0.93, 1, 1.09, 1.2]);
    S.tone({ f: 150 * plank, f1: 115 * plank, d: 0.11, amp: 0.15 });
    S.nz({ ft: 'bandpass', f: 640 * plank, q: 3, a: 0.0015, d: 0.09, amp: 0.95 });
    S.nz({ ft: 'bandpass', f: 1500 * plank, q: 2, a: 0.001, d: 0.035, amp: 0.3 });
    S.nz({ ft: 'bandpass', f: 230 * plank, q: 6, d: 0.12, amp: 0.2 });
    S.nz({ t: S.r(0.04, 0.08), ft: 'bandpass', f: 1000 * plank, q: 2, a: 0.002, d: 0.04, amp: 0.2 });
    if (S.v > 0.85) creak(S, 0.02, 0.18, 40, 0.05);
  },
  step_metal: (S) => {
    S.metal({ f: S.r(600, 760), r: [1, 2.2, 3.4, 4.7], amp: 0.15, d: 0.22, click: 0.25 });
    S.tone({ f: 180, f1: 120, d: 0.06, amp: 0.25 });
  },
  jump: (S) => {
    whoosh(S, 0, 0.2, 400, 1400, 700, 0.18, 1);
    S.nz({ k: 'pink', ft: 'bandpass', f: 1800, q: 1, a: 0.003, d: 0.08, amp: 0.2 });
  },
  land: (S) => {
    thud(S, 0, 110, 55, 0.12, 0.35);
    body(S, 560, 0.09, 0.4);
    S.nz({ k: 'pink', ft: 'bandpass', f: 1200, q: 0.8, a: 0.003, d: 0.12, amp: 0.4 });
    S.nz({ t: 0.02, ft: 'highpass', f: 3000, a: 0.02, d: 0.15, amp: 0.06 });
  },
  land_hard: (S) => {
    const sat = S.shaper(2);
    sat.connect(S.out);
    thud(S, 0, 95, 38, 0.2, 0.3, sat);
    body(S, 520, 0.16, 1.7);
    S.nz({ k: 'pink', ft: 'lowpass', f: 1400, a: 0.002, d: 0.2, amp: 0.55 });
    debris(S, 0.02, 0.3, 5, 0.1, 1500, 5000);
    S.metal({ t: 0.02, f: 2400, r: [1, 1.3, 1.9], amp: 0.04, d: 0.15 });
  },
  roll: (S) => {
    const src = S.noise('pink', 0, 0.55);
    const am = S.gain(0.5);
    S.lfo(9, 0.5, 0, 0.55).connect(am.gain);
    S.con(src, S.filter('bandpass', 900 * S.p, 0.8), am, S.env(0, 0.05, 0.4, 0.2, 0.25), S.out);
    for (const t of [0, 0.14, 0.3]) thud(S, t, 110, 60, 0.08, 0.25);
  },
  ladder: (S) => {
    S.nz({ ft: 'bandpass', f: S.r(700, 900), q: 4, a: 0.001, d: 0.08, amp: 0.4 });
    S.tone({ f: 320, f1: 260, d: 0.07, amp: 0.2 });
    S.nz({ t: 0.02, ft: 'bandpass', f: 2000, q: 1.5, a: 0.005, d: 0.06, amp: 0.08 });
    if (S.v > 0.6) creak(S, 0.03, 0.25, 45, 0.06);
  },
  step_water: (S) => {
    S.nz({ ft: 'bandpass', f: S.r(900, 1500), f1: 600, q: 0.8, a: 0.012, d: 0.16, amp: 0.4 });
    S.nz({ k: 'brown', ft: 'lowpass', f: 320, a: 0.006, d: 0.09, amp: 0.4 });
    bubbles(S, 0.03, 0.2, 4, 0.05);
  },
  splash: (S) => {
    S.nz({ ft: 'lowpass', f: 3000, f1: 600, a: 0.005, d: 0.6, amp: 0.5 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 500, q: 1, a: 0.01, d: 0.3, amp: 0.4 });
    thud(S, 0, 120, 60, 0.1, 0.3);
    bubbles(S, 0.05, 0.6, 9, 0.08);
  },

  // a body going into a deep river from high up: the slap, the hole it makes, the water coming back down, and then under it
  plunge: (S) => {
    const sat = S.shaper(2.2);
    sat.connect(S.out);
    S.nz({ ft: 'lowpass', f: 5000, f1: 600, a: 0.002, d: 0.4, amp: 0.9, to: sat });
    body(S, 560, 0.24, 1.5, 0, sat);
    thud(S, 0, 95, 36, 0.38, 0.8, sat);
    S.nz({ t: 0.2, k: 'pink', ft: 'bandpass', f: 1900, f1: 700, q: 0.6, a: 0.12, d: 0.9, amp: 0.4 });
    debris(S, 0.3, 0.9, 16, 0.16, 900, 3200);
    S.nz({ t: 0.15, k: 'brown', ft: 'lowpass', f: 480, f1: 240, a: 0.25, h: 0.9, d: 1.2, amp: 0.7 });
    bubbles(S, 0.25, 1.9, 26, 0.1);
  },
  // the air as you fall, and a coat in it: it grows until something stops it
  fall_air: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 380, f1: 1250, fd: 2.3, q: 0.8, a: 2.3, d: 0.07, amp: 0.75 });
    S.nz({ ft: 'bandpass', f: 1500, f1: 3200, fd: 2.3, q: 1.1, a: 2.3, d: 0.06, amp: 0.2 });
    for (let t = S.r(0, 0.08); t < 2.3; t += S.r(0.07, 0.13)) {
      S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(420, 900), q: 1.4, a: 0.008, d: S.r(0.03, 0.06), amp: (0.12 + 0.3 * (t / 2.3)) * S.r(0.6, 1) });
    }
  },
  // a shackle and a hand's length of chain
  chain: (S) => {
    S.metal({ f: S.r(600, 680), r: [1, 2.3, 3.9], amp: 0.13, d: 0.16, click: 0.45 });
    const n = 9 + Math.floor(S.r(0, 7));
    let t = S.r(0.01, 0.04);
    for (let i = 0; i < n; i++) {
      S.metal({ t, f: S.r(1700, 3100), r: [1, 1.52, 2.37], amp: S.r(0.06, 0.17) * (1 - (0.65 * i) / n), d: S.r(0.03, 0.1), click: S.r(0.15, 0.45) * (1 - (0.6 * i) / n) });
      t += S.r(0.015, 0.055) * (1 + i * 0.14);
    }
  },

  // ---- dynamite
  fuse_light: (S) => {
    S.nz({ ft: 'bandpass', f: 3000, q: 1, a: 0.01, d: 0.1, amp: 0.3 });
    S.nz({ t: 0.08, k: 'pink', ft: 'bandpass', f: 900, f1: 1800, q: 0.8, a: 0.05, d: 0.35, amp: 0.3 });
    debris(S, 0.15, 0.7, 12, 0.08, 3000, 8000);
    S.nz({ t: 0.15, ft: 'highpass', f: 5000, a: 0.1, h: 0.4, d: 0.3, amp: 0.12 });
  },
  explosion: (S) => {
    explosionCore(S, 1);
    debris(S, 0.15, 2.2, 18, 0.22, 900, 5000);
    S.nz({ t: 0.2, k: 'brown', ft: 'lowpass', f: 350, a: 0.3, d: 4.5, amp: 0.5 });
  },
  explosion_far: (S) => {
    S.tone({ f: 52, f1: 25, a: 0.01, d: 1.5, amp: 0.6 });
    S.nz({ k: 'brown', ft: 'lowpass', f: 420, f1: 100, a: 0.02, d: 3.5, amp: 0.8 });
    rollingEchoes(S, [0.6, 1.3, 2.2, 3.2], 0.35, 320, 1.0);
  },

  // ---- lariat
  lariat_throw: (S) => {
    whoosh(S, 0, 0.35, 400, 1800, 600, 0.35, 1.6);
    S.nz({ t: 0.05, ft: 'bandpass', f: 2500, f1: 5000, q: 3, a: 0.05, d: 0.25, amp: 0.12 });
  },
  lariat_snap: (S) => {
    S.nz({ ft: 'bandpass', f: 1600, q: 2.5, a: 0.001, d: 0.07, amp: 0.6 });
    S.tone({ f: 180, f1: 90, d: 0.12, amp: 0.35 });
    creak(S, 0.03, 0.3, 70, 0.12);
    S.nz({ k: 'pink', ft: 'lowpass', f: 800, a: 0.002, d: 0.15, amp: 0.3 });
  },

  // ---- horse
  hoof: (S) => {
    S.nz({ ft: 'bandpass', f: S.r(600, 980), q: 3, a: 0.001, d: 0.07, amp: 0.95 });
    S.nz({ ft: 'bandpass', f: S.r(1500, 2300), q: 1.5, a: 0.001, d: 0.03, amp: 0.3 });
    S.tone({ f: S.r(260, 320), f1: 180, d: 0.07, amp: 0.22 });
    S.nz({ t: 0.012, k: 'brown', ft: 'lowpass', f: 200, a: 0.002, d: 0.07, amp: 0.25 });
    // dirt thrown up behind it
    if (S.v > 0.4) debris(S, 0.03, S.r(0.08, 0.2), 1 + Math.floor(S.r(0, 4)), 0.14, 1600, 4200);
  },
  hoof_rock: (S) => {
    S.nz({ ft: 'bandpass', f: S.r(1300, 1900), q: 4, a: 0.0006, d: 0.045, amp: 0.65 });
    S.metal({ f: S.r(1900, 2500), r: [1, 1.7, 2.6], amp: 0.1, d: 0.09, click: 0.15 });
    S.tone({ f: S.r(330, 390), f1: 240, d: 0.05, amp: 0.3 });
    S.nz({ t: 0.03, ft: 'highpass', f: 3000, a: 0.002, d: 0.03, amp: 0.08 });
  },
  hoof_wood: (S) => {
    const plank = S.pick([0.86, 0.95, 1, 1.1, 1.22]);
    S.tone({ f: 168 * plank, f1: 118 * plank, d: 0.14, amp: 0.26 });
    S.nz({ ft: 'bandpass', f: 560 * plank, q: 2.6, a: 0.001, d: 0.1, amp: 1.3 });
    S.nz({ ft: 'bandpass', f: S.r(1300, 1900), q: 2, a: 0.0008, d: 0.035, amp: 0.6 });
    S.nz({ k: 'brown', ft: 'bandpass', f: 230 * plank, q: 5, d: 0.13, amp: 0.25 });
  },
  // the brass bell on her breast strap: bought (game/data/wants.ts), and heard at each of her strides
  mare_bell: (S) => {
    S.metal({ f: S.r(2050, 2130), r: [1, 1.52, 2.74, 4.1], amps: [0.5, 0.3, 0.2, 0.08], amp: 0.13, d: 0.42, click: 0.05 });
    S.metal({ t: S.r(0.09, 0.13), f: S.r(2080, 2160), r: [1, 1.52, 2.74], amps: [0.5, 0.25, 0.12], amp: 0.05, d: 0.3 });
  },
  // the Brass Bell's piano with a paper roll in it: eight bars of a rag, ours, a little out of tune
  piano_roll: (S) => PIANO_ROLL.forEach(([t, note, len, amp]) => piano(S, t, mtof(note) * (1 + 0.0025 * Math.sin(note * 7.3)), len, amp)),
  fiddle_reel: (S) => fiddle(S, REEL, 0.18),
  fiddle_tune: (S) => fiddle(S, TUNE, 0.24),
  whinny: (S) => {
    vox(S, {
      c: [[0, 500], [0.12, 950], [0.35, 860], [1.25, 360]], d: 1.35, amp: 0.4,
      form: [[900, 5, 1], [1600, 6, 0.6], [2700, 8, 0.3]], breath: 0.15, vib: [11, 70], am: [11, 0.5], drive: 1.5,
    });
    S.nz({ t: 1.2, k: 'pink', ft: 'bandpass', f: 600, q: 1.5, a: 0.05, d: 0.3, amp: 0.15 });
  },
  snort: (S) => {
    for (const t of [0, 0.22]) {
      const src = S.noise('pink', t, t + 0.3);
      const am = S.gain(0.5);
      S.lfo(28, 0.5, t, t + 0.3, 'square').connect(am.gain);
      S.con(src, S.filter('bandpass', 700 * S.p, 1.5), am, S.env(t, 0.02, t ? 0.35 : 0.5, 0.2), S.out);
      S.nz({ t, k: 'brown', ft: 'lowpass', f: 300, a: 0.02, d: 0.15, amp: 0.3 });
    }
  },
  mount: (S) => {
    creak(S, 0, 0.35, 55, 0.15);
    S.nz({ t: 0.15, k: 'pink', ft: 'lowpass', f: 600, a: 0.01, d: 0.15, amp: 0.35 });
    for (let i = 0; i < 4; i++) S.tone({ t: 0.05 + i * 0.06 + S.r(0, 0.03), f: S.r(5000, 7000), d: 0.08, amp: 0.03 });
    thud(S, 0.2, 120, 70, 0.1, 0.3);
  },

  // a saddle and a bridle, going along
  tack: (S) => {
    creak(S, 0, S.r(0.08, 0.16), S.r(50, 85), 0.06);
    for (let i = 0; i < 2; i++) S.tone({ t: S.r(0, 0.09), f: S.r(4200, 7200), a: 0.001, d: S.r(0.04, 0.09), amp: S.r(0.012, 0.03) });
  },
  breath: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: S.r(620, 760), q: 1.3, a: 0.05, d: 0.16, amp: 0.3 });
    S.nz({ ft: 'bandpass', f: 2300, q: 0.8, a: 0.05, d: 0.12, amp: 0.06 });
  },

  // ---- train
  whistle: (S) => {
    chime(S, 0, [311, 392, 466], 1.15);
    chime(S, 1.35, WHISTLE, 2.1);
  },
  // Sam's hand on the cord: the same notes, long or short (story.ts has the pattern)
  whistle_long: (S) => chime(S, 0, WHISTLE, 0.85),
  whistle_short: (S) => chime(S, 0, WHISTLE, 0.22),
  // the four notes: long, short, short, long
  whistle_1: (S) => chime(S, 0, TUNED[0], 0.85),
  whistle_2: (S) => chime(S, 0, TUNED[1], 0.3),
  whistle_3: (S) => chime(S, 0, TUNED[2], 0.3),
  whistle_4: (S) => chime(S, 0, TUNED[3], 1.7),
  // a hammer on a guide rail, a long way off down the iron
  knock_iron: (S) => {
    S.metal({ t: 0, f: 196, r: [1, 2.76, 5.4, 8.9], amps: [1, 0.55, 0.3, 0.12], amp: 0.5, d: 0.9, click: 0.7 });
    thud(S, 0, 110, 60, 0.08, 0.35);
  },
  train_bell: (S) => {
    for (const t of [0, 0.6]) S.metal({ t, f: 720, r: [1, 2.0, 2.74, 3.8, 5.1], amps: [1, 0.5, 0.4, 0.25, 0.15], amp: 0.3, d: 2.2, click: 0.2 });
  },
  brake_screech: (S) => {
    [2900, 3870, 5100].forEach((f0, i) => {
      const f = f0 * S.r(0.97, 1.03) * S.p;
      const o = S.osc('sine', f, 0, 2.6);
      S.lfo(S.r(5, 8), f * 0.02, 0, 2.6).connect(o.frequency);
      S.con(o, S.env(0, 0.25, 0.08 / (i + 1), 0.8, 1.4), S.out);
    });
    S.nz({ ft: 'bandpass', f: 3500, q: 4, a: 0.2, h: 1.2, d: 0.8, amp: 0.15 });
    S.nz({ k: 'brown', ft: 'lowpass', f: 400, a: 0.2, h: 1.5, d: 0.6, amp: 0.3 });
  },
  coupler_clank: (S) => {
    S.metal({ f: 190, r: [1, 2.3, 3.1, 4.6, 6.2], amp: 0.45, d: 0.6, click: 0.7 });
    thud(S, 0, 120, 60, 0.15, 0.6);
    S.metal({ t: 0.09, f: 230, amp: 0.25, d: 0.4 });
    for (let i = 0; i < 5; i++) S.metal({ t: 0.15 + i * 0.05 + S.r(0, 0.03), f: S.r(1500, 2500), r: [1, 1.7], amp: 0.05, d: 0.08 });
  },
  steam_burst: (S) => {
    S.nz({ ft: 'highpass', f: 1200, ft2: 'peaking', f2: 3500, a: 0.03, h: 0.5, d: 1.1, amp: 0.55 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 600, q: 0.7, a: 0.02, h: 0.3, d: 0.6, amp: 0.3 });
    thud(S, 0, 90, 50, 0.15, 0.3);
  },

  // ---- creatures
  coyote_howl: (S) => {
    const howl = (t: number, k: number, amp: number) => {
      vox(S, {
        t, type: 'triangle', c: [[0, 480 * k], [0.35, 880 * k], [1.4, 900 * k], [2.2, 600 * k]], d: 2.3, amp,
        form: [[1000, 1, 1], [2000, 2, 0.3]], breath: 0.05, vib: [5.5, 14], a: 0.25,
      });
    };
    howl(0, 1, 0.28);
    if (S.v > 0.5) howl(0.55, 1.12, 0.16);
  },
  coyote_yip: (S) => {
    const n = 3 + Math.floor(S.r(0, 3));
    let t = 0;
    for (let i = 0; i < n; i++) {
      const k = S.r(0.9, 1.15);
      vox(S, { t, type: 'triangle', c: [[0, 700 * k], [0.04, 1150 * k], [0.1, 800 * k]], d: 0.12, amp: 0.28, form: [[1100, 1, 1]], breath: 0.15, a: 0.01 });
      t += S.r(0.13, 0.2);
    }
  },
  growl: (S) => vox(S, {
    c: [[0, 85], [0.3, 95], [1.2, 75]], d: 1.2, amp: 0.45,
    form: [[400, 4, 1], [900, 5, 0.5]], breath: 0.4, vib: [17, 15], am: [27, 0.5], drive: 2, a: 0.1,
  }),
  rattle: (S) => {
    const src = S.noise('white', 0, 1.7);
    const am = S.gain(0.5);
    S.lfo(S.r(50, 60), 0.5, 0, 1.7, 'square').connect(am.gain);
    S.con(src, S.filter('highpass', 4000 * S.p), S.filter('peaking', 6500 * S.p, 1, 6), am, S.env(0, 0.15, 0.35, 0.4, 1.0), S.out);
  },
  snake_hiss: (S) => S.nz({ ft: 'highpass', f: 3000, ft2: 'peaking', f2: 6500, a: 0.15, h: 0.45, d: 0.4, amp: 0.35 }),
  wyrm_roar: (S) => {
    const sat = S.shaper(3);
    sat.connect(S.out);
    vox(S, {
      c: [[0, 60], [0.3, 85], [1.8, 50]], d: 2.0, amp: 0.7, extra: [1.5],
      form: [[380, 4, 1], [800, 5, 0.7], [1800, 6, 0.3]], breath: 0.6, vib: [23, 10], am: [19, 0.3], a: 0.15, to: sat,
    });
    S.tone({ f: 38, a: 0.2, h: 1.0, d: 0.8, amp: 0.5 });
    debris(S, 0.1, 1.7, 8, 0.1, 600, 2000);
  },
  wyrm_burst: (S) => {
    const sat = S.shaper(3);
    const bus = S.gain(0.8);
    S.con(sat, bus, S.out);
    S.nz({ k: 'pink', ft: 'lowpass', f: 3000, f1: 300, a: 0.003, d: 1.0, amp: 1.0, to: sat });
    S.tone({ f: 70, f1: 25, sw: 0.6, a: 0.003, d: 0.9, amp: 1.0, to: sat });
    body(S, 520, 0.3, 0.9, 0.002, sat);
    debris(S, 0.05, 2.0, 18, 0.3, 700, 4000);
    S.nz({ t: 0.2, k: 'pink', ft: 'bandpass', f: 2500, q: 0.6, a: 0.2, d: 1.3, amp: 0.2 });
  },
  // the second before a wyrm comes up: shale sliding, then knocking, then all of it at once
  wyrm_stones: (S) => {
    S.nz({ k: 'brown', ft: 'lowpass', f: 260, a: 0.95, d: 0.25, amp: 0.35 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 700, f1: 1300, fd: 1.1, q: 0.8, a: 0.95, d: 0.2, amp: 0.65 });
    for (let i = 0; i < 30; i++) {
      const k = Math.pow(i / 30, 0.65);
      const t = 1.12 * k + S.r(0, 0.03);
      if (i % 5 === 2) body(S, S.r(430, 760), 0.06, 0.5 * (0.3 + 0.7 * k), t);
      else S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(600, 2400), q: S.r(2, 6), a: 0.0005, d: S.r(0.015, 0.06), amp: S.r(0.25, 0.7) * (0.3 + 0.7 * k) });
    }
  },
  // the jaws come open, and the breath goes in
  wyrm_gape: (S) => {
    vox(S, {
      c: [[0, 52], [0.5, 78], [0.95, 118]], d: 0.95, amp: 0.55,
      form: [[440, 4, 1], [950, 5, 0.9], [2100, 6, 0.45]], breath: 1.2, vib: [19, 8], am: [26, 0.55], drive: 2.5, a: 0.4,
    });
    for (let i = 0; i < 6; i++) click(S, 0.08 + i * S.r(0.07, 0.12), S.r(1100, 2300), S.r(0.12, 0.3), 0.02);
  },
  wyrm_snap: (S) => {
    const sat = S.shaper(2.4);
    sat.connect(S.out);
    body(S, 640, 0.09, 1.7, 0, sat);
    thud(S, 0, 135, 48, 0.17, 0.4, sat);
    // (bone on bone, outside the squeeze: the part of it a phone has)
    body(S, 1050, 0.07, 2.7);
    click(S, 0, 3100, 1.5, 0.016);
    for (const t of [0.018, 0.034, 0.057]) click(S, t + S.r(0, 0.006), S.r(1700, 2900), 0.45, 0.014);
    S.nz({ t: 0.05, ft: 'bandpass', f: 1300, f1: 500, q: 0.8, a: 0.03, d: 0.25, amp: 0.25 });
  },
  vulture_screech: (S) => vox(S, {
    c: [[0, 1500], [0.1, 1700], [0.6, 1100]], d: 0.7, amp: 0.25,
    form: [[2200, 3, 1], [3500, 4, 0.6]], breath: 0.5, vib: [32, 120], drive: 2, a: 0.02,
  }),
  bat_squeak: (S) => {
    const n = 3 + Math.floor(S.r(0, 3));
    let t = 0;
    for (let i = 0; i < n; i++) {
      S.tone({ t, f: S.r(5500, 7500), f1: S.r(3500, 4500), a: 0.002, d: 0.03, amp: 0.12 });
      t += S.r(0.05, 0.09);
    }
  },
  crawler_chitter: (S) => {
    const n = 14 + Math.floor(S.r(0, 9));
    let t = 0;
    for (let i = 0; i < n; i++) {
      S.nz({ t, ft: 'bandpass', f: S.r(2000, 4500), q: 6, a: 0.0005, d: 0.015, amp: S.r(0.15, 0.35) });
      if (i % 4 === 0) S.tone({ t, f: 900, f1: 600, d: 0.02, amp: 0.1 });
      t += S.r(0.015, 0.05);
    }
  },
  // two halves of a claw, one just behind the other
  claw_snap: (S) => {
    for (const [t, k] of [[0, 1], [S.r(0.035, 0.06), 0.7]] as const) {
      body(S, S.r(850, 1000), 0.045, 1.3 * k, t);
      click(S, t, S.r(2500, 3300), 0.9 * k, 0.01);
      S.tone({ t, type: 'triangle', f: 430, f1: 260, a: 0.001, d: 0.05, amp: 0.3 * k });
    }
  },
  // eight legs on stone
  scuttle: (S) => {
    const n = 8 + Math.floor(S.r(0, 5));
    let t = 0;
    for (let i = 0; i < n; i++) {
      S.nz({ t, ft: 'bandpass', f: S.r(1300, 3300), q: 3, a: 0.0004, d: 0.013, amp: S.r(0.14, 0.4) });
      t += i % 4 === 3 ? S.r(0.05, 0.075) : S.r(0.02, 0.035);
    }
  },
  // teeth, and what is behind them
  bite_snap: (S) => {
    body(S, 1250, 0.028, 1.2);
    click(S, 0, 3400, 0.8, 0.008);
    click(S, S.r(0.008, 0.016), 2300, 0.5, 0.01);
    vox(S, { t: 0.02, c: [[0, 150], [0.16, 105]], d: 0.18, amp: 0.4, form: [[620, 4, 1], [1250, 5, 0.6]], breath: 0.5, am: [31, 0.5], drive: 2, a: 0.01 });
  },
  cougar_snarl: (S) => vox(S, {
    c: [[0, 160], [0.15, 260], [0.7, 180], [1.0, 140]], d: 1.0, amp: 0.45,
    form: [[700, 4, 1], [1300, 5, 0.7], [2600, 6, 0.3]], breath: 0.9, vib: [31, 30], am: [35, 0.6], drive: 2.5, a: 0.04,
  }),
  queen_roar: (S) => {
    const sat = S.shaper(4);
    const bus = S.gain(0.85);
    S.con(sat, bus, S.out);
    vox(S, {
      c: [[0, 45], [0.6, 62], [3.8, 30]], d: 4.3, amp: 0.8, extra: [1.5, 2.01],
      form: [[300, 3, 1], [650, 4, 0.7], [1400, 5, 0.4]], breath: 0.8, vib: [19, 6], am: [13, 0.25], a: 0.4, to: sat,
    });
    S.tone({ f: 28, f1: 20, a: 0.5, h: 2.5, d: 1.5, amp: 0.9 });
    const sh = S.tone({ t: 0.3, f: 1300, f1: 900, a: 0.8, h: 2, d: 1, amp: 0.05 });
    S.lfo(6, 25, 0.3, 4.5).connect(sh.frequency);
    S.tone({ t: 0.3, f: 1950, f1: 1350, a: 0.8, h: 2, d: 1, amp: 0.025 });
    debris(S, 0.3, 4, 16, 0.2, 500, 3000);
    S.nz({ k: 'brown', ft: 'lowpass', f: 120, a: 0.5, h: 3, d: 1.5, amp: 0.6 });
  },
  // her teeth meet a railway car: iron first, then the planks go, then what is left of it complains
  queen_bite: (S) => {
    const sat = S.shaper(2.5);
    S.con(sat, S.gain(0.8), S.out);
    thud(S, 0, 90, 34, 0.35, 0.6, sat);
    body(S, 520, 0.3, 2, 0, sat);
    S.metal({ f: S.r(240, 330), r: [1, 2.3, 3.9, 5.2, 7.7], amp: 0.4, d: 1.3, click: 0.8 });
    S.metal({ t: S.r(0.05, 0.12), f: S.r(700, 1000), r: [1, 1.7, 2.9], amp: 0.22, d: 0.6, click: 0.5 });
    debris(S, 0.03, 0.9, 16, 0.5, 700, 3600);
    for (let i = 0; i < 3; i++) creak(S, 0.2 + i * S.r(0.16, 0.3), 0.3, S.r(60, 130), 0.3);
  },

  // ---- people
  grunt: (S) => vox(S, { c: [[0, 125], [0.18, 105]], d: 0.2, amp: 0.35, form: F_UH, breath: 0.4, a: 0.015 }),
  pain: (S) => vox(S, { c: [[0, 200], [0.08, 240], [0.4, 150]], d: 0.45, amp: 0.4, form: F_AH, breath: 0.3, drive: 1.5, vib: [9, 6] }),
  death: (S) => {
    vox(S, { c: [[0, 190], [0.15, 170], [0.9, 85]], d: 1.0, amp: 0.4, form: F_OH, breath: 0.6, vib: [6, 5] });
    thud(S, 0.75, 100, 50, 0.2, 0.4);
  },
  shout: (S) => vox(S, { c: [[0, 210], [0.1, 270], [0.45, 230]], d: 0.5, amp: 0.45, form: F_EH, breath: 0.2, drive: 1.8, vib: [6, 5] }),

  // ---- world
  bell_toll: (S) => churchBell(S, 0, 220, 0.45, 7),
  // a small one, rung by hand, twice
  gate_bell: (S) => {
    churchBell(S, 0, 587, 0.16, 2.6);
    churchBell(S, 0.62, 587, 0.13, 3);
  },
  crow: (S) => {
    const n = 2 + Math.floor(S.r(0, 2));
    for (let i = 0; i < n; i++) {
      vox(S, {
        t: i * S.r(0.3, 0.4), c: [[0, 650], [0.06, 720], [0.22, 560]], d: 0.25, amp: 0.25,
        form: [[1100, 3, 1], [2200, 4, 0.5]], breath: 0.7, vib: [45, 60], a: 0.01,
      });
    }
  },
  wind_gust: (S) => {
    const p = S.pan(S.r(-0.7, 0.7));
    p.pan.linearRampToValueAtTime(S.r(-0.7, 0.7), S.at(2.5));
    p.connect(S.out);
    const src = S.noise('pink', 0, 2.7);
    const bp = S.filter('bandpass', 300 * S.p, 1.2);
    bp.frequency.setValueAtTime(300 * S.p, S.at(0));
    bp.frequency.exponentialRampToValueAtTime(900 * S.p, S.at(1.0));
    bp.frequency.exponentialRampToValueAtTime(400 * S.p, S.at(2.5));
    S.con(src, bp, S.env(0, 1.0, 0.45, 1.3, 0.3), p);
    S.nz({ ft: 'bandpass', f: 1100, f1: 1500, fd: 1.1, q: 10, a: 1.0, h: 0.3, d: 1.2, amp: 0.12, to: p });
  },
  thunder_far: (S) => {
    S.nz({ k: 'brown', ft: 'lowpass', f: 350, a: 0.15, d: 1.0, amp: 0.7 });
    const n = 4 + Math.floor(S.r(0, 3));
    for (let i = 0; i < n; i++) {
      S.nz({ t: S.r(0.3, 3.5), k: 'brown', ft: 'lowpass', f: S.r(200, 500), a: S.r(0.1, 0.4), d: S.r(0.8, 1.5), amp: S.r(0.3, 0.6) });
    }
    S.tone({ f: 40, f1: 30, a: 0.2, d: 2, amp: 0.3 });
  },
  creak: (S) => creak(S, 0, S.r(0.6, 1.1), S.r(25, 50), 0.3),
  pick_clink: (S) => {
    S.metal({ f: S.r(2000, 2500), r: [1, 2.6, 4.1], amp: 0.3, d: 0.3, click: 0.4 });
    S.nz({ ft: 'bandpass', f: 1200, q: 2, d: 0.05, amp: 0.2 });
    debris(S, 0.01, 0.2, 3, 0.06, 3000, 7000);
  },
  drip: (S) => {
    const f = S.r(900, 1500);
    S.tone({ f, f1: f * 2.2, sw: 0.03, a: 0.001, d: 0.07, amp: 0.25 });
    S.nz({ ft: 'highpass', f: 4000, a: 0.0003, d: 0.006, amp: 0.05 });
  },
  rockfall: (S) => {
    for (let i = 0; i < 14; i++) {
      const k = Math.pow(Math.random(), 1.3);
      const t = 1.6 * k;
      const amp = (1 - k * 0.7) * S.r(0.3, 0.6);
      S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(500, 2500), q: 1.5, a: 0.001, d: S.r(0.05, 0.15), amp });
      if (i % 3 === 0) S.tone({ t, f: S.r(80, 160), f1: 60, d: 0.1, amp: amp * 0.6 });
    }
    S.nz({ k: 'brown', ft: 'lowpass', f: 250, a: 0.1, h: 0.6, d: 1, amp: 0.5 });
  },
  door: (S) => {
    click(S, 0, 2200, 0.3);
    creak(S, 0.02, 0.55, 35, 0.25);
    thud(S, 0.62, 140, 70, 0.15, 0.6);
    S.nz({ t: 0.62, ft: 'bandpass', f: 500, q: 2, d: 0.12, amp: 0.5 });
    click(S, 0.66, 2600, 0.25);
  },
  batwing: (S) => {
    for (const [t, a] of [[0, 1], [0.42, 0.6], [0.78, 0.36], [1.08, 0.2]] as const) {
      creak(S, t, 0.28, 48, 0.12 * a);
      S.nz({ t: t + 0.2, ft: 'bandpass', f: 640, q: 2.5, a: 0.001, d: 0.06, amp: 0.4 * a });
    }
  },
  chest_open: (S) => {
    S.metal({ f: 900, r: [1, 2.2, 3.5], amp: 0.15, d: 0.2, click: 0.4 });
    creak(S, 0.1, 0.5, 45, 0.2);
    thud(S, 0.65, 130, 70, 0.14, 0.45);
    S.nz({ t: 0.65, ft: 'bandpass', f: 400, q: 2, d: 0.1, amp: 0.3 });
    sparkle(S, 0.7, 4, 0.05);
  },
  glass_break: (S) => {
    S.nz({ ft: 'highpass', f: 2500, a: 0.0005, d: 0.08, amp: 0.7 });
    S.tone({ f: S.r(800, 1100), d: 0.06, amp: 0.25 });
    for (let i = 0; i < 16; i++) {
      S.tone({ t: 0.3 * Math.pow(Math.random(), 1.5), f: S.r(2500, 8000), a: 0.0005, d: S.r(0.05, 0.25), amp: S.r(0.04, 0.12) });
    }
    S.nz({ t: 0.02, ft: 'bandpass', f: 6000, q: 1, a: 0.01, d: 0.35, amp: 0.25 });
    debris(S, 0.25, 0.35, 6, 0.08, 3000, 8000);
  },
  target_ding: (S) => {
    const f = 1046 * S.r(0.98, 1.02);
    S.metal({ f, r: [1, 2.74, 5.1, 7.6], amps: [1, 0.35, 0.15, 0.08], amp: 0.45, d: 1.6, click: 0.3 });
    S.tone({ f: f * 1.003, d: 1.3, amp: 0.15 });
  },

  // ---- one scene each. Their lengths are the picture's: game/foley.ts has the same numbers, by name.
  // she wakes. The air of the gallery goes in, every flame leaning after it, for 1.55 seconds; it stops, and they stand thin
  wicks: (S) => {
    const D = 1.55;
    S.nz({ k: 'brown', ft: 'lowpass', f: 140, f1: 260, fd: D, a: D * 0.88, d: 0.2, amp: 0.7 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 420, f1: 1150, fd: D, q: 1.6, a: D * 0.88, d: 0.16, amp: 0.75 });
    for (let t = S.r(0, 0.05); t < D; t += S.r(0.045, 0.085)) {
      S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(700, 1700), q: 1.6, a: 0.008, d: S.r(0.025, 0.05), amp: (0.08 + (0.3 * t) / D) * S.r(0.5, 1) });
    }
    S.nz({ t: D, ft: 'bandpass', f: 3400, f1: 4300, q: 7, a: 0.12, h: 0.2, d: 0.45, amp: 0.07 });
  },
  // stone that has stuck to stone lets go along a seam, from one end of it to the other
  seam_open: (S) => {
    body(S, 460, 0.07, 1.1);
    thud(S, 0, 92, 41, 0.3, 0.6);
    for (let i = 0; i < 17; i++) {
      const k = i / 17;
      const t = 0.03 + 0.7 * Math.pow(k, 0.8) + S.r(0, 0.018);
      S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(650, 1500) * (1 - 0.3 * k), q: S.r(3, 7), a: 0.0006, d: S.r(0.012, 0.04), amp: S.r(0.3, 0.8) * (1 - 0.55 * k) });
    }
    debris(S, 0.15, 0.6, 12, 0.22, 1400, 5200);
  },
  // the plates over an eye, 1.5 seconds: the weight, the edge of one over the edge of the next (which is what a phone has
  // of it), and all of it home at once. Nothing may ring on after: the next thing is that she sees us
  plates_move: (S) => {
    const D = 1.5;
    const sat = S.shaper(2.2);
    sat.connect(S.out);
    S.tone({ f: 44, f1: 33, sw: D, a: 0.3, h: D - 0.5, d: 0.16, amp: 0.5, to: sat });
    S.nz({ k: 'brown', ft: 'lowpass', f: 170, a: 0.35, h: D - 0.55, d: 0.16, amp: 0.6, to: sat });
    for (let t = 0.04; t < D - 0.16;) {
      const k = t / D;
      S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(480, 620) * (1 + 0.9 * k), f1: S.r(700, 1000) * (1 + 0.6 * k), q: 5, a: 0.02, d: S.r(0.05, 0.09), amp: S.r(0.5, 0.9) * (0.4 + 0.6 * k) });
      if (S.r() < 0.4) S.metal({ t, f: S.r(310, 520), r: [1, 2.4, 4.1, 6.3], amp: S.r(0.03, 0.08), d: 0.25, click: 0.1 });
      t += S.r(0.1, 0.17) * (1 - 0.45 * k);
    }
    body(S, 520, 0.07, 1.3, D - 0.12);
    thud(S, D - 0.12, 84, 38, 0.11, 0.7);
  },
  // small glasses on a bar that has begun to shake: they chatter, walk an inch over the wood, and stand (1.84 seconds)
  glasses: (S) => {
    const D = 1.84;
    const notes = [2350, 2790, 3160, 3720].map((f) => f * S.r(0.98, 1.02));
    for (let t = 0; t < D; t += S.r(0.035, 0.085)) {
      const k = Math.min(1, 0.1 + t / 0.72) * Math.min(1, (D - t) / 0.73);
      S.metal({ t, f: S.pick(notes), r: [1, 2.32], amp: (0.02 + 0.12 * k) * S.r(0.5, 1), d: S.r(0.05, 0.16), click: 0.25 * k });
    }
    S.nz({ t: 0.42, k: 'pink', ft: 'bandpass', f: 900, f1: 1250, q: 2.2, a: 0.1, h: 0.5, d: 0.14, amp: 0.3 });
    body(S, 700, 0.05, 0.45, 1.16);
  },
  // a few people breathe in, and not together
  intake: (S) => {
    for (let i = 0; i < 6; i++) {
      const t = i ? S.r(0.02, 0.3) : 0;
      const d = S.r(0.38, 0.62);
      const f = S.r(620, 1050);
      S.nz({ t, k: 'pink', ft: 'bandpass', f, f1: f * 1.5, q: 2.4, a: d * 0.75, d: d * 0.25, amp: S.r(0.3, 0.5) });
      S.nz({ t, ft: 'bandpass', f: f * 2.9, f1: f * 3.5, q: 1.8, a: d * 0.7, d: d * 0.3, amp: S.r(0.06, 0.12) });
    }
  },

  // the Deacon: the bell's rope takes a weight, strand by strand; its knot goes through a glove; one stroke of a bell with a
  // hand laid on it
  rope: (S) => {
    creak(S, 0, 1.05, 38, 0.34);
    for (let t = 0.02; t < 1.1; t += S.r(0.03, 0.1)) S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(700, 1900), q: 4, a: 0.001, d: S.r(0.008, 0.03), amp: S.r(0.12, 0.4) * (1 - 0.4 * t) });
  },
  knot: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 620, f1: 1500, q: 1.3, a: 0.03, h: 0.1, d: 0.1, amp: 0.8 });
    for (let i = 0; i < 14; i++) click(S, i * 0.016 + S.r(0, 0.004), S.r(1300, 2400), 0.3, 0.008);
    body(S, 480, 0.06, 0.6, 0.23);
  },
  bell_held: (S) => {
    const lp = S.filter('lowpass', 1300, 0.5);
    lp.connect(S.out);
    churchBell(S, 0, 220, 0.34, 3.2, lp);
    body(S, 520, 0.05, 0.4);
  },
  // Boiler Bess: her fire, 3.3 seconds of it; the shovel on the plate; coal; and the haft of the maul caught
  firebox: (S) => {
    S.nz({ k: 'brown', ft: 'lowpass', f: 420, a: 0.05, h: 2, d: 1.2, amp: 0.8 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 640, f1: 520, q: 0.7, a: 0.05, h: 2, d: 1.2, amp: 0.5 });
    for (let t = 0; t < 2.8; t += S.r(0.05, 0.22)) S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(1200, 4200), q: 2, a: 0.0005, d: S.r(0.01, 0.04), amp: S.r(0.1, 0.4) });
  },
  shovel: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 1500, f1: 2700, q: 1.4, a: 0.04, h: 0.05, d: 0.08, amp: 0.6 });
    S.metal({ t: 0.09, f: 410, r: [1, 2.3, 3.9, 5.7], amp: 0.3, d: 0.4, click: 0.6 });
    body(S, 660, 0.06, 0.9, 0.09);
  },
  coal: (S) => {
    for (let i = 0; i < 18; i++) {
      const k = Math.pow(i / 18, 1.5);
      body(S, S.r(480, 1000), S.r(0.02, 0.045), S.r(0.3, 0.75) * (1 - 0.7 * k), 0.62 * k + S.r(0, 0.02));
    }
    S.nz({ k: 'pink', ft: 'bandpass', f: 1500, f1: 700, q: 0.7, a: 0.03, d: 0.45, amp: 0.3 });
  },
  // Ma Hobb: a draw on a cigar; the fire running away down a fuse, to the right; the bars of a cage, shaken
  cigar: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 1100, f1: 1900, q: 1.1, a: 0.5, h: 0.12, d: 0.14, amp: 0.35 });
    for (let t = 0.12; t < 0.75; t += S.r(0.02, 0.07)) S.nz({ t, ft: 'bandpass', f: S.r(2600, 6500), q: 3, a: 0.0005, d: S.r(0.004, 0.014), amp: S.r(0.08, 0.3) });
  },
  fuse_run: (S) => {
    const D = 1.9;
    const pan = S.pan(-0.1);
    S.ramp(pan.pan, 0, -0.1, D, 0.7, false);
    pan.connect(S.out);
    S.nz({ ft: 'bandpass', f: 4200, f1: 1900, q: 0.8, a: 0.03, h: 0.3, d: D - 0.33, amp: 0.55, to: pan });
    for (let t = 0; t < D * 0.8; t += S.r(0.015, 0.05)) S.nz({ t, ft: 'bandpass', f: S.r(2200, 6500), q: 3, a: 0.0005, d: S.r(0.004, 0.02), amp: S.r(0.15, 0.5) * (1 - t / D), to: pan });
  },
  cage: (S) => {
    for (let t = 0; t < 0.62; t += S.r(0.055, 0.095)) {
      S.metal({ t, f: S.r(380, 590), r: [1, 2.76, 5.4], amp: S.r(0.12, 0.26) * (1 - t), d: S.r(0.08, 0.2), click: 0.5 });
      body(S, S.r(560, 760), 0.03, 0.4 * (1 - t), t);
    }
  },
  // the wall with scales: water going down a drain for 2.35 seconds, and the gulp of air at the end; a lamp's bail; one
  // breath of something as long as a street; a gasp; a boot that goes from under somebody; and the grit
  drain: (S) => {
    const D = 2.35;
    S.nz({ k: 'pink', ft: 'bandpass', f: 480, f1: 980, fd: D, q: 1.3, a: 0.15, h: D - 0.4, d: 0.2, amp: 0.45 });
    for (let t = 0; t < D - 0.2; t += S.r(0.05, 0.12)) {
      const f = S.r(420, 760) * (1 + (0.5 * t) / D);
      S.tone({ t, f, f1: f * S.r(1.4, 2), sw: 0.05, a: 0.004, d: S.r(0.03, 0.07), amp: S.r(0.08, 0.22) });
    }
    for (const [t, f, a] of [[D - 0.17, 380, 0.5], [D, 300, 0.7]] as const) {
      S.tone({ t, f, f1: f * 2.6, sw: 0.09, a: 0.006, d: 0.1, amp: a });
      S.nz({ t, k: 'pink', ft: 'bandpass', f: 700, f1: 1500, q: 1.6, a: 0.02, d: 0.1, amp: a });
    }
  },
  bail: (S) => {
    for (const [t, a] of [[0, 1], [0.24, 0.7], [0.43, 0.45]] as const) S.metal({ t, f: S.r(2300, 2600), r: [1, 2.3, 3.7], amp: 0.12 * a, d: 0.09, click: 0.4 * a });
  },
  deep_breath: (S) => {
    S.nz({ k: 'brown', ft: 'lowpass', f: 95, f1: 170, a: 0.85, d: 0.85, amp: 0.95 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 430, f1: 640, fd: 0.9, q: 1.3, a: 0.8, h: 0.05, d: 0.8, amp: 0.6 });
    // (the plates lift on it, one after another, and lie down)
    for (let i = 0; i < 11; i++) S.metal({ t: 0.35 + i * 0.11 + S.r(0, 0.04), f: S.r(900, 1700), r: [1, 2.4, 4.1], amp: S.r(0.015, 0.045), d: S.r(0.04, 0.12), click: 0.12 });
  },
  gasp: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 1100, f1: 1900, q: 2, a: 0.2, d: 0.05, amp: 0.7 });
    S.nz({ ft: 'bandpass', f: 3300, f1: 4600, q: 1.6, a: 0.19, d: 0.05, amp: 0.16 });
  },
  skid: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 950, f1: 560, q: 1.2, a: 0.02, h: 0.14, d: 0.16, amp: 0.8 });
    debris(S, 0.03, 0.45, 12, 0.3, 1100, 4200);
  },
  grit: (S) => debris(S, 0, 1.2, 18, 0.28, 1300, 6000),
  // Tinplate Crowe: the steam he has been letting go is shut off; one tooth of a ratchet
  steam_shut: (S) => {
    S.nz({ ft: 'highpass', f: 1300, a: 0.12, h: 0.12, d: 0.05, amp: 0.4 });
    S.metal({ t: 0.27, f: 520, r: [1, 2.4, 4.4], amp: 0.22, d: 0.2, click: 0.6 });
    body(S, 740, 0.04, 0.8, 0.27);
  },
  ratchet: (S) => {
    click(S, 0, 2300, 0.7);
    body(S, 820, 0.03, 0.8, 0.004);
    S.metal({ t: 0.004, f: 1450, r: [1, 2.3, 3.8], amp: 0.12, d: 0.13 });
  },
  // aboard: a set of points, 0.44 seconds from the lever's weight to the blades home against the rail, and the signal's arm
  // after them; and somebody pulled up by the wrist: the grip, a sleeve, a coat
  points: (S) => {
    creak(S, 0, 0.3, 52, 0.3);
    S.nz({ t: 0.1, k: 'pink', ft: 'bandpass', f: 900, f1: 1900, fd: 0.32, q: 2.2, a: 0.1, h: 0.16, d: 0.06, amp: 0.4 });
    S.metal({ t: 0.44, f: 310, r: [1, 2.3, 3.9, 6.1], amp: 0.32, d: 0.5, click: 0.8 });
    body(S, 520, 0.06, 1.1, 0.44);
    S.metal({ t: 0.56, f: 740, r: [1, 2.4, 4.4], amp: 0.12, d: 0.22, click: 0.5 });
    body(S, 880, 0.04, 0.4, 0.56);
  },
  hauled: (S) => {
    body(S, 620, 0.04, 0.6);
    S.nz({ t: 0.03, k: 'pink', ft: 'bandpass', f: 800, f1: 1700, fd: 0.3, q: 0.9, a: 0.16, h: 0.08, d: 0.16, amp: 0.55 });
    S.nz({ t: 0.26, k: 'pink', ft: 'bandpass', f: 520, f1: 900, q: 0.8, a: 0.08, h: 0.1, d: 0.2, amp: 0.5 });
    for (let i = 0; i < 9; i++) click(S, 0.08 + i * 0.045 + S.r(0, 0.02), S.r(1200, 2200), 0.16, 0.01);
  },
  // the Brass Bell comes down (a ton and a half of it): on the flags of the garth, a bell with a hand on it, and the stone
  // it breaks; over and over on its rim for 2.7 seconds, slower and harder; down the shaft, wall to wall, for a second; and
  // into the padres' water, where it goes on ringing with its mouth full
  bell_crash: (S) => {
    const sat = S.shaper(2);
    sat.connect(S.out);
    thud(S, 0, 88, 34, 0.5, 0.9, sat);
    body(S, 430, 0.12, 1.5, 0, sat);
    S.metal({ f: 196, r: [1, 2.02, 2.41, 3.01, 4.17, 5.43], amp: 0.34, d: 1.5, click: 1, to: sat });
    // (what a phone has of it: the crack of the flags, and the high partials)
    S.nz({ k: 'pink', ft: 'bandpass', f: 1500, f1: 600, q: 0.7, a: 0.001, d: 0.3, amp: 1.5 });
    S.metal({ f: 830, r: [1, 1.42, 2.11, 2.9], amp: 0.3, d: 0.9, click: 1 });
    debris(S, 0.08, 1.3, 26, 0.34, 700, 2800);
  },
  bell_roll: (S) => {
    S.nz({ k: 'brown', ft: 'lowpass', f: 260, a: 0.15, h: 2.1, d: 0.4, amp: 0.7 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 720, f1: 460, fd: 2.6, q: 0.9, a: 0.1, h: 2.1, d: 0.4, amp: 0.6 });
    for (let t = 0.05, i = 0; t < 2.6; t += 0.21 + 0.035 * i++) {
      S.metal({ t, f: 196 * S.r(0.99, 1.01), r: [1, 2.41, 4.17], amp: S.r(0.1, 0.17), d: 0.34, click: 0.7 });
      S.metal({ t, f: S.r(800, 860), r: [1, 1.42, 2.11], amp: 0.1, d: 0.2, click: 0.6 });
      body(S, S.r(420, 560), 0.06, S.r(0.5, 0.9), t);
      debris(S, t, 0.18, 4, 0.12, 900, 2600);
    }
  },
  bell_shaft: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 420, f1: 240, fd: 0.95, q: 0.8, a: 0.5, h: 0.2, d: 0.25, amp: 0.5 });
    for (const [t, v] of [[0.02, 1], [0.34, 0.7], [0.61, 0.5], [0.83, 0.36]] as const) {
      S.metal({ t, f: 196, r: [1, 2.02, 3.01, 4.17], amp: 0.26 * v, d: 0.7, click: 0.9 });
      S.metal({ t, f: 830, r: [1, 1.42, 2.11], amp: 0.22 * v, d: 0.5, click: 0.9 });
      body(S, 470, 0.08, 1.1 * v, t);
      debris(S, t + 0.03, 0.3, 6, 0.16 * v, 800, 2400);
    }
  },
  bell_sunk: (S) => {
    const sat = S.shaper(2);
    sat.connect(S.out);
    thud(S, 0, 92, 32, 0.55, 0.9, sat);
    S.nz({ ft: 'lowpass', f: 4600, f1: 600, a: 0.002, d: 0.55, amp: 0.9, to: sat });
    S.nz({ k: 'pink', ft: 'bandpass', f: 1300, f1: 700, q: 0.6, a: 0.002, d: 0.6, amp: 1.5 });
    body(S, 560, 0.2, 1.5, 0, sat);
    S.nz({ t: 0.25, k: 'pink', ft: 'bandpass', f: 1700, f1: 600, q: 0.6, a: 0.15, d: 1.4, amp: 0.45 });
    // (open for a moment, and then the water shuts over it)
    const lp = S.filter('lowpass', 2600, 0.6);
    lp.frequency.setValueAtTime(2600, S.at(0.25));
    lp.frequency.exponentialRampToValueAtTime(620, S.at(1.5));
    lp.connect(S.out);
    churchBell(S, 0.03, 196, 0.5, 6, lp);
    debris(S, 0.4, 1.8, 18, 0.14, 900, 3000);
    bubbles(S, 0.5, 2.6, 34, 0.13);
  },
  // after it: what is left of the note, under water, and the water against the ring; and a finger down a page of the book
  bell_under: (S) => {
    const lp = S.filter('lowpass', 900, 0.7);
    lp.connect(S.out);
    churchBell(S, 0, 196, 0.22, 2.9, lp);
    for (const t of [0.25, 1.05, 1.95]) S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(520, 700), f1: 380, q: 1.2, a: 0.16, h: 0.05, d: 0.32, amp: 0.2 });
    bubbles(S, 0.1, 2.4, 9, 0.07);
  },
  finger: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 2100, f1: 1500, fd: 2.4, q: 0.9, a: 0.12, h: 2.1, d: 0.12, amp: 0.16 });
    for (let t = 0.05; t < 2.2; t += S.r(0.025, 0.06)) S.nz({ t, k: 'pink', ft: 'bandpass', f: S.r(1500, 3200), q: 2.2, a: 0.001, d: S.r(0.006, 0.016), amp: S.r(0.08, 0.24) });
  },
  // she rises: the rails feel her first; the river lifts, for 1.32 seconds; it breaks; and comes down off her in sheets
  rails: (S) => {
    S.tone({ f: 58, f1: 66, a: 0.6, h: 0.9, d: 0.9, amp: 0.3 });
    for (let t = 0; t < 2.3; t += S.r(0.05, 0.075)) S.metal({ t, f: S.r(520, 560), r: [1, 2.76, 5.4], amp: 0.055 * Math.min(1, 0.3 + t), d: 0.09, click: 0.15 });
  },
  swell: (S) => {
    const D = 1.32;
    S.nz({ k: 'brown', ft: 'lowpass', f: 110, f1: 300, fd: D, a: D * 0.92, d: 0.12, amp: 0.95 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 380, f1: 900, fd: D, q: 0.9, a: D * 0.92, d: 0.1, amp: 0.65 });
    bubbles(S, 0.25, D - 0.3, 20, 0.14);
  },
  breach: (S) => {
    const sat = S.shaper(2.4);
    sat.connect(S.out);
    thud(S, 0, 78, 30, 0.55, 0.9, sat);
    body(S, 540, 0.3, 1.9, 0, sat);
    S.nz({ ft: 'lowpass', f: 6500, f1: 700, a: 0.004, d: 0.9, amp: 0.95, to: sat });
    S.nz({ t: 0.12, k: 'pink', ft: 'bandpass', f: 2100, f1: 900, q: 0.5, a: 0.15, h: 0.3, d: 1.5, amp: 0.6 });
    S.nz({ t: 0.1, k: 'brown', ft: 'lowpass', f: 420, f1: 160, a: 0.2, h: 0.4, d: 1.6, amp: 0.8 });
    debris(S, 0.4, 1.6, 26, 0.24, 800, 3600);
  },
  sheets: (S) => {
    S.nz({ ft: 'bandpass', f: 2600, f1: 1300, q: 0.6, a: 0.12, h: 0.5, d: 1.2, amp: 0.45 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 720, q: 0.8, a: 0.12, h: 0.4, d: 1.1, amp: 0.4 });
    // (over one plate and on to the next)
    for (let i = 0; i < 26; i++) {
      const k = i / 26;
      const f = S.r(700, 1900);
      S.tone({ t: 0.1 + 1.7 * k, f, f1: f * 1.8, sw: 0.03, a: 0.001, d: S.r(0.02, 0.05), amp: S.r(0.04, 0.13) * (1 - 0.7 * k) });
    }
  },
  // she falls: the timbers coming back up; and the wave, at its loudest over us at 1.8 seconds and gone by at 2.2
  beams: (S) => {
    const sat = S.shaper(1.8);
    sat.connect(S.out);
    creak(S, 0, 0.75, 30, 0.6, sat);
    creak(S, 0.12, 0.7, 44, 0.45, sat);
    for (const [t, a] of [[0.72, 1], [0.86, 0.5]] as const) {
      body(S, 470, 0.1, 1.5 * a, t);
      thud(S, t, 88, 42, 0.25, 0.7 * a);
    }
  },
  wave: (S) => {
    S.nz({ k: 'brown', ft: 'lowpass', f: 150, f1: 460, fd: 1.8, a: 1.78, d: 0.55, amp: 0.95 });
    S.nz({ k: 'pink', ft: 'bandpass', f: 420, f1: 1500, fd: 1.8, q: 0.6, a: 1.75, h: 0.08, d: 0.5, amp: 0.85 });
    S.nz({ t: 1.6, ft: 'bandpass', f: 3600, f1: 1700, q: 0.6, a: 0.2, h: 0.08, d: 0.6, amp: 0.35 });
    debris(S, 1.72, 0.6, 14, 0.18, 900, 3000);
  },

  // ---- ui
  ui_click: (S) => {
    S.nz({ ft: 'bandpass', f: 2600, q: 2, a: 0.0005, d: 0.025, amp: 0.25 });
    S.tone({ f: 1600, d: 0.03, amp: 0.08 });
  },
  ui_open: (S) => {
    pluck(S, 0, mtof(74), 0.3, 'steel');
    pluck(S, 0.06, mtof(81), 0.28, 'steel');
    whoosh(S, 0, 0.18, 800, 2500, 1500, 0.06, 1);
  },
  ui_close: (S) => {
    pluck(S, 0, mtof(81), 0.28, 'steel');
    pluck(S, 0.06, mtof(74), 0.3, 'steel');
    whoosh(S, 0, 0.18, 2500, 1500, 700, 0.06, 1);
  },
  ui_equip: (S) => {
    S.nz({ k: 'pink', ft: 'bandpass', f: 1200, f1: 700, q: 1.2, a: 0.02, d: 0.12, amp: 0.3 });
    S.metal({ t: 0.1, f: 2200, r: [1, 1.8, 2.7], amp: 0.15, d: 0.12, click: 0.4 });
    thud(S, 0.1, 200, 120, 0.05, 0.2);
  },
  ui_error: (S) => {
    S.tone({ type: 'square', f: 165, d: 0.1, amp: 0.07, lp: 900 });
    S.tone({ t: 0.12, type: 'square', f: 155, d: 0.16, amp: 0.07, lp: 800 });
  },
  coin: (S) => {
    S.metal({ f: 1975, r: [1, 2.4, 3.9], amp: 0.18, d: 0.25, click: 0.1 });
    S.metal({ t: 0.07, f: 2637, r: [1, 2.4, 3.9], amp: 0.2, d: 0.6 });
  },
  loot: (S) => {
    [74, 77, 81].forEach((m, i) => pluck(S, i * 0.07, mtof(m), 0.22, 'steel'));
    sparkle(S, 0.2, 2, 0.03);
  },
  loot_rare: (S) => {
    [74, 77, 81, 86, 89].forEach((m, i) => pluck(S, i * 0.06, mtof(m), 0.22, 'steel'));
    tubular(S, 0.3, mtof(86), 0.12, 2.5);
    choir(S, 0.25, [74, 78, 81], 0.6, 0.08, 'ah', 0.2, 0.8);
    sparkle(S, 0.35, 5, 0.04);
  },
  quest_accept: (S) => {
    strum(S, 0, [50, 57, 62, 65, 69], 0.25, 'steel');
    tom(S, 0, 90, 0.3);
  },
  quest_progress: (S) => {
    pluck(S, 0, mtof(81), 0.25, 'nylon');
    pluck(S, 0.08, mtof(86), 0.2, 'nylon');
  },
  quest_complete: (S) => {
    strum(S, 0, [45, 52, 57, 61, 64], 0.22, 'steel');
    strum(S, 0.45, [50, 57, 62, 66, 69], 0.26, 'steel');
    tubular(S, 0.45, mtof(74), 0.12, 3);
    timpani(S, 0.45, mtof(38), 0.3);
    whistle(S, 0.5, mtof(81), 0.7, 0.12, mtof(76));
  },
  level_up: (S) => {
    timpRoll(S, 0, mtof(38), 0.28, 0.1, 0.35);
    brass(S, 0, mtof(69), 0.11, 0.25);
    brass(S, 0.14, mtof(69), 0.11, 0.25);
    for (const m of [62, 66, 69, 74]) brass(S, 0.28, mtof(m), 1.2, 0.16);
    timpani(S, 0.28, mtof(38), 0.5);
    cymbalCrash(S, 0.28, 0.12);
    tubular(S, 0.28, mtof(86), 0.1);
  },
  discover: (S) => {
    pluck(S, 0, mtof(38), 0.35, 'steel');
    whistle(S, 0.1, mtof(69), 0.3, 0.16);
    whistle(S, 0.45, mtof(74), 0.3, 0.16, mtof(69));
    whistle(S, 0.8, mtof(76), 1.2, 0.16, mtof(74));
    choir(S, 0.2, [62, 69, 74], 1, 0.1, 'oo', 0.6, 1.5);
    tubular(S, 0.8, mtof(76), 0.06, 3);
  },
  duel_bell: (S) => churchBell(S, 0, 330, 0.4, 5),
  duel_draw: (S) => {
    S.nz({ ft: 'highpass', f: 1000, a: 0.0005, d: 0.05, amp: 0.5 });
    for (const m of [57, 60, 63, 69]) brass(S, 0, mtof(m), 0.5, 0.2);
    timpani(S, 0, mtof(33), 0.7);
    const o = S.tone({ type: 'sawtooth', f: 1760, f1: 1700, a: 0.01, d: 1.2, amp: 0.06, lp: 4000 });
    S.lfo(6, 20, 0, 1.3).connect(o.frequency);
    cymbalCrash(S, 0, 0.2);
  },
  heartbeat: (S) => heart(S, 0, 0.6),
  heal: (S) => {
    [74, 78, 81, 86].forEach((m, i) => S.tone({ t: i * 0.07, f: mtof(m), a: 0.02, d: 0.5, amp: 0.08 }));
    S.nz({ ft: 'bandpass', f: 6000, q: 1, a: 0.1, d: 0.5, amp: 0.05 });
  },
  xp_tick: (S) => S.tone({ f: 2600, d: 0.04, amp: 0.07 }),
};

// ---------------------------------------------------------------- metadata

const base = { prio: 5, range: 60, ref: 4, send: 0.2, vol: 1, pv: 0.05, duck: 0, loose: 0.7 };
type Meta = Partial<Omit<SfxDef, 'fn'>>;
const GUN: Meta = { prio: 9, range: 250, ref: 12, send: 0.6, pv: 0.04, duck: 0.3 };
const MECH: Meta = { prio: 6, range: 25, ref: 2, send: 0.1, pv: 0.04, vol: 0.8 };
const IMPACT: Meta = { prio: 7, range: 90, ref: 5, send: 0.25, pv: 0.1 };
const MELEE: Meta = { prio: 7, range: 40, ref: 3, send: 0.15, pv: 0.08 };
const STEP: Meta = { prio: 2, range: 30, ref: 2.5, send: 0.06, pv: 0.1, vol: 0.7 };
const CREATURE: Meta = { prio: 6, range: 160, ref: 10, send: 0.45, pv: 0.08 };
const PERSON: Meta = { prio: 6, range: 60, ref: 4, send: 0.2, pv: 0.12 };
/** Heard from where the picture is, not from a place in the world. */
const STAGE: Meta = { prio: 9, range: 1e9, ref: 1e9, send: 0.1, pv: 0.02, loose: 0.3 };
const UI: Meta = { prio: 10, range: 1e9, ref: 1e9, send: 0, pv: 0, vol: 0.8, loose: 0 };
const STINGER: Meta = { ...UI, send: 0.25, duck: 0.6, tuned: true };

const META: Partial<Record<SfxName, Meta>> = {
  shot_revolver: GUN,
  shot_lever: { ...GUN, send: 0.65 },
  shot_coachgun: { ...GUN, send: 0.7, duck: 0.35 },
  shot_buffalo: { ...GUN, prio: 10, send: 0.85, duck: 0.45, ref: 16 },
  // (a stream: it holds the tune down gently and steadily, and does not make it duck nine times a second)
  shot_crank: { ...GUN, send: 0.5, duck: 0.14, vol: 0.85 }, shot_watch: { ...GUN, send: 0.55, duck: 0.2 },
  crank_up: { ...MECH, prio: 7, range: 40, vol: 0.9 }, crank_down: { ...MECH, prio: 7, range: 40, vol: 0.9 },
  drum_catch: MECH, drum_off: MECH, drum_seat: { ...MECH, prio: 7 }, drum_wind: MECH, reload_crank: MECH,
  gavel: { prio: 9, range: 120, ref: 8, send: 0.6, pv: 0.01, loose: 0.2 },
  dry_fire: MECH, hammer_cock: MECH, lever_cycle: MECH,
  reload_revolver: MECH, reload_lever: MECH, reload_coachgun: MECH, reload_buffalo: MECH,
  shell_drop: { ...MECH, prio: 3, pv: 0.1, vol: 0.6 },
  bullet_whiz: { prio: 8, range: 40, ref: 6, send: 0.1, pv: 0.12 },
  ricochet: { ...IMPACT, range: 150, send: 0.45, pv: 0.15 },
  impact_flesh: { ...IMPACT, yields: 0.5 }, impact_tin: { ...IMPACT, send: 0.35 }, impact_rock: IMPACT, impact_wood: IMPACT,
  swing_light: MELEE, swing_heavy: MELEE, hit_slash: MELEE, hit_blunt: MELEE, hit_pick: MELEE,
  maul_slam: { ...MELEE, prio: 8, range: 90, send: 0.4, duck: 0.2 },
  block_clang: { ...MELEE, send: 0.3 },
  step_sand: STEP, step_rock: STEP, step_wood: STEP, step_metal: STEP,
  jump: { ...STEP, prio: 4 }, land: { ...STEP, prio: 4 }, land_hard: { ...STEP, prio: 6, vol: 1 },
  roll: { ...STEP, prio: 4 }, ladder: STEP, splash: { ...STEP, prio: 5, range: 50, vol: 1 },
  fuse_light: { prio: 6, range: 40, ref: 3, send: 0.15 },
  explosion: { prio: 10, range: 250, ref: 25, send: 0.9, pv: 0.06, duck: 0.6 },
  explosion_far: { prio: 7, range: 250, ref: 60, send: 0.7, pv: 0.1 },
  lariat_throw: MELEE, lariat_snap: MELEE,
  step_water: { ...STEP, vol: 0.8 },
  hoof: { ...STEP, prio: 3, range: 60, ref: 4, vol: 0.8 }, hoof_rock: { ...STEP, prio: 3, range: 80, ref: 4, vol: 0.8, send: 0.12 }, hoof_wood: { ...STEP, prio: 3, range: 80, ref: 4, vol: 0.85, send: 0.1 },
  whinny: { ...CREATURE, range: 120 }, snort: { ...CREATURE, range: 40, ref: 3 }, mount: { ...MECH, range: 30 },
  mare_bell: { ...STEP, prio: 2, range: 34, ref: 3, vol: 0.7, pv: 0.01, send: 0.1 }, piano_roll: { prio: 6, range: 44, ref: 5, send: 0.2, pv: 0, loose: 0, vol: 0.8 },
  // (both stand at three metres where the piano does, so that a line spoken beside them is clear)
  fiddle_reel: { prio: 5, range: 40, ref: 5, send: 0.25, pv: 0, loose: 0, vol: 0.31 }, fiddle_tune: { prio: 6, range: 44, ref: 6, send: 0.3, pv: 0, loose: 0, duck: 0.35, vol: 0.29 },
  tack: { ...STEP, prio: 1, range: 14 }, breath: { ...STEP, prio: 1, range: 18, pv: 0.12 },
  whistle_long: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0, duck: 0.15, loose: 0, vol: 0.8 },
  whistle_1: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0, duck: 0.15, loose: 0, vol: 0.8 }, whistle_2: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0, duck: 0.15, loose: 0, vol: 0.8 },
  whistle_3: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0, duck: 0.15, loose: 0, vol: 0.8 }, whistle_4: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0, duck: 0.15, loose: 0, vol: 0.8 },
  whistle_short: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0, duck: 0.1, loose: 0, vol: 0.8 },
  knock_iron: { prio: 9, range: 60, ref: 12, send: 1, pv: 0.02, loose: 0.15 },
  whistle: { prio: 9, range: 250, ref: 40, send: 0.9, pv: 0.01, duck: 0.15, loose: 0 },
  train_bell: { prio: 7, range: 150, ref: 15, send: 0.5, pv: 0.01, loose: 0.1 },
  brake_screech: { prio: 7, range: 200, ref: 20, send: 0.5, pv: 0.03 },
  coupler_clank: { prio: 6, range: 120, ref: 10, send: 0.4 },
  steam_burst: { prio: 6, range: 120, ref: 10, send: 0.3 },
  coyote_howl: { ...CREATURE, range: 250, send: 0.8 }, coyote_yip: CREATURE,
  growl: CREATURE, rattle: { ...CREATURE, range: 30, ref: 3, send: 0.1 }, snake_hiss: { ...CREATURE, range: 25, ref: 3 },
  wyrm_roar: { ...CREATURE, prio: 8, range: 220, ref: 20, send: 0.6, duck: 0.2 },
  wyrm_burst: { ...CREATURE, prio: 9, range: 220, ref: 20, send: 0.7, duck: 0.35 },
  wyrm_stones: { ...CREATURE, prio: 9, range: 120, ref: 14, send: 0.35 },
  wyrm_gape: { ...CREATURE, prio: 8, range: 90, ref: 10, send: 0.35 },
  wyrm_snap: { ...CREATURE, prio: 9, range: 120, ref: 12, send: 0.5, duck: 0.15 },
  claw_snap: { ...CREATURE, prio: 8, range: 60, ref: 6, send: 0.35, vol: 1.5 },
  scuttle: { ...CREATURE, prio: 3, range: 30, ref: 4, send: 0.25, pv: 0.15 },
  bite_snap: { ...CREATURE, prio: 8, range: 60, ref: 6, send: 0.2 },
  chain: { prio: 7, range: 30, ref: 3, send: 0.12, pv: 0.06 },
  fall_air: { prio: 9, range: 1e9, ref: 1e9, send: 0, pv: 0 },
  plunge: { prio: 10, range: 1e9, ref: 1e9, send: 0.1, pv: 0.03, duck: 0.5 },
  vulture_screech: { ...CREATURE, range: 200, send: 0.7 },
  bat_squeak: { ...CREATURE, range: 40, ref: 3, pv: 0.15 },
  crawler_chitter: { ...CREATURE, range: 50, ref: 4 },
  cougar_snarl: CREATURE,
  queen_roar: { prio: 10, range: 250, ref: 50, send: 0.9, pv: 0.03, vol: 1, duck: 0.5 },
  queen_bite: { prio: 10, range: 200, ref: 18, send: 0.5, pv: 0.06, vol: 1, duck: 0.35 },
  grunt: PERSON, pain: { ...PERSON, yields: 0.4 }, death: PERSON, shout: { ...PERSON, range: 100, send: 0.35 },
  bell_toll: { prio: 7, range: 250, ref: 40, send: 0.8, pv: 0.005, loose: 0.1, yields: 0.6 },
  gate_bell: { prio: 4, range: 130, ref: 16, send: 0.6, pv: 0.005, loose: 0.1, yields: 0.6 },
  crow: { ...CREATURE, range: 150, send: 0.5 },
  wind_gust: { prio: 3, range: 1e9, ref: 1e9, send: 0.1, pv: 0.15 },
  thunder_far: { prio: 6, range: 1e9, ref: 1e9, send: 0.5, pv: 0.15 },
  creak: { prio: 3, range: 40, ref: 3, send: 0.2, pv: 0.15 },
  pick_clink: { prio: 4, range: 80, ref: 5, send: 0.4, pv: 0.08 },
  drip: { prio: 2, range: 50, ref: 3, send: 0.7, pv: 0.15 },
  rockfall: { prio: 6, range: 200, ref: 15, send: 0.6, pv: 0.1 },
  door: { prio: 5, range: 40, ref: 3, send: 0.2 }, batwing: { prio: 5, range: 40, ref: 3, send: 0.1 },
  chest_open: { prio: 7, range: 30, ref: 3, send: 0.2 },
  glass_break: { ...IMPACT, prio: 8, range: 120, send: 0.35 },
  target_ding: { ...IMPACT, prio: 8, range: 200, send: 0.5, pv: 0.03 },
  wicks: { ...STAGE, send: 0.5 }, seam_open: { ...STAGE, send: 0.8 }, plates_move: { ...STAGE, send: 0.45 },
  glasses: STAGE, intake: { ...STAGE, send: 0.6 },
  rope: { ...STAGE, send: 0.3 }, knot: { ...STAGE, send: 0.25 }, bell_held: { ...STAGE, send: 0.8, pv: 0 },
  firebox: STAGE, shovel: STAGE, coal: STAGE, cigar: STAGE, fuse_run: STAGE, cage: { ...STAGE, send: 0.3 },
  drain: { ...STAGE, send: 0.4 }, bail: { ...STAGE, send: 0.4 }, deep_breath: { ...STAGE, send: 0.8 },
  gasp: { ...STAGE, send: 0.5 }, skid: { ...STAGE, send: 0.4 }, grit: { ...STAGE, send: 0.5 },
  steam_shut: { ...STAGE, send: 0.3 }, ratchet: { ...STAGE, send: 0.6 }, points: { ...STAGE, send: 0.5 }, hauled: { ...STAGE, send: 0.2 },
  bell_crash: { prio: 10, range: 250, ref: 18, send: 0.8, pv: 0.02, duck: 0.4, loose: 0.2, yields: 0.7 },
  bell_roll: { prio: 9, range: 200, ref: 14, send: 0.5, pv: 0.02, loose: 0.2, yields: 0.5 },
  bell_shaft: { prio: 9, range: 200, ref: 14, send: 0.9, pv: 0.02, loose: 0.2 },
  bell_sunk: { prio: 10, range: 250, ref: 18, send: 1, pv: 0.01, duck: 0.3, loose: 0.2 },
  bell_under: { ...STAGE, send: 0.8, pv: 0 }, finger: { ...STAGE, send: 0.08 },
  rails: STAGE, swell: STAGE, breach: { ...STAGE, send: 0.6, duck: 0.4 }, sheets: { ...STAGE, send: 0.3 },
  beams: { ...STAGE, send: 0.4 }, wave: { ...STAGE, send: 0.2 },
  ui_click: UI, ui_open: UI, ui_close: UI, ui_equip: UI, ui_error: UI,
  coin: { ...UI, pv: 0.03 }, loot: { ...UI, tuned: true }, loot_rare: { ...UI, duck: 0.3, tuned: true },
  quest_accept: { ...STINGER, duck: 0.3 }, quest_progress: { ...UI, tuned: true }, quest_complete: STINGER,
  level_up: STINGER, discover: STINGER,
  duel_bell: { ...STINGER, send: 0.6, tuned: false }, duel_draw: { ...STINGER, send: 0.4, duck: 0.8, tuned: false },
  heartbeat: { ...UI, vol: 0.9 }, heal: UI, xp_tick: { ...UI, vol: 0.5 },
};

/** Words called out across the ground by a common foe: the canyon answers them, and a gun goes over them. */
export const CALL: Omit<SfxDef, 'fn'> = { ...base, prio: 8, range: 90, ref: 8, send: 0.35, pv: 0, loose: 0 };

/** A remark in passing: across a room or a street, no further, and everything else goes on. */
export const REMARK: Omit<SfxDef, 'fn'> = { ...base, prio: 6, range: 30, ref: 4, send: 0.12, pv: 0, loose: 0 };

/** The recording if it is here, the code-made sound if it is not. */
function withRec(rec: (typeof REC)[SfxName], made: Recipe): Recipe {
  return rec ? (S) => void (recorded(S, rec) || made(S)) : made;
}

export const SFX: Record<SfxName, SfxDef> = Object.fromEntries(
  (Object.keys(R) as SfxName[]).map((k) => [k, { ...base, ...META[k], fn: withRec(REC[k], R[k]) }]),
) as Record<SfxName, SfxDef>;
