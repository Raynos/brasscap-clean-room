// The sound engine, played offline: the same engine the game has, on a context that draws sound as fast as it can and
// not in real time, so a busy Mac changes nothing. bench.mjs calls in here and gets the samples back.
// `?src=` is where the engine is: /src/audio, or a copy of an older one to set beside it.
import type { LoopName, SfxName } from '../../src/audio/types';

const SRC = new URLSearchParams(location.search).get('src') ?? '/src/audio';
const { audioErrors } = (await import(/* @vite-ignore */ SRC + '/core.ts')) as typeof import('../../src/audio/core');
const { Engine, LoopProxy } = (await import(/* @vite-ignore */ SRC + '/engine.ts')) as typeof import('../../src/audio/engine');
const { LOOP_NAMES, SFX_NAMES } = (await import(/* @vite-ignore */ SRC + '/types.ts')) as typeof import('../../src/audio/types');
type LoopProxy = InstanceType<typeof LoopProxy>;

const SR = 48000;
/** The same dice every time, so that two renders differ only in what was changed. */
function dice(seed: number): void {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ev = [number, string, ...unknown[]];
export interface Job {
  secs: number;
  seed?: number;
  /** Buses that are not heard: 'music', 'sfx', 'amb', 'voice'. */
  mute?: string[];
  /** Without the recordings. */
  bare?: boolean;
  events: Ev[];
  hz?: number;
  volumes?: { master: number; sfx: number; music: number; voice?: number };
}

type Buses = Partial<Record<string, GainNode>>;

/** Bytes of decoded sound: the most the engine says it held at once, and all it ever made (an old engine cannot say). */
let peak = 0;
let made = 0;

async function render(job: Job): Promise<Float32Array[]> {
  dice(job.seed ?? 7);
  const ctx = new OfflineAudioContext(2, Math.ceil(job.secs * SR), SR);
  const create = ctx.createBuffer.bind(ctx);
  ctx.createBuffer = (ch, n, rate) => {
    made += ch * n * 4;
    return create(ch, n, rate);
  };
  const eng = new Engine(ctx as unknown as AudioContext);
  await (eng as unknown as { ready?: Promise<unknown> }).ready;
  // without the recordings: what is written in code, alone
  if (job.bare) Object.assign((eng as unknown as { bank: object }).bank, { take: () => null, has: () => false, want: () => undefined });
  const vols = job.volumes ?? { master: 0.9, sfx: 1, music: 0.55, voice: 1 };
  eng.setVolumes(vols);
  // a bus is shut by cutting its cord, so that everything on it still rolls the same dice
  const mix = (eng as unknown as { mix?: Buses }).mix;
  const old = eng as unknown as Buses;
  for (const m of job.mute ?? []) {
    if (mix) for (const n of { music: ['music'], sfx: ['world', 'ui'], amb: ['beds'], voice: ['voice'] }[m] ?? []) mix[n]?.disconnect();
    else old[`${m}Bus`]?.disconnect();
  }
  const loops = new Map<unknown, LoopProxy>();
  const bridge = { stopLoop: (p: LoopProxy, f: number) => eng.stopLoop(p, f), pitchLoop: (p: LoopProxy) => eng.pitchLoop(p) };
  const evs = [...job.events].sort((a, b) => a[0] - b[0]);
  // the lines that will be said, ready before the first of them
  const lines = new Map<string, AudioBuffer>();
  for (const e of evs) {
    const url = e[1] === 'call' && (e[2] === 'speak' || e[2] === 'remark') ? (e[3] as [string | null])[0] : null;
    if (!url || lines.has(url)) continue;
    const r = await fetch(url);
    if (r.ok) lines.set(url, await ctx.decodeAudioData(await r.arrayBuffer()));
  }
  let i = 0;
  const v3 = (p: unknown) => (Array.isArray(p) ? { x: p[0] as number, y: p[1] as number, z: p[2] as number } : undefined);
  const run = (t: number) => {
    while (i < evs.length && evs[i]![0] <= t) {
      const [, k, a, b, c] = evs[i++]!;
      if (k === 'play') {
        const o = (b ?? {}) as Record<string, unknown>;
        eng.play(a as SfxName, { ...o, pos: v3(o.pos) } as never);
      } else if (k === 'loop') {
        const o = (c ?? {}) as Record<string, unknown>;
        const h = new LoopProxy(bridge, b as LoopName, { ...o, pos: v3(o.pos) } as never);
        loops.set(a, h);
        eng.startLoop(h);
      } else if (k === 'setVol') loops.get(a)?.setVol(b as number);
      else if (k === 'setPitch') loops.get(a)?.setPitch(b as number);
      else if (k === 'setPos') loops.get(a)?.setPos(v3(b)!);
      else if (k === 'stop') loops.get(a)?.stop(b as number | undefined);
      else if (k === 'music') (eng.setMusic as (s: unknown, push?: unknown) => void).call(eng, a, b);
      else if (k === 'amb') eng.setAmbience(a as never);
      else if (k === 'ear') eng.setListener(v3(a)!, v3(b)!);
      else if (k === 'call') {
        if (a === 'remark') {
          const [url, pos] = b as [string, { x: number; y: number; z: number }];
          const at = lines.get(url);
          if (at) eng.remark(at, pos);
          continue;
        }
        if (a === 'speak') {
          const [url, vol] = b as [string | null, number?];
          const at = lines.get(url ?? '');
          (eng as unknown as { speak?: (b: AudioBuffer | null, v?: number) => void }).speak?.(at ?? null, vol);
          continue;
        }
        if (a === 'readyPacks') {
          const bank = (eng as unknown as { bank?: { want(n: string): unknown } }).bank;
          for (const n of (b as [string[]])[0]) bank?.want(n);
          continue;
        }
        const f = (eng as unknown as Record<string, unknown>)[a as string];
        if (typeof f === 'function') (f as (...x: unknown[]) => void).apply(eng, b as unknown[]);
      }
    }
    eng.update();
    peak = Math.max(peak, (eng as unknown as { stats?: () => { bytes?: number } }).stats?.().bytes ?? 0);
  };
  const hz = job.hz ?? 30;
  run(0);
  let n = 1;
  const next = () => {
    const t = n++ / hz;
    if (t >= job.secs - 0.01) return;
    void ctx.suspend(t).then(async () => {
      run(t);
      const wait = (eng as unknown as { settled?: () => Promise<unknown> }).settled?.();
      if (wait) await wait;
      next();
      void ctx.resume();
    });
  };
  next();
  const out = await ctx.startRendering();
  return [out.getChannelData(0), out.getChannelData(1)];
}

async function send(name: string, ch: Float32Array[]): Promise<void> {
  const n = ch[0]!.length;
  const f = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    f[i * 2] = ch[0]![i]!;
    f[i * 2 + 1] = ch[1]![i]!;
  }
  await fetch(`/__wav/${encodeURIComponent(name)}`, { method: 'POST', body: f.buffer });
}

Object.assign(window, {
  bench: {
    SFX_NAMES, LOOP_NAMES,
    async render(name: string, job: Job) {
      const t = performance.now();
      made = peak = 0;
      const ch = await render(job);
      await send(name, ch);
      return { name, took: Math.round(performance.now() - t), peak, made, errors: audioErrors.map(String) };
    },
  },
});
