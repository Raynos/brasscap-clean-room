// Procedural animation for people: a locomotion cycle driven by speed, air
// and landing poses, aiming, authored key-pose clips (attacks, rolls, deaths)
// layered on top, plus cloth springs. No baked animation data anywhere.
import * as THREE from 'three';
import { B, HUMAN, type Humanoid } from './humanoid';
import { Rig, Spring, solveLimb } from './rig';
import type { WeaponModel } from './weapons';

type BoneName = keyof typeof B;
type Vec = [number, number, number];

export interface Key {
  /** Normalised time 0..1. */
  t: number;
  /** Bone -> Euler [x, y, z]. */
  r?: Partial<Record<BoneName, Vec>>;
  /** Hips positional offset. */
  hips?: Vec;
  /** Easing INTO this key from the previous one. */
  ease?: 'lin' | 'in' | 'out' | 'io' | 'snap';
}

export interface ClipDef {
  dur: number;
  keys: Key[];
  loop?: boolean;
  /** Seconds to blend in / out. */
  fadeIn?: number;
  fadeOut?: number;
  /** Named moments (normalised time): 'hit', 'step', 'fire', 'release' ... */
  events?: { t: number; name: string }[];
  /** Keep the legs on the locomotion cycle (upper-body clip). */
  upper?: boolean;
  /** Hold the last pose instead of blending out when finished. */
  hold?: boolean;
  /** Full turns of the whole body about the sideways axis over the clip (rolls). */
  flip?: number;
}

interface Track {
  bone: number; // -1 = hips offset
  t: Float32Array;
  v: Float32Array; // 3 per key
  ease: Uint8Array;
}

interface Clip {
  def: ClipDef;
  tracks: Track[];
}

const EASE = { lin: 0, in: 1, out: 2, io: 3, snap: 4 } as const;
function ease(kind: number, u: number): number {
  switch (kind) {
    case 1:
      return u * u;
    case 2:
      return 1 - (1 - u) * (1 - u);
    case 3:
      return u * u * (3 - 2 * u);
    case 4:
      return u < 1 ? 1 - Math.pow(1 - u, 4) : 1;
    default:
      return u;
  }
}

function compile(def: ClipDef): Clip {
  const byBone = new Map<number, { t: number; v: Vec; e: number }[]>();
  const push = (bone: number, t: number, v: Vec, e: number) => {
    let a = byBone.get(bone);
    if (!a) byBone.set(bone, (a = []));
    a.push({ t, v, e });
  };
  for (const k of def.keys) {
    const e = EASE[k.ease ?? 'io'];
    if (k.r) for (const name of Object.keys(k.r) as BoneName[]) push(B[name], k.t, k.r[name]!, e);
    if (k.hips) push(-1, k.t, k.hips, e);
  }
  const tracks: Track[] = [];
  for (const [bone, keys] of byBone) {
    keys.sort((a, b) => a.t - b.t);
    const t = new Float32Array(keys.length);
    const v = new Float32Array(keys.length * 3);
    const es = new Uint8Array(keys.length);
    keys.forEach((k, i) => {
      t[i] = k.t;
      v.set(k.v, i * 3);
      es[i] = k.e;
    });
    tracks.push({ bone, t, v, ease: es });
  }
  return { def, tracks };
}

/** Sample a clip at normalised time u into rot/off, blended by weight w. */
function sample(clip: Clip, u: number, rot: Float32Array, off: Float32Array, w: number, upperOnly: boolean): void {
  for (const tr of clip.tracks) {
    if (upperOnly && (tr.bone === -1 || tr.bone === B.hips || tr.bone >= B.thighL)) continue;
    const n = tr.t.length;
    let i = 0;
    while (i < n - 1 && tr.t[i + 1]! <= u) i++;
    let x: number;
    let y: number;
    let z: number;
    if (u <= tr.t[0]! || i >= n - 1) {
      const j = u <= tr.t[0]! ? 0 : n - 1;
      x = tr.v[j * 3]!;
      y = tr.v[j * 3 + 1]!;
      z = tr.v[j * 3 + 2]!;
    } else {
      const span = tr.t[i + 1]! - tr.t[i]!;
      const k = ease(tr.ease[i + 1]!, span > 0 ? (u - tr.t[i]!) / span : 1);
      x = tr.v[i * 3]! + (tr.v[i * 3 + 3]! - tr.v[i * 3]!) * k;
      y = tr.v[i * 3 + 1]! + (tr.v[i * 3 + 4]! - tr.v[i * 3 + 1]!) * k;
      z = tr.v[i * 3 + 2]! + (tr.v[i * 3 + 5]! - tr.v[i * 3 + 2]!) * k;
    }
    const dst = tr.bone === -1 ? off : rot;
    const o = tr.bone === -1 ? 0 : tr.bone * 3;
    dst[o] = dst[o]! + (x - dst[o]!) * w;
    dst[o + 1] = dst[o + 1]! + (y - dst[o + 1]!) * w;
    dst[o + 2] = dst[o + 2]! + (z - dst[o + 2]!) * w;
  }
}

/** In the saddle: the `ride` clip's hips and legs at weight w, risen `post` metres and leaning into it. */
function seatLegs(rot: Float32Array, off: Float32Array, w: number, post: number): void {
  for (const tr of CLIPS.ride!.tracks) {
    if (tr.bone !== -1 && tr.bone !== B.hips && tr.bone < B.thighL) continue;
    const dst = tr.bone === -1 ? off : rot;
    const o = tr.bone === -1 ? 0 : tr.bone * 3;
    for (let c = 0; c < 3; c++) dst[o + c] = dst[o + c]! + (tr.v[c]! - dst[o + c]!) * w;
  }
  off[1] = off[1]! + post * w;
  rot[B.spine * 3] = rot[B.spine * 3]! + post * 3 * w;
}

// ------------------------------------------------------------------ clips
//
// Sign cheat-sheet (see rig.ts): arms -x forward, left +z / right -z out to
// the side; forearm -x bends; spine +x bends forward, +y turns left; legs -x
// forward, shin +x bends the knee.

