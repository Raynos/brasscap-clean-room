// Continuous loops: a persistent node graph plus lookahead-scheduled events
// (chuffs, clacks, crackles). Pitch is usually a rate (train speed etc).
import { clamp, Fx } from './core';
import type { LoopName } from './types';

export interface LoopCtx {
  /** Persistent node group; times are relative to the loop start, `S.out` is the loop input. */
  S: Fx;
  /** Live pitch multiplier. */
  pitch(): number;
  /** New transient event group at absolute time `at` (pitch 1). */
  ev(at: number): Fx;
  now(): number;
}

export interface LoopImpl {
  /** Schedule events in [from, to). */
  tick?(from: number, to: number): void;
  setPitch?(p: number, now: number): void;
}

export interface LoopDef {
  vol: number;
  range: number;
  ref: number;
  send: number;
  build(L: LoopCtx): LoopImpl;
}

/** Periodic event scheduler; `period` is re-evaluated after every event. */
function pulses(L: LoopCtx, period: () => number, fire: (E: Fx, i: number) => void): (from: number, to: number) => void {
  let next = L.now() + 0.03;
  let i = 0;
  return (from, to) => {
    if (next < from - 0.25) next = from;
    while (next < to) {
      const per = period();
      if (!(per < 30)) {
        next = to;
        break;
      }
      fire(L.ev(next), i++);
      next += Math.max(0.005, per);
    }
  };
}

const r = (a: number, b: number) => a + Math.random() * (b - a);
const sp = (L: LoopCtx) => Math.max(0.02, L.pitch());

/** Noise bed: noise -> filter -> gain -> out. Returns [filter, gain]. */
function bed(S: Fx, k: 'white' | 'pink' | 'brown', type: BiquadFilterType, f: number, q: number, g: number, to?: AudioNode): [BiquadFilterNode, GainNode] {
  const fl = S.filter(type, f, q);
  const gn = S.gain(g);
  S.con(S.noise(k, 0), fl, gn, to ?? S.out);
  return [fl, gn];
}

/** Amplitude-modulated gain stage (base 1-depth/2, +- depth/2). */
function amStage(S: Fx, rate: number, depth: number, to?: AudioNode): { g: GainNode; lfo: OscillatorNode } {
  const g = S.gain(1 - depth / 2);
  const lfo = S.osc('sine', rate, 0);
  const lg = S.gain(depth / 2);
  lfo.connect(lg);
  lg.connect(g.gain);
  g.connect(to ?? S.out);
  return { g, lfo };
}

function clack(E: Fx, t: number, f: number, amp: number): void {
  E.nz({ t, ft: 'bandpass', f, q: 2, a: 0.001, d: 0.05, amp });
  E.tone({ t, f: 190, f1: 140, d: 0.07, amp: amp * 0.8 });
}

