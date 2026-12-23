// Beds: the sound of a place while nothing happens, and the odd thing heard in it. Each is written in code and has, when
// its pack is here, a field recording over it (made by a local model): one short mono loop played twice, a different
// stretch of it in each ear, so that it is wide and never lines up with itself.
import { Core, Fx, report } from './core';
import type { Ambience, PlayOpts, SfxName, V3 } from './types';

type Play = (name: SfxName, opts: PlayOpts) => void;
/** Random position around the listener at a horizontal distance in [dmin, dmax]. */
type Around = (dmin: number, dmax: number, dy?: number) => V3;

interface BedDef {
  gain: number;
  build(S: Fx): void;
  /** Its recording, how loud, and how much of the code-made bed is left under it. */
  rec?: { clip: string; amp: number; under: number };
  /** Seconds between events at full level. */
  every?: readonly [number, number];
  event?(lvl: number, play: Play, around: Around, made: Made): void;
}

/** A sound made on the spot, at a place, in the bed's own bus. */
type Made = (pos: V3, vol: number, fn: (S: Fx) => void) => void;

const r = (a: number, b: number) => a + Math.random() * (b - a);
const chance = (p: number) => Math.random() < p;

function noiseBed(S: Fx, k: 'white' | 'pink' | 'brown', type: BiquadFilterType, f: number, q: number, g: number, to?: AudioNode): [BiquadFilterNode, GainNode] {
  const fl = S.filter(type, f, q);
  const gn = S.gain(g);
  S.con(S.noise(k, 0), fl, gn, to ?? S.out);
  return [fl, gn];
}

/** One bird, one call: a few quick whistled notes that bend. Four kinds. */
function call(S: Fx): void {
  const kind = Math.floor(S.r(0, 4));
  const f = [3100, 4200, 2500, 5200][kind]! * S.r(0.9, 1.12);
  if (kind === 0) {
    // two clear notes, the second lower
    S.tone({ f, f1: f * 1.04, a: 0.02, h: 0.08, d: 0.07, amp: 0.2 });
    S.tone({ t: 0.21, f: f * 0.8, f1: f * 0.77, a: 0.02, h: 0.14, d: 0.12, amp: 0.2 });
  } else if (kind === 1) {
    const n = 5 + Math.floor(S.r(0, 7));
    for (let i = 0; i < n; i++) S.tone({ t: i * 0.075, f: f * (i % 2 ? 1.12 : 0.94), f1: f, a: 0.006, d: 0.045, amp: 0.14 });
  } else if (kind === 2) {
    for (let i = 0; i < 3; i++) S.tone({ t: i * S.r(0.22, 0.27), f: f * 0.9, f1: f * 1.35, a: 0.012, d: 0.1, amp: 0.2 });
  } else {
    S.tone({ f: f * 1.2, f1: f * 0.7, a: 0.01, d: 0.16, amp: 0.13 });
    S.tone({ t: 0.24, f: f * 1.2, f1: f * 0.7, a: 0.01, d: 0.16, amp: 0.1 });
  }
}

