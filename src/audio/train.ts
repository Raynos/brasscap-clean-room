// The train. One voice for the whole of it, driven by where it is and how fast it goes: the exhaust beats twice to a
// turn of her drivers, every pair of wheels knocks as it crosses a rail joint, the rumble under the boots rises with
// the speed, she blows steam when she eases off, takes up the slack in her couplings when she pulls, and the rails
// sing before she comes. In a tunnel it all closes in; from outside it comes out of the mouth of the hole, dulled.
import { clamp, Core, Fx, report } from './core';
import type { TrainSound, V3 } from './types';

/** A rail is 39 feet long. */
const RAIL = 11.9;
/** Two beats to a turn of a 0.72 m driver. */
const BEAT = Math.PI * 0.72;
const AHEAD = 0.2;
/** How loud she is to someone standing on her, against someone by the line. */
const ABOARD = 0.42;
/** And her engine as she goes by: the loudest thing there is, but people talk on the platform at the Halt, 4 m from her. */
const BESIDE = 0.85;
/** She is heard this far off, m. */
export const TRAIN_RANGE = 650;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** When each axle of a car crosses the joint, metres after the first: two trucks of two axles, `trucks` m apart. */
export function axles(trucks: number): number[] {
  return [0, 1.6, trucks, trucks + 1.6];
}

/** How loud and how dull something on the train is, from `d` metres off. */
export function far(d: number, ref: number, range = TRAIN_RANGE): { gain: number; cut: number } {
  if (d >= range) return { gain: 0, cut: 400 };
  // slower than the true fall-off, so that she can be heard coming; gone by `range`
  const gain = Math.pow(ref / Math.max(ref, d), 0.85) * (1 - smooth(d, range * 0.55, range));
  return { gain, cut: Math.max(420, 17000 * Math.exp(-d / 95)) };
}

interface Part {
  S: Fx;
  in: GainNode;
  lp: BiquadFilterNode;
  pan: StereoPannerNode;
  dry: GainNode;
  send: GainNode;
}

export class TrainVoice {
  private readonly eng: Part;
  private readonly run: Part;
  private readonly events: Fx[] = [];
  private bed: { S: Fx; low: BiquadFilterNode; rum: GainNode; hum: GainNode; humF: BiquadFilterNode; wind: GainNode; windF: BiquadFilterNode; sing: GainNode; fire: GainNode; squeal: GainNode } | null = null;
  private at = 0;
  private beats = 0;
  private toBeat = BEAT;
  private toJoint = RAIL * 0.4;
  private was: { v: number; acc: number; d: number; bore: number; pull: boolean; t: number } | null = null;
  private steamAt = 0;
  private rattleAt = 0;
  private quietSince = -1;

  constructor(private readonly core: Core, out: AudioNode, sendTo: AudioNode) {
    this.eng = this.part(out, sendTo);
    this.run = this.part(out, sendTo);
  }

  private part(out: AudioNode, sendTo: AudioNode): Part {
    const S = new Fx(this.core, null, this.core.ctx.currentTime);
    const lp = S.filter('lowpass', 8000, 0.5);
    const pan = S.pan(0);
    const dry = S.gain(0);
    const send = S.gain(0);
    S.con(S.out, lp, pan, dry, out);
    S.con(pan, send, sendTo);
    return { S, in: S.out as GainNode, lp, pan, dry, send };
  }

