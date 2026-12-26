// Which effects have a recorded take, and what is laid under it. The code-made recipe in sfx.ts plays until the pack
// is here, and for good if it never comes. `low` is a short falling tone under the recording: the weight a small file
// loses, and on a phone, where it cannot be heard at all, the part that costs nothing.
import type { Fx } from './core';
import type { SfxName } from './types';

export interface Rec {
  clip: string;
  amp: number;
  /** Falling tone: from Hz, to Hz, seconds, amplitude. */
  low?: readonly [number, number, number, number];
  rate?: number;
  d?: number;
  out?: number;
  /** Anything else on top. */
  also?: (S: Fx) => void;
}

const mech = (S: Fx, t: number, f: number, amp: number) => S.nz({ t, ft: 'bandpass', f, q: 1.4, a: 0.0003, d: 0.012, amp });

/** The barrel that fired rings: thin, brass-collared, and each of the six a little off its neighbour (audiobridge.ts sets the pitch). */
export function ring(S: Fx): void {
  S.metal({ t: 0.004, f: 1720, r: [1, 1.83, 2.9], amp: 0.075, d: 0.1 });
  mech(S, 0.05, 2700, 0.2);
}
/** And after each ball of the clockwork pair, the escapement lets the next one through. */
export function ticktock(S: Fx): void {
  for (const [t, f] of [[0.055, 3900], [0.085, 3100]] as const) {
    mech(S, t, f, 0.26);
    S.metal({ t, f: f * 0.7, r: [1, 1.5], amp: 0.03, d: 0.03 });
  }
}

