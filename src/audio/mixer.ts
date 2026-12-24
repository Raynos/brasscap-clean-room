// The desk. Everything the game makes goes through here:
//
//   world (effects, train)  -> dip -> sfx fader ─┐
//   beds (wind, river...)   -> dip ─┘            │
//   ui and stingers ---------------> sfx fader ──┤
//   music -> steps back -> music fader ──────────┼─> glue -> limiter -> master fader -> out
//   voice -> leveller -> voice fader ────────────┘
//
// While somebody speaks, the music steps back, the world steps back less, and where a voice lives (1 to 4 kHz) both
// give way a little more: on a phone's speaker that is most of what there is. Nothing leaves louder than -1.2 dB.
import type { Core } from './core';

/** The loudest sample let out. */
export const CEILING = 0.87;

export interface Volumes {
  master: number;
  sfx: number;
  music: number;
  voice?: number;
}

/** How far each steps back for a voice. */
export const FOR_VOICE = { music: 0.4, world: 0.45, beds: 0.5, dip: -5 } as const;

/** How far all that goes on by itself sinks, for a moment, before a small sound that has to be heard (8 dB). */
export const FOR_SMALL = 0.4;
/** And how much of that a passer-by gets who stands right here: 4 dB. Less further off, none out of earshot. */
export const FOR_REMARK = 0.37;

/** Straight up to 0.6, then bends, and never goes over the ceiling. Drawn over -4..4. */
export function ceilingCurve(n = 4096, over = 4): Float32Array<ArrayBuffer> {
  const c = new Float32Array(n);
  const knee = 0.6;
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * over;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= knee ? a : knee + (CEILING - knee) * Math.tanh((a - knee) / (CEILING - knee)));
  }
  return c;
}

export class Mixer {
  /** Effects in the world. */
  readonly world: GainNode;
  /** What goes on by itself in the world: the train, and every loop that stands somewhere. */
  readonly goesOn: GainNode;
  readonly beds: GainNode;
  /** Clicks, chimes and stingers: never held down. */
  readonly ui: GainNode;
  readonly music: GainNode;
  readonly voice: GainNode;
  private readonly sfxFader: GainNode;
  private readonly musicFader: GainNode;
  private readonly voiceFader: GainNode;
  private readonly master: GainNode;
  private readonly stage: GainNode;
  /** Music steps back for a loud thing (a shot, a roar), and for a voice. */
  private readonly musicHit: GainNode;
  private readonly musicTalk: GainNode;
  private readonly worldTalk: GainNode;
  private readonly bedsTalk: GainNode;
  private readonly dips: BiquadFilterNode[] = [];
  private until = 0;
  /** What makes room for a small sound. */
  private readonly rooms: AudioParam[];

  constructor(readonly ctx: BaseAudioContext, core: Core) {
    void core;
    const g = (v = 1) => {
      const n = ctx.createGain();
      n.gain.value = v;
      return n;
    };
    const dip = () => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = 2100;
      f.Q.value = 0.55;
      f.gain.value = 0;
      this.dips.push(f);
      return f;
    };

    // ---- the way out
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -14;
    glue.knee.value = 10;
    glue.ratio.value = 2;
    glue.attack.value = 0.012;
    glue.release.value = 0.28;
    // (a browser's compressor turns itself up by its own rule, so this is set by measuring what comes out: a fight and a
    // ride at about -16 LUFS, a quiet street at about -21)
    const drive = g(1.2);
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -2.5;
    limit.knee.value = 0;
    limit.ratio.value = 20;
    limit.attack.value = 0.001;
    limit.release.value = 0.09;
    // (and this one 1.4 dB)
    const undo = g(0.85);
    const pre = g(0.25);
    const stop = ctx.createWaveShaper();
    stop.curve = ceilingCurve();
    stop.oversample = '2x';
    this.master = g(0.9);
    this.stage = g(1);
    glue.connect(drive);
    drive.connect(limit);
    limit.connect(undo);
    undo.connect(pre);
    pre.connect(stop);
    stop.connect(this.master);
    this.master.connect(this.stage);
    this.stage.connect(ctx.destination);

