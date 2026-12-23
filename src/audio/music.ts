// Generative-but-composed score in D minor/dorian. A lookahead sequencer
// (16th-note grid, ~0.2 s ahead) drives per-state layers; states crossfade.
import { Core, Fx, report } from './core';
import {
  anvil, bowed, bowedMetal, brass, brushSwish, brushTick, choir, cymbalCrash, cymbalSwell, drone, heart,
  lowString, mtof, musicBox, piano, pluck, snare, strum, timpani, timpRoll, tom, tremolo, tubular, voicing, whistle,
} from './instruments';
import type { MadeState as MusicState } from './types';

const AHEAD = 0.2;

interface Chord {
  /** Root in the D3 octave region. */
  r: number;
  iv: readonly number[];
}
const Dm: Chord = { r: 50, iv: [0, 3, 7] };
const C: Chord = { r: 48, iv: [0, 4, 7] };
const Bb: Chord = { r: 46, iv: [0, 4, 7] };
const A: Chord = { r: 45, iv: [0, 4, 7] };
const A7: Chord = { r: 45, iv: [0, 4, 7, 10] };
const Gm: Chord = { r: 43, iv: [0, 3, 7] };

/** [startStep, lengthSteps, midi] */
type Phrase = readonly (readonly [number, number, number])[];

// Whistle phrases for explore, written against Dm Dm C C | Bb Bb A A.
const EXPLORE_A: Phrase[] = [
  [[0, 3, 69], [3, 1, 72], [4, 12, 74], [16, 2, 72], [18, 2, 69], [20, 10, 67], [30, 2, 65], [32, 6, 64], [38, 2, 65], [40, 16, 67]],
  [[0, 8, 62], [8, 4, 65], [12, 4, 69], [16, 14, 74], [30, 2, 72], [32, 4, 72], [36, 4, 67], [40, 16, 64]],
];
const EXPLORE_B: Phrase[] = [
  [[0, 4, 74], [4, 4, 77], [8, 8, 74], [16, 2, 72], [18, 2, 70], [20, 12, 65], [32, 2, 69], [34, 2, 73], [36, 20, 76]],
  [[0, 6, 70], [6, 2, 69], [8, 8, 65], [16, 8, 62], [24, 8, 65], [32, 16, 64], [48, 8, 61]],
];
// Heroic call for combat, against Dm Dm Bb A (bars 4..7 of the cycle).
const CALL: Phrase = [[0, 2, 69], [2, 2, 69], [4, 8, 74], [12, 2, 72], [14, 2, 74], [16, 8, 77], [24, 4, 76], [28, 4, 74], [32, 8, 74], [40, 8, 70], [48, 16, 73]];
// Pocket-watch chime (two bars of eighths; 0 = rest).
const WATCH = [81, 86, 85, 81, 77, 79, 76, 0, 77, 76, 74, 73, 74, 0, 0, 0];

interface Run {
  st: MusicState;
  def: StateDef;
  gain: GainNode;
  send: GainNode;
  step: number;
  next: number;
  tempo: number;
  dieAt: number;
  d: Record<string, number>;
}

interface StepCtx {
  m: Music;
  run: Run;
  /** Absolute time of this step. */
  t: number;
  /** Seconds per 16th at the current tempo. */
  sd: number;
  s: number;
  bar: number;
  ch: Chord;
  /** Node group at this step's time (created on demand). */
  fx(offset?: number): Fx;
}

interface StateDef {
  bpm: number;
  prog: readonly Chord[];
  /** Bars per chord. */
  bpc: number;
  send: number;
  fade: number;
  /** Turned up or down against the others (the town and the mine are written thin). */
  level?: number;
  swing?: number;
  step?(c: StepCtx): void;
  enter?(m: Music, run: Run, t: number): void;
  tick?(m: Music, run: Run, from: number, to: number): void;
}

const chance = (p: number) => Math.random() < p;
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

function arpNote(ch: Chord, idx: number): number {
  const r = ch.r;
  return [r, r + ch.iv[2], r + 12, r + 12 + ch.iv[1], r + 19][idx];
}

function playPhrase(c: StepCtx, ph: Phrase, amp: number, transpose = 0, inst: 'whistle' | 'ocarina' | 'brass' = 'whistle'): void {
  let prev: number | undefined;
  for (const [st, len, m] of ph) {
    const S = c.fx(st * c.sd);
    const f = mtof(m + transpose);
    const d = len * c.sd * 0.95;
    if (inst === 'brass') brass(S, 0, f, d, amp);
    else whistle(S, 0, f, d, amp, prev !== undefined && Math.abs(prev - f) > 1 ? prev : undefined, undefined, inst === 'ocarina');
    prev = f;
  }
}