  private build(now: number): NonNullable<TrainVoice['bed']> {
    const S = new Fx(this.core, this.run.in, now);
    // the rumble; what a phone can play of it is the hum above, so they rise together
    const low = S.filter('lowpass', 120, 0.8);
    const rum = S.gain(0);
    S.con(S.noise('brown', 0), low, rum, S.out);
    const humF = S.filter('bandpass', 420, 1.1);
    const hum = S.gain(0);
    S.con(S.noise('pink', 0), humF, S.shaper(2.2), hum, S.out);
    // carriages working: slow, uneven
    S.lfo(0.7, 0.12, 0).connect(hum.gain);
    S.lfo(1.9, 0.08, 0).connect(rum.gain);
    const windF = S.filter('bandpass', 700, 0.6);
    const wind = S.gain(0);
    S.con(S.noise('pink', 0), windF, wind, S.out);
    S.lfo(0.23, 220, 0).connect(windF.frequency);
    const sing = S.gain(0);
    S.con(S.noise('white', 0), S.filter('bandpass', 3400, 9), sing, S.out);
    S.con(S.noise('white', 0), S.filter('bandpass', 5100, 14), sing);
    const E = new Fx(this.core, this.eng.in, now);
    const fire = E.gain(0);
    E.con(E.noise('pink', 0), E.filter('bandpass', 260, 0.7), fire, E.out);
    E.con(E.noise('white', 0), E.filter('highpass', 4200), E.gain(0.16), fire);
    const squeal = S.gain(0);
    const sq = S.osc('sawtooth', 2350, 0);
    S.lfo(5.3, 34, 0).connect(sq.frequency);
    S.con(sq, S.filter('bandpass', 2400, 12), S.gain(0.35), squeal, S.out);
    S.con(S.noise('white', 0), S.filter('bandpass', 3150, 22), S.gain(1.6), squeal);
    this.events.push(E);
    E.end = Infinity;
    return (this.bed = { S, low, rum, hum, humF, wind, windF, sing, fire, squeal });
  }