/** Each `amp` is set by `measure.py levels`: as loud as the code-made sound it stands in for, a little over it on a phone. */
export const REC: Partial<Record<SfxName, Rec>> = {
  shot_revolver: { clip: 'revolver', amp: 0.45, low: [150, 50, 0.16, 0.65] },
  shot_lever: { clip: 'rifle', amp: 0.7, low: [130, 45, 0.18, 0.7] },
  shot_coachgun: { clip: 'shotgun', amp: 1.1, low: [110, 34, 0.3, 0.9] },
  shot_buffalo: { clip: 'buffalo', amp: 1.2, low: [100, 26, 0.5, 1] },
  // (the first sixth of a second of a pistol, played high: the bark of it and none of the roll, or a drum of them is one long roar)
  shot_crank: { clip: 'revolver', rate: 1.24, d: 0.2, out: 0.11, amp: 0.4, low: [175, 62, 0.075, 0.6], also: ring },
  shot_watch: { clip: 'revolver', rate: 1.1, d: 0.42, out: 0.24, amp: 0.42, low: [158, 54, 0.12, 0.6], also: ticktock },
  lever_cycle: { clip: 'lever', amp: 0.35 },
  shell_drop: { clip: 'cartridge', amp: 1.1 },
  ricochet: { clip: 'ricochet', amp: 0.9 },
  explosion: { clip: 'explosion', amp: 1.25, low: [78, 22, 1.4, 1.1] },
  impact_flesh: { clip: 'hit_flesh', amp: 0.8, low: [110, 50, 0.1, 0.35] },
  impact_tin: { clip: 'hit_tin', amp: 0.75 },
  impact_rock: { clip: 'hit_rock', amp: 0.57 },
  impact_wood: { clip: 'hit_wood', amp: 0.36 },
  hit_slash: { clip: 'hit_blade', amp: 0.57, low: [140, 70, 0.08, 0.3] },
  hit_blunt: { clip: 'hit_blunt', amp: 0.57, low: [120, 42, 0.18, 0.6] },
  step_sand: { clip: 'boot_dirt', amp: 0.13 },
  step_rock: { clip: 'boot_rock', amp: 0.2 },
  // (what a phone cannot play is most of a boot on boards and of a hoof on sand: a heel's knock, a kick of grit)
  step_wood: { clip: 'boot_wood', amp: 0.29, also: (S) => mech(S, 0.002, S.r(1500, 2100), 0.44) },
  // (nine tenths of it is under what a phone can play: the nail on the grating is not)
  step_metal: { clip: 'boot_metal', amp: 0.55, also: (S) => { mech(S, 0.002, S.r(2000, 2800), 0.62); S.metal({ t: 0.003, f: S.r(900, 1200), r: [1, 2.3, 3.8], amp: 0.05, d: 0.09 }); } },
  hoof: { clip: 'hoof_dirt', amp: 0.38, also: (S) => S.nz({ t: 0.004, ft: 'bandpass', f: S.r(1100, 1700), q: 0.8, a: 0.003, d: 0.05, amp: 0.27 }) },
  hoof_rock: { clip: 'hoof_rock', amp: 0.7 },
  hoof_wood: { clip: 'hoof_wood', amp: 0.75 },
  whinny: { clip: 'whinny', amp: 0.7 },
  snort: { clip: 'snort', amp: 0.6 },
  mount: { clip: 'saddle', amp: 0.6 },
  train_bell: { clip: 'engine_bell', amp: 0.6 },
  coupler_clank: { clip: 'coupler', amp: 0.65, low: [110, 55, 0.14, 0.4] },
  steam_burst: { clip: 'steam', amp: 0.7 },
  brake_screech: { clip: 'brakes', amp: 0.5 },
  queen_roar: { clip: 'queen_roar', amp: 1.1, low: [46, 28, 3.2, 0.7] },
  queen_bite: { clip: 'queen_bite', amp: 1.1, low: [90, 34, 0.35, 0.6] },
  wyrm_roar: { clip: 'wyrm_roar', amp: 1, low: [60, 36, 1.6, 0.5] },
  // (wyrm_burst was recorded and thrown out: 99 parts in 100 of it lie under 400 Hz, where a phone has nothing)
  plunge: {
    clip: 'splash', amp: 1.4, low: [95, 36, 0.4, 0.7],
    // the slap of it, and then under the water
    also: (S) => {
      S.nz({ k: 'pink', ft: 'bandpass', f: 560, f1: 330, q: 1.4, a: 0.001, d: 0.24, amp: 1.4 });
      S.nz({ t: 0.15, k: 'brown', ft: 'lowpass', f: 480, f1: 240, a: 0.25, h: 0.9, d: 1.2, amp: 0.7 });
      for (let i = 0; i < 26; i++) {
        const f = S.r(450, 1400);
        S.tone({ t: 0.25 + Math.random() * 1.9, f, f1: f * S.r(1.5, 2.4), sw: 0.04, a: 0.002, d: S.r(0.03, 0.07), amp: S.r(0.04, 0.1) });
      }
    },
  },
  bell_toll: { clip: 'bell', amp: 0.8 },
  coyote_howl: { clip: 'coyote_howl', amp: 0.6 },
  growl: { clip: 'growl', amp: 0.25, low: [120, 70, 0.7, 0.25] },
  cougar_snarl: { clip: 'cougar', amp: 0.75 },
  rattle: { clip: 'rattle', amp: 0.6 },
  vulture_screech: { clip: 'vulture', amp: 0.6 },
  bat_squeak: { clip: 'bats', amp: 0.5 },
  crawler_chitter: { clip: 'crawler', amp: 0.1 },
  crow: { clip: 'raven', amp: 0.55 },
  pain: { clip: 'pain', amp: 0.6 },
  death: { clip: 'death', amp: 0.55 },
  shout: { clip: 'shout', amp: 0.6 },
  thunder_far: { clip: 'thunder', amp: 0.9 },
  door: { clip: 'door', amp: 0.65 },
  batwing: { clip: 'batwing', amp: 0.6 },
  chest_open: { clip: 'chest', amp: 0.7 },
  glass_break: { clip: 'glass', amp: 0.7 },
  splash: { clip: 'splash', amp: 0.8 },
  rockfall: { clip: 'rockfall', amp: 0.27, low: [85, 30, 1, 0.24] },
  pick_clink: { clip: 'pick', amp: 0.6 },
  land_hard: { clip: 'bodyfall', amp: 0.8, low: [95, 35, 0.2, 0.6] },
  dry_fire: { clip: 'dry_fire', amp: 0.6, also: (S) => mech(S, 0, 3200, 0.2) },
};

/** Play the recording for an effect, if there is one here. */
export function recorded(S: Fx, r: Rec): boolean {
  if (!S.smp(r.clip, { amp: r.amp, rate: r.rate, d: r.d, out: r.out })) return false;
  if (r.low) S.tone({ f: r.low[0], f1: r.low[1], sw: r.low[2] * 0.6, a: 0.002, d: r.low[2], amp: r.low[3] });
  r.also?.(S);
  return true;
}
