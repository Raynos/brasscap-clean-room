// Continuous ambience beds (wind, canyon air, cave room, storm, town murmur)
// plus the random one-shots that keep each bed alive.
import { Core, Fx, report } from './core';
import type { Ambience, PlayOpts, SfxName, V3 } from './types';

type Play = (name: SfxName, opts: PlayOpts) => void;
/** Random position around the listener at a horizontal distance in [dmin, dmax]. */
type Around = (dmin: number, dmax: number, dy?: number) => V3;

interface BedDef {
  gain: number;
  build(S: Fx): void;
  /** Seconds between events at full level. */
  every?: readonly [number, number];
  event?(lvl: number, play: Play, around: Around): void;
}

const r = (a: number, b: number) => a + Math.random() * (b - a);
const chance = (p: number) => Math.random() < p;

function noiseBed(S: Fx, k: 'white' | 'pink' | 'brown', type: BiquadFilterType, f: number, q: number, g: number, to?: AudioNode): [BiquadFilterNode, GainNode] {
  const fl = S.filter(type, f, q);
  const gn = S.gain(g);
  S.con(S.noise(k, 0), fl, gn, to ?? S.out);
  return [fl, gn];
}

const BEDS: Record<keyof Ambience, BedDef> = {
  wind: {
    gain: 0.7,
    build(S) {
      for (const [side, rf, ra] of [[-0.7, 0.07, 0.11], [0.7, 0.093, 0.083]] as const) {
        const pn = S.pan(side);
        pn.connect(S.out);
        const [bp, g] = noiseBed(S, 'pink', 'bandpass', 500, 0.7, 0.5, pn);
        S.lfo(rf, 260, 0).connect(bp.frequency);
        S.lfo(ra, 0.3, 0).connect(g.gain);
      }
      const [wh] = noiseBed(S, 'white', 'bandpass', 1200, 14, 0.08);
      S.lfo(0.05, 350, 0).connect(wh.frequency);
      noiseBed(S, 'brown', 'lowpass', 150, 0.7, 0.35);
    },
    every: [7, 16],
    event: (lvl, play) => play('wind_gust', { vol: 0.5 * lvl, pitch: r(0.8, 1.2) }),
  },
  canyon: {
    gain: 0.6,
    build(S) {
      const [, g] = noiseBed(S, 'brown', 'lowpass', 180, 0.7, 0.35);
      S.lfo(0.04, 0.12, 0).connect(g.gain);
      noiseBed(S, 'white', 'bandpass', 3000, 0.5, 0.015);
    },
    every: [8, 20],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.3) play('vulture_screech', { pos: around(80, 180, 40), vol: 0.5 * lvl, pitch: r(0.9, 1.2) });
      else if (x < 0.5) play('crow', { pos: around(40, 100, 20), vol: 0.5 * lvl });
      else if (x < 0.65) play('rockfall', { pos: around(120, 200), vol: 0.4 * lvl });
      else if (x < 0.8) play('coyote_howl', { pos: around(150, 240), vol: 0.6 * lvl });
      else play('wind_gust', { vol: 0.3 * lvl, pitch: 0.8 });
    },
  },
  cave: {
    gain: 0.8,
    build(S) {
      noiseBed(S, 'brown', 'lowpass', 120, 0.7, 0.4);
      noiseBed(S, 'brown', 'bandpass', 60, 2, 0.2);
      const [res] = noiseBed(S, 'pink', 'bandpass', 400, 4, 0.015);
      S.lfo(0.03, 120, 0).connect(res.frequency);
    },
    every: [1.2, 4],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.75) play('drip', { pos: around(4, 20, 3), vol: 0.6 * lvl });
      else if (x < 0.85) play('creak', { pos: around(10, 30), vol: 0.5 * lvl, pitch: 0.7 });
      else if (x < 0.96) {
        const pos = around(40, 70);
        const n = 2 + Math.floor(r(0, 3));
        for (let i = 0; i < n; i++) play('pick_clink', { pos, vol: 0.5 * lvl, delay: i * r(0.7, 0.9) });
      } else play('rockfall', { pos: around(40, 80), vol: 0.5 * lvl });
    },
  },
  storm: {
    gain: 0.9,
    build(S) {
      const [lp, g] = noiseBed(S, 'pink', 'lowpass', 1200, 0.7, 0.5);
      S.lfo(0.09, 500, 0).connect(lp.frequency);
      S.lfo(0.13, 0.25, 0).connect(g.gain);
      const [, sand] = noiseBed(S, 'white', 'highpass', 3000, 0.7, 0.12);
      S.lfo(0.21, 0.06, 0).connect(sand.gain);
      const [howl] = noiseBed(S, 'white', 'bandpass', 500, 10, 0.12);
      S.lfo(0.06, 200, 0).connect(howl.frequency);
      noiseBed(S, 'brown', 'lowpass', 120, 0.7, 0.35);
    },
    every: [4, 12],
    event(lvl, play) {
      if (chance(0.45)) play('thunder_far', { vol: 0.8 * lvl, pitch: r(0.8, 1.1) });
      else play('wind_gust', { vol: lvl, pitch: r(0.9, 1.3) });
    },
  },
  town: {
    gain: 0.6,
    build(S) {
      // Stylised crowd murmur: formant bands with syllable-rate wobble.
      for (const [side, rates] of [[-0.5, [4.1, 5.3, 3.7]], [0.5, [3.3, 4.7, 5.9]]] as const) {
        const pn = S.pan(side);
        pn.connect(S.out);
        const src = S.noise('pink', 0);
        [[350, 4], [900, 5], [2200, 6]].forEach(([f, q], i) => {
          const g = S.gain(0.12);
          S.lfo(rates[i], 0.1, 0).connect(g.gain);
          S.con(src, S.filter('bandpass', f * (side < 0 ? 1 : 1.12), q), g, pn);
        });
      }
      noiseBed(S, 'brown', 'lowpass', 200, 0.7, 0.1);
    },
    every: [2, 6],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.25) {
        const pos = around(20, 50);
        for (let i = 0; i < 3; i++) play('pick_clink', { pos, vol: 0.4 * lvl, pitch: 0.55, delay: i * 0.45 });
      } else if (x < 0.4) play('door', { pos: around(15, 40), vol: 0.5 * lvl });
      else if (x < 0.6) {
        const pos = around(20, 50);
        for (let i = 0; i < 6; i++) play('hoof', { pos, vol: 0.4 * lvl, delay: i * 0.26 + (i % 2) * 0.05 });
      } else if (x < 0.72) play('snort', { pos: around(15, 40), vol: 0.5 * lvl });
      else if (x < 0.85) play('creak', { pos: around(10, 30), vol: 0.4 * lvl });
      else if (x < 0.92) play('shout', { pos: around(30, 60), vol: 0.25 * lvl, pitch: r(0.8, 1.2) });
      else play('coin', { pos: around(5, 15), vol: 0.3 * lvl });
    },
  },
};