  /** Where the ear is, and which way it faces. */
  update(now: number, tr: TrainSound | null, ear: V3, right: { x: number; z: number }): void {
    this.sweep(now);
    const d = tr ? Math.hypot(tr.loco.x - ear.x, tr.loco.y - ear.y, tr.loco.z - ear.z) : Infinity;
    const dc = tr ? (tr.riding ? 0 : Math.hypot(tr.car.x - ear.x, tr.car.y - ear.y, tr.car.z - ear.z)) : Infinity;
    if (!tr || Math.min(d, dc) > TRAIN_RANGE) {
      if (this.bed) {
        if (this.quietSince < 0) this.quietSince = now;
        this.eng.dry.gain.setTargetAtTime(0, now, 0.3);
        this.run.dry.gain.setTargetAtTime(0, now, 0.3);
        this.eng.send.gain.setTargetAtTime(0, now, 0.3);
        this.run.send.gain.setTargetAtTime(0, now, 0.3);
        if (now - this.quietSince > 3) this.rest();
      }
      this.was = null;
      return;
    }
    this.quietSince = -1;
    const b = this.bed ?? this.build(now);
    const w = this.was;
    const dt = w ? Math.max(1e-3, now - w.t) : 0.016;
    const v = Math.max(0, tr.speed);
    const acc = w ? w.acc + ((v - w.v) / dt - w.acc) * Math.min(1, dt * 3) : 0;
    // coming or going: the pitch of her says which
    const closing = w && !tr.riding ? clamp((w.d - d) / dt, -35, 35) : 0;
    const dop = 1 + (closing / 343) * 1.3;

    // ---- the engine
    const let_ = tr.level ?? 1;
    const e = far(d, 14);
    e.gain *= let_;
    // her in the rock and us not: it comes out of the mouth of the hole
    const shut = tr.hid * (1 - tr.bore);
    this.place(this.eng, now, tr.loco, ear, right, e.gain * lerp(1, 0.4, shut) * (tr.riding ? ABOARD : BESIDE), Math.min(e.cut, lerp(18000, 900, shut)) * (tr.riding ? 0.8 : 1), 0.35 + 0.65 * tr.bore, d);
    // ---- the wheels under us, or going by
    // (a ride lasts minutes and has talk and shooting on it: it is held under them)
    const c = tr.riding ? { gain: ABOARD * 0.9, cut: 15000 } : far(dc, 7, 420);
    this.place(this.run, now, tr.car, ear, right, let_ * c.gain * (tr.riding ? 1 : 0.8) * lerp(1, 0.45, shut), Math.min(c.cut, lerp(18000, 1200, shut)), 0.2 + 0.7 * tr.bore, dc);

    const k = v / 12.8;
    const close = tr.riding ? 1 : 0.85;
    b.low.frequency.setTargetAtTime(70 + 75 * Math.min(k, 2) + 60 * tr.bore, now, 0.2);
    b.rum.gain.setTargetAtTime((0.06 + 0.36 * Math.min(1.3, k)) * close * (1 + (tr.riding ? 0.25 : 0.6) * tr.bore), now, 0.2);
    b.humF.frequency.setTargetAtTime((430 + 230 * Math.min(k, 2)) * dop, now, 0.2);
    b.hum.gain.setTargetAtTime((0.03 + 0.21 * Math.min(1.4, k)) * close * (1 + (tr.riding ? 0.35 : 0.8) * tr.bore), now, 0.2);
    b.wind.gain.setTargetAtTime(tr.riding ? 0.34 * Math.min(1.8, k * k) * (1 - 0.55 * tr.bore) * tr.open : 0, now, 0.35);
    b.windF.frequency.setTargetAtTime(520 + 420 * Math.min(2, k), now, 0.3);
    b.fire.gain.setTargetAtTime(0.1 + 0.05 * k, now, 0.3);
    // the rails sing for someone standing by them, before she is there
    const sing = tr.riding || tr.rail > 9 ? 0 : (1 - tr.rail / 9) * smooth(d, 300, 60) * smooth(v, 2, 8) * smooth(closing, -4, 4);
    b.sing.gain.setTargetAtTime(sing * 0.3, now, 0.25);
    const brake = acc < -0.35 && v > 1.2 ? smooth(-acc, 0.35, 2) * smooth(v, 12, 5) * smooth(v, 0.8, 2.5) : 0;
    b.squeal.gain.setTargetAtTime(brake * 0.07, now, brake > 0 ? 0.35 : 0.18);

    // ---- beats and joints, by the distance gone
    const from = Math.max(this.at, now + 0.01);
    const to = now + AHEAD;
    if (to > from && v > 0.15) {
      const run = v * (to - from);
      const pull = clamp(0.62 + acc * 0.45, 0.25, 1.15);
      for (this.toBeat -= run; this.toBeat <= 0; this.toBeat += BEAT) this.chuff(to + this.toBeat / v, v, pull, dop);
      for (this.toJoint -= run; this.toJoint <= 0; this.toJoint += RAIL) this.joint(to + this.toJoint / v, v, tr, close);
    }
    this.at = to;

    // ---- now and then
    if (now > this.steamAt) {
      const slow = v < 7;
      this.steamAt = now + (slow ? 1.6 + Math.random() * 2.6 : 5 + Math.random() * 7);
      if (d < 160 && (slow || Math.random() < 0.4)) this.steam(now, slow ? 0.5 : 0.28, slow ? 1.1 : 0.5);
    }
    if (tr.riding && now > this.rattleAt) {
      this.rattleAt = now + 1.2 + Math.random() * 3.5 / Math.max(0.4, k);
      this.rattle(now, 0.10 * Math.min(1.4, k));
    }
    if (w) {
      const pulls = acc > 0.25 ? true : acc < -0.25 ? false : w.pull;
      if (pulls !== w.pull && v > 0.3 && dc < 90) this.slack(now, pulls ? 0.5 : 0.36);
      // in and out of the rock: the air goes, or comes back
      if (tr.riding && Math.abs(tr.bore - w.bore) > 0.02 && Math.sign(tr.bore - 0.5) !== Math.sign(w.bore - 0.5)) this.mouth(now, tr.bore > 0.5);
      this.was = { v, acc, d, bore: tr.bore, pull: pulls, t: now };
    } else this.was = { v, acc: 0, d, bore: tr.bore, pull: true, t: now };
  }