const BEDS: Record<keyof Ambience, BedDef> = {
  wind: {
    gain: 0.62,
    rec: { clip: 'bed_rim', amp: 0.8, under: 0.45 },
    build(S) {
      for (const [side, rf, ra] of [[-0.7, 0.07, 0.11], [0.7, 0.093, 0.083]] as const) {
        const pn = S.pan(side);
        pn.connect(S.out);
        const [bp, g] = noiseBed(S, 'pink', 'bandpass', 480, 0.7, 0.42, pn);
        S.lfo(rf, 260, 0).connect(bp.frequency);
        S.lfo(ra, 0.28, 0).connect(g.gain);
      }
      const [wh] = noiseBed(S, 'white', 'bandpass', 1150, 12, 0.06);
      S.lfo(0.05, 330, 0).connect(wh.frequency);
      noiseBed(S, 'brown', 'lowpass', 150, 0.7, 0.28);
    },
    every: [9, 22],
    event: (lvl, play) => play('wind_gust', { vol: 0.5 * lvl, pitch: r(0.8, 1.2) }),
  },
  canyon: {
    gain: 0.6,
    rec: { clip: 'bed_canyon', amp: 0.8, under: 0.5 },
    build(S) {
      // air between walls: two hollow notes that wander, a long way down
      const [, g] = noiseBed(S, 'brown', 'lowpass', 190, 0.7, 0.34);
      S.lfo(0.04, 0.12, 0).connect(g.gain);
      const [a] = noiseBed(S, 'pink', 'bandpass', 310, 7, 0.2);
      S.lfo(0.031, 60, 0).connect(a.frequency);
      const [b, bg] = noiseBed(S, 'pink', 'bandpass', 520, 9, 0.11);
      S.lfo(0.047, 90, 0).connect(b.frequency);
      S.lfo(0.09, 0.08, 0).connect(bg.gain);
    },
    every: [11, 26],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.22) play('vulture_screech', { pos: around(90, 180, 40), vol: 0.45 * lvl, pitch: r(0.9, 1.2) });
      else if (x < 0.42) play('crow', { pos: around(50, 110, 20), vol: 0.5 * lvl, pitch: r(0.9, 1.1) });
      else if (x < 0.64) play('rockfall', { pos: around(110, 190), vol: 0.45 * lvl, pitch: r(0.8, 1.2) });
      else if (x < 0.72) play('coyote_howl', { pos: around(160, 240), vol: 0.5 * lvl });
      else play('wind_gust', { vol: 0.35 * lvl, pitch: r(0.6, 0.9) });
    },
  },
  river: {
    gain: 0.34,
    build(S) {
      // only its breath from here: the stones are lost on the way up
      for (const side of [-0.6, 0.6]) {
        const pn = S.pan(side);
        pn.connect(S.out);
        const [, g] = noiseBed(S, 'pink', 'bandpass', side < 0 ? 430 : 560, 0.5, 0.42, pn);
        S.lfo(side < 0 ? 0.11 : 0.077, 0.09, 0).connect(g.gain);
      }
    },
  },
  cave: {
    gain: 0.8,
    rec: { clip: 'bed_mine', amp: 0.8, under: 0.6 },
    build(S) {
      noiseBed(S, 'brown', 'lowpass', 120, 0.7, 0.36);
      noiseBed(S, 'brown', 'bandpass', 62, 2, 0.18);
      const [res] = noiseBed(S, 'pink', 'bandpass', 400, 4, 0.03);
      S.lfo(0.03, 120, 0).connect(res.frequency);
      const [hi, hg] = noiseBed(S, 'pink', 'bandpass', 860, 11, 0.02);
      S.lfo(0.021, 190, 0).connect(hi.frequency);
      S.lfo(0.05, 0.015, 0).connect(hg.gain);
    },
    every: [1.4, 5],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.72) play('drip', { pos: around(4, 20, 3), vol: r(0.3, 0.7) * lvl, pitch: r(0.75, 1.3) });
      else if (x < 0.86) play('creak', { pos: around(8, 26), vol: 0.5 * lvl, pitch: r(0.55, 0.85) });
      else if (x < 0.95) {
        const pos = around(40, 70);
        const n = 2 + Math.floor(r(0, 4));
        let t = 0;
        for (let i = 0; i < n; i++) {
          play('pick_clink', { pos, vol: 0.5 * lvl, delay: t, pitch: r(0.94, 1.06) });
          t += r(0.75, 1);
        }
      } else play('rockfall', { pos: around(40, 80), vol: 0.5 * lvl, pitch: r(0.7, 1) });
    },
  },
  storm: {
    gain: 0.44,
    rec: { clip: 'bed_storm', amp: 0.9, under: 0.55 },
    build(S) {
      const [lp, g] = noiseBed(S, 'pink', 'lowpass', 1200, 0.7, 0.5);
      S.lfo(0.09, 500, 0).connect(lp.frequency);
      S.lfo(0.13, 0.25, 0).connect(g.gain);
      const [, sand] = noiseBed(S, 'white', 'highpass', 3000, 0.7, 0.1);
      S.lfo(0.21, 0.06, 0).connect(sand.gain);
      const [howl] = noiseBed(S, 'white', 'bandpass', 500, 10, 0.12);
      S.lfo(0.06, 200, 0).connect(howl.frequency);
      const [howl2] = noiseBed(S, 'white', 'bandpass', 760, 14, 0.07);
      S.lfo(0.083, 240, 0).connect(howl2.frequency);
      noiseBed(S, 'brown', 'lowpass', 120, 0.7, 0.35);
    },
    every: [4, 11],
    event(lvl, play) {
      if (chance(0.35)) play('thunder_far', { vol: 0.8 * lvl, pitch: r(0.8, 1.1) });
      else play('wind_gust', { vol: lvl, pitch: r(0.8, 1.3) });
    },
  },
  rain: {
    gain: 0.47,
    build(S) {
      // near drops, far drops, and the ground taking it
      for (const side of [-0.8, 0.8]) {
        const pn = S.pan(side);
        pn.connect(S.out);
        noiseBed(S, 'white', 'bandpass', side < 0 ? 5200 : 6100, 0.5, 0.085, pn);
        noiseBed(S, 'pink', 'bandpass', side < 0 ? 1500 : 1250, 0.6, 0.2, pn);
      }
      noiseBed(S, 'brown', 'lowpass', 260, 0.7, 0.18);
    },
    every: [3, 9],
    event: (lvl, play) => play('wind_gust', { vol: 0.7 * lvl, pitch: r(0.8, 1.2) }),
  },
  town: {
    gain: 0.95,
    rec: { clip: 'bed_street', amp: 0.36, under: 0.3 },
    build(S) {
      // Stylised crowd murmur: formant bands with syllable-rate wobble.
      for (const [side, rates] of [[-0.5, [4.1, 5.3, 3.7]], [0.5, [3.3, 4.7, 5.9]]] as const) {
        const pn = S.pan(side);
        pn.connect(S.out);
        const src = S.noise('pink', 0);
        [[350, 4], [900, 5], [2200, 6]].forEach(([f, q], i) => {
          const g = S.gain(0.1);
          S.lfo(rates[i]!, 0.09, 0).connect(g.gain);
          S.con(src, S.filter('bandpass', f! * (side < 0 ? 1 : 1.12), q), g, pn);
        });
      }
      noiseBed(S, 'brown', 'lowpass', 200, 0.7, 0.1);
    },
    every: [3, 9],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.2) {
        // the smith, at work
        const pos = around(25, 50);
        const n = 3 + Math.floor(r(0, 4));
        for (let i = 0; i < n; i++) play('pick_clink', { pos, vol: r(0.3, 0.42) * lvl, pitch: r(0.52, 0.58), delay: i * 0.47 + r(0, 0.05) });
      } else if (x < 0.34) play('door', { pos: around(15, 40), vol: 0.5 * lvl, pitch: r(0.9, 1.1) });
      else if (x < 0.44) play('batwing', { pos: around(12, 35), vol: 0.5 * lvl });
      else if (x < 0.62) {
        const pos = around(20, 50);
        const n = 5 + Math.floor(r(0, 6));
        const gait = r(0.24, 0.34);
        for (let i = 0; i < n; i++) play('hoof', { pos, vol: r(0.28, 0.42) * lvl, delay: i * gait + (i % 2) * 0.05 });
      } else if (x < 0.76) play('snort', { pos: around(12, 40), vol: 0.5 * lvl, pitch: r(0.9, 1.1) });
      else if (x < 0.9) play('creak', { pos: around(8, 30), vol: 0.4 * lvl, pitch: r(0.7, 1.3) });
      else play('shout', { pos: around(35, 60), vol: 0.22 * lvl, pitch: r(0.8, 1.2) });
    },
  },
  mission: {
    gain: 0.5,
    rec: { clip: 'bed_mission', amp: 0.9, under: 0.4 },
    build(S) {
      // wind in a tower with no bell rope: one low pipe note and its fifth
      const [a, ag] = noiseBed(S, 'pink', 'bandpass', 220, 14, 0.4);
      S.lfo(0.027, 9, 0).connect(a.frequency);
      S.lfo(0.11, 0.25, 0).connect(ag.gain);
      const [, bg] = noiseBed(S, 'pink', 'bandpass', 330, 16, 0.2);
      S.lfo(0.071, 0.16, 0).connect(bg.gain);
    },
    every: [6, 17],
    event(lvl, play, around) {
      const x = Math.random();
      if (x < 0.45) play('creak', { pos: around(5, 16, 5), vol: 0.5 * lvl, pitch: r(0.6, 1.1) });
      else if (x < 0.7) for (let i = 0; i < 3; i++) play('impact_wood', { pos: around(9, 12), vol: 0.09 * lvl, pitch: r(1.1, 1.2), delay: i * r(0.24, 0.4) });
      else if (x < 0.88) play('crow', { pos: around(14, 40, 16), vol: 0.5 * lvl, pitch: r(0.9, 1.05) });
      else play('wind_gust', { vol: 0.5 * lvl, pitch: r(0.5, 0.7) });
    },
  },
  birds: {
    gain: 0.9,
    build() {
      /* nothing between the calls: it is the calls stopping that is heard */
    },
    every: [1.2, 5.5],
    event(lvl, _play, around, made) {
      const pos = around(12, 45, 9);
      const n = chance(0.4) ? 2 : 1;
      for (let i = 0; i < n; i++) made(pos, r(0.35, 0.8) * lvl, (S) => void (S.smp('birds', { t: i * r(1.1, 2), amp: 0.7 }) || call(S)));
    },
  },
  insects: {
    gain: 0.4,
    rec: { clip: 'insects', amp: 0.5, under: 0.35 },
    build(S) {
      for (const [side, f, rate] of [[-0.85, 4350, 13.7], [0.8, 4720, 15.1], [0.1, 5480, 19.3]] as const) {
        const pn = S.pan(side);
        pn.connect(S.out);
        const g = S.gain(0.03);
        S.lfo(rate, 0.03, 0).connect(g.gain);
        const slow = S.gain(0.6);
        S.lfo(r(0.05, 0.12), 0.4, 0).connect(slow.gain);
        S.con(S.noise('white', 0), S.filter('bandpass', f, 26), g, slow, pn);
      }
    },
  },
};