const C: Record<string, ClipDef> = {
  // --- one-handed blade: right-to-left cut, back-hand return, overhead finisher
  slash_1: {
    dur: 0.42,
    fadeIn: 0.05,
    fadeOut: 0.16,
    events: [{ t: 0.4, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [0.05, -0.55, 0], spine: [0.05, -0.25, 0], armR: [-0.5, 0, -1.25], foreR: [-1.5, 0, 0], handR: [-0.2, 0, 0], armL: [-0.3, 0, 0.35], foreL: [-0.9, 0, 0], head: [0, 0.4, 0] }, hips: [0, -0.03, -0.03] },
      { t: 0.28, ease: 'out', r: { chest: [0.02, -0.75, 0], spine: [0.02, -0.3, 0], armR: [-0.7, 0, -1.5], foreR: [-1.7, 0, 0], handR: [-0.3, 0, 0], armL: [-0.5, 0, 0.3], foreL: [-1.0, 0, 0], head: [0, 0.5, 0] }, hips: [0, -0.06, -0.05] },
      { t: 0.5, ease: 'snap', r: { chest: [0.22, 0.65, 0], spine: [0.12, 0.3, 0], armR: [-1.35, 0, 0.35], foreR: [-0.25, 0, 0], handR: [-0.1, 0, 0], armL: [0.5, 0, 0.5], foreL: [-0.7, 0, 0], head: [0, -0.4, 0] }, hips: [0, -0.1, 0.1] },
      { t: 0.72, ease: 'out', r: { chest: [0.25, 0.85, 0], spine: [0.12, 0.35, 0], armR: [-1.1, 0, 0.75], foreR: [-0.5, 0, 0], handR: [0, 0, 0], armL: [0.6, 0, 0.5], foreL: [-0.6, 0, 0], head: [0, -0.5, 0] }, hips: [0, -0.09, 0.12] },
      { t: 1, r: { chest: [0.1, 0.4, 0], spine: [0.05, 0.2, 0], armR: [-0.7, 0, 0.3], foreR: [-1.0, 0, 0], armL: [0.2, 0, 0.3], foreL: [-0.6, 0, 0], head: [0, -0.2, 0] }, hips: [0, -0.04, 0.06] },
    ],
  },
  slash_2: {
    dur: 0.4,
    fadeIn: 0.05,
    fadeOut: 0.16,
    events: [{ t: 0.4, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [0.15, 0.7, 0], spine: [0.08, 0.3, 0], armR: [-1.1, 0, 0.8], foreR: [-0.9, 0, 0], armL: [0.3, 0, 0.4], foreL: [-0.6, 0, 0], head: [0, -0.4, 0] }, hips: [0, -0.05, 0.05] },
      { t: 0.25, ease: 'out', r: { chest: [0.12, 0.9, 0], spine: [0.08, 0.35, 0], armR: [-1.2, 0, 0.95], foreR: [-1.3, 0, 0], armL: [0.4, 0, 0.4], foreL: [-0.6, 0, 0], head: [0, -0.5, 0] }, hips: [0, -0.07, 0.03] },
      { t: 0.5, ease: 'snap', r: { chest: [0.2, -0.7, 0], spine: [0.1, -0.3, 0], armR: [-1.25, 0, -1.2], foreR: [-0.15, 0, 0], armL: [-0.5, 0, 0.3], foreL: [-1.1, 0, 0], head: [0, 0.45, 0] }, hips: [0, -0.1, 0.12] },
      { t: 0.74, ease: 'out', r: { chest: [0.2, -0.85, 0], spine: [0.1, -0.35, 0], armR: [-0.9, 0, -1.5], foreR: [-0.3, 0, 0], armL: [-0.6, 0, 0.3], foreL: [-1.1, 0, 0], head: [0, 0.5, 0] }, hips: [0, -0.09, 0.14] },
      { t: 1, r: { chest: [0.08, -0.4, 0], spine: [0.04, -0.2, 0], armR: [-0.5, 0, -0.8], foreR: [-1.1, 0, 0], armL: [-0.3, 0, 0.3], foreL: [-0.9, 0, 0], head: [0, 0.25, 0] }, hips: [0, -0.04, 0.08] },
    ],
  },
  slash_3: {
    dur: 0.62,
    fadeIn: 0.06,
    fadeOut: 0.22,
    events: [{ t: 0.5, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [-0.1, -0.2, 0], spine: [-0.05, -0.1, 0], armR: [-1.6, 0, -0.5], foreR: [-1.2, 0, 0], armL: [-0.6, 0, 0.5], foreL: [-0.8, 0, 0] }, hips: [0, -0.02, -0.02] },
      { t: 0.32, ease: 'out', r: { chest: [-0.35, -0.25, 0], spine: [-0.2, -0.1, 0], armR: [-3.0, 0, -0.35], foreR: [-1.5, 0, 0], armL: [-1.2, 0, 0.6], foreL: [-0.9, 0, 0], head: [0.15, 0, 0], thighL: [-0.5, 0, 0], shinL: [0.7, 0, 0] }, hips: [0, 0.06, -0.08] },
      { t: 0.56, ease: 'snap', r: { chest: [0.6, 0.15, 0], spine: [0.35, 0.05, 0], armR: [-0.95, 0, -0.1], foreR: [-0.1, 0, 0], armL: [0.5, 0, 0.6], foreL: [-0.5, 0, 0], head: [-0.3, 0, 0], thighL: [-0.75, 0, 0], shinL: [0.9, 0, 0], thighR: [0.45, 0, 0], shinR: [0.35, 0, 0] }, hips: [0, -0.22, 0.2] },
      { t: 0.8, ease: 'out', r: { chest: [0.65, 0.2, 0], spine: [0.35, 0.05, 0], armR: [-0.7, 0, -0.05], foreR: [-0.15, 0, 0], armL: [0.6, 0, 0.6], foreL: [-0.5, 0, 0], head: [-0.3, 0, 0], thighL: [-0.75, 0, 0], shinL: [0.95, 0, 0], thighR: [0.45, 0, 0], shinR: [0.4, 0, 0] }, hips: [0, -0.24, 0.22] },
      { t: 1, r: { chest: [0.25, 0.1, 0], spine: [0.12, 0, 0], armR: [-0.6, 0, -0.2], foreR: [-0.8, 0, 0], armL: [0.1, 0, 0.3], foreL: [-0.6, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.4, 0, 0], thighR: [0.2, 0, 0], shinR: [0.2, 0, 0] }, hips: [0, -0.08, 0.1] },
    ],
  },
  // --- knife: quick stab, cross cut, lunging stab
  stab_1: {
    dur: 0.28,
    fadeIn: 0.04,
    fadeOut: 0.12,
    events: [{ t: 0.42, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [0.1, -0.35, 0], armR: [0.35, 0, -0.35], foreR: [-1.9, 0, 0], armL: [-0.8, 0, 0.2], foreL: [-1.4, 0, 0] }, hips: [0, -0.04, 0] },
      { t: 0.5, ease: 'snap', r: { chest: [0.25, 0.45, 0], spine: [0.1, 0.15, 0], armR: [-1.45, 0, 0.1], foreR: [-0.1, 0, 0], armL: [0.1, 0, 0.35], foreL: [-1.2, 0, 0] }, hips: [0, -0.08, 0.14] },
      { t: 0.7, r: { chest: [0.25, 0.5, 0], spine: [0.1, 0.15, 0], armR: [-1.4, 0, 0.12], foreR: [-0.15, 0, 0], armL: [0.1, 0, 0.35], foreL: [-1.2, 0, 0] }, hips: [0, -0.08, 0.15] },
      { t: 1, r: { chest: [0.1, 0.1, 0], armR: [-0.4, 0, -0.2], foreR: [-1.3, 0, 0], armL: [-0.4, 0, 0.3], foreL: [-1.2, 0, 0] }, hips: [0, -0.04, 0.06] },
    ],
  },
  // --- two-handed heavy: pick / maul overhead
  heavy_1: {
    dur: 0.78,
    fadeIn: 0.08,
    fadeOut: 0.25,
    events: [{ t: 0.55, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [0, -0.3, 0], armR: [-0.9, 0, -0.3], foreR: [-1.2, 0, 0], armL: [-0.9, 0, 0.3], foreL: [-1.3, 0, 0] } },
      { t: 0.36, ease: 'out', r: { chest: [-0.5, -0.35, 0], spine: [-0.3, -0.1, 0], armR: [-3.0, 0, -0.3], foreR: [-1.3, 0, 0], armL: [-2.9, 0, 0.35], foreL: [-1.4, 0, 0], head: [0.3, 0, 0], thighL: [-0.4, 0, 0], shinL: [0.5, 0, 0] }, hips: [0, 0.05, -0.1] },
      { t: 0.44, r: { chest: [-0.55, -0.35, 0], spine: [-0.32, -0.1, 0], armR: [-3.1, 0, -0.3], foreR: [-1.4, 0, 0], armL: [-3.0, 0, 0.35], foreL: [-1.5, 0, 0], head: [0.3, 0, 0], thighL: [-0.45, 0, 0], shinL: [0.5, 0, 0] }, hips: [0, 0.06, -0.11] },
      { t: 0.6, ease: 'snap', r: { chest: [0.8, 0, 0], spine: [0.45, 0, 0], armR: [-0.9, 0, 0.1], foreR: [-0.15, 0, 0], armL: [-0.95, 0, -0.05], foreL: [-0.3, 0, 0], head: [-0.4, 0, 0], thighL: [-0.85, 0, 0], shinL: [1.0, 0, 0], thighR: [0.4, 0, 0], shinR: [0.5, 0, 0] }, hips: [0, -0.3, 0.2] },
      { t: 0.82, r: { chest: [0.85, 0, 0], spine: [0.45, 0, 0], armR: [-0.8, 0, 0.1], foreR: [-0.2, 0, 0], armL: [-0.85, 0, -0.05], foreL: [-0.35, 0, 0], head: [-0.4, 0, 0], thighL: [-0.85, 0, 0], shinL: [1.05, 0, 0], thighR: [0.4, 0, 0], shinR: [0.55, 0, 0] }, hips: [0, -0.32, 0.2] },
      { t: 1, r: { chest: [0.3, 0, 0], spine: [0.15, 0, 0], armR: [-0.8, 0, -0.2], foreR: [-1.0, 0, 0], armL: [-0.8, 0, 0.25], foreL: [-1.1, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.4, 0, 0], thighR: [0.15, 0, 0], shinR: [0.2, 0, 0] }, hips: [0, -0.1, 0.1] },
    ],
  },
  heavy_2: {
    dur: 0.7,
    fadeIn: 0.08,
    fadeOut: 0.25,
    events: [{ t: 0.5, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [0.1, -0.6, 0], spine: [0.05, -0.3, 0], armR: [-0.7, 0, -1.1], foreR: [-1.0, 0, 0], armL: [-1.1, 0, -0.5], foreL: [-1.2, 0, 0] } },
      { t: 0.34, ease: 'out', r: { chest: [0.05, -1.0, 0], spine: [0.05, -0.45, 0], armR: [-0.9, 0, -1.5], foreR: [-0.9, 0, 0], armL: [-1.3, 0, -0.8], foreL: [-1.1, 0, 0], head: [0, 0.7, 0] }, hips: [0, -0.08, -0.06] },
      { t: 0.56, ease: 'snap', r: { chest: [0.3, 0.9, 0], spine: [0.15, 0.4, 0], armR: [-1.3, 0, 0.5], foreR: [-0.2, 0, 0], armL: [-1.2, 0, 0.9], foreL: [-0.4, 0, 0], head: [0, -0.6, 0] }, hips: [0, -0.16, 0.14] },
      { t: 0.8, r: { chest: [0.3, 1.1, 0], spine: [0.15, 0.45, 0], armR: [-1.1, 0, 0.8], foreR: [-0.3, 0, 0], armL: [-1.0, 0, 1.2], foreL: [-0.5, 0, 0], head: [0, -0.7, 0] }, hips: [0, -0.15, 0.16] },
      { t: 1, r: { chest: [0.15, 0.4, 0], spine: [0.08, 0.2, 0], armR: [-0.8, 0, 0.1], foreR: [-0.9, 0, 0], armL: [-0.8, 0, 0.5], foreL: [-1.0, 0, 0] }, hips: [0, -0.06, 0.08] },
    ],
  },
  // --- ground slam (maul skill)
  slam: {
    dur: 1.0,
    fadeIn: 0.08,
    fadeOut: 0.3,
    events: [{ t: 0.52, name: 'hit' }],
    keys: [
      { t: 0, r: { armR: [-0.9, 0, -0.3], foreR: [-1.2, 0, 0], armL: [-0.9, 0, 0.3], foreL: [-1.3, 0, 0] } },
      { t: 0.3, ease: 'out', r: { chest: [-0.6, 0, 0], spine: [-0.35, 0, 0], armR: [-3.1, 0, -0.3], foreR: [-1.0, 0, 0], armL: [-3.1, 0, 0.3], foreL: [-1.0, 0, 0], head: [0.4, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.4, 0, 0], thighR: [-0.5, 0, 0], shinR: [1.2, 0, 0] }, hips: [0, 0.45, 0] },
      { t: 0.42, r: { chest: [-0.6, 0, 0], spine: [-0.35, 0, 0], armR: [-3.1, 0, -0.3], foreR: [-1.0, 0, 0], armL: [-3.1, 0, 0.3], foreL: [-1.0, 0, 0], head: [0.4, 0, 0], thighL: [-0.7, 0, 0], shinL: [1.1, 0, 0], thighR: [-0.4, 0, 0], shinR: [1.0, 0, 0] }, hips: [0, 0.5, 0.05] },
      { t: 0.54, ease: 'snap', r: { chest: [0.9, 0, 0], spine: [0.5, 0, 0], armR: [-0.85, 0, 0.1], foreR: [-0.1, 0, 0], armL: [-0.9, 0, -0.1], foreL: [-0.2, 0, 0], head: [-0.4, 0, 0], thighL: [-1.2, 0, 0], shinL: [1.5, 0, 0], thighR: [-0.2, 0, 0], shinR: [1.3, 0, 0] }, hips: [0, -0.42, 0.15] },
      { t: 0.78, r: { chest: [0.9, 0, 0], spine: [0.5, 0, 0], armR: [-0.8, 0, 0.1], foreR: [-0.15, 0, 0], armL: [-0.85, 0, -0.1], foreL: [-0.25, 0, 0], head: [-0.4, 0, 0], thighL: [-1.2, 0, 0], shinL: [1.5, 0, 0], thighR: [-0.2, 0, 0], shinR: [1.3, 0, 0] }, hips: [0, -0.44, 0.15] },
      { t: 1, r: { chest: [0.3, 0, 0], spine: [0.15, 0, 0], armR: [-0.8, 0, -0.2], foreR: [-1.0, 0, 0], armL: [-0.8, 0, 0.25], foreL: [-1.1, 0, 0], thighL: [-0.4, 0, 0], shinL: [0.6, 0, 0], thighR: [0, 0, 0], shinR: [0.3, 0, 0] }, hips: [0, -0.14, 0.08] },
    ],
  },
  // --- whirl (sabre skill): the body spin is applied by the caller
  whirl: {
    dur: 0.7,
    fadeIn: 0.06,
    fadeOut: 0.2,
    events: [
      { t: 0.25, name: 'hit' },
      { t: 0.55, name: 'hit' },
    ],
    keys: [
      { t: 0, r: { chest: [0.15, -0.5, 0], armR: [-1.3, 0, -1.3], foreR: [-0.3, 0, 0], armL: [-0.4, 0, 1.0], foreL: [-0.6, 0, 0] }, hips: [0, -0.12, 0] },
      { t: 0.5, r: { chest: [0.2, 0.2, 0], armR: [-1.4, 0, -1.4], foreR: [-0.15, 0, 0], armL: [-0.3, 0, 1.2], foreL: [-0.5, 0, 0], thighL: [-0.3, 0, 0.2], shinL: [0.6, 0, 0], thighR: [0.2, 0, -0.2], shinR: [0.4, 0, 0] }, hips: [0, -0.18, 0] },
      { t: 1, r: { chest: [0.1, 0.4, 0], armR: [-1.0, 0, -0.9], foreR: [-0.6, 0, 0], armL: [-0.3, 0, 0.6], foreL: [-0.7, 0, 0] }, hips: [0, -0.08, 0] },
    ],
  },
  // --- dodge roll: tuck; the forward flip is applied to the whole body
  roll: {
    dur: 0.62,
    fadeIn: 0.05,
    fadeOut: 0.16,
    flip: 1,
    keys: [
      { t: 0, r: { chest: [0.5, 0, 0], spine: [0.4, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.4, 0, 0], thighR: [-0.5, 0, 0], shinR: [1.2, 0, 0], armL: [-1.2, 0, 0.3], foreL: [-1.5, 0, 0], armR: [-1.2, 0, -0.3], foreR: [-1.5, 0, 0], head: [0.5, 0, 0] }, hips: [0, -0.3, 0] },
      { t: 0.35, r: { chest: [0.9, 0, 0], spine: [0.7, 0, 0], thighL: [-2.0, 0, 0], shinL: [2.2, 0, 0], thighR: [-1.9, 0, 0], shinR: [2.2, 0, 0], armL: [-1.4, 0, 0.2], foreL: [-1.9, 0, 0], armR: [-1.4, 0, -0.2], foreR: [-1.9, 0, 0], head: [0.7, 0, 0] }, hips: [0, -0.55, 0] },
      { t: 0.7, r: { chest: [0.8, 0, 0], spine: [0.6, 0, 0], thighL: [-1.8, 0, 0], shinL: [2.1, 0, 0], thighR: [-1.6, 0, 0], shinR: [2.0, 0, 0], armL: [-1.2, 0, 0.3], foreL: [-1.7, 0, 0], armR: [-1.2, 0, -0.3], foreR: [-1.7, 0, 0], head: [0.6, 0, 0] }, hips: [0, -0.52, 0] },
      { t: 1, r: { chest: [0.35, 0, 0], spine: [0.25, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.3, 0, 0], thighR: [-0.3, 0, 0], shinR: [1.0, 0, 0], armL: [-0.5, 0, 0.3], foreL: [-1.0, 0, 0], armR: [-0.5, 0, -0.3], foreR: [-1.0, 0, 0], head: [0, 0, 0] }, hips: [0, -0.28, 0] },
    ],
  },
  // --- reactions
  flinch: {
    dur: 0.32,
    fadeIn: 0.03,
    fadeOut: 0.2,
    upper: true,
    keys: [
      { t: 0, r: { chest: [-0.35, 0.25, 0.1], spine: [-0.2, 0.1, 0], head: [-0.3, -0.2, 0], armL: [0.3, 0, 0.5], armR: [0.3, 0, -0.5] } },
      { t: 1, r: { chest: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0] } },
    ],
  },
  stagger: {
    dur: 0.7,
    fadeIn: 0.04,
    fadeOut: 0.25,
    keys: [
      { t: 0, r: { chest: [-0.5, 0.2, 0.15], spine: [-0.3, 0.1, 0.1], head: [-0.4, 0, 0], armL: [0.6, 0, 0.9], foreL: [-0.4, 0, 0], armR: [0.5, 0, -0.9], foreR: [-0.5, 0, 0], thighL: [0.5, 0, 0], shinL: [0.3, 0, 0], thighR: [-0.4, 0, 0], shinR: [0.7, 0, 0] }, hips: [0, -0.08, -0.12] },
      { t: 0.5, r: { chest: [-0.3, -0.1, -0.1], spine: [-0.2, 0, -0.05], head: [-0.2, 0, 0], armL: [0.3, 0, 0.7], foreL: [-0.6, 0, 0], armR: [0.3, 0, -0.7], foreR: [-0.6, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.6, 0, 0], thighR: [0.3, 0, 0], shinR: [0.3, 0, 0] }, hips: [0, -0.12, -0.2] },
      { t: 1, r: { chest: [0.1, 0, 0], spine: [0.05, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.2], foreL: [-0.4, 0, 0], armR: [0, 0, -0.2], foreR: [-0.4, 0, 0] }, hips: [0, -0.04, -0.2] },
    ],
  },
  death_back: {
    dur: 0.95,
    fadeIn: 0.04,
    hold: true,
    keys: [
      { t: 0, r: { chest: [-0.5, 0.2, 0], spine: [-0.3, 0, 0], head: [-0.5, 0, 0], armL: [0.6, 0, 1.0], armR: [0.5, 0, -1.0], thighL: [0.3, 0, 0], shinL: [0.4, 0, 0], thighR: [-0.3, 0, 0], shinR: [0.7, 0, 0] }, hips: [0, -0.05, -0.1] },
      { t: 0.45, ease: 'in', r: { hips: [-0.9, 0.15, 0], chest: [-0.3, 0.2, 0], spine: [-0.2, 0, 0], head: [-0.4, 0.2, 0], armL: [-0.4, 0, 1.4], foreL: [-0.5, 0, 0], armR: [-0.8, 0, -1.3], foreR: [-0.7, 0, 0], thighL: [-0.2, 0, 0.2], shinL: [1.1, 0, 0], thighR: [0.4, 0, -0.15], shinR: [0.9, 0, 0] }, hips: [0, -0.45, -0.4] },
      { t: 0.7, ease: 'in', r: { hips: [-1.52, 0.2, 0], chest: [0.05, 0.1, 0], spine: [0.05, 0, 0], head: [0.1, 0.5, 0], armL: [-0.2, 0, 1.5], foreL: [-0.3, 0, 0], armR: [-0.5, 0, -1.2], foreR: [-0.9, 0, 0], thighL: [0.1, 0, 0.25], shinL: [0.6, 0, 0], thighR: [0.35, 0, -0.2], shinR: [0.2, 0, 0] }, hips: [0, -0.84, -0.75] },
      { t: 0.82, ease: 'out', r: { hips: [-1.45, 0.2, 0], chest: [0.1, 0.1, 0], head: [0.15, 0.5, 0], shinL: [0.75, 0, 0] }, hips: [0, -0.8, -0.78] },
      { t: 1, r: { hips: [-1.54, 0.2, 0], chest: [0.02, 0.1, 0], spine: [0.02, 0, 0], head: [0.05, 0.6, 0], armL: [-0.1, 0, 1.45], foreL: [-0.35, 0, 0], armR: [-0.4, 0, -1.15], foreR: [-1.0, 0, 0], thighL: [0.12, 0, 0.25], shinL: [0.5, 0, 0], thighR: [0.33, 0, -0.2], shinR: [0.15, 0, 0] }, hips: [0, -0.86, -0.8] },
    ],
  },
  death_fwd: {
    dur: 0.9,
    fadeIn: 0.04,
    hold: true,
    keys: [
      { t: 0, r: { chest: [0.5, 0, 0], spine: [0.3, 0, 0], head: [0.3, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.8, 0, 0], thighR: [-0.1, 0, 0], shinR: [0.6, 0, 0], armL: [-0.3, 0, 0.4], armR: [-0.3, 0, -0.4] }, hips: [0, -0.1, 0.05] },
      { t: 0.4, ease: 'in', r: { hips: [0.5, 0, 0], chest: [0.4, 0, 0.1], spine: [0.3, 0, 0], head: [0.2, 0.3, 0], thighL: [-1.2, 0, 0], shinL: [2.0, 0, 0], thighR: [-0.9, 0, 0], shinR: [1.9, 0, 0], armL: [-1.0, 0, 0.5], foreL: [-0.6, 0, 0], armR: [-1.1, 0, -0.5], foreR: [-0.6, 0, 0] }, hips: [0, -0.52, 0.2] },
      { t: 0.72, ease: 'in', r: { hips: [1.5, 0, 0.1], chest: [0.0, 0, 0.1], spine: [0.0, 0, 0], head: [-0.2, 0.9, 0], thighL: [-0.1, 0, 0.15], shinL: [0.3, 0, 0], thighR: [0.0, 0, -0.2], shinR: [0.5, 0, 0], armL: [-2.4, 0, 0.7], foreL: [-0.6, 0, 0], armR: [-0.4, 0, -0.9], foreR: [-0.9, 0, 0] }, hips: [0, -0.84, 0.7] },
      { t: 1, r: { hips: [1.54, 0, 0.1], chest: [-0.02, 0, 0.1], head: [-0.15, 1.0, 0], thighL: [-0.05, 0, 0.15], shinL: [0.2, 0, 0], thighR: [0.02, 0, -0.2], shinR: [0.45, 0, 0], armL: [-2.5, 0, 0.75], foreL: [-0.5, 0, 0], armR: [-0.35, 0, -0.9], foreR: [-1.0, 0, 0] }, hips: [0, -0.87, 0.74] },
    ],
  },
  // --- throws & tools
  throw: {
    dur: 0.6,
    fadeIn: 0.06,
    fadeOut: 0.2,
    upper: true,
    events: [{ t: 0.5, name: 'release' }],
    keys: [
      { t: 0, r: { chest: [-0.1, -0.4, 0], armR: [0.6, 0, -0.6], foreR: [-1.6, 0, 0], armL: [-1.0, 0, 0.3], foreL: [-0.5, 0, 0] } },
      { t: 0.34, ease: 'out', r: { chest: [-0.35, -0.8, 0], spine: [-0.15, -0.3, 0], armR: [0.4, 0, -1.5], foreR: [-1.9, 0, 0], armL: [-1.3, 0, 0.2], foreL: [-0.3, 0, 0], head: [0, 0.5, 0] } },
      { t: 0.55, ease: 'snap', r: { chest: [0.4, 0.6, 0], spine: [0.2, 0.25, 0], armR: [-1.9, 0, 0.1], foreR: [-0.15, 0, 0], armL: [0.5, 0, 0.5], foreL: [-0.8, 0, 0], head: [0, -0.4, 0] } },
      { t: 1, r: { chest: [0.1, 0.2, 0], armR: [-0.5, 0, 0], foreR: [-0.6, 0, 0], armL: [0.1, 0, 0.3], foreL: [-0.6, 0, 0] } },
    ],
  },
  draw: {
    dur: 0.26,
    fadeIn: 0.03,
    fadeOut: 0.14,
    upper: true,
    events: [{ t: 0.4, name: 'swap' }],
    keys: [
      { t: 0, r: { armR: [0.15, 0, -0.25], foreR: [-0.5, 0, 0], chest: [0.05, 0.1, 0] } },
      { t: 0.4, ease: 'out', r: { armR: [0.3, 0, -0.3], foreR: [-0.9, 0, 0], chest: [0.05, 0.15, 0] } },
      { t: 1, ease: 'snap', r: { armR: [-1.2, 0, -0.1], foreR: [-0.4, 0, 0], chest: [0.0, -0.1, 0] } },
    ],
  },
  interact: {
    dur: 0.7,
    fadeIn: 0.1,
    fadeOut: 0.25,
    upper: true,
    events: [{ t: 0.45, name: 'use' }],
    keys: [
      { t: 0, r: { chest: [0.1, 0, 0], armR: [-0.4, 0, -0.1], foreR: [-0.8, 0, 0] } },
      { t: 0.45, r: { chest: [0.35, 0.15, 0], spine: [0.2, 0, 0], armR: [-1.25, 0, 0.05], foreR: [-0.35, 0, 0], head: [0.15, 0, 0] } },
      { t: 1, r: { chest: [0.1, 0, 0], armR: [-0.3, 0, -0.1], foreR: [-0.6, 0, 0] } },
    ],
  },
  // --- lariat: whirl overhead (loop), then cast
  lasso_spin: {
    dur: 0.5,
    loop: true,
    fadeIn: 0.12,
    fadeOut: 0.15,
    upper: true,
    keys: [
      { t: 0, r: { armR: [-2.7, 0, -0.5], foreR: [-0.7, 0.0, 0], handR: [0.4, 0, 0], chest: [-0.1, -0.1, 0], armL: [-0.7, 0, 0.3], foreL: [-1.2, 0, 0] } },
      { t: 0.25, ease: 'lin', r: { armR: [-2.5, 0, -0.75], foreR: [-0.7, 0.0, 0], handR: [0, 0, 0.4] } },
      { t: 0.5, ease: 'lin', r: { armR: [-2.7, 0, -0.9], foreR: [-0.7, 0, 0], handR: [-0.4, 0, 0] } },
      { t: 0.75, ease: 'lin', r: { armR: [-2.9, 0, -0.7], foreR: [-0.7, 0, 0], handR: [0, 0, -0.4] } },
      { t: 1, ease: 'lin', r: { armR: [-2.7, 0, -0.5], foreR: [-0.7, 0, 0], handR: [0.4, 0, 0], chest: [-0.1, -0.1, 0], armL: [-0.7, 0, 0.3], foreL: [-1.2, 0, 0] } },
    ],
  },
  // --- gun handling (third person: enemies, and the player seen holstering)
  fire_pistol: {
    dur: 0.22,
    fadeIn: 0.0,
    fadeOut: 0.15,
    upper: true,
    keys: [
      { t: 0, r: { foreR: [-0.55, 0, 0], handR: [-0.5, 0, 0], chest: [-0.08, 0, 0] } },
      { t: 1, ease: 'out', r: { foreR: [0, 0, 0], handR: [0, 0, 0], chest: [0, 0, 0] } },
    ],
  },
  // --- duel: hand hovering by the holster
  duel_ready: {
    dur: 2.4,
    loop: true,
    fadeIn: 0.4,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { armR: [0.1, 0, -0.5], foreR: [-0.55, 0, 0], handR: [0.2, 0, 0], armL: [0.05, 0, 0.35], foreL: [-0.3, 0, 0], chest: [0.06, -0.12, 0], head: [0.05, 0.1, 0], thighL: [0, 0, 0.14], thighR: [0, 0, -0.14] }, hips: [0, -0.03, 0] },
      { t: 0.5, r: { armR: [0.12, 0, -0.52], foreR: [-0.6, 0, 0], handR: [0.1, 0, 0], armL: [0.05, 0, 0.36], foreL: [-0.32, 0, 0], chest: [0.08, -0.12, 0], head: [0.05, 0.1, 0], thighL: [0, 0, 0.14], thighR: [0, 0, -0.14] }, hips: [0, -0.04, 0] },
      { t: 1, r: { armR: [0.1, 0, -0.5], foreR: [-0.55, 0, 0], handR: [0.2, 0, 0], armL: [0.05, 0, 0.35], foreL: [-0.3, 0, 0], chest: [0.06, -0.12, 0], head: [0.05, 0.1, 0], thighL: [0, 0, 0.14], thighR: [0, 0, -0.14] }, hips: [0, -0.03, 0] },
    ],
  },
  // --- town life
  talk: {
    dur: 2.2,
    loop: true,
    fadeIn: 0.3,
    fadeOut: 0.3,
    upper: true,
    keys: [
      { t: 0, r: { armR: [-0.5, 0, -0.2], foreR: [-1.2, 0.4, 0], head: [0, 0, 0] } },
      { t: 0.3, r: { armR: [-0.7, 0, -0.35], foreR: [-1.0, 0.6, 0], head: [0.08, 0.1, 0] } },
      { t: 0.6, r: { armR: [-0.45, 0, -0.15], foreR: [-1.35, 0.3, 0], head: [-0.04, -0.08, 0] } },
      { t: 1, r: { armR: [-0.5, 0, -0.2], foreR: [-1.2, 0.4, 0], head: [0, 0, 0] } },
    ],
  },
  lean: {
    dur: 4,
    loop: true,
    fadeIn: 0.4,
    fadeOut: 0.4,
    keys: [
      { t: 0, r: { chest: [-0.08, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.9, 0, 0.6], armR: [-0.3, 0, -0.5], foreR: [-1.9, 0, -0.6], thighR: [-0.5, 0, 0], shinR: [1.3, 0, 0], head: [0.12, 0, 0] }, hips: [0, -0.02, -0.05] },
      { t: 0.5, r: { chest: [-0.06, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.9, 0, 0.6], armR: [-0.3, 0, -0.5], foreR: [-1.9, 0, -0.6], thighR: [-0.5, 0, 0], shinR: [1.3, 0, 0], head: [0.1, 0.25, 0] }, hips: [0, -0.02, -0.05] },
      { t: 1, r: { chest: [-0.08, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.9, 0, 0.6], armR: [-0.3, 0, -0.5], foreR: [-1.9, 0, -0.6], thighR: [-0.5, 0, 0], shinR: [1.3, 0, 0], head: [0.12, 0, 0] }, hips: [0, -0.02, -0.05] },
    ],
  },
  sit: {
    dur: 4,
    loop: true,
    fadeIn: 0.4,
    fadeOut: 0.4,
    keys: [
      { t: 0, r: { thighL: [-1.5, 0, 0.12], shinL: [1.5, 0, 0], thighR: [-1.5, 0, -0.12], shinR: [1.5, 0, 0], chest: [0.1, 0, 0], armL: [-0.4, 0, 0.2], foreL: [-1.0, 0, 0], armR: [-0.4, 0, -0.2], foreR: [-1.0, 0, 0] }, hips: [0, -0.5, 0] },
      { t: 0.5, r: { thighL: [-1.5, 0, 0.12], shinL: [1.5, 0, 0], thighR: [-1.5, 0, -0.12], shinR: [1.5, 0, 0], chest: [0.14, 0.05, 0], armL: [-0.4, 0, 0.2], foreL: [-1.0, 0, 0], armR: [-0.4, 0, -0.2], foreR: [-1.0, 0, 0], head: [0, 0.2, 0] }, hips: [0, -0.5, 0] },
      { t: 1, r: { thighL: [-1.5, 0, 0.12], shinL: [1.5, 0, 0], thighR: [-1.5, 0, -0.12], shinR: [1.5, 0, 0], chest: [0.1, 0, 0], armL: [-0.4, 0, 0.2], foreL: [-1.0, 0, 0], armR: [-0.4, 0, -0.2], foreR: [-1.0, 0, 0] }, hips: [0, -0.5, 0] },
    ],
  },
  work: {
    dur: 1.1,
    loop: true,
    fadeIn: 0.3,
    fadeOut: 0.3,
    upper: true,
    events: [{ t: 0.5, name: 'clink' }],
    keys: [
      { t: 0, r: { chest: [0.25, 0, 0], armR: [-1.9, 0, -0.3], foreR: [-1.3, 0, 0], armL: [-0.9, 0, 0.2], foreL: [-0.9, 0, 0] } },
      { t: 0.5, ease: 'in', r: { chest: [0.5, 0, 0], armR: [-0.9, 0, -0.1], foreR: [-0.4, 0, 0], armL: [-0.9, 0, 0.2], foreL: [-0.9, 0, 0] } },
      { t: 1, ease: 'out', r: { chest: [0.25, 0, 0], armR: [-1.9, 0, -0.3], foreR: [-1.3, 0, 0], armL: [-0.9, 0, 0.2], foreL: [-0.9, 0, 0] } },
    ],
  },
  climb: {
    dur: 0.8,
    loop: true,
    fadeIn: 0.15,
    fadeOut: 0.15,
    keys: [
      { t: 0, r: { armL: [-2.6, 0, 0.1], foreL: [-0.5, 0, 0], armR: [-1.6, 0, -0.1], foreR: [-1.4, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.5, 0, 0], thighR: [-1.2, 0, 0], shinR: [1.5, 0, 0], chest: [0.1, 0, 0], head: [-0.3, 0, 0] } },
      { t: 0.5, r: { armL: [-1.6, 0, 0.1], foreL: [-1.4, 0, 0], armR: [-2.6, 0, -0.1], foreR: [-0.5, 0, 0], thighL: [-1.2, 0, 0], shinL: [1.5, 0, 0], thighR: [-0.3, 0, 0], shinR: [0.5, 0, 0], chest: [0.1, 0, 0], head: [-0.3, 0, 0] } },
      { t: 1, r: { armL: [-2.6, 0, 0.1], foreL: [-0.5, 0, 0], armR: [-1.6, 0, -0.1], foreR: [-1.4, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.5, 0, 0], thighR: [-1.2, 0, 0], shinR: [1.5, 0, 0], chest: [0.1, 0, 0], head: [-0.3, 0, 0] } },
    ],
  },
  hang: {
    // zipline: both hands overhead, legs trailing
    dur: 1.6,
    loop: true,
    fadeIn: 0.15,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { armL: [-3.0, 0, 0.15], foreL: [-0.2, 0, 0], armR: [-3.0, 0, -0.15], foreR: [-0.2, 0, 0], thighL: [0.35, 0, 0], shinL: [0.5, 0, 0], thighR: [0.15, 0, 0], shinR: [0.8, 0, 0], chest: [-0.15, 0, 0], head: [-0.2, 0, 0] } },
      { t: 0.5, r: { armL: [-3.0, 0, 0.15], foreL: [-0.2, 0, 0], armR: [-3.0, 0, -0.15], foreR: [-0.2, 0, 0], thighL: [0.2, 0, 0], shinL: [0.7, 0, 0], thighR: [0.3, 0, 0], shinR: [0.55, 0, 0], chest: [-0.12, 0, 0], head: [-0.2, 0, 0] } },
      { t: 1, r: { armL: [-3.0, 0, 0.15], foreL: [-0.2, 0, 0], armR: [-3.0, 0, -0.15], foreR: [-0.2, 0, 0], thighL: [0.35, 0, 0], shinL: [0.5, 0, 0], thighR: [0.15, 0, 0], shinR: [0.8, 0, 0], chest: [-0.15, 0, 0], head: [-0.2, 0, 0] } },
    ],
  },
  ride: {
    // in the saddle; the horse's gait adds the bounce
    dur: 2,
    loop: true,
    fadeIn: 0.2,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { thighL: [-1.05, 0, 0.62], shinL: [1.25, 0, 0], footL: [-0.2, 0, 0], thighR: [-1.05, 0, -0.62], shinR: [1.25, 0, 0], footR: [-0.2, 0, 0], chest: [0.12, 0, 0], spine: [0.06, 0, 0], armL: [-0.75, 0, 0.12], foreL: [-1.1, 0, 0.3], armR: [-0.3, 0, -0.2], foreR: [-0.6, 0, 0] }, hips: [0, 0, 0] },
      { t: 1, r: { thighL: [-1.05, 0, 0.62], shinL: [1.25, 0, 0], footL: [-0.2, 0, 0], thighR: [-1.05, 0, -0.62], shinR: [1.25, 0, 0], footR: [-0.2, 0, 0], chest: [0.12, 0, 0], spine: [0.06, 0, 0], armL: [-0.75, 0, 0.12], foreL: [-1.1, 0, 0.3], armR: [-0.3, 0, -0.2], foreR: [-0.6, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
  pump: {
    // handcar: both arms pumping
    dur: 0.7,
    loop: true,
    fadeIn: 0.15,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { chest: [0.55, 0, 0], spine: [0.3, 0, 0], armL: [-0.9, 0, 0.1], foreL: [-0.3, 0, 0], armR: [-0.9, 0, -0.1], foreR: [-0.3, 0, 0], thighL: [-0.5, 0, 0], shinL: [0.8, 0, 0], thighR: [-0.5, 0, 0], shinR: [0.8, 0, 0] }, hips: [0, -0.18, -0.05] },
      { t: 0.5, r: { chest: [-0.05, 0, 0], spine: [0, 0, 0], armL: [-1.7, 0, 0.1], foreL: [-1.0, 0, 0], armR: [-1.7, 0, -0.1], foreR: [-1.0, 0, 0], thighL: [-0.1, 0, 0], shinL: [0.2, 0, 0], thighR: [-0.1, 0, 0], shinR: [0.2, 0, 0] }, hips: [0, -0.02, 0] },
      { t: 1, r: { chest: [0.55, 0, 0], spine: [0.3, 0, 0], armL: [-0.9, 0, 0.1], foreL: [-0.3, 0, 0], armR: [-0.9, 0, -0.1], foreR: [-0.3, 0, 0], thighL: [-0.5, 0, 0], shinL: [0.8, 0, 0], thighR: [-0.5, 0, 0], shinR: [0.8, 0, 0] }, hips: [0, -0.18, -0.05] },
    ],
  },
};

