// Public API of the procedural audio engine. Everything here is a silent
// no-op (never throws) without WebAudio (node/vitest) or before unlock().
//
// Wiring: call audio.unlock() from pointerdown/keydown (every gesture is
// fine), audio.setListener(cameraPos, cameraForward) and audio.update(dt)
// every frame. Loops, music state, ambience and volumes set before unlock
// are remembered and start on unlock. World is y-up; pan uses the
// horizontal forward vector only.
import { Engine, LoopProxy } from './engine';
import type { Ambience, LoopHandle, LoopName, MusicState, PlayOpts, SfxName, V3 } from './types';

export type { Ambience, LoopHandle, LoopName, MusicState, PlayOpts, SfxName } from './types';
export { SFX_NAMES, LOOP_NAMES, MUSIC_STATES } from './types';

let eng: Engine | null = null;
let failed = false;
let lastResume = 0;
const vols = { master: 0.9, sfx: 1, music: 0.55, voice: 1 };
/** Recorded lines, decoded as they are needed; the last few are kept. */
const spoken = new Map<string, Promise<AudioBuffer | null>>();
let saying = 0;

function fetchLine(url: string): Promise<AudioBuffer | null> {
  let p = spoken.get(url);
  if (p) return p;
  const e = eng!;
  p = fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => e.ctx.decodeAudioData(b))
    .catch(() => null);
  spoken.set(url, p);
  if (spoken.size > 24) spoken.delete(spoken.keys().next().value!);
  return p;
}
const amb: Ambience = { wind: 0, canyon: 0, cave: 0, storm: 0, town: 0 };
let musicState: MusicState = 'silence';
let listener: { pos: V3; fwd: V3 } | null = null;
const pending: LoopProxy[] = [];

const bridge = {
  stopLoop(p: LoopProxy, fade: number): void {
    const i = pending.indexOf(p);
    if (i >= 0) pending.splice(i, 1);
    eng?.stopLoop(p, fade);
  },
  pitchLoop(p: LoopProxy): void {
    eng?.pitchLoop(p);
  },
};

function ctor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  return w.AudioContext ?? w.webkitAudioContext;
}

function running(): boolean {
  return !!eng && eng.ctx.state === 'running';
}

function clamp01(v: number | undefined, d: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(2, v)) : d;
}

export const audio = {
  /** Call from the first user gesture (iOS needs it). Safe to call repeatedly. */
  unlock(): void {
    try {
      if (failed) return;
      if (!eng) {
        const C = ctor();
        if (!C) return;
        const ctx = new C({ latencyHint: 'interactive' });
        try {
          // iOS: play through the silent switch like a game, not like a notification.
          const nav = navigator as unknown as { audioSession?: { type: string } };
          if (nav.audioSession) nav.audioSession.type = 'playback';
        } catch {
          /* optional API */
        }
        eng = new Engine(ctx);
        eng.setVolumes(vols);
        eng.setAmbience(amb);
        if (listener) eng.setListener(listener.pos, listener.fwd);
        if (musicState !== 'silence') eng.setMusic(musicState);
        for (const p of pending.splice(0)) if (!p.dead) eng.startLoop(p);
      }
      const ctx = eng.ctx;
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
      // iOS unlock: start a silent buffer inside the gesture.
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination);
      s.onended = () => s.disconnect();
      s.start(0);
    } catch {
      if (!eng) failed = true;
    }
  },

  get ready(): boolean {
    return running();
  },

  setListener(pos: V3, forward: V3): void {
    try {
      if (!pos || !forward) return;
      if (eng) eng.setListener(pos, forward);
      else listener = { pos: { x: pos.x, y: pos.y, z: pos.z }, fwd: { x: forward.x, y: forward.y, z: forward.z } };
    } catch {
      /* ignore */
    }
  },

  play(name: SfxName, opts?: PlayOpts): void {
    try {
      if (running()) eng!.play(name, opts);
    } catch {
      /* ignore */
    }
  },

  /** Say a recorded line (a file), cutting off the last; null: hush. A line that comes in too late is not said. */
  speak(url: string | null, vol = 1): void {
    const n = ++saying;
    try {
      if (!running()) return;
      eng!.speak(null);
      if (!url) return;
      const asked = eng!.ctx.currentTime;
      void fetchLine(url).then((buf) => {
        if (buf && n === saying && running() && eng!.ctx.currentTime - asked < 0.8) eng!.speak(buf, vol);
      });
    } catch {
      /* ignore */
    }
  },

  /** Have these lines ready. */
  readySpeech(urls: readonly string[]): void {
    if (running()) for (const u of urls) void fetchLine(u);
  },

  loop(name: LoopName, opts: PlayOpts = {}): LoopHandle {
    const p = new LoopProxy(bridge, name, opts ?? {});
    try {
      if (eng) eng.startLoop(p);
      else pending.push(p);
    } catch {
      /* ignore */
    }
    return p;
  },

  /** Crossfades continuous beds and drives the echo (canyon) / reverb (cave) character. */
  setAmbience(a: Partial<Ambience>): void {
    try {
      if (!a) return;
      for (const k of Object.keys(amb) as (keyof Ambience)[]) {
        const v = a[k];
        if (typeof v === 'number' && Number.isFinite(v)) amb[k] = Math.max(0, Math.min(1, v));
      }
      eng?.setAmbience(amb);
    } catch {
      /* ignore */
    }
  },

  music(state: MusicState): void {
    try {
      musicState = state;
      eng?.setMusic(state);
    } catch {
      /* ignore */
    }
  },

  setVolumes(v: { master?: number; sfx?: number; music?: number; voice?: number }): void {
    try {
      if (!v) return;
      vols.master = clamp01(v.master, vols.master);
      vols.sfx = clamp01(v.sfx, vols.sfx);
      vols.music = clamp01(v.music, vols.music);
      vols.voice = clamp01(v.voice, vols.voice);
      eng?.setVolumes(vols);
    } catch {
      /* ignore */
    }
  },

  /** Call every frame with dt seconds (sequencer scheduling, smoothing). */
  update(dt: number): void {
    try {
      if (!eng) return;
      const ctx = eng.ctx;
      if (ctx.state !== 'running') {
        // iOS interruptions (calls, backgrounding): try to come back on our own.
        const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (t - lastResume > 2000) {
          lastResume = t;
          void ctx.resume().catch(() => undefined);
        }
        return;
      }
      eng.update();
    } catch {
      /* ignore */
    }
  },
};

/** Debug counters (live one-shot voices, loops, music note groups). */
export function audioStats(): { voices: number; loops: number; music: number; state: string } {
  if (!eng) return { voices: 0, loops: 0, music: 0, state: 'locked' };
  return { ...eng.stats(), state: eng.ctx.state };
}
