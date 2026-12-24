// Runs every sound, loop, ambience bed and music state against a strict mock
// AudioContext that throws where real browsers throw (non-finite params,
// negative times, zero exponential targets, double start) and tracks node
// connections to catch leaks. It cannot judge how anything sounds.
import { describe, expect, it } from 'vitest';
import { audioErrors } from './core';
import { Engine, LoopProxy } from './engine';
import { STING_IDS } from './stings';
import { LOOP_NAMES, MUSIC_STATES, SFX_NAMES, type TrainSound } from './types';

let liveConnected = 0;

function checkNum(v: number, what: string): void {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${what}: non-finite ${v}`);
}
function checkTime(t: number, what: string): void {
  checkNum(t, what);
  if (t < 0) throw new RangeError(`${what}: negative time ${t}`);
}

class MockParam {
  private v: number;
  events = 0;
  constructor(v = 0) {
    this.v = v;
  }
  get value(): number {
    return this.v;
  }
  set value(x: number) {
    checkNum(x, 'param.value');
    this.v = x;
  }
  setValueAtTime(x: number, t: number) {
    checkNum(x, 'setValueAtTime');
    checkTime(t, 'setValueAtTime');
    this.events++;
    return this;
  }
  linearRampToValueAtTime(x: number, t: number) {
    checkNum(x, 'linearRamp');
    checkTime(t, 'linearRamp');
    this.events++;
    return this;
  }
  exponentialRampToValueAtTime(x: number, t: number) {
    checkNum(x, 'expRamp');
    checkTime(t, 'expRamp');
    if (x === 0) throw new RangeError('expRamp to 0');
    this.events++;
    return this;
  }
  setTargetAtTime(x: number, t: number, tc: number) {
    checkNum(x, 'setTarget');
    checkTime(t, 'setTarget');
    checkNum(tc, 'setTarget tc');
    if (tc < 0) throw new RangeError('negative time constant');
    this.events++;
    return this;
  }
  setValueCurveAtTime() {
    return this;
  }
  cancelScheduledValues(t: number) {
    checkTime(t, 'cancel');
    return this;
  }
}

class MockNode {
  connected = false;
  constructor(public ctx: MockCtx) {
    ctx.created++;
  }
  get context() {
    return this.ctx;
  }
  connect(dest: unknown) {
    if (!dest) throw new TypeError('connect to nothing');
    if (!this.connected) liveConnected++;
    this.connected = true;
    return dest;
  }
  disconnect() {
    if (this.connected) liveConnected--;
    this.connected = false;
  }
}

let sources = 0;
class MockSource extends MockNode {
  started = false;
  stopped = false;
  onended: (() => void) | null = null;
  over = Infinity;
  buffer: MockBuffer | null = null;
  loop = false;
  start(t = 0, offset = 0, dur?: number) {
    checkTime(t, 'start');
    checkTime(offset, 'start offset');
    if (this.started) throw new Error('InvalidStateError: start twice');
    this.started = true;
    sources++;
    if (this.buffer && !this.loop) this.over = Math.max(t, this.ctx.currentTime) + (dur ?? this.buffer.duration) / ((this as unknown as { playbackRate?: MockParam }).playbackRate?.value ?? 1);
    this.ctx.sounding.add(this);
  }
  stop(t = 0) {
    checkTime(t, 'stop');
    if (!this.started) throw new Error('InvalidStateError: stop before start');
    this.stopped = true;
    this.over = Math.min(this.over, Math.max(t, this.ctx.currentTime));
  }
}

class MockBuffer {
  private data: Float32Array[];
  constructor(public numberOfChannels: number, public length: number, public sampleRate: number) {
    if (sampleRate < 3000 || sampleRate > 768000) throw new Error('bad sampleRate');
    if (length < 1) throw new Error('bad length');
    this.data = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  get duration() {
    return this.length / this.sampleRate;
  }
  getChannelData(c: number) {
    return this.data[c];
  }
}

class MockCtx {
  currentTime = 0;
  sampleRate = 48000;
  state = 'running';
  created = 0;
  /** Sources not yet ended. As in Chrome, one that is unplugged is not worked any more, so it never ends. */
  readonly sounding = new Set<MockSource>();
  work() {
    for (const s of this.sounding) {
      if (!s.connected || s.over > this.currentTime) continue;
      this.sounding.delete(s);
      s.onended?.();
    }
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  destination = new MockNode(this);
  resume() {
    return Promise.resolve();
  }
  createGain() {
    const n = new MockNode(this) as MockNode & { gain: MockParam };
    n.gain = new MockParam(1);
    return n;
  }
  createBiquadFilter() {
    return Object.assign(new MockNode(this), { type: 'lowpass', frequency: new MockParam(350), Q: new MockParam(1), gain: new MockParam(0) });
  }
  createStereoPanner() {
    return Object.assign(new MockNode(this), { pan: new MockParam(0) });
  }
  createWaveShaper() {
    return Object.assign(new MockNode(this), { curve: null as Float32Array | null });
  }
  createDelay(max = 1) {
    if (!(max > 0 && max < 180)) throw new Error('NotSupportedError: delay max');
    return Object.assign(new MockNode(this), { delayTime: new MockParam(0) });
  }
  createOscillator() {
    return Object.assign(new MockSource(this), {
      type: 'sine', frequency: new MockParam(440), detune: new MockParam(0),
      setPeriodicWave(w: unknown) {
        if (!w) throw new TypeError('no wave');
      },
    });
  }
  createBufferSource() {
    return Object.assign(new MockSource(this), { buffer: null as MockBuffer | null, loop: false, playbackRate: new MockParam(1) });
  }
  createBuffer(ch: number, len: number, sr: number) {
    return new MockBuffer(ch, len, sr);
  }
  createPeriodicWave(re: Float32Array, im: Float32Array) {
    if (re.length !== im.length) throw new Error('wave length');
    return {};
  }
  createConvolver() {
    return Object.assign(new MockNode(this), { buffer: null as MockBuffer | null });
  }
  createDynamicsCompressor() {
    const p = () => new MockParam(0);
    return Object.assign(new MockNode(this), { threshold: p(), knee: p(), ratio: p(), attack: p(), release: p() });
  }
}

function run(ctx: MockCtx, eng: Engine, seconds: number, step = 1 / 60): void {
  const n = Math.round(seconds / step);
  for (let i = 0; i < n; i++) {
    ctx.currentTime += step;
    ctx.work();
    eng.update();
  }
}

const train = (d: number, speed: number, riding: boolean): TrainSound => ({ loco: { x: d, y: 2, z: 0 }, car: { x: riding ? 0 : d + 12, y: 0, z: 0 }, speed, riding, bore: 0, hid: 0, open: 1, rail: 3, trucks: 8 });

/** What was started between two moments: how many sources. */
function started(ctx: MockCtx, eng: Engine, t: TrainSound, secs: number): number {
  eng.setTrain(t);
  run(ctx, eng, 1);
  const before = sources;
  run(ctx, eng, secs);
  return sources - before;
}

describe('the train', () => {
  it('beats and clacks by the distance gone, not by the clock', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    eng.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    const slow = started(ctx, eng, train(30, 4, true), 10);
    const fast = started(ctx, eng, train(30, 12, true), 10);
    expect(fast).toBeGreaterThan(slow * 2);
    expect(audioErrors).toEqual([]);
  });

  it('is let go when she is out of hearing', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    run(ctx, eng, 0.1);
    const rest = liveConnected;
    started(ctx, eng, train(200, 12, false), 2);
    expect(eng.stats().loops).toBe(1);
    eng.setTrain(null);
    run(ctx, eng, 6);
    expect(eng.stats().loops).toBe(0);
    expect(liveConnected).toBe(rest);
  });
});

describe('a source that is cut off', () => {
  // (what is cut in the middle: a full house of voices, a loop, a place that is left, a tune that changes, the train)
  it('comes to its end, whatever cut it', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    eng.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    run(ctx, eng, 0.1);
    const rest = ctx.sounding.size;
    const bridge = { stopLoop: (pr: LoopProxy, f: number) => eng.stopLoop(pr, f), pitchLoop: (pr: LoopProxy) => eng.pitchLoop(pr) };
    const each: [string, () => void][] = [
      ['a full house', () => { for (const n of SFX_NAMES) eng.play(n, {}); }],
      ['struck', () => { for (const n of SFX_NAMES.slice(0, 20)) eng.play(n, {}); eng.strike(true); }],
      ...LOOP_NAMES.map((n): [string, () => void] => [n, () => {
        const h = new LoopProxy(bridge, n, { pos: { x: 3, y: 0, z: 0 } });
        eng.startLoop(h);
        run(ctx, eng, 1);
        h.stop(0.1);
      }]),
      ['a place', () => {
        eng.setAmbience({ wind: 1, canyon: 1, cave: 1, storm: 1, town: 1, river: 1, mission: 1, rain: 1, birds: 1, insects: 1 });
        run(ctx, eng, 3);
        eng.setAmbience({ wind: 0, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 0, insects: 0 });
      }],
      ...MUSIC_STATES.map((m): [string, () => void] => [m, () => { eng.setMusic(m); run(ctx, eng, 3); eng.setMusic('silence'); }]),
      ['the train', () => { eng.setTrain(train(30, 12, true)); run(ctx, eng, 3); eng.setTrain(null); }],
    ];
    const kept: string[] = [];
    for (const [name, make] of each) {
      const was = ctx.sounding.size;
      make();
      run(ctx, eng, 14, 0.05);
      if (ctx.sounding.size > was) kept.push(`${name}: ${ctx.sounding.size - was}`);
    }
    expect(kept).toEqual([]);
    expect(ctx.sounding.size).toBe(rest);
    expect(audioErrors).toEqual([]);
  });
});

describe('audio engine', () => {
  it('public API is a silent no-op without WebAudio', async () => {
    const { audio } = await import('./index');
    expect(() => {
      audio.unlock();
      audio.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
      audio.play('shot_revolver', { pos: { x: 1, y: 0, z: 0 } });
      const h = audio.loop('river', { pos: { x: 0, y: 0, z: 0 } });
      h.setVol(0.5);
      h.setPitch(1.2);
      h.setPos({ x: 1, y: 2, z: 3 });
      h.stop();
      audio.setAmbience({ wind: 1, cave: 0.5 });
      audio.music('combat');
      audio.setVolumes({ master: 0.5 });
      audio.update(0.016);
    }).not.toThrow();
    expect(audio.ready).toBe(false);
  });

  it('plays every sfx, loop, ambience and music state without errors or leaks', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    eng.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    run(ctx, eng, 0.1);
    const baseline = liveConnected;

    for (const name of SFX_NAMES) {
      eng.play(name, {});
      eng.play(name, { pos: { x: 30, y: 2, z: -40 }, vol: 0.8, pitch: 1.1 });
      eng.play(name, { pos: { x: -200, y: 0, z: 100 }, delay: 0.1 });
      run(ctx, eng, 0.05);
    }
    // Voice cap holds.
    expect(eng.stats().voices).toBeLessThanOrEqual(24);

    const loops = LOOP_NAMES.map((n, i) => {
      const p = { x: i * 3, y: 0, z: -5 };
      // Route through the proxy path the public API uses.
      return { n, p };
    });
    const bridge = { stopLoop: (pr: LoopProxy, f: number) => eng.stopLoop(pr, f), pitchLoop: (pr: LoopProxy) => eng.pitchLoop(pr) };
    const handles = loops.map(({ n, p }) => {
      const h = new LoopProxy(bridge, n, { pos: p });
      eng.startLoop(h);
      return h;
    });
    eng.setAmbience({ wind: 1, canyon: 1, cave: 1, storm: 1, town: 1, river: 1, mission: 1, rain: 1, birds: 1, insects: 1 });
    eng.setTrain(train(60, 12, false));
    for (const st of MUSIC_STATES) {
      eng.setMusic(st);
      for (const h of handles) {
        h.setPitch(0.5 + Math.random());
        h.setPos({ x: Math.random() * 100, y: 0, z: Math.random() * 100 });
      }
      run(ctx, eng, 12);
    }
    eng.setMusic('duel');
    run(ctx, eng, 30);
    for (const h of handles) h.setPitch(0);
    run(ctx, eng, 2);
    for (const h of handles) h.stop(0.3);
    eng.setAmbience({ wind: 0, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 0, insects: 0 });
    eng.setTrain(null);
    eng.setMusic('silence');
    run(ctx, eng, 20, 0.05);

    expect(audioErrors).toEqual([]);
    expect(eng.stats()).toMatchObject({ voices: 0, loops: 0, music: 0 });
    // Everything short-lived has been disconnected again.
    expect(liveConnected).toBe(baseline);
  });

  it('says small talk one at a time, within earshot, never over a line of the story, and stops for one', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    eng.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    const words = eng.ctx.createBuffer(1, 32000 * 3, 32000);
    const near = { x: 4, y: 0, z: -4 };
    run(ctx, eng, 0.1);
    expect(eng.remark(words, { x: 60, y: 0, z: 0 })).toBe(false);
    expect(eng.remark(words, near)).toBe(true);
    expect(eng.remark(words, near)).toBe(false);
    run(ctx, eng, 4);
    expect(eng.remark(words, near)).toBe(true);
    eng.speak(words);
    expect(eng.stats().voices).toBe(0);
    expect(eng.remark(words, near)).toBe(false);
    expect(audioErrors).toEqual([]);
  });

  it('plays every hit of music and the held breath, and lets all of it go', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    eng.setMusic('queen');
    run(ctx, eng, 1);
    for (const id of STING_IDS) {
      eng.hold(true);
      run(ctx, eng, 5);
      eng.sting(id);
      run(ctx, eng, 7.5);
    }
    eng.setMusic('silence');
    run(ctx, eng, 12);
    expect(audioErrors).toEqual([]);
    expect(eng.stats()).toMatchObject({ voices: 0, music: 0 });
  });

  it('victory returns to the previous state', () => {
    const ctx = new MockCtx();
    const eng = new Engine(ctx as unknown as AudioContext);
    eng.setMusic('explore');
    run(ctx, eng, 1);
    eng.setMusic('victory');
    run(ctx, eng, 7);
    const m = (eng as unknown as { music: { state: string } }).music;
    expect(m.state).toBe('explore');
  });
});