function gallop(c: StepCtx, lo = 85, hi = 120): void {
  const b = c.s % 4;
  if (b > 2) return;
  const S = c.fx();
  tom(S, 0, b === 2 ? lo : hi, b === 2 ? 0.5 : 0.28);
  lowString(S, 0, mtof(c.ch.r - 12 + (b === 2 ? 0 : 12)), b === 2 ? 0.2 : 0.12, b === 2 ? 0.22 : 0.1);
}

function combatLayers(c: StepCtx): void {
  const { s, bar, ch } = c;
  gallop(c);
  if (s === 0) {
    const S = c.fx();
    const trem = tremolo(S, 0, c.sd * 16, 7.5, 0.9);
    strum(S, 0, [ch.r + 12, ch.r + 12 + ch.iv[1], ch.r + 12 + ch.iv[2], ch.r + 24], 0.13, 'electric', 0.012, true, trem);
  }
  if (s === 10 && bar % 2 === 1) {
    const S = c.fx();
    const trem = tremolo(S, 0, c.sd * 6, 7.5, 0.9);
    strum(S, 0, [ch.r + 12, ch.r + 12 + ch.iv[2], ch.r + 24], 0.1, 'electric', 0.01, false, trem);
  }
  if (bar % 2 === 1 && s >= 12) {
    const k = (s - 12) / 4;
    const S = c.fx();
    snare(S, 0, 0.05 + 0.15 * k);
    snare(S, c.sd / 2, 0.06 + 0.15 * k);
  }
  if (s === 8 && bar % 4 === 2 && chance(0.7)) anvil(c.fx(), 0, 0.07);
  if (s === 0 && bar % 4 === 0) {
    const S = c.fx();
    for (const m of [ch.r - 12, ch.r - 5, ch.r]) brass(S, 0, mtof(m), c.sd * 14, 0.07);
  }
}