interface BedRun {
  def: BedDef;
  gain: GainNode;
  target: number;
  S: Fx | null;
  zeroSince: number;
  next: number;
}

export class AmbienceMgr {
  private runs: Record<keyof Ambience, BedRun>;

  constructor(private core: Core, out: AudioNode, private play: Play, private around: Around) {
    const mk = (k: keyof Ambience): BedRun => {
      const gain = core.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      return { def: BEDS[k], gain, target: 0, S: null, zeroSince: 0, next: 0 };
    };
    this.runs = { wind: mk('wind'), canyon: mk('canyon'), cave: mk('cave'), storm: mk('storm'), town: mk('town') };
  }

  set(a: Partial<Ambience>, now: number): void {
    for (const k of Object.keys(this.runs) as (keyof Ambience)[]) {
      const v = a[k];
      if (v === undefined || !Number.isFinite(v)) continue;
      const run = this.runs[k];
      const t = Math.min(1, Math.max(0, v));
      if (t > 0 && run.target === 0) run.next = now + r(1, 4);
      if (t === 0 && run.target > 0) run.zeroSince = now;
      run.target = t;
      run.gain.gain.setTargetAtTime(t * run.def.gain, now, 0.8);
    }
  }

  update(now: number): void {
    for (const run of Object.values(this.runs)) {
      if (run.target > 0 && !run.S) {
        const S = new Fx(this.core, run.gain, now);
        run.def.build(S);
        run.S = S;
      } else if (run.target === 0 && run.S && now - run.zeroSince > 5) {
        run.S.dispose();
        run.S = null;
      }
      if (run.target > 0.05 && run.def.every && run.def.event && now >= run.next) {
        const [a, b] = run.def.every;
        run.next = now + r(a, b) / (0.5 + 0.5 * run.target);
        try {
          run.def.event(run.target, this.play, this.around);
        } catch (e) {
          report(e);
        }
      }
    }
  }
}