export const LOOPS: Record<LoopName, LoopDef> = {
  train_chuff: {
    vol: 1, range: 220, ref: 15, send: 0.4,
    build(L) {
      const [, hiss] = bed(L.S, 'white', 'highpass', 3500, 0.7, 0.04);
      const tick = pulses(L, () => (L.pitch() < 0.03 ? 1e9 : 1 / (3.2 * sp(L))), (E, i) => {
        const p = sp(L);
        const acc = [1, 0.55, 0.8, 0.5][i % 4];
        const d = Math.min(0.24, 0.6 / (3.2 * p));
        E.nz({ ft: 'bandpass', f: 800 + 300 * (i % 2), q: 0.9, a: 0.008, d, amp: 0.5 * acc });
        E.nz({ k: 'pink', ft: 'highpass', f: 2500, a: 0.005, d: d * 0.7, amp: 0.15 * acc });
        E.nz({ k: 'brown', ft: 'lowpass', f: 160, a: 0.005, d: d * 0.8, amp: 0.45 * acc });
      });
      return { tick, setPitch: (p, now) => hiss.gain.setTargetAtTime(0.02 + 0.03 * clamp(p, 0, 2), now, 0.2) };
    },
  },
  train_wheels: {
    vol: 0.8, range: 200, ref: 15, send: 0.3,
    build(L) {
      const [lp, rum] = bed(L.S, 'brown', 'lowpass', 160, 0.7, 0.5);
      const [, hum] = bed(L.S, 'pink', 'bandpass', 420, 3, 0.08);
      const pat = [0, 0.1, 0.42, 0.52];
      const tick = pulses(L, () => (L.pitch() < 0.03 ? 1e9 : 1.5 / sp(L)), (E) => {
        const p = sp(L);
        pat.forEach((dt, j) => clack(E, dt / p, r(1100, 1400), (j % 2 ? 0.28 : 0.36) * clamp(p, 0.4, 1.3)));
      });
      return {
        tick,
        setPitch: (p, now) => {
          const k = clamp(p, 0, 2);
          lp.frequency.setTargetAtTime(90 + 90 * k, now, 0.2);
          rum.gain.setTargetAtTime(0.15 + 0.35 * Math.min(1, k), now, 0.2);
          hum.gain.setTargetAtTime(0.08 * Math.min(1, k), now, 0.2);
        },
      };
    },
  },
  fuse_hiss: {
    vol: 0.7, range: 25, ref: 2, send: 0.1,
    build(L) {
      const S = L.S;
      const am = amStage(S, 13, 0.3);
      S.con(S.noise('white', 0), S.filter('highpass', 3500), S.filter('peaking', 7000, 1, 6), S.gain(0.18), am.g);
      return { tick: pulses(L, () => r(0.02, 0.09), (E) => E.nz({ ft: 'bandpass', f: r(3000, 8000), q: 3, a: 0.0005, d: 0.008, amp: r(0.1, 0.25) })) };
    },
  },
  wyrm_rumble: {
    vol: 1, range: 120, ref: 10, send: 0.3,
    build(L) {
      const S = L.S;
      const [lp] = bed(S, 'brown', 'lowpass', 110, 0.9, 0.7);
      const am = amStage(S, 0.7, 0.6);
      bed(S, 'pink', 'lowpass', 400, 0.7, 0.25, am.g);
      S.con(S.osc('sine', 34, 0), S.gain(0.3), S.out);
      const tick = pulses(L, () => r(0.08, 0.3) / sp(L), (E) => {
        E.nz({ k: 'pink', ft: 'bandpass', f: r(500, 1500), q: 2, a: 0.01, d: r(0.08, 0.25), amp: r(0.05, 0.15) });
        if (Math.random() < 0.1) E.tone({ f: 60, f1: 35, d: 0.3, amp: 0.3 });
      });
      return { tick, setPitch: (p, now) => lp.frequency.setTargetAtTime(80 + 40 * clamp(p, 0, 3), now, 0.2) };
    },
  },
  lift_winch: {
    vol: 0.7, range: 60, ref: 5, send: 0.3,
    build(L) {
      const S = L.S;
      const motor = S.osc('sawtooth', 48, 0);
      const sq = S.osc('square', 96, 0);
      const whine = S.osc('sine', 620, 0);
      S.con(motor, S.filter('lowpass', 400), S.gain(0.12), S.out);
      S.con(sq, S.filter('lowpass', 300), S.gain(0.05), S.out);
      S.con(whine, S.gain(0.03), S.out);
      bed(S, 'pink', 'bandpass', 1500, 4, 0.03);
      const tick = pulses(L, () => 1 / (8 * sp(L)), (E) => {
        E.nz({ ft: 'bandpass', f: 3000, q: 2, a: 0.0005, d: 0.01, amp: 0.12 });
        E.tone({ f: 2400, d: 0.03, amp: 0.02 });
      });
      return {
        tick,
        setPitch: (p, now) => {
          const k = clamp(p, 0.1, 3);
          motor.frequency.setTargetAtTime(48 * k, now, 0.15);
          sq.frequency.setTargetAtTime(96 * k, now, 0.15);
          whine.frequency.setTargetAtTime(620 * k, now, 0.15);
        },
      };
    },
  },
  ore_cart: {
    vol: 0.8, range: 80, ref: 5, send: 0.3,
    build(L) {
      const S = L.S;
      const [lp] = bed(S, 'brown', 'lowpass', 220, 0.8, 0.45);
      const am = amStage(S, 13, 0.8);
      bed(S, 'white', 'bandpass', 2000, 3, 0.06, am.g);
      const tick = pulses(L, () => 0.7 / sp(L), (E) => {
        const p = sp(L);
        clack(E, 0, r(1000, 1200), 0.3);
        clack(E, 0.09 / p, r(1000, 1200), 0.24);
        if (Math.random() < 0.3) E.metal({ t: r(0, 0.3), f: r(800, 1200), r: [1, 2.3], amp: 0.05, d: 0.1 });
      });
      return {
        tick,
        setPitch: (p, now) => {
          am.lfo.frequency.setTargetAtTime(13 * clamp(p, 0.2, 3), now, 0.2);
          lp.frequency.setTargetAtTime(160 + 80 * clamp(p, 0, 2), now, 0.2);
        },
      };
    },
  },
  zipline: {
    vol: 0.7, range: 50, ref: 4, send: 0.2,
    build(L) {
      const S = L.S;
      const [bp] = bed(S, 'white', 'bandpass', 1800, 6, 0.12);
      const tone = S.osc('sine', 900, 0);
      S.lfo(9, 12, 0).connect(tone.frequency);
      S.con(tone, S.gain(0.03), S.out);
      bed(S, 'brown', 'lowpass', 200, 0.8, 0.2);
      return {
        setPitch: (p, now) => {
          const k = clamp(p, 0.2, 3);
          bp.frequency.setTargetAtTime(1800 * k, now, 0.1);
          tone.frequency.setTargetAtTime(900 * k, now, 0.1);
        },
      };
    },
  },
  river: {
    vol: 0.7, range: 120, ref: 15, send: 0.2,
    build(L) {
      const S = L.S;
      for (const side of [-0.6, 0.6]) {
        const pn = S.pan(side);
        pn.connect(S.out);
        bed(S, 'pink', 'lowpass', side < 0 ? 850 : 1000, 0.7, 0.3, pn);
      }
      const am = amStage(S, 0.3, 0.6);
      bed(S, 'white', 'bandpass', 2500, 0.7, 0.08, am.g);
      bed(S, 'brown', 'lowpass', 150, 0.7, 0.2);
      return {
        tick: pulses(L, () => r(0.05, 0.25), (E) => {
          const f = r(300, 900);
          E.tone({ f, f1: f * r(1.4, 2), sw: 0.05, a: 0.003, d: 0.06, amp: r(0.02, 0.06) });
        }),
      };
    },
  },
  campfire: {
    vol: 0.7, range: 30, ref: 3, send: 0.1,
    build(L) {
      const S = L.S;
      const am = amStage(S, 0.4, 0.5);
      S.lfo(3, 0.15, 0).connect(am.g.gain);
      bed(S, 'brown', 'lowpass', 250, 0.7, 0.3, am.g);
      bed(S, 'pink', 'bandpass', 800, 0.5, 0.05);
      return {
        tick: pulses(L, () => r(0.03, 0.4), (E) => {
          const n = Math.random() < 0.1 ? 3 + Math.floor(r(0, 3)) : 1;
          for (let i = 0; i < n; i++) {
            E.nz({ t: i * r(0.01, 0.04), ft: 'bandpass', f: r(1500, 5000), q: 2, a: 0.0005, d: r(0.005, 0.02), amp: r(0.1, 0.4) });
          }
        }),
      };
    },
  },
  storm_wind: {
    vol: 0.8, range: 1e9, ref: 1e9, send: 0.05,
    build(L) {
      const S = L.S;
      const [lp, g] = bed(S, 'pink', 'lowpass', 1200, 0.7, 0.5);
      S.lfo(0.09, 500, 0).connect(lp.frequency);
      S.lfo(0.13, 0.25, 0).connect(g.gain);
      const [, sand] = bed(S, 'white', 'highpass', 3000, 0.7, 0.12);
      S.lfo(0.21, 0.06, 0).connect(sand.gain);
      const [howl] = bed(S, 'white', 'bandpass', 500, 10, 0.12);
      S.lfo(0.06, 200, 0).connect(howl.frequency);
      bed(S, 'brown', 'lowpass', 120, 0.7, 0.35);
      return {};
    },
  },
  handcar: {
    vol: 0.8, range: 80, ref: 5, send: 0.25,
    build(L) {
      bed(L.S, 'brown', 'lowpass', 180, 0.7, 0.25);
      const pump = pulses(L, () => 0.9 / sp(L), (E) => {
        const half = 0.45 / sp(L);
        E.tone({ type: 'sawtooth', f: 700, f1: 950, d: 0.12, a: 0.02, amp: 0.03, lp: 2000 });
        E.nz({ ft: 'bandpass', f: 600, q: 3, a: 0.002, d: 0.06, amp: 0.3 });
        E.nz({ t: half, ft: 'bandpass', f: 750, q: 3, a: 0.002, d: 0.05, amp: 0.18 });
      });
      const wheels = pulses(L, () => 0.8 / sp(L), (E) => {
        clack(E, 0, r(1100, 1300), 0.25);
        clack(E, 0.1 / sp(L), r(1100, 1300), 0.2);
      });
      return { tick: (a, b) => (pump(a, b), wheels(a, b)) };
    },
  },
  lariat_whirl: {
    vol: 0.6, range: 30, ref: 3, send: 0.05,
    build(L) {
      const S = L.S;
      const am = amStage(S, 2.4, 0.9);
      const [bp] = bed(S, 'white', 'bandpass', 1100, 2, 0.3, am.g);
      const sweep = S.osc('sine', 2.4, 0);
      const depth = S.gain(500);
      sweep.connect(depth);
      depth.connect(bp.frequency);
      return {
        setPitch: (p, now) => {
          const k = 2.4 * clamp(p, 0.2, 3);
          am.lfo.frequency.setTargetAtTime(k, now, 0.1);
          sweep.frequency.setTargetAtTime(k, now, 0.1);
        },
      };
    },
  },
  quake: {
    vol: 1, range: 1e9, ref: 1e9, send: 0.3,
    build(L) {
      const S = L.S;
      S.con(S.osc('sine', 32, 0), S.gain(0.35), S.out);
      const a1 = amStage(S, 3, 0.5);
      bed(S, 'brown', 'lowpass', 90, 0.8, 0.7, a1.g);
      const a2 = amStage(S, 7, 0.6);
      bed(S, 'pink', 'lowpass', 500, 0.7, 0.12, a2.g);
      return {
        tick: pulses(L, () => r(0.05, 0.2), (E) => {
          E.nz({ k: 'pink', ft: 'bandpass', f: r(800, 3000), q: 2, a: 0.0005, d: r(0.03, 0.08), amp: r(0.05, 0.2) });
          if (Math.random() < 0.05) E.tone({ f: 55, f1: 30, d: 0.4, amp: 0.4 });
        }),
      };
    },
  },
};