interface BedRun {
  def: BedDef;
  gain: GainNode;
  /** The code-made part, let down when the recording comes. */
  made: GainNode;
  target: number;
  S: Fx | null;
  R: Fx | null;
  zeroSince: number;
  next: number;
}

/** How fast each comes and goes, seconds. The birds stop at once. */
const EASE: Partial<Record<keyof Ambience, number>> = { insects: 0.35, birds: 0.2 };
/** With a cut in a scene: gone in a tenth of a second, which is quick to the ear and has no click in it. */
export const CUT = 0.03;

export class AmbienceMgr {
  private readonly runs: Record<keyof Ambience, BedRun>;
  private readonly calls: Fx[] = [];

  constructor(private readonly core: Core, out: AudioNode, private readonly play: Play, private readonly around: Around, private readonly put: (pos: V3) => { pan: number; att: number; cut: number } | null) {
    this.runs = Object.fromEntries(
      (Object.keys(BEDS) as (keyof Ambience)[]).map((k) => {
        const gain = core.ctx.createGain();
        gain.gain.value = 0;
        gain.connect(out);
        const made = core.ctx.createGain();
        made.connect(gain);
        return [k, { def: BEDS[k], gain, made, target: 0, S: null, R: null, zeroSince: 0, next: 0 } satisfies BedRun];
      }),
    ) as Record<keyof Ambience, BedRun>;
  }