  private place(p: Part, now: number, at: V3, ear: V3, right: { x: number; z: number }, gain: number, cut: number, send: number, d: number): void {
    const hd = Math.hypot(at.x - ear.x, at.z - ear.z);
    const pan = hd > 0.5 && d > 0 ? (((at.x - ear.x) * right.x + (at.z - ear.z) * right.z) / hd) * Math.min(1, d / 9) * 0.85 : 0;
    p.dry.gain.setTargetAtTime(gain, now, 0.07);
    p.send.gain.setTargetAtTime(Math.min(1.2, send * Math.sqrt(gain) * 0.8), now, 0.1);
    p.lp.frequency.setTargetAtTime(clamp(cut, 300, 18000), now, 0.09);
    p.pan.pan.setTargetAtTime(clamp(pan, -1, 1), now, 0.07);
  }

  private ev(at: number, part: Part): Fx {
    const E = new Fx(this.core, part.in, at);
    this.events.push(E);
    return E;
  }

  private chuff(at: number, v: number, pull: number, dop: number): void {
    const i = this.beats++;
    // four cylinder ends, never quite alike
    const acc = [1, 0.74, 0.9, 0.68][i % 4]! * (0.94 + Math.random() * 0.12);
    const fast = smooth(v, 6, 16);
    const len = lerp(0.3, 0.12, fast);
    const E = this.ev(at, this.eng);
    E.p = dop;
    const a = acc * pull;
    if (E.smp(fast > 0.6 ? 'chuff_fast' : 'chuff', { amp: 0.95 * a, rate: lerp(1, 1.12, fast), d: len * 2.2, out: len })) {
      E.tone({ f: 88, f1: 46, a: 0.004, d: len * 0.8, amp: 0.34 * a });
      return;
    }
    E.nz({ ft: 'bandpass', f: 620 + 260 * (i % 2) + 300 * pull, f1: 420, q: 0.8, a: 0.007, d: len, amp: 0.62 * a });
    E.nz({ k: 'pink', ft: 'highpass', f: 2300, a: 0.012, d: len * 1.2, amp: 0.13 * a });
    E.nz({ k: 'brown', ft: 'lowpass', f: 190, a: 0.004, d: len * 0.8, amp: 0.55 * a });
    E.tone({ f: 92, f1: 48, a: 0.003, d: len * 0.7, amp: 0.3 * a });
  }

  private joint(at: number, v: number, tr: TrainSound, close: number): void {
    const amp = clamp(0.3 + v / 24, 0.3, 0.95) * close;
    axles(tr.trucks).forEach((m, i) => {
      const t = at + m / v;
      if (t > at + 1.6) return;
      // the truck in front of the boots and the one behind
      this.clack(t, amp * (i % 2 ? 0.72 : 1) * (0.88 + Math.random() * 0.24), i < 2 ? 1 : 0.94, i < 2 ? 0.12 : -0.12);
    });
    // and the next car's, fainter: the whole train is crossing something
    if (v > 3) this.clack(at + (tr.trucks * 0.55) / v + 0.03, amp * 0.3, 0.86, 0.3);
  }