    // ---- effects
    this.sfxFader = g(1);
    this.sfxFader.connect(glue);
    this.world = g(1.45);
    this.worldTalk = g(1);
    this.world.connect(this.worldTalk);
    this.worldTalk.connect(dip()).connect(this.sfxFader);
    this.goesOn = g(1);
    this.goesOn.connect(this.world);
    this.beds = g(1.35);
    const bedsRoom = g(1);
    this.bedsTalk = g(1);
    this.beds.connect(bedsRoom).connect(this.bedsTalk);
    this.bedsTalk.connect(dip()).connect(this.sfxFader);
    this.ui = g(1);
    this.ui.connect(this.sfxFader);

    // ---- music
    this.music = g(1);
    this.musicHit = g(1);
    this.musicTalk = g(1);
    this.musicFader = g(0.55);
    const musicRoom = g(1);
    this.music.connect(musicRoom).connect(this.musicHit);
    this.rooms = [this.goesOn.gain, bedsRoom.gain, musicRoom.gain];
    this.musicHit.connect(this.musicTalk);
    this.musicTalk.connect(dip()).connect(this.musicFader);
    this.musicFader.connect(glue);

    // ---- voice: the rumble out, held level, a little edge for a small speaker
    this.voice = g(1);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 95;
    const level = ctx.createDynamicsCompressor();
    level.threshold.value = -26;
    level.knee.value = 10;
    level.ratio.value = 3;
    level.attack.value = 0.006;
    level.release.value = 0.16;
    const edge = ctx.createBiquadFilter();
    edge.type = 'peaking';
    edge.frequency.value = 2700;
    edge.Q.value = 0.7;
    edge.gain.value = 3;
    this.voiceFader = g(1);
    this.voice.connect(hp).connect(level).connect(edge).connect(this.voiceFader);
    // (a line stands at about -15 LUFS while it is spoken)
    const say = g(0.6);
    this.voiceFader.connect(say).connect(glue);
  }

  volumes(v: Volumes): void {
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(v.master, now, 0.05);
    this.sfxFader.gain.setTargetAtTime(v.sfx, now, 0.05);
    this.musicFader.gain.setTargetAtTime(v.music, now, 0.05);
    this.voiceFader.gain.setTargetAtTime(v.voice ?? 1, now, 0.05);
  }

  /** Somebody speaks for `secs` from now: all else steps back, and comes back after. */
  talk(secs: number): void {
    const now = this.ctx.currentTime;
    const end = now + secs;
    this.until = Math.max(this.until, end);
    const step = (p: AudioParam, to: number, rest: number) => {
      p.cancelScheduledValues(now);
      p.setTargetAtTime(to, now, 0.07);
      p.setTargetAtTime(rest, end + 0.1, 0.4);
    };
    step(this.musicTalk.gain, FOR_VOICE.music, 1);
    step(this.worldTalk.gain, FOR_VOICE.world, 1);
    step(this.bedsTalk.gain, FOR_VOICE.beds, 1);
    for (const d of this.dips) step(d.gain, FOR_VOICE.dip, 0);
  }

  /** How far down the music is for a voice just now: 1 not at all, FOR_VOICE.music all the way. */
  get under(): number {
    return this.musicTalk.gain.value;
  }

  /** The line was cut off. */
  hush(): void {
    const now = this.ctx.currentTime;
    if (now > this.until) return;
    this.until = now;
    for (const [p, v] of [[this.musicTalk.gain, 1], [this.worldTalk.gain, 1], [this.bedsTalk.gain, 1], ...this.dips.map((d) => [d.gain, 0] as const)] as const) {
      p.cancelScheduledValues(now);
      p.setTargetAtTime(v, now + 0.15, 0.3);
    }
  }

  /** A loud thing at `t`: the music ducks under it by `k` (0..1). */
  hit(t: number, k: number): void {
    const p = this.musicHit.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(1 - k, t, 0.02);
    p.setTargetAtTime(1, t + 0.25, 0.7);
  }

  /** Something small is about to be heard: all that goes on by itself sinks to `to` for `secs`, and comes back. */
  room(secs: number, to: number = FOR_SMALL): void {
    const now = this.ctx.currentTime;
    for (const p of this.rooms) {
      p.cancelScheduledValues(now);
      p.setTargetAtTime(to, now, 0.06);
      p.setTargetAtTime(1, now + secs, 0.3);
    }
  }

  /** The whole stage dark or lit (the tab goes away, or comes back). */
  curtain(up: boolean, secs: number): void {
    const now = this.ctx.currentTime;
    const p = this.stage.gain;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(up ? 1 : 0, now + secs);
  }
}
