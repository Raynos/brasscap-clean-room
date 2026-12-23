// The audio engine: context + bus graph, canyon echo network, cave reverb,
// voice management (cap + priority stealing), cheap spatialisation, loops,
// ambience and music. Only constructed after unlock() in a browser.
import { AmbienceMgr } from './ambience';
import { clamp, Core, Fx, report } from './core';
import { LOOPS, type LoopDef, type LoopImpl } from './loops';
import { Music } from './music';
import { SFX } from './sfx';
import type { Ambience, LoopHandle, LoopName, MusicState, PlayOpts, SfxName, V3 } from './types';

const MAX_VOICES = 24;
const MAX_LOOPS = 16;
const SPEED_OF_SOUND = 343;

interface Voice {
  S: Fx;
  head: GainNode;
  prio: number;
  start: number;
}

interface Spatial {
  att: number;
  pan: number;
  cut: number;
  lag: number;
  far: number;
}

/** User-facing loop handle; survives before unlock and binds to a live loop later. */
export class LoopProxy implements LoopHandle {
  vol = 1;
  pitch = 1;
  pos: V3 | undefined;
  dead = false;
  run: LoopRun | undefined;

  constructor(private eng: { stopLoop(p: LoopProxy, fade: number): void; pitchLoop(p: LoopProxy): void }, readonly name: LoopName, o: PlayOpts) {
    this.vol = finite(o.vol, 1);
    this.pitch = finite(o.pitch, 1);
    if (o.pos) this.pos = { x: o.pos.x, y: o.pos.y, z: o.pos.z };
  }
  setVol(v: number): void {
    this.vol = finite(v, this.vol);
  }
  setPitch(p: number): void {
    const np = finite(p, this.pitch);
    if (np === this.pitch) return;
    this.pitch = np;
    try {
      this.eng.pitchLoop(this);
    } catch {
      /* ignore */
    }
  }
  setPos(p: V3): void {
    if (!p) return;
    if (this.pos) {
      this.pos.x = p.x;
      this.pos.y = p.y;
      this.pos.z = p.z;
    } else this.pos = { x: p.x, y: p.y, z: p.z };
  }
  stop(fade = 0.25): void {
    if (this.dead) return;
    this.dead = true;
    try {
      this.eng.stopLoop(this, finite(fade, 0.25));
    } catch {
      /* ignore */
    }
  }
}

export interface LoopRun {
  proxy: LoopProxy;
  def: LoopDef;
  S: Fx;
  impl: LoopImpl;
  lp: BiquadFilterNode;
  panner: StereoPannerNode;
  dry: GainNode;
  send: GainNode;
  events: Fx[];
  dyingAt: number;
  audible: boolean;
}

function finite(v: number | undefined, d: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : d;
}

export class Engine {
  readonly ctx: AudioContext;
  readonly core: Core;
  private master: GainNode;
  private sfxBus: GainNode;
  private musicBus: GainNode;
  private duck: GainNode;
  private sendIn: GainNode;
  private echoRet: GainNode;
  private caveRet: GainNode;
  private ambBus: GainNode;
  private voiceBus: GainNode;
  private speech: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private music: Music;
  private amb: AmbienceMgr;

  private lis = { x: 0, y: 0, z: 0, fx: 0, fz: -1, rx: 1, rz: 0 };
  private voices: Voice[] = [];
  private dying: Fx[] = [];
  private loops: LoopRun[] = [];
  private ambience: Ambience = { wind: 0, canyon: 0, cave: 0, storm: 0, town: 0 };

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const core = (this.core = new Core(ctx));
    const g = (v = 1) => {
      const n = ctx.createGain();
      n.gain.value = v;
      return n;
    };

    // Output: buses -> pre -> compressor -> master -> destination
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const pre = g(0.9);
    this.master = g(0.9);
    pre.connect(comp);
    comp.connect(this.master);
    this.master.connect(ctx.destination);

    this.sfxBus = g(1);
    this.sfxBus.connect(pre);
    this.duck = g(1);
    this.musicBus = g(0.55);
    this.musicBus.connect(this.duck);
    this.duck.connect(pre);
    this.ambBus = g(1);
    this.ambBus.connect(this.sfxBus);
    this.voiceBus = g(1);
    this.voiceBus.connect(pre);