const STATES: Partial<Record<MusicState, StateDef>> = {
  explore: {
    bpm: 76, prog: [Dm, Dm, C, C, Bb, Bb, A, A], bpc: 1, send: 0.55, fade: 2.5,
    step(c) {
      const { s, bar, ch } = c;
      const map: Record<number, number> = { 0: 0, 4: 1, 6: 2, 8: 3, 10: 2, 12: 4 };
      const idx = map[s];
      if (idx !== undefined) {
        const prob = s === 0 ? (bar % 2 ? 0.75 : 1) : 0.5;
        if (chance(prob)) pluck(c.fx(), 0, mtof(arpNote(ch, idx)), s === 0 ? 0.22 : 0.15, 'nylon');
      }
      if (s === 0 && bar % 2 === 0) {
        if (chance(0.7)) choir(c.fx(), 0, voicing(ch.r, ch.iv, 60, 70), c.sd * 32, 0.05, chance(0.5) ? 'oo' : 'ah', 1.5, 2);
        pluck(c.fx(), 0, mtof(ch.r - 12), 0.18, 'steel');
      }
      const cyc = bar % 8;
      if (s === 0 && (cyc === 0 || cyc === 4)) {
        const d = c.run.d;
        const quiet = (d.quiet ?? 0) >= 1;
        if (quiet || chance(0.5)) {
          d.quiet = 0;
          const ph = pick(cyc === 0 ? EXPLORE_A : EXPLORE_B);
          const low = chance(0.25);
          playPhrase(c, ph, low ? 0.14 : 0.11, low ? -12 : 0, low ? 'ocarina' : 'whistle');
        } else d.quiet = (d.quiet ?? 0) + 1;
      }
    },
  },
  town: {
    bpm: 112, prog: [Dm, Gm, Dm, A7, Dm, Gm, A7, Dm], bpc: 1, send: 0.18, fade: 2, level: 1.8, swing: 0.16,
    step(c) {
      const { s, ch } = c;
      const S = () => c.fx();
      if (s === 0) piano(S(), 0, mtof(ch.r - 12), c.sd * 3, 0.3);
      if (s === 8) piano(S(), 0, mtof(ch.r - 12 + 7), c.sd * 3, 0.26);
      if (s === 4 || s === 12) {
        const g = S();
        for (const m of voicing(ch.r, ch.iv, 62, 73)) piano(g, 0, mtof(m), c.sd * 1.5, 0.11);
      }
      const probs: Record<number, number> = { 0: 0.85, 2: 0.45, 3: 0.25, 4: 0.55, 6: 0.65, 8: 0.8, 10: 0.5, 11: 0.25, 12: 0.55, 14: 0.65 };
      const p = probs[s];
      if (p !== undefined && chance(p)) {
        const d = c.run.d;
        const cur = d.mel ?? 74;
        const tones = voicing(ch.r, ch.iv, 67, 86);
        const scale = ch === A7 ? [67, 69, 70, 73, 74, 76, 77, 79, 81, 82, 85, 86] : [67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84, 86];
        const pool = (s % 4 === 0 ? tones : scale).filter((m) => Math.abs(m - cur) <= 5 && m !== cur);
        const n = pool.length ? pick(pool) : pick(tones);
        d.mel = n;
        piano(S(), 0, mtof(n), c.sd * 1.8, 0.16);
      }
      if (s === 4 || s === 12) brushSwish(S(), 0, 0.07);
      else if (s % 2 === 0) brushTick(S(), 0, 0.03);
      if (s === 0) tom(S(), 0, 70, 0.1);
    },
  },
  combat: {
    bpm: 150, prog: [Dm, Dm, Bb, A], bpc: 1, send: 0.25, fade: 1.2, level: 0.85,
    step(c) {
      combatLayers(c);
      if (c.s === 0 && c.bar % 8 === 4 && chance(0.7)) playPhrase(c, CALL, 0.06, 0, 'brass');
    },
  },
  boss: {
    bpm: 138, prog: [Dm, Bb, Gm, A], bpc: 1, send: 0.35, fade: 1.5,
    step(c) {
      combatLayers(c);
      const { s, bar, ch } = c;
      if (s === 0 || s === 8) timpani(c.fx(), 0, mtof(ch.r - 12 + (s === 8 ? 7 : 0)), s === 0 ? 0.4 : 0.28);
      if (s === 0 && bar % 2 === 0) tubular(c.fx(), 0, mtof(ch.r + 24), 0.09, 4);
      if (s === 0) choir(c.fx(), 0, voicing(ch.r, ch.iv, 57, 69), c.sd * 15, 0.07, 'ah', 0.4, 0.8);
      if (s === 0 && bar % 8 === 7) cymbalSwell(c.fx(), 0, c.sd * 15, 0.08);
      if (s === 0 && bar % 8 === 0) cymbalCrash(c.fx(), 0, 0.07);
    },
  },
  duel: {
    bpm: 72, prog: [Dm], bpc: 1, send: 0.6, fade: 1.5,
    step(c) {
      const { s, bar, run } = c;
      if (s === 0) run.tempo = Math.max(0.5, run.tempo * 0.955);
      if (s % 2 === 0) {
        const n = WATCH[((bar % 2) * 8) + s / 2];
        if (n) musicBox(c.fx(), 0, mtof(n), 0.1);
      } else musicBox(c.fx(), 0, 5200, 0.006);
      if (s === 0 && bar % 4 === 0) {
        bowed(c.fx(), 0, mtof(bar % 8 === 4 ? 58 : 57), c.sd * 64, 0.06, 2);
        if (bar % 8 === 0) bowed(c.fx(), 0, mtof(38), c.sd * 128, 0.05, 3);
      }
    },
    tick(m, run, from, to) {
      const d = run.d;
      if (d.heart === undefined) {
        d.heart = from + 0.5;
        d.hi = 0.95;
      }
      if (d.heart < from - 0.25) d.heart = from;
      while (d.heart < to) {
        heart(m.fx(run, d.heart), 0, 0.32);
        d.hi = Math.max(0.58, d.hi * 0.985);
        d.heart += d.hi;
      }
    },
  },
  mine: {
    bpm: 52, prog: [Dm, Dm, Bb, A], bpc: 2, send: 0.7, fade: 3, level: 1.5,
    step(c) {
      const { s, bar } = c;
      if (s === 0 && bar % 4 === 0) drone(c.fx(), 0, mtof(26), c.sd * 64, 0.12);
      if (s === 0 && bar % 2 === 1 && chance(0.55)) bowedMetal(c.fx(), 0, mtof(pick([74, 77, 81, 75, 70])), c.sd * 32, 0.025);
      if ((s === 0 || s === 6 || s === 10) && chance(0.22)) pluck(c.fx(), 0, mtof(pick([50, 53, 55, 57, 60, 62, 65])), 0.16, 'nylon');
      if (s === 0 && bar % 4 === 2 && chance(0.5)) timpani(c.fx(), 0, mtof(38), 0.22);
    },
  },
  victory: {
    bpm: 100, prog: [Dm], bpc: 1, send: 0.4, fade: 0.15,
    enter(m, run, t) {
      const S = m.fx(run, t);
      const trip = 0.13;
      for (let i = 0; i < 3; i++) brass(S, i * trip, mtof(69), trip * 0.8, 0.22);
      timpRoll(S, 0, mtof(38), 0.4, 0.08, 0.3);
      const chord = (at: number, ms: readonly number[], d: number, amp: number) => ms.forEach((x) => brass(S, at, mtof(x), d, amp));
      chord(0.4, [58, 62, 65, 70], 0.42, 0.13);
      chord(0.9, [60, 64, 67, 72], 0.42, 0.13);
      chord(1.4, [62, 66, 69, 74], 2.2, 0.15);
      chord(1.4, [38, 50], 2.2, 0.12);
      timpani(S, 1.4, mtof(38), 0.55);
      cymbalCrash(S, 1.4, 0.12);
      tubular(S, 1.4, mtof(74), 0.12, 4);
      choir(S, 1.4, [62, 66, 69, 74], 1.6, 0.08, 'ah', 0.4, 1.5);
      strum(S, 1.4, [50, 57, 62, 66, 69, 74], 0.22, 'steel', 0.025);
    },
  },
};

