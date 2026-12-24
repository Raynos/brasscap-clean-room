// Public API of the audio engine. Everything here is a silent no-op (never
// throws) without WebAudio (node/vitest) or before unlock().
//
// Wiring: call audio.unlock() from pointerdown/pointerup/keydown (every gesture is
// fine), audio.setListener(cameraPos, cameraForward) and audio.update(dt)
// every frame. Loops, music state, ambience and volumes set before unlock
// are remembered and start on unlock. World is y-up; pan uses the
// horizontal forward vector only.
import { Core } from './core';
import { doorContext, shutDoor } from './door';
import { Engine, LoopProxy } from './engine';
import { KEEP_CALLS, KEEP_REMARKS, Lines } from './lines';
import type { Space } from './space';
import { STINGS, type StingId } from './stings';
import { Waker } from './wake';
import type { Ambience, LoopHandle, LoopName, MusicState, PlayOpts, SfxName, TrainSound, V3 } from './types';

export type { Ambience, LoopHandle, LoopName, MusicState, PlayOpts, SfxName, TrainSound } from './types';
export { SFX_NAMES, LOOP_NAMES, MUSIC_STATES } from './types';

let eng: Engine | null = null;
let wake: Waker | null = null;
let failed = false;
const vols = { master: 0.9, sfx: 1, music: 0.55, voice: 1 };
const lines = new Lines();
const calls = new Lines(undefined, KEEP_CALLS);
const remarks = new Lines(undefined, KEEP_REMARKS);
let early: readonly string[] = [];
let saying = 0;
const amb: Ambience = { wind: 0, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 0, insects: 0 };
let musicState: MusicState = 'silence';
let musicPush = 1;
let listener: { pos: V3; fwd: V3 } | null = null;
let space: Space | null = null;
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
        const ctx = doorContext() ?? new C({ latencyHint: 'interactive' });
        eng = new Engine(ctx, undefined, true);
        wake = new Waker(ctx, (up, secs) => eng?.mix.curtain(up, secs));
        eng.setVolumes(vols);
        eng.setAmbience(amb);
        if (space) eng.setSpace(space);
        if (listener) eng.setListener(listener.pos, listener.fwd);
        if (musicState !== 'silence') {
          eng.setMusic(musicState, musicPush);
          shutDoor();
        }
        for (const p of pending.splice(0)) if (!p.dead) eng.startLoop(p);
      }
      wake?.gesture();
    } catch {
      if (!eng) failed = true;
    }
  },

  /** While the game loads: the sums the engine wants when it starts, if the title has a context for it. */
  prepare(): void {
    const ctx = eng ? null : doorContext();
    try {
      if (ctx) new Core(ctx);
    } catch {
      /* the engine will say */
    }
  },

  /** The title's tap has already let us sound (door.ts): there is no need to wait for another. */
  get let(): boolean {
    return !!doorContext();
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

  /** Stop what is still sounding of a scene (PlayOpts.scene): it was skipped. Or everything there is. */
  strike(everything = false): void {
    try {
      eng?.strike(everything);
    } catch {
      /* ignore */
    }
  },

  /** Something small is about to be heard: the place, the train and the music sink for so many seconds. */
  room(secs: number): void {
    try {
      eng?.mix.room(secs);
    } catch {
      /* ignore */
    }
  },

  /** Nothing is heard at all, music, voices and places included; or everything again. */
  still(on: boolean): void {
    try {
      eng?.mix.curtain(!on, on ? 0.08 : 0.03);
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
      if (!url || !(vols.voice > 0)) return;
      const asked = eng!.ctx.currentTime;
      void lines.get(url).then((buf) => {
        if (buf && n === saying && running() && eng!.ctx.currentTime - asked < 0.8) eng!.speak(buf, vol);
      });
    } catch {
      /* ignore */
    }
  },

  /** Have these lines ready (with the voices off, nothing is fetched). */
  readySpeech(urls: readonly string[]): void {
    if (!(vols.voice > 0)) return;
    // (asked for before the first touch: fetched with it)
    if (!running()) early = [...early, ...urls].slice(-12);
    else for (const u of urls) void lines.get(u);
  },

  /** Somebody calls a recorded line from where they stand. False: it was not said (a line of the story is being, or it came too late). */
  async call(url: string, pos: V3): Promise<boolean> {
    try {
      if (!running() || !(vols.voice > 0)) return false;
      const asked = eng!.ctx.currentTime;
      const buf = await calls.get(url);
      return !!buf && running() && eng!.ctx.currentTime - asked < 0.5 && eng!.call(buf, pos, vols.voice);
    } catch {
      return false;
    }
  },

  /** Small talk from where they stand (nobody waits for it: it may be a moment behind its words). */
  async remark(url: string, pos: V3): Promise<void> {
    try {
      if (!running() || !(vols.voice > 0)) return;
      const asked = eng!.ctx.currentTime;
      const buf = await remarks.get(url);
      if (buf && running() && eng!.ctx.currentTime - asked < 1.2) eng!.remark(buf, pos, vols.voice);
    } catch {
      /* ignore */
    }
  },

  /** Have these ready to be called. */
  readyCalls(urls: readonly string[]): void {
    if (running() && vols.voice > 0) for (const u of urls) void calls.get(u);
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

  /** Crossfades continuous beds (place.ts says how much of each). `cut`: at once, with a cut in a scene. */
  setAmbience(a: Partial<Ambience>, cut = false): void {
    try {
      if (!a) return;
      for (const k of Object.keys(amb) as (keyof Ambience)[]) {
        const v = a[k];
        if (typeof v === 'number' && Number.isFinite(v)) amb[k] = Math.max(0, Math.min(1, v));
      }
      eng?.setAmbience(amb, cut);
      if (eng) shutDoor();
    } catch {
      /* ignore */
    }
  },

  /** What a loud noise comes back from where the drifter stands (space.ts). */
  setSpace(s: Space): void {
    try {
      space = s;
      eng?.setSpace(s);
    } catch {
      /* ignore */
    }
  },

  /** The train this frame; null when there is none to hear. */
  setTrain(t: TrainSound | null): void {
    try {
      eng?.setTrain(t);
    } catch {
      /* ignore */
    }
  },

  /** Fetch recorded sounds about to be wanted (bank.json has the packs). */
  readyPacks(names: readonly string[]): void {
    try {
      if (eng) for (const n of names) void eng.bank.want(n);
    } catch {
      /* ignore */
    }
  },

  /** `push`: 0 at rest, 1 in the thick of it (the drums come in). */
  music(state: MusicState, push = 1): void {
    try {
      musicState = state;
      musicPush = push;
      if (eng) shutDoor();
      eng?.setMusic(state, push);
    } catch {
      /* ignore */
    }
  },

  /** A boss's hit of music (stings.ts), or the held breath before a last blow. */
  sting(id: string, on = true): void {
    try {
      if (!running()) return;
      if (id === 'hold') eng!.hold(on);
      else if (id in STINGS) eng!.sting(id as StingId);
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
    void dt;
    try {
      if (!eng) return;
      wake?.tick();
      if (eng.ctx.state !== 'running') return;
      eng.update();
      if (early.length) {
        const now = early;
        early = [];
        audio.readySpeech(now);
      }
    } catch {
      /* ignore */
    }
  },
};

/** Debug counters (live one-shot voices, loops, music note groups, decoded bytes held). */
export function audioStats(): { voices: number; loops: number; music: number; bytes: number; packs: string[]; speaking: number; under: number; state: string } {
  if (!eng) return { voices: 0, loops: 0, music: 0, bytes: 0, packs: [], speaking: 0, under: 1, state: 'locked' };
  const s = eng.stats();
  return { ...s, bytes: s.bytes + lines.bytes + calls.bytes + remarks.bytes, state: eng.ctx.state };
}
