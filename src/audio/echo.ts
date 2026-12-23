// The canyon's answer: two sets of six echoes, one sounding while the other is moved to where the walls are now
// (space.ts), then crossed over, so that nothing bends in pitch. Behind them a long dark roll, as deep as the canyon.
import type { Tap } from './space';

interface Set6 {
  in: GainNode;
  taps: { d: DelayNode; g: GainNode; p: StereoPannerNode; lp: BiquadFilterNode }[];
}

export class Echo {
  private readonly sets: Set6[];
  private on = 0;
  private now: Tap[] = [];
  private readonly tail: GainNode;
  private readyAt = 0;
  private heading = 0;

  constructor(private readonly ctx: BaseAudioContext, input: AudioNode, ret: AudioNode) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 170;
    input.connect(hp);
    this.sets = [0, 1].map((k) => {
      const inp = ctx.createGain();
      inp.gain.value = k ? 0 : 1;
      hp.connect(inp);
      const taps = Array.from({ length: 6 }, () => {
        const d = ctx.createDelay(3);
        d.delayTime.value = 0.3;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2600;
        const g = ctx.createGain();
        g.gain.value = 0;
        const p = ctx.createStereoPanner();
        inp.connect(d);
        d.connect(lp);
        lp.connect(g);
        g.connect(p);
        p.connect(ret);
        return { d, g, p, lp };
      });
      return { in: inp, taps };
    });
    // the roll: two long loops of delay that feed each other across the field, darker every time round
    this.tail = ctx.createGain();
    this.tail.gain.value = 0;
    const pre = ctx.createBiquadFilter();
    pre.type = 'lowpass';
    pre.frequency.value = 1500;
    hp.connect(this.tail);
    this.tail.connect(pre);
    const loop = ([[1.13, -0.6], [1.71, 0.6]] as const).map(([t, pan]) => {
      const d = ctx.createDelay(3);
      d.delayTime.value = t;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1050;
      const fb = ctx.createGain();
      fb.gain.value = 0.46;
      const out = ctx.createGain();
      out.gain.value = 0.2;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      d.connect(lp);
      lp.connect(fb);
      lp.connect(out);
      out.connect(p);
      p.connect(ret);
      pre.connect(d);
      return { d, fb };
    });
    loop[0]!.fb.connect(loop[1]!.d);
    loop[1]!.fb.connect(loop[0]!.d);
  }

  /** The walls are here now, seen by an ear that faces `heading` (radians: x = sin, z = cos). */
  set(taps: readonly Tap[], tail: number, heading: number): void {
    const now = this.ctx.currentTime;
    this.tail.gain.setTargetAtTime(tail, now, 0.8);
    const turned = Math.abs(Math.sin((heading - this.heading) / 2)) > 0.2;
    const moved = taps.length !== this.now.length || taps.some((t, i) => {
      const u = this.now[i]!;
      return Math.abs(t.time - u.time) > 0.05 + u.time * 0.12 || Math.abs(t.gain - u.gain) > 0.08;
    });
    if (now < this.readyAt || (!moved && !turned)) return;
    this.heading = heading;
    if (moved) {
      this.on = 1 - this.on;
      this.now = taps.map((t) => ({ ...t }));
      this.readyAt = now + 1.2;
    }
    const s = this.sets[this.on]!;
    s.taps.forEach((n, i) => {
      const t = this.now[i];
      if (moved) {
        // (this set is silent: it can be moved at once)
        n.g.gain.cancelScheduledValues(now);
        n.g.gain.setValueAtTime(t ? t.gain : 0, now);
        if (t) {
          n.d.delayTime.setValueAtTime(t.time, now);
          n.lp.frequency.setValueAtTime(Math.max(900, 4200 * Math.exp(-t.time * 0.9)), now);
        }
      }
      // on the ear's right when the wall is
      if (t) n.p.pan.setTargetAtTime(0.85 * Math.sin(heading - t.a), now, moved ? 0.005 : 0.2);
    });
    if (moved) {
      s.in.gain.setTargetAtTime(1, now + 0.02, 0.12);
      this.sets[1 - this.on]!.in.gain.setTargetAtTime(0, now + 0.02, 0.12);
    }
  }
}