export class Music {
  private runs: Run[] = [];
  private voices: { S: Fx; run: Run }[] = [];
  state: MusicState = 'silence';
  private prev: MusicState = 'silence';
  private returnAt = 0;

  constructor(private core: Core, private out: AudioNode, private hall: AudioNode) {}

  fx(run: Run, t: number): Fx {
    const S = new Fx(this.core, run.gain, t);
    this.voices.push({ S, run });
    return S;
  }

  set(st: MusicState, now: number): void {
    if (st === this.state) return;
    if (st === 'victory') {
      if (this.state !== 'victory') this.prev = this.state;
      this.returnAt = now + 5.2;
    } else this.returnAt = 0;
    const def = STATES[st];
    const fadeOut = def ? Math.max(0.6, def.fade) : 2;
    for (const run of this.runs) {
      if (run.dieAt) continue;
      run.gain.gain.cancelScheduledValues(now);
      run.gain.gain.setValueAtTime(run.gain.gain.value, now);
      run.gain.gain.setTargetAtTime(0, now, fadeOut / 3);
      run.dieAt = now + fadeOut * 1.6 + 0.2;
    }
    this.state = st;
    if (!def) return;
    const ctx = this.core.ctx;
    const gain = ctx.createGain();
    const send = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(def.level ?? 1, now + def.fade);
    send.gain.value = def.send;
    gain.connect(this.out);
    gain.connect(send);
    send.connect(this.hall);
    const run: Run = { st, def, gain, send, step: 0, next: now + 0.05, tempo: 1, dieAt: 0, d: {} };
    this.runs.push(run);
    def.enter?.(this, run, now + 0.05);
  }

  update(now: number): void {
    if (this.returnAt && now >= this.returnAt) {
      this.returnAt = 0;
      this.set(this.prev === 'victory' ? 'silence' : this.prev, now);
    }
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const run = this.runs[i];
      if (run.dieAt && now >= run.dieAt) {
        run.gain.disconnect();
        run.send.disconnect();
        this.runs.splice(i, 1);
        for (const v of this.voices) if (v.run === run) v.S.end = -1;
        continue;
      }
      this.schedule(run, now);
    }
    // Dispose finished notes (swap-remove).
    const v = this.voices;
    for (let i = v.length - 1; i >= 0; i--) {
      if (v[i].S.end < now - 0.05) {
        v[i].S.dispose();
        v[i] = v[v.length - 1];
        v.pop();
      }
    }
  }

  private schedule(run: Run, now: number): void {
    const def = run.def;
    const to = now + AHEAD;
    def.tick?.(this, run, now, to);
    if (!def.step) return;
    if (run.next < now - 0.3) run.next = now + 0.02;
    let guard = 0;
    while (run.next < to && guard++ < 64) {
      const sd = 60 / (def.bpm * run.tempo) / 4;
      const s = run.step % 16;
      const bar = Math.floor(run.step / 16);
      const ch = def.prog[Math.floor(bar / def.bpc) % def.prog.length];
      const t = run.next + (def.swing && s % 4 === 2 ? def.swing * sd : 0);
      let main: Fx | null = null;
      const c: StepCtx = {
        m: this, run, t, sd, s, bar, ch,
        fx: (off = 0) => {
          if (off) return this.fx(run, t + off);
          if (!main) main = this.fx(run, t);
          return main;
        },
      };
      try {
        def.step(c);
      } catch (e) {
        report(e); // a bad note must never stop the sequencer
      }
      run.step++;
      run.next += sd;
    }
  }

  /** Number of live note groups (debug). */
  get voiceCount(): number {
    return this.voices.length;
  }
}