  private clack(at: number, amp: number, pitch: number, pan: number): void {
    const E = this.ev(at, this.run);
    E.p = pitch * (0.96 + Math.random() * 0.08);
    const p = E.pan(pan);
    p.connect(E.out);
    E.loose = 0.8;
    if (E.smp('clack', { amp: amp * 0.9, to: p })) {
      // (nine tenths of the recorded knock is too low for a phone to play: the edge of it is made here)
      E.nz({ ft: 'bandpass', f: 1250, q: 1.4, a: 0.0008, d: 0.045, amp: amp * 0.9, to: p });
      E.nz({ k: 'pink', ft: 'bandpass', f: 620, q: 1.8, a: 0.001, d: 0.07, amp, to: p });
      return;
    }
    E.nz({ ft: 'bandpass', f: 1250, q: 1.4, a: 0.0008, d: 0.05, amp: amp * 1.25, to: p });
    E.nz({ k: 'pink', ft: 'bandpass', f: 620, q: 1.8, a: 0.001, d: 0.08, amp: amp * 1.5, to: p });
    E.nz({ k: 'brown', ft: 'bandpass', f: 330, q: 1.4, a: 0.001, d: 0.09, amp: amp * 0.7, to: p });
    E.tone({ f: 165, f1: 105, d: 0.09, amp: amp * 0.3, to: p });
    E.metal({ f: 1730, r: [1, 1.63, 2.41], amp: amp * 0.05, d: 0.12, to: p });
  }

  private steam(now: number, amp: number, d: number): void {
    const E = this.ev(now + 0.01, this.eng);
    if (E.smp('steam', { amp, d: d * 1.8, out: d * 0.8 })) return;
    E.nz({ ft: 'highpass', f: 2600, f1: 1900, a: 0.03, h: d * 0.4, d, amp: amp * 0.4 });
    E.nz({ k: 'pink', ft: 'bandpass', f: 1200, q: 0.6, a: 0.05, h: d * 0.3, d: d * 0.8, amp: amp * 0.3 });
  }

  private rattle(now: number, amp: number): void {
    const E = this.ev(now + 0.01, this.run);
    const n = 2 + Math.floor(Math.random() * 4);
    const f = 900 + Math.random() * 1500;
    for (let i = 0; i < n; i++) E.metal({ t: i * (0.05 + Math.random() * 0.06), f: f * (0.95 + Math.random() * 0.1), r: [1, 1.7, 2.9], amp: amp * (1 - i / (n + 1)), d: 0.07, click: amp * 1.5 });
  }

  /** The slack runs along the couplings, a car at a time. */
  private slack(now: number, amp: number): void {
    for (let i = 0; i < 5; i++) {
      const E = this.ev(now + 0.02 + i * (0.09 + Math.random() * 0.03), this.run);
      const a = amp * (1 - i * 0.15);
      if (E.smp('coupler', { amp: a, d: 0.7, out: 0.3 })) continue;
      E.nz({ ft: 'bandpass', f: 900, q: 1.2, a: 0.0008, d: 0.05, amp: a * 0.6 });
      E.metal({ f: 310, r: [1, 2.2, 3.9, 5.6], amp: a * 0.25, d: 0.28 });
      E.tone({ f: 95, f1: 52, d: 0.12, amp: a * 0.5 });
    }
  }

  private mouth(now: number, into: boolean): void {
    const E = this.ev(now + 0.01, this.run);
    if (into) {
      E.tone({ f: 58, f1: 34, a: 0.05, d: 0.7, amp: 0.7 });
      E.nz({ k: 'pink', ft: 'bandpass', f: 900, f1: 260, q: 0.7, a: 0.1, d: 0.7, amp: 0.6 });
    } else E.nz({ k: 'pink', ft: 'bandpass', f: 300, f1: 1500, q: 0.6, a: 0.25, d: 0.8, amp: 0.4 });
  }

  private sweep(now: number): void {
    const ev = this.events;
    for (let i = ev.length - 1; i >= 0; i--) {
      if (ev[i]!.end < now - 0.05) {
        ev[i]!.dispose();
        ev[i] = ev[ev.length - 1]!;
        ev.pop();
      }
    }
  }

  private rest(): void {
    try {
      this.bed?.S.dispose();
      for (const e of this.events) e.dispose();
      this.events.length = 0;
    } catch (e) {
      report(e);
    }
    this.bed = null;
    this.at = 0;
  }

  get live(): boolean {
    return !!this.bed;
  }
}