  /** `cut`: the picture has gone somewhere else, and the air goes with it, on the frame. */
  set(a: Partial<Ambience>, now: number, cut = false): void {
    for (const k of Object.keys(this.runs) as (keyof Ambience)[]) {
      const v = a[k];
      if (v === undefined || !Number.isFinite(v)) continue;
      const run = this.runs[k];
      const t = v < 0.01 ? 0 : Math.min(1, v);
      if (t === run.target && !cut) continue;
      if (t > 0 && run.target === 0) run.next = now + r(1, 4);
      if (t === 0 && run.target > 0) run.zeroSince = now;
      run.gain.gain.setTargetAtTime(t * run.def.gain, now, cut ? CUT : (t > run.target ? 1 : EASE[k]) ?? 0.8);
      run.target = t;
    }
  }

  private readonly made: Made = (pos, vol, fn) => {
    const p = this.put(pos);
    if (!p) return;
    const S = new Fx(this.core, null, this.core.ctx.currentTime + 0.02);
    const head = S.out;
    S.con(head, S.filter('lowpass', p.cut), S.pan(p.pan), S.gain(vol * p.att), this.runs.birds.gain);
    fn(S);
    this.calls.push(S);
  };

  update(now: number): void {
    for (const run of Object.values(this.runs)) {
      const { def } = run;
      if (run.target > 0 && !run.S) {
        const S = new Fx(this.core, run.made, now);
        def.build(S);
        run.S = S;
      } else if (run.target === 0 && run.S && now - run.zeroSince > 5) {
        run.S.dispose();
        run.R?.dispose();
        run.S = run.R = null;
        run.made.gain.setValueAtTime(1, now);
      }
      if (def.rec && run.target > 0.03 && run.S && !run.R && this.core.bank?.has(def.rec.clip)) {
        const R = new Fx(this.core, run.gain, now);
        if (R.wide(def.rec.clip, def.rec.amp)) {
          run.R = R;
          run.made.gain.setTargetAtTime(def.rec.under, now, 1);
        } else R.dispose();
      }
      if (run.target > 0.05 && def.every && def.event && now >= run.next) {
        const [a, b] = def.every;
        run.next = now + r(a, b) / (0.5 + 0.5 * run.target);
        try {
          def.event(run.target, this.play, this.around, this.made);
        } catch (e) {
          report(e);
        }
      }
    }
    for (let i = this.calls.length - 1; i >= 0; i--) {
      if (this.calls[i]!.end < now) {
        this.calls[i]!.dispose();
        this.calls.splice(i, 1);
      }
    }
  }
}