const CLIPS: Record<string, Clip> = {};
for (const k of Object.keys(C)) CLIPS[k] = compile(C[k]!);
export const CLIP_NAMES = Object.keys(C);
export function clipDuration(name: string): number {
  return C[name]?.dur ?? 0;
}

// ------------------------------------------------------------------ controller

/** How the hands are carried when nothing else is going on. */
export type Carry = 'none' | 'blade' | 'heavy' | 'pistol' | 'rifle';

interface Playing {
  clip: Clip;
  name: string;
  time: number;
  speed: number;
  weight: number;
  done: boolean;
  fired: number; // index of next event
  onEvent?: (name: string) => void;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export class HumanAnim {
  readonly rig: Rig;
  // ---- inputs (set every frame by whoever drives the body)
  /** Horizontal speed, m/s. */
  speed = 0;
  /** Direction of travel relative to facing (0 = forward, + = to the left). */
  moveAngle = 0;
  grounded = true;
  vy = 0;
  carry: Carry = 'none';
  /** 0..1: raising the weapon to aim (third person). */
  aim = 0;
  aimPitch = 0;
  /** Aim direction relative to the body's facing (third person). */
  aimYaw = 0;
  /** The weapon in the right hand: drives the grip and the off hand by IK. */
  weapon: WeaponModel | null = null;
  /** Gun kick, a spring fed by fire(). */
  recoil = 0;
  private recoilVel = 0;
  private supportW = 0;
  /** Where the head wants to look, relative to the body. */
  lookYaw = 0;
  lookPitch = 0;
  /** Lean into turns (radians of roll), set from turn rate. */
  bank = 0;
  /** Extra crouch from a hard landing; decays by itself. */
  crouch = 0;
  private crouchVel = 0;
  /** Whole-body pitch applied by roll clips (read by the owner to rotate the root). */
  flipAngle = 0;
  /** Personal rhythm so a crowd doesn't breathe in step. */
  seed = Math.random() * 100;
  /** 0..1 in the saddle: the legs hold the `ride` clip's astride pose whatever the arms are doing. */
  seated = 0;
  /** Metres the seat rises out of the saddle (posting the trot, up in the stirrups at a gallop). */
  post = 0;
  /** Phase of the stride, 0..1. `stepped` fires once per footfall. */
  phase = 0;
  stepped: 0 | 1 | 2 = 0;

  private t = 0;
  private playing: Playing[] = [];
  private air = 0;
  private moveBlend = 0;
  private runBlend = 0;
  private aimSm = 0;
  private yawSm = 0;
  private pitchSm = 0;
  private springs = [new Spring(34, 5, 0.1, 1.2), new Spring(30, 5, 0.09, 1.0), new Spring(30, 5, 0.09, 1.0)];
  private wp = new THREE.Vector3();
  private human: Humanoid;

  constructor(human: Humanoid) {
    this.human = human;
    this.rig = human.rig;
  }

  /** Start a clip. Returns its duration in seconds (at the given speed). */
  play(name: string, opts: { speed?: number; onEvent?: (name: string) => void; exclusive?: boolean } = {}): number {
    const clip = CLIPS[name];
    if (!clip) return 0;
    if (opts.exclusive !== false) {
      // new full-body / upper-body action replaces older one-shots
      for (const p of this.playing) if (!p.clip.def.loop || p.name === name) p.done = true;
    }
    this.playing.push({ clip, name, time: 0, speed: opts.speed ?? 1, weight: 0, done: false, fired: 0, onEvent: opts.onEvent });
    return clip.def.dur / (opts.speed ?? 1);
  }

  /** Debug: pin a playing clip at normalised time u, fully weighted. */
  scrub(name: string, u: number): void {
    for (const p of this.playing) {
      if (p.name !== name) continue;
      p.time = u * p.clip.def.dur;
      p.weight = 1;
      p.done = false;
    }
  }

  /** Stop a looping clip (blends out). */
  stop(name: string): void {
    for (const p of this.playing) if (p.name === name) p.done = true;
  }

  stopAll(): void {
    for (const p of this.playing) p.done = true;
  }

  isPlaying(name?: string): boolean {
    return this.playing.some((p) => !p.done && (name === undefined ? !p.clip.def.loop : p.name === name));
  }

  /** Kick the gun (third person). */
  fire(strength = 1): void {
    this.recoilVel += 16 * strength;
  }

  /** Jolt from a landing (m/s of impact). */
  land(impact: number): void {
    this.crouchVel -= Math.min(3.2, impact * 0.16);
  }

  update(dt: number): void {
    const rig = this.rig;
    const rot = rig.rot;
    const off = rig.off;
    this.t += dt;
    const t = this.t + this.seed;
    rig.clear();
    this.stepped = 0;

    // ---------------------------------------------------- blends
    const k = 1 - Math.exp(-dt * 10);
    const moving = this.speed > 0.25 ? 1 : 0;
    this.moveBlend += (moving - this.moveBlend) * k;
    this.runBlend += (sat((this.speed - 2.2) / 2.6) - this.runBlend) * k;
    const sprint = sat((this.speed - 5.4) / 2.2);
    this.air += ((this.grounded ? 0 : 1) - this.air) * (1 - Math.exp(-dt * (this.grounded ? 14 : 9)));
    this.aimSm += (this.aim - this.aimSm) * (1 - Math.exp(-dt * 14));
    this.yawSm += (this.lookYaw - this.yawSm) * (1 - Math.exp(-dt * 7));
    this.pitchSm += (this.lookPitch - this.pitchSm) * (1 - Math.exp(-dt * 7));
    // landing spring
    this.crouchVel += (-this.crouch * 90 - this.crouchVel * 13) * dt;
    this.crouch += this.crouchVel * dt;

    const mv = this.moveBlend;
    const run = this.runBlend;

    // ---------------------------------------------------- stride
    const back = Math.abs(this.moveAngle) > 2.0;
    const hz = this.speed < 0.25 ? 0 : 0.86 + 0.13 * Math.min(this.speed, 7.5) + sprint * 0.12;
    const prev = this.phase;
    this.phase = (this.phase + dt * hz * (back ? -1 : 1) + 1) % 1;
    if (mv > 0.5) {
      const a = prev < 0.25 !== this.phase < 0.25;
      const b = prev < 0.75 !== this.phase < 0.75;
      if (a && Math.abs(prev - this.phase) < 0.5) this.stepped = 1;
      else if (b && Math.abs(prev - this.phase) < 0.5) this.stepped = 2;
    }
    const ph = this.phase * TAU;
    const sL = Math.sin(ph);
    const cL = Math.cos(ph);

    // ---------------------------------------------------- idle (weight 1 - mv)
    const idle = 1 - mv;
    const breath = Math.sin(t * 1.7);
    const sway = Math.sin(t * 0.55);
    // a hip-shot stance: weight on the left leg, right knee soft
    rot[B.hips * 3 + 2] = (0.045 + 0.012 * sway) * idle;
    off[0] = 0.018 * idle + 0.006 * sway * idle;
    rot[B.spine * 3 + 2] = -0.03 * idle;
    rot[B.chest * 3] = (0.02 + 0.016 * breath) * idle;
    rot[B.chest * 3 + 2] = -0.025 * idle;
    rot[B.thighL * 3 + 2] = 0.02 * idle;
    rot[B.thighR * 3] = -0.1 * idle;
    rot[B.thighR * 3 + 2] = -0.1 * idle;
    rot[B.shinR * 3] = 0.2 * idle;
    rot[B.footR * 3] = -0.08 * idle;
    rot[B.footR * 3 + 1] = -0.25 * idle;
    rot[B.footL * 3 + 1] = 0.18 * idle;
    rot[B.head * 3 + 1] = 0.12 * Math.sin(t * 0.31) * idle;
    rot[B.head * 3] = 0.03 * Math.sin(t * 0.43 + 1) * idle;

    // ---------------------------------------------------- locomotion
    if (mv > 0.001) {
      const A = lerp(0.42, 0.82, run) + sprint * 0.16; // thigh swing
      const K = lerp(0.95, 1.4, run) + sprint * 0.25; // knee lift
      const lean = lerp(0.05, 0.2, run) + sprint * 0.14;
      const swingL = Math.pow(0.5 + 0.5 * cL, 1.6);
      const swingR = Math.pow(0.5 - 0.5 * cL, 1.6);
      const bias = lerp(0.05, 0.22, run);
      rot[B.thighL * 3] += (-A * sL - bias) * mv;
      rot[B.thighR * 3] += (A * sL - bias) * mv;
      rot[B.shinL * 3] += (K * swingL + lerp(0.1, 0.26, run)) * mv;
      rot[B.shinR * 3] += (K * swingR + lerp(0.1, 0.26, run)) * mv;
      rot[B.footL * 3] += (-0.34 * sL - 0.25 * swingL + 0.1) * mv;
      rot[B.footR * 3] += (0.34 * sL - 0.25 * swingR + 0.1) * mv;
      // hips: bob, twist, sway
      const walkBob = -0.028 * (1 - Math.abs(cL));
      const runBob = 0.055 * (Math.abs(sL) - 0.55);
      off[1] += lerp(walkBob, runBob, run) * mv - lerp(0.01, 0.045, run) * mv;
      rot[B.hips * 3 + 1] += -0.16 * A * sL * mv;
      rot[B.hips * 3 + 2] += 0.05 * cL * (1 - run * 0.5) * mv;
      rot[B.hips * 3] += lean * 0.45 * mv;
      rot[B.spine * 3] += lean * 0.4 * mv;
      rot[B.chest * 3] += lean * 0.35 * mv;
      rot[B.chest * 3 + 1] += 0.34 * A * sL * mv;
      rot[B.head * 3] += -lean * 0.7 * mv;
      rot[B.head * 3 + 1] += -0.14 * A * sL * mv;
      // arms counter the legs
      const Aa = lerp(0.5, 0.95, run);
      const elbow = lerp(0.3, 1.2, run);
      rot[B.armL * 3] += (Aa * sL + 0.05) * mv;
      rot[B.armR * 3] += (-Aa * sL + 0.05) * mv;
      rot[B.armL * 3 + 2] += 0.1 * mv;
      rot[B.armR * 3 + 2] += -0.1 * mv;
      rot[B.foreL * 3] += -(elbow + 0.3 * Math.max(0, -sL) * run) * mv;
      rot[B.foreR * 3] += -(elbow + 0.3 * Math.max(0, sL) * run) * mv;
      // strafing: turn the hips into the direction of travel, keep the chest square
      const ma = back ? this.moveAngle - Math.sign(this.moveAngle) * Math.PI : this.moveAngle;
      const hipYaw = THREE.MathUtils.clamp(ma, -0.9, 0.9) * mv;
      rot[B.hips * 3 + 1] += hipYaw;
      rot[B.spine * 3 + 1] += -hipYaw * 0.5;
      rot[B.chest * 3 + 1] += -hipYaw * 0.5;
    }
    // idle arms: loose, a little forward of the hips
    rot[B.armL * 3] += 0.06 * idle;
    rot[B.armL * 3 + 2] += 0.1 * idle;
    rot[B.foreL * 3] += (-0.28 - 0.02 * breath) * idle;
    rot[B.armR * 3] += 0.03 * idle;
    rot[B.armR * 3 + 2] += -0.11 * idle;
    rot[B.foreR * 3] += (-0.34 + 0.02 * breath) * idle;

    // bank into turns
    rot[B.hips * 3 + 2] += this.bank * 0.5;
    rot[B.chest * 3 + 2] += this.bank * 0.5;

    // ---------------------------------------------------- airborne
    if (this.air > 0.001) {
      const a = this.air;
      const rise = sat(this.vy / 7);
      const fall = sat(-this.vy / 12);
      const set = (bone: number, c: number, v: number) => {
        rot[bone * 3 + c] = lerp(rot[bone * 3 + c]!, v, a);
      };
      set(B.thighL, 0, lerp(-0.55, -0.35, fall) - 0.5 * rise);
      set(B.shinL, 0, lerp(0.95, 0.55, fall) + 0.5 * rise);
      set(B.thighR, 0, lerp(0.2, -0.1, fall));
      set(B.shinR, 0, lerp(0.75, 0.45, fall));
      set(B.footL, 0, 0.35);
      set(B.footR, 0, 0.45);
      set(B.armL, 0, lerp(-0.4, -0.9, fall));
      set(B.armL, 2, lerp(0.55, 1.15, fall));
      set(B.armR, 0, lerp(-0.2, -0.8, fall));
      set(B.armR, 2, lerp(-0.6, -1.15, fall));
      set(B.foreL, 0, -0.7);
      set(B.foreR, 0, -0.8);
      set(B.chest, 0, lerp(-0.08, 0.16, fall));
      set(B.hips, 0, lerp(0.05, 0.12, fall));
      off[1] = lerp(off[1]!, 0, a);
    }

    // ---------------------------------------------------- carried weapon (lowest-priority arm pose)
    const carryW = 1 - this.air * 0.5;
    if (this.carry === 'blade') {
      const w = 0.85 * carryW;
      rot[B.armR * 3] = lerp(rot[B.armR * 3]!, -0.35 + rot[B.armR * 3]! * 0.3, w);
      rot[B.armR * 3 + 2] = lerp(rot[B.armR * 3 + 2]!, -0.28, w);
      rot[B.foreR * 3] = lerp(rot[B.foreR * 3]!, -0.95, w);
    } else if (this.carry === 'heavy') {
      const w = 0.9 * carryW;
      rot[B.armR * 3] = lerp(rot[B.armR * 3]!, -0.5, w);
      rot[B.armR * 3 + 2] = lerp(rot[B.armR * 3 + 2]!, -0.1, w);
      rot[B.foreR * 3] = lerp(rot[B.foreR * 3]!, -1.2, w);
      rot[B.armL * 3] = lerp(rot[B.armL * 3]!, -0.75, w);
      rot[B.armL * 3 + 2] = lerp(rot[B.armL * 3 + 2]!, -0.2, w);
      rot[B.foreL * 3] = lerp(rot[B.foreL * 3]!, -1.5, w);
      rot[B.chest * 3 + 1] += -0.25 * w;
    } else if (this.carry === 'pistol') {
      const w = 0.8 * carryW * (1 - this.aimSm);
      rot[B.armR * 3] = lerp(rot[B.armR * 3]!, -0.25, w);
      rot[B.foreR * 3] = lerp(rot[B.foreR * 3]!, -1.25, w);
      rot[B.armR * 3 + 2] = lerp(rot[B.armR * 3 + 2]!, -0.2, w);
    } else if (this.carry === 'rifle') {
      const w = 0.9 * carryW * (1 - this.aimSm);
      rot[B.armR * 3] = lerp(rot[B.armR * 3]!, -0.2, w);
      rot[B.armR * 3 + 2] = lerp(rot[B.armR * 3 + 2]!, -0.25, w);
      rot[B.foreR * 3] = lerp(rot[B.foreR * 3]!, -1.35, w);
      rot[B.foreR * 3 + 1] = lerp(rot[B.foreR * 3 + 1]!, 0.5, w);
      rot[B.armL * 3] = lerp(rot[B.armL * 3]!, -0.95, w);
      rot[B.armL * 3 + 2] = lerp(rot[B.armL * 3 + 2]!, -0.55, w);
      rot[B.foreL * 3] = lerp(rot[B.foreL * 3]!, -1.25, w);
    }

    // ---------------------------------------------------- aiming (third person)
    if (this.aimSm > 0.001) {
      const w = this.aimSm;
      const p = this.aimPitch;
      const set = (bone: number, c: number, v: number) => {
        rot[bone * 3 + c] = lerp(rot[bone * 3 + c]!, v, w);
      };
      if (this.carry === 'rifle') {
        // bladed stance, stock to the right shoulder, left hand forward on the barrel
        set(B.chest, 1, -0.55);
        set(B.spine, 1, -0.2);
        set(B.chest, 0, -p * 0.5 + 0.05);
        set(B.spine, 0, -p * 0.3);
        set(B.armR, 0, -1.25 - p * 0.2);
        set(B.armR, 2, -0.75);
        set(B.foreR, 0, -1.75);
        set(B.foreR, 1, 0.9);
        set(B.armL, 0, -1.5 - p * 0.2);
        set(B.armL, 2, -0.95);
        set(B.foreL, 0, -0.55);
        set(B.head, 1, 0.6);
        set(B.head, 2, -0.18);
      } else {
        // one hand, arm straight out
        set(B.chest, 1, 0.3);
        set(B.spine, 1, 0.12);
        set(B.chest, 0, -p * 0.35);
        set(B.armR, 0, -1.52 - p * 0.6);
        set(B.armR, 2, 0.18);
        set(B.foreR, 0, -0.08);
        set(B.head, 1, -0.3);
        set(B.armL, 0, 0.1);
        set(B.armL, 2, 0.3);
        set(B.foreL, 0, -0.5);
      }
    }

    // ---------------------------------------------------- clips
    this.flipAngle = 0;
    for (let i = this.playing.length - 1; i >= 0; i--) {
      const p = this.playing[i]!;
      const def = p.clip.def;
      p.time += dt * p.speed;
      let u = p.time / def.dur;
      if (def.loop) u = u % 1;
      else if (u >= 1) {
        u = 1;
        if (!def.hold) p.done = true;
      }
      // events
      const ev = def.events;
      if (ev) {
        if (def.loop && u < (p.time - dt * p.speed) / def.dur - Math.floor((p.time - dt * p.speed) / def.dur)) p.fired = 0;
        while (p.fired < ev.length && ev[p.fired]!.t <= u) {
          p.onEvent?.(ev[p.fired]!.name);
          p.fired++;
        }
      }
      const fin = def.fadeIn ?? 0.08;
      const fout = def.fadeOut ?? 0.15;
      if (p.done) p.weight -= dt / Math.max(fout, 0.001);
      else p.weight += dt / Math.max(fin, 0.001);
      if (p.weight <= 0 && p.done) {
        this.playing.splice(i, 1);
        continue;
      }
      p.weight = sat(p.weight);
    }
    for (const p of this.playing) {
      const def = p.clip.def;
      let u = p.time / def.dur;
      u = def.loop ? u % 1 : Math.min(u, 1);
      const w = p.weight * p.weight * (3 - 2 * p.weight);
      sample(p.clip, u, rot, off, w, !!def.upper && mv > 0.3);
      if (def.flip) this.flipAngle += def.flip * TAU * easeInOut(u) * (p.done ? 0 : 1);
    }

    rot[B.hips * 3] += this.flipAngle;
    if (this.seated > 0.001) seatLegs(rot, off, this.seated, this.post);

    // ---------------------------------------------------- head look
    rot[B.neck * 3 + 1] += this.yawSm * 0.4;
    rot[B.head * 3 + 1] += this.yawSm * 0.45;
    rot[B.neck * 3] += -this.pitchSm * 0.3;
    rot[B.head * 3] += -this.pitchSm * 0.4;

    // ---------------------------------------------------- landing crouch
    if (Math.abs(this.crouch) > 0.001) {
      const c = Math.max(0, -this.crouch);
      off[1] += -c * 0.5;
      rot[B.thighL * 3] += -c * 1.3;
      rot[B.thighR * 3] += -c * 1.3;
      rot[B.shinL * 3] += c * 2.4;
      rot[B.shinR * 3] += c * 2.4;
      rot[B.footL * 3] += -c * 1.0;
      rot[B.footR * 3] += -c * 1.0;
      rot[B.chest * 3] += c * 0.7;
    }

    // keep the feet from sinking: hips never lower than a deep crouch
    off[1] = Math.max(off[1]!, -0.9);

    // ---------------------------------------------------- cloth
    const root = this.human.root;
    const yaw = root.rotation.y;
    const bones = [B.coatB, B.coatL, B.coatR];
    for (let i = 0; i < 3; i++) {
      const s = this.springs[i]!;
      this.rig.bones[bones[i]!]!.getWorldPosition(this.wp);
      s.update(dt, this.wp, yaw, 0);
      const flap = mv * (0.1 + 0.08 * Math.sin(ph * 2 + i * 2.1)) * (0.4 + run);
      // the back panel streams behind; the fronts open outward
      rot[bones[i]! * 3] = (i === 0 ? 1 : 0.55) * (s.ax + flap) + (i === 0 ? 0.04 : -0.02);
      rot[bones[i]! * 3 + 2] = s.az + (i === 1 ? 0.5 : i === 2 ? -0.5 : 0) * (Math.abs(s.ax) * 0.5 + flap * 0.4);
      // legs push the coat fronts
      if (i === 1) rot[bones[i]! * 3] += Math.min(0, rot[B.thighL * 3]!) * 0.55;
      if (i === 2) rot[bones[i]! * 3] += Math.min(0, rot[B.thighR * 3]!) * 0.55;
    }

    rig.apply();
    this.solveHands(dt);
  }

  /** Put the hands where the weapon needs them. */
  private solveHands(dt: number): void {
    this.recoilVel += (-this.recoil * 240 - this.recoilVel * 24) * dt;
    this.recoil += this.recoilVel * dt;
    const w = this.weapon;
    const aimW = w && w.ranged ? this.aimSm : 0;
    const wantSupport = w && w.twoHanded && !this.isPlaying('throw') && !this.isPlaying('interact') ? 1 : 0;
    this.supportW += (wantSupport - this.supportW) * (1 - Math.exp(-dt * 12));
    if (!w || (aimW < 0.002 && this.supportW < 0.002)) return;
    const human = this.human;
    const root = human.root;
    const bones = this.rig.bones;
    root.updateMatrixWorld(true);
    const sc = root.scale.x;
    const chest = bones[B.chest]!;
    if (aimW >= 0.002) {
      const yaw = root.rotation.y + this.aimYaw;
      const p = this.aimPitch + this.recoil * 0.22;
      _e.set(-p, yaw, 0, 'YXZ');
      _wq.setFromEuler(_e);
      _f.set(0, 0, 1).applyQuaternion(_wq);
      _r.set(-Math.cos(yaw), 0, Math.sin(yaw));
      bones[B.armR]!.getWorldPosition(_g);
      const rifle = w.twoHanded;
      _g.addScaledVector(_f, (rifle ? 0.27 : 0.5) * sc - this.recoil * 0.07 * sc);
      _g.y += (rifle ? -0.04 : 0.03) * sc;
      _g.addScaledVector(_r, (rifle ? -0.05 : -0.1) * sc);
      // hand orientation that puts the socket (and so the gun) on that frame
      const sock = human.sockets.handR;
      _hq.copy(sock.quaternion).invert().premultiply(_wq);
      _o.copy(sock.position).multiplyScalar(sc).applyQuaternion(_hq);
      _g.sub(_o);
      solveLimb(chest, bones[B.armR]!, bones[B.foreR]!, bones[B.handR]!, _g, POLE_R, _hq, aimW);
      bones[B.armR]!.updateMatrixWorld(true);
    }
    if (this.supportW >= 0.002) {
      _g.copy(w.support);
      w.mesh.localToWorld(_g);
      bones[B.armL]!.getWorldPosition(_o);
      _o.sub(_g).normalize();
      _g.addScaledVector(_o, 0.07 * sc);
      solveLimb(chest, bones[B.armL]!, bones[B.foreL]!, bones[B.handL]!, _g, POLE_L, null, this.supportW);
    }
  }
}

const POLE_R = new THREE.Vector3(-0.75, -0.65, -0.15);
const POLE_L = new THREE.Vector3(0.45, -0.88, -0.1);
const _e = new THREE.Euler();
const _wq = new THREE.Quaternion();
const _hq = new THREE.Quaternion();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _g = new THREE.Vector3();
const _o = new THREE.Vector3();

function easeInOut(u: number): number {
  return u * u * (3 - 2 * u);
}

void HUMAN;