    // Shared send for all world sounds: feeds both the canyon echo and the cave reverb.
    this.sendIn = g(1);
    this.echoRet = g(0.3);
    this.caveRet = g(0.12);
    this.buildEcho(this.sendIn, this.echoRet);
    const cave = ctx.createConvolver();
    cave.buffer = core.ir(1.4, 2.6, { early: 10, dark: 0.55, pre: 0.008 });
    const caveHp = ctx.createBiquadFilter();
    caveHp.type = 'highpass';
    caveHp.frequency.value = 120;
    this.sendIn.connect(caveHp);
    caveHp.connect(cave);
    cave.connect(this.caveRet);
    this.echoRet.connect(this.sfxBus);
    this.caveRet.connect(this.sfxBus);

    // Music hall reverb.
    const musicPre = g(1);
    musicPre.connect(this.musicBus);
    const hall = ctx.createConvolver();
    hall.buffer = core.ir(2.8, 3, { early: 6, dark: 0.45, pre: 0.02 });
    const hallIn = g(1);
    const hallRet = g(0.6);
    hallIn.connect(hall);
    hall.connect(hallRet);
    hallRet.connect(this.musicBus);

    this.music = new Music(core, musicPre, hallIn);
    this.amb = new AmbienceMgr(core, this.ambBus, (n, o) => this.play(n, o), (a, b, dy) => this.around(a, b, dy));
  }

  /** Canyon: discrete lowpassed wall slaps panned across the field plus a long feedback tail. */
  private buildEcho(input: AudioNode, ret: GainNode): void {
    const ctx = this.ctx;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 160;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    input.connect(hp);
    hp.connect(lp);
    const taps: [number, number, number][] = [
      [0.29, 0.55, -0.65],
      [0.47, 0.4, 0.7],
      [0.71, 0.32, -0.25],
      [1.05, 0.26, 0.45],
      [1.52, 0.18, -0.7],
    ];
    for (const [time, gain, pan] of taps) {
      const d = ctx.createDelay(2);
      d.delayTime.value = time;
      const tg = ctx.createGain();
      tg.gain.value = gain;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      lp.connect(d);
      d.connect(tg);
      tg.connect(p);
      p.connect(ret);
    }
    // Feedback tail: each pass darker.
    const fd = ctx.createDelay(3);
    fd.delayTime.value = 1.9;
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = 1400;
    const fg = ctx.createGain();
    fg.gain.value = 0.42;
    const fo = ctx.createGain();
    fo.gain.value = 0.22;
    lp.connect(fd);
    fd.connect(fl);
    fl.connect(fg);
    fg.connect(fd);
    fl.connect(fo);
    fo.connect(ret);
  }

  // ------------------------------------------------------------ listener

  setListener(pos: V3, fwd: V3): void {
    const l = this.lis;
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z)) {
      l.x = pos.x;
      l.y = pos.y;
      l.z = pos.z;
    }
    if (fwd) {
      const len = Math.hypot(fwd.x, fwd.z);
      if (len > 1e-4 && Number.isFinite(len)) {
        l.fx = fwd.x / len;
        l.fz = fwd.z / len;
        // y-up: right = forward x up
        l.rx = -l.fz;
        l.rz = l.fx;
      }
    }
  }

  private around(dmin: number, dmax: number, dy = 0): V3 {
    const a = Math.random() * Math.PI * 2;
    const d = dmin + Math.random() * (dmax - dmin);
    return { x: this.lis.x + Math.cos(a) * d, y: this.lis.y + dy * Math.random(), z: this.lis.z + Math.sin(a) * d };
  }

  private spatial(pos: V3, range: number, ref: number): Spatial | null {
    const l = this.lis;
    const dx = pos.x - l.x;
    const dy = pos.y - l.y;
    const dz = pos.z - l.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!Number.isFinite(d) || d > range) return null;
    let att = ref / Math.max(ref, d);
    const edge = range * 0.75;
    if (d > edge) att *= 1 - (d - edge) / (range - edge);
    const hd = Math.hypot(dx, dz);
    let pan = 0;
    let front = 1;
    if (hd > 0.01) {
      pan = (dx * l.rx + dz * l.rz) / hd;
      front = (dx * l.fx + dz * l.fz) / hd;
    }
    pan *= Math.min(1, d / 2) * 0.9;
    let cut = 18000 * Math.exp(-d / 90);
    if (front < 0) cut *= 1 + 0.4 * front;
    cut = Math.max(cut, 600);
    return { att, pan, cut, lag: Math.min(0.6, d / SPEED_OF_SOUND), far: Math.min(1, d / 120) };
  }

  // ------------------------------------------------------------ one-shots

  play(name: SfxName, opts: PlayOpts = {}): void {
    const def = SFX[name];
    if (!def) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    let t = now + 0.005 + Math.max(0, finite(opts.delay, 0));
    let vol = def.vol * Math.max(0, finite(opts.vol, 1));
    let send = def.send;
    let sp: Spatial | null = null;
    if (opts.pos && def.range < 1e8) {
      sp = this.spatial(opts.pos, def.range, def.ref);
      if (!sp) return;
      t += sp.lag;
      send = def.send * Math.sqrt(sp.att) * (0.7 + 0.8 * sp.far);
      vol *= sp.att * (1 - 0.5 * sp.far);
    } else send *= vol;
    if (vol < 0.002 && send < 0.002) return;

    this.sweep(now);
    if (this.voices.length >= MAX_VOICES) {
      let victim = -1;
      for (let i = 0; i < this.voices.length; i++) {
        const v = this.voices[i];
        if (victim < 0) victim = i;
        else {
          const w = this.voices[victim];
          if (v.prio < w.prio || (v.prio === w.prio && v.start < w.start)) victim = i;
        }
      }
      const w = this.voices[victim];
      if (!w || w.prio > def.prio) return;
      // Quick fade, then dispose from the dying list (no click, frees the slot now).
      w.head.gain.cancelScheduledValues(now);
      w.head.gain.setTargetAtTime(0, now, 0.01);
      w.S.end = now + 0.06;
      this.voices.splice(victim, 1);
      this.dying.push(w.S);
    }

    const pitch = Math.max(0.05, finite(opts.pitch, 1)) * (1 + (Math.random() * 2 - 1) * def.pv);
    const S = new Fx(this.core, null, t, pitch);
    const head = S.out as GainNode;
    let tail: AudioNode = head;
    if (sp && sp.cut < 16000) tail = S.con(tail, S.filter('lowpass', sp.cut, 0.5));
    if (sp && Math.abs(sp.pan) > 0.01) tail = S.con(tail, S.pan(sp.pan));
    S.con(tail, S.gain(vol), this.sfxBus);
    if (send > 0.002) S.con(tail, S.gain(Math.min(1.5, send)), this.sendIn);
    S.out = head;
    try {
      def.fn(S);
    } catch (e) {
      report(e);
      S.dispose();
      return;
    }
    this.voices.push({ S, head, prio: def.prio, start: now });

    if (def.duck > 0) {
      const k = def.duck * Math.min(1, vol * 1.5);
      if (k > 0.02) {
        const p = this.duck.gain;
        p.cancelScheduledValues(t);
        p.setTargetAtTime(1 - k, t, 0.02);
        p.setTargetAtTime(1, t + 0.25, 0.7);
      }
    }
  }

  private sweep(now: number): void {
    const dy = this.dying;
    for (let i = dy.length - 1; i >= 0; i--) {
      if (dy[i].end < now) {
        dy[i].dispose();
        dy.splice(i, 1);
      }
    }
    const v = this.voices;
    for (let i = v.length - 1; i >= 0; i--) {
      if (v[i].S.end + 0.05 < now) {
        v[i].S.dispose();
        v.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ loops

  startLoop(p: LoopProxy): void {
    if (p.dead || p.run) return;
    let live = 0;
    for (const l of this.loops) if (!l.dyingAt) live++;
    if (live >= MAX_LOOPS) return;
    const def = LOOPS[p.name];
    if (!def) return;
    const now = this.ctx.currentTime;
    const S = new Fx(this.core, null, now);
    const head = S.out as GainNode;
    const lp = S.filter('lowpass', 18000, 0.5);
    const panner = S.pan(0);
    const dry = S.gain(0);
    const send = S.gain(0);
    S.con(head, lp, panner, dry, this.sfxBus);
    panner.connect(send);
    send.connect(this.sendIn);
    // Loop content feeds `head`; fade the whole loop in.
    head.gain.setValueAtTime(0, now);
    head.gain.linearRampToValueAtTime(1, now + 0.15);
    const run: LoopRun = { proxy: p, def, S, impl: {}, lp, panner, dry, send, events: [], dyingAt: 0, audible: true };
    S.out = head;
    run.impl = def.build({
      S,
      pitch: () => p.pitch,
      ev: (at) => {
        const E = new Fx(this.core, head, at);
        run.events.push(E);
        return E;
      },
      now: () => this.ctx.currentTime,
    });
    p.run = run;
    this.loops.push(run);
    run.impl.setPitch?.(p.pitch, now);
    this.applyLoop(run, now, true);
  }

  pitchLoop(p: LoopProxy): void {
    if (p.run) p.run.impl.setPitch?.(p.pitch, this.ctx.currentTime);
  }

  stopLoop(p: LoopProxy, fade: number): void {
    const run = p.run;
    if (!run) return;
    const now = this.ctx.currentTime;
    const g = (run.S.out as GainNode).gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + Math.max(0.02, fade));
    run.dyingAt = now + Math.max(0.02, fade) + 0.05;
  }

  private killLoop(run: LoopRun): void {
    for (const e of run.events) e.dispose();
    run.events.length = 0;
    run.S.dispose();
    run.proxy.run = undefined;
  }

  private applyLoop(run: LoopRun, now: number, snap = false): void {
    const p = run.proxy;
    const def = run.def;
    let vol = def.vol * Math.max(0, p.vol);
    let send = def.send * vol;
    let pan = 0;
    let cut = 18000;
    run.audible = true;
    if (p.pos && def.range < 1e8) {
      const sp = this.spatial(p.pos, def.range, def.ref);
      if (!sp) {
        vol = 0;
        send = 0;
        run.audible = false;
      } else {
        send = def.send * Math.max(0, p.vol) * Math.sqrt(sp.att) * (0.7 + 0.8 * sp.far);
        vol *= sp.att * (1 - 0.5 * sp.far);
        pan = sp.pan;
        cut = sp.cut;
      }
    }
    const tc = snap ? 0.005 : 0.06;
    run.dry.gain.setTargetAtTime(vol, now, tc);
    run.send.gain.setTargetAtTime(Math.min(1.5, send), now, tc);
    run.panner.pan.setTargetAtTime(clamp(pan, -1, 1), now, tc);
    run.lp.frequency.setTargetAtTime(clamp(cut, 200, 18000), now, tc);
  }

  // ------------------------------------------------------------ ambience / music / volume

  setAmbience(a: Partial<Ambience>): void {
    const now = this.ctx.currentTime;
    for (const k of Object.keys(this.ambience) as (keyof Ambience)[]) {
      const v = a[k];
      if (typeof v === 'number' && Number.isFinite(v)) this.ambience[k] = clamp(v, 0, 1);
    }
    this.amb.set(this.ambience, now);
    const { canyon, cave, storm } = this.ambience;
    // Canyon = long discrete echoes, cave = short dense reverb; storm masks echoes a little.
    const echo = (0.3 + 0.9 * canyon) * (1 - 0.85 * cave) * (1 - 0.3 * storm);
    const rev = 0.12 + 0.9 * cave;
    this.echoRet.gain.setTargetAtTime(echo, now, 0.6);
    this.caveRet.gain.setTargetAtTime(rev, now, 0.6);
  }

  setMusic(st: MusicState): void {
    this.music.set(st, this.ctx.currentTime);
  }

  /** Say a recorded line, over the last one; the music steps back for it. Null: hush. */
  speak(buf: AudioBuffer | null, vol = 1): void {
    const now = this.ctx.currentTime;
    const was = this.speech;
    this.speech = null;
    if (was) {
      was.g.gain.setTargetAtTime(0, now, 0.03);
      was.src.stop(now + 0.15);
    }
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = buf;
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.voiceBus);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
      if (this.speech?.src === src) this.speech = null;
    };
    src.start(now);
    this.speech = { src, g };
    const p = this.duck.gain;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(0.4, now, 0.12);
    p.setTargetAtTime(1, now + buf.duration, 0.5);
  }

  setVolumes(v: { master: number; sfx: number; music: number; voice?: number }): void {
    const now = this.ctx.currentTime;
    this.voiceBus.gain.setTargetAtTime(v.voice ?? 1, now, 0.05);
    this.master.gain.setTargetAtTime(v.master, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(v.sfx, now, 0.05);
    this.musicBus.gain.setTargetAtTime(v.music, now, 0.05);
  }

  update(): void {
    const now = this.ctx.currentTime;
    this.music.update(now);
    this.amb.update(now);
    const to = now + 0.2;
    for (let i = this.loops.length - 1; i >= 0; i--) {
      const run = this.loops[i];
      if (run.dyingAt) {
        if (now >= run.dyingAt) {
          this.killLoop(run);
          this.loops.splice(i, 1);
        }
        continue;
      }
      this.applyLoop(run, now);
      if (run.audible) {
        try {
          run.impl.tick?.(now, to);
        } catch (e) {
          report(e);
        }
      }
      const ev = run.events;
      for (let j = ev.length - 1; j >= 0; j--) {
        if (ev[j].end < now - 0.05) {
          ev[j].dispose();
          ev[j] = ev[ev.length - 1];
          ev.pop();
        }
      }
    }
    this.sweep(now);
  }

  /** Debug counters for the audition page. */
  stats(): { voices: number; loops: number; music: number } {
    return { voices: this.voices.length, loops: this.loops.length, music: this.music.voiceCount };
  }
}
