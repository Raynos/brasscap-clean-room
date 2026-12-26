// Procedural animation for people: a locomotion cycle driven by speed, air
// and landing poses, aiming, authored key-pose clips (attacks, rolls, deaths)
// layered on top, plus cloth springs. No baked animation data anywhere.
import { placeBelow } from '../render/places';
import type { FallGround } from './fallGround';
import { RollHat } from './rollHat';
import { FlyingHat } from './flyingHat';
import { protect, fold, type Impact } from './impact';
import { disposeTree, retire } from '../render/dispose';
import { HIT_CLIPS, onBack } from './hitClips';
import { BOSS_CLIPS } from './bossClips';
import { CHASE_CLIPS, Deed } from './chaseMotion';
import { SiegePose, glanceBack } from './siegePose';
import { supportRise } from './rise';
import type { TrainClimb } from './trainClimb';
import type { GangPose } from './gangPose';
import type { StreetAlarm } from './shelter';
import type { ShutterRun } from './shutters';
import { Pet, type Dog } from './pet';
import { crankHand } from './crank-hand';
import { Loading } from './loading';
import type { FightPose } from './fightPose';
import { Acting, ACTING_CLIPS } from './acting';
import { Speaking, type SpokenLine } from './speaking';
import { TownWork, type WorkSpot } from './townWork';
import { STREET_CLIPS } from './streetClips';
import { SEAT_CLIPS, LapSling, sitOn, seatCloth, holdPoint, cradleHead, type Contact, type HandSide, type Seat } from './sitting';
import type { Task } from './workTools';
import * as THREE from 'three';
import { B, HUMAN, type Humanoid } from './humanoid';
import { Rig, Spring, solveLimb, twoBone } from './rig';
import { carryHammer, shaftGrip } from './shaft';
import { Stride, WALKS, cadence, type Walk } from './stride';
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
  /** Full turns of the whole body about the upright axis over the clip (+ to the left): a spinning cut. */
  spin?: number;
  /** The clip's legs are a standing pose: a body on the move keeps its stride under it instead. */
  stride?: boolean;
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
  /** It poses the legs itself / it moves the hips. */
  legs: boolean;
  hips: boolean;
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
  const leg = (tr: Track) => tr.bone >= B.thighL && tr.bone <= B.footR;
  return { def, tracks, legs: tracks.some(leg), hips: tracks.some((tr) => tr.bone === -1 || tr.bone === B.hips) };
}

/** Left for right: a mirrored clip plays its left-side tracks on the right-side bones. */
const MIRROR: number[] = [];
for (let i = 0; i <= B.scarf; i++) MIRROR[i] = i;
for (const [l, r] of [
  [B.armL, B.armR],
  [B.foreL, B.foreR],
  [B.handL, B.handR],
  [B.thighL, B.thighR],
  [B.shinL, B.shinR],
  [B.footL, B.footR],
] as const) {
  MIRROR[l] = r;
  MIRROR[r] = l;
}

/** Sample a clip at normalised time u into rot/off, blended by weight w (mirrored left for right if asked). */
function sample(clip: Clip, u: number, rot: Float32Array, off: Float32Array, w0: number, upperOnly: boolean, mirror = false, legK = 1): void {
  for (const tr of clip.tracks) {
    if (upperOnly && (tr.bone === -1 || tr.bone === B.hips || tr.bone >= B.thighL)) continue;
    // (legK: how far the clip's own leg poses are taken)
    const w = tr.bone >= B.thighL && tr.bone <= B.footR ? w0 * legK : w0;
    if (w <= 0) continue;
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
    let o = tr.bone === -1 ? 0 : tr.bone * 3;
    if (mirror) {
      // a turn or a roll the other way; a hips offset the other way
      if (tr.bone === -1) x = -x;
      else {
        o = MIRROR[tr.bone]! * 3;
        y = -y;
        z = -z;
      }
    }
    dst[o] = dst[o]! + (x - dst[o]!) * w;
    dst[o + 1] = dst[o + 1]! + (y - dst[o + 1]!) * w;
    dst[o + 2] = dst[o + 2]! + (z - dst[o + 2]!) * w;
  }
}

/** In the saddle: the `ride` clip's hips and legs at weight w, risen `post` metres and leaning into it. */
function seatLegs(rot: Float32Array, off: Float32Array, w: number, post: number, crouch: number): void {
  for (const tr of CLIPS.ride!.tracks) {
    if (tr.bone !== -1 && tr.bone !== B.hips && tr.bone < B.thighL) continue;
    const dst = tr.bone === -1 ? off : rot;
    const o = tr.bone === -1 ? 0 : tr.bone * 3;
    for (let c = 0; c < 3; c++) dst[o + c] = dst[o + c]! + (tr.v[c]! - dst[o + c]!) * w;
  }
  off[1] = off[1]! + (post + crouch * 0.035) * w;
  rot[B.spine * 3] = rot[B.spine * 3]! + (post * 3 + crouch * 0.3) * w;
  // at a gallop he is forward over her neck, weight in the stirrups, chin up to see past her ears
  rot[B.chest * 3] = rot[B.chest * 3]! + crouch * 0.2 * w;
  rot[B.head * 3] = rot[B.head * 3]! - crouch * 0.34 * w;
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
    // The stride places the leading boot. Both knees follow the lowering hips.
    events: [{ t: 0.5, name: 'hit' }],
    keys: [
      { t: 0, r: { chest: [-0.1, -0.2, 0], spine: [-0.05, -0.1, 0], armR: [-1.6, 0, -0.5], foreR: [-1.2, 0, 0], armL: [-0.6, 0, 0.5], foreL: [-0.8, 0, 0] }, hips: [0, -0.02, -0.02] },
      { t: 0.32, ease: 'out', r: { chest: [-0.35, -0.25, 0], spine: [-0.2, -0.1, 0], armR: [-3.0, 0, -0.35], foreR: [-1.5, 0, 0], armL: [-1.2, 0, 0.6], foreL: [-0.9, 0, 0], head: [0.15, 0, 0] }, hips: [0, 0.06, -0.08] },
      { t: 0.56, ease: 'snap', r: { chest: [0.6, 0.15, 0], spine: [0.35, 0.05, 0], armR: [-0.95, 0, -0.1], foreR: [-0.1, 0, 0], armL: [0.5, 0, 0.6], foreL: [-0.5, 0, 0], head: [-0.3, 0, 0] }, hips: [0, -0.22, 0.2] },
      { t: 0.8, ease: 'out', r: { chest: [0.65, 0.2, 0], spine: [0.35, 0.05, 0], armR: [-0.7, 0, -0.05], foreR: [-0.15, 0, 0], armL: [0.6, 0, 0.6], foreL: [-0.5, 0, 0], head: [-0.3, 0, 0] }, hips: [0, -0.24, 0.22] },
      { t: 1, r: { chest: [0.25, 0.1, 0], spine: [0.12, 0, 0], armR: [-0.6, 0, -0.2], foreR: [-0.8, 0, 0], armL: [0.1, 0, 0.3], foreL: [-0.6, 0, 0] }, hips: [0, -0.08, 0.1] },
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
    stride: true,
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
  // --- whirl (sabre skill): one whole turn to the left on the spot, the blade out flat
  whirl: {
    dur: 0.7,
    fadeIn: 0.06,
    fadeOut: 0.2,
    spin: 1,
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
  // --- dodge roll: dive onto the hands, go over the right shoulder in a tuck, come up in a low
  // crouch with a hand down, then rise. The forward flip is applied to the whole body.
  roll: {
    dur: 0.62,
    fadeIn: 0.05,
    fadeOut: 0.16,
    flip: 1,
    keys: [
      { t: 0, r: { hips: [0, 0, 0], chest: [0.65, 0, 0], spine: [0.5, 0, 0], thighL: [-0.7, 0, 0], shinL: [1.1, 0, 0], thighR: [0.25, 0, 0], shinR: [0.7, 0, 0], armL: [-1.9, 0, 0.3], foreL: [-0.5, 0, 0], armR: [-1.7, 0, -0.3], foreR: [-0.6, 0, 0], head: [0.6, 0, 0] }, hips: [0, -0.26, 0] },
      { t: 0.3, r: { hips: [0, 0.2, 0.3], chest: [1.0, -0.35, 0.15], spine: [0.75, -0.2, 0.1], thighL: [-2.0, 0, 0.1], shinL: [2.3, 0, 0], thighR: [-1.75, 0, -0.1], shinR: [2.2, 0, 0], armL: [-1.5, 0, 0.2], foreL: [-2.0, 0, 0], armR: [-1.1, 0, -0.5], foreR: [-1.9, 0, 0], head: [0.8, -0.3, 0] }, hips: [0, -0.58, 0] },
      { t: 0.62, r: { hips: [0, 0.1, 0.14], chest: [0.8, -0.15, 0.08], spine: [0.6, -0.1, 0.05], thighL: [-1.8, 0, 0.1], shinL: [2.2, 0, 0], thighR: [-1.3, 0, -0.1], shinR: [2.05, 0, 0], armL: [-1.2, 0, 0.35], foreL: [-1.7, 0, 0], armR: [-1.0, 0, -0.4], foreR: [-1.5, 0, 0], head: [0.55, -0.1, 0] }, hips: [0, -0.52, 0] },
      { t: 0.84, ease: 'out', r: { hips: [0, 0, 0], chest: [0.5, 0.12, 0], spine: [0.3, 0.05, 0], thighL: [-1.15, 0, 0.12], shinL: [1.75, 0, 0], thighR: [-0.45, 0, -0.12], shinR: [1.5, 0, 0], armL: [-0.3, 0, 0.55], foreL: [-1.1, 0, 0], armR: [-0.95, 0, -0.25], foreR: [-0.5, 0, 0], head: [-0.25, 0, 0] }, hips: [0, -0.42, 0] },
      { t: 1, r: { hips: [0, 0, 0], chest: [0.3, 0.05, 0], spine: [0.2, 0, 0], thighL: [-0.75, 0, 0.06], shinL: [1.15, 0, 0], thighR: [-0.25, 0, -0.06], shinR: [0.85, 0, 0], armL: [-0.3, 0, 0.35], foreL: [-0.9, 0, 0], armR: [-0.6, 0, -0.25], foreR: [-0.9, 0, 0], head: [-0.1, 0, 0] }, hips: [0, -0.2, 0] },
    ],
  },
  // --- reactions
  flinch: {
    dur: 0.38,
    fadeIn: 0.035,
    fadeOut: 0.13,
    // The ribs recoil first. The belt catches up on bent knees as the chin comes down.
    keys: [
      { t: .17, r: { hips: [-.14, .29, .08], chest: [-.27, .36, .13], spine: [-.18, .12, .06], head: [.13, -.18, -.09],
        armL: [.51, .21, 1.02], armR: [-.27, .31, -.32], foreL: [-.48, 0, 0], foreR: [-1.48, 0, 0] }, hips: [.046, -.123, -.127] },
      { t: .58, r: { hips: [.06, -.11, -.03] }, hips: [.02, -.064, -.052] },
      { t: 1, r: { hips: [0, 0, 0] } },
      { t: 0, r: { chest: [-0.42, 0.36, 0.14], spine: [-0.24, 0.14, 0.05], neck: [-0.1, -0.1, 0], head: [-0.32, -0.26, -0.08], armL: [0.25, 0, 0.7], foreL: [-0.9, 0, 0], armR: [0.45, 0, -0.45], foreR: [-0.55, 0, 0] }, hips: [0.012, -0.03, -0.05] },
      { t: 0.42, ease: 'out', r: { chest: [0.14, -0.1, -0.04], spine: [0.06, -0.04, 0], neck: [0.05, 0.04, 0], head: [0.1, 0.12, 0.03], armL: [0, 0, 0.3], foreL: [-0.6, 0, 0], armR: [0.1, 0, -0.25], foreR: [-0.5, 0, 0] }, hips: [0, -0.015, 0.01] },
      { t: 1, r: { chest: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.15], foreL: [-0.4, 0, 0], armR: [0, 0, -0.15], foreR: [-0.4, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
  stagger: {
    dur: 0.7,
    fadeIn: 0.04,
    fadeOut: 0.25,
    stride: true,
    keys: [
      { t: .22, r: { hips: [-.23, .36, .11], spine: [-.19, .12, .17], head: [.09, -.34, -.1],
        armL: [.43, .17, 1.22], armR: [-.61, .35, -.46], thighR: [-.7, 0, -.18], shinR: [1.35, 0, 0] }, hips: [.075, -.19, -.23] },
      { t: .85, r: { hips: [.04, -.06, 0] } },
      { t: 0, r: { chest: [-0.5, 0.2, 0.15], spine: [-0.3, 0.1, 0.1], head: [-0.4, 0, 0], armL: [0.6, 0, 0.9], foreL: [-0.4, 0, 0], armR: [0.5, 0, -0.9], foreR: [-0.5, 0, 0], thighL: [0.5, 0, 0], shinL: [0.3, 0, 0], thighR: [-0.4, 0, 0], shinR: [0.7, 0, 0] }, hips: [0, -0.08, -0.12] },
      { t: 0.5, r: { chest: [-0.3, -0.1, -0.1], spine: [-0.2, 0, -0.05], head: [-0.2, 0, 0], armL: [0.3, 0, 0.7], foreL: [-0.6, 0, 0], armR: [0.3, 0, -0.7], foreR: [-0.6, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.6, 0, 0], thighR: [0.3, 0, 0], shinR: [0.3, 0, 0] }, hips: [0, -0.12, -0.2] },
      { t: 1, r: { chest: [0.1, 0, 0], spine: [0.05, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.2], foreL: [-0.4, 0, 0], armR: [0, 0, -0.2], foreR: [-0.4, 0, 0] }, hips: [0, -0.04, -0.2] },
    ],
  },
  death_back: {
    dur: 1.1,
    fadeIn: 0.04,
    hold: true,
    keys: [
      { t: .11, r: { hips: [-.18, .16, .09], neck: [.21, -.17, 0], armR: [-.41, .13, -.54], foreR: [-1.14, 0, 0] }, hips: [.042, -.13, -.16] },
      { t: .54, r: { neck: [.12, .07, 0] } },
      { t: 1, r: { neck: [0, 0, 0] } },
      { t: 0, r: { chest: [-0.5, 0.2, 0], spine: [-0.3, 0, 0], head: [-0.5, 0, 0], armL: [0.6, 0, 1.0], armR: [0.5, 0, -1.0], thighL: [0.3, 0, 0], shinL: [0.4, 0, 0], footL: [0, 0, 0], thighR: [-0.3, 0, 0], shinR: [0.7, 0, 0], footR: [0, 0, 0] }, hips: [0, -0.05, -0.1] },
      // the knees go first: he sits back onto his heels over feet that have not moved, and then goes over
      { t: 0.21, ease: 'out', r: { hips: [-0.25, 0.1, 0], chest: [-0.3, 0.25, 0.05], spine: [-0.15, 0, 0], head: [-0.15, 0.1, 0], armL: [0.3, 0, 1.2], foreL: [-0.5, 0, 0], armR: [0.1, 0, -1.1], foreR: [-0.6, 0, 0], thighL: [-0.85, 0, 0.1], shinL: [1.65, 0, 0], footL: [-0.4, 0, 0], thighR: [-0.75, 0, -0.1], shinR: [1.5, 0, 0], footR: [-0.4, 0, 0] }, hips: [0, -0.3, -0.18] },
      { t: 0.39, ease: 'in', r: { hips: [-0.9, 0.15, 0], chest: [-0.3, 0.2, 0], spine: [-0.2, 0, 0], head: [-0.4, 0.2, 0], armL: [-0.4, 0, 1.4], foreL: [-0.5, 0, 0], armR: [-0.8, 0, -1.3], foreR: [-0.7, 0, 0], thighL: [-0.2, 0, 0.2], shinL: [1.1, 0, 0], footL: [0, 0, 0], thighR: [0.4, 0, -0.15], shinR: [0.9, 0, 0], footR: [0, 0, 0] }, hips: [0, -0.45, -0.4] },
      // the back lands, and the arms and the head are still on their way down
      { t: 0.6, ease: 'in', r: { hips: [-1.52, 0.2, 0], chest: [0.08, 0.1, 0], spine: [0.06, 0, 0], head: [0.3, 0.4, 0], armL: [-0.5, 0, 1.4], foreL: [-0.5, 0, 0], armR: [-0.8, 0.3, -1.2], foreR: [-0.9, 0, 0], thighL: [-0.35, 0.1, 0.25], shinL: [0.7, 0, 0], thighR: [-0.5, -0.2, -0.2], shinR: [0.6, 0, 0] }, hips: [0, -0.84, -0.75] },
      { t: 0.7, ease: 'out', r: { hips: [-1.45, 0.2, 0], chest: [0.1, 0.1, 0], spine: [0.04, 0, 0], head: [0.12, 0.5, 0], armL: [-0.2, 0.1, 1.42], foreL: [-0.35, 0, 0], armR: [-0.4, 0.8, -1.1], foreR: [-0.95, 0, 0], thighL: [-0.2, 0.2, 0.3], shinL: [0.4, 0, 0], thighR: [-.84, -.18, -.23], shinR: [1.36, 0, 0] }, hips: [0, -0.8, -0.78] },
      // the hands hit the dirt a beat after the shoulders, and lift once
      { t: 0.8, ease: 'in', r: { hips: [-1.54, 0.2, 0], chest: [0.02, 0.1, 0], spine: [0.02, 0, 0], head: [0.0, 0.62, 0], armL: [0.07, 0.25, 1.36], foreL: [-0.12, 0, 0], armR: [.49, 1.32, -.86], foreR: [-.68, 0, 0], thighL: [-0.06, 0.3, 0.3], shinL: [0.14, 0, 0], thighR: [-.91, -.15, -.23], shinR: [1.88, 0, 0] }, hips: [0, -0.86, -0.8] },
      { t: 0.89, ease: 'out', r: { hips: [-1.54, 0.2, 0], head: [0.06, 0.6, 0], armL: [-0.04, 0.25, 1.33], foreL: [-0.22, 0, 0], armR: [.42, 1.32, -.85], foreR: [-.56, 0, 0], thighR: [-.87, -.18, -.26], shinR: [1.94, 0, 0] }, hips: [0, -0.86, -0.8] },
      // at rest: on his back, one arm flung wide, the gun hand open by his head, a knee fallen out
      { ...onBack, t: 1, ease: 'in' },
    ],
  },
  death_fwd: {
    dur: 0.9,
    fadeIn: 0.04,
    hold: true,
    keys: [
      { t: 0, r: { hips: [.13, -.13, -.04] } },
      { t: .24, r: { hips: [.36, -.21, -.11], head: [-.28, .31, .12], armL: [-1.4, .3, .62], armR: [.46, .24, -.73],
        thighL: [-.94, .1, .13], shinL: [1.15, 0, 0] }, hips: [.07, -.24, .15] },
      { t: .81, r: { hips: [1.39, .05, .15], armL: [-2.16, .18, .62], head: [-.46, 1.08, .05] }, hips: [.025, -.79, .73] },
      { t: 0, r: { chest: [0.5, 0, 0], spine: [0.3, 0, 0], head: [0.3, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.8, 0, 0], thighR: [-0.1, 0, 0], shinR: [0.6, 0, 0], armL: [-0.3, 0, 0.4], armR: [-0.3, 0, -0.4] }, hips: [0, -0.1, 0.05] },
      { t: 0.4, ease: 'in', r: { hips: [0.5, 0, 0], chest: [0.4, 0, 0.1], spine: [0.3, 0, 0], head: [0.2, 0.3, 0], thighL: [-1.2, 0, 0], shinL: [2.0, 0, 0], thighR: [-0.9, 0, 0], shinR: [1.9, 0, 0], armL: [-1.0, 0, 0.5], foreL: [-0.6, 0, 0], armR: [-1.1, 0, -0.5], foreR: [-0.6, 0, 0] }, hips: [0, -0.52, 0.2] },
      { t: 0.72, ease: 'in', r: { hips: [1.5, 0, 0.1], chest: [0.0, 0, 0.1], spine: [0.0, 0, 0], head: [-0.2, 0.9, 0], thighL: [-0.1, 0, 0.15], shinL: [0.3, 0, 0], thighR: [0.0, 0, -0.2], shinR: [0.5, 0, 0], armL: [-2.4, 0, 0.7], foreL: [-0.6, 0, 0], armR: [-0.4, 0, -0.9], foreR: [-0.9, 0, 0] }, hips: [0, -0.84, 0.7] },
      // One forearm catches under the ribs. The raised boot drops last.
      { t: .89, ease: 'out', r: { shinR: [1.14, 0, 0], footR: [.37, .12, 0],
        armR: [-.82, .21, -.12], foreR: [-1.62, 0, 0], handL: [-.39, 0, 0] } },
      { t: 1, ease: 'in', r: { hips: [1.54, 0, .1], chest: [-.02, 0, .1], head: [-.15, 1.16, 0],
        thighL: [-.06, 0, .19], shinL: [.18, 0, 0], thighR: [-.16, -.64, -.51], shinR: [.39, 0, 0],
        footR: [.15, .34, 0], armL: [-2.56, 0, .81], foreL: [-.42, 0, 0], handL: [-.04, .14, 0],
        armR: [-.79, .18, -.09], foreR: [-1.54, 0, 0] }, hips: [0, -.87, .74] },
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
      { t: 0.34, ease: 'out', r: { chest: [-0.35, -0.8, 0], spine: [-0.15, -0.3, 0], armR: [0.05, 0, -1.27], foreR: [-1.9, 0, 0], armL: [-1.3, 0, 0.2], foreL: [-0.3, 0, 0], head: [0, 0.5, 0] } },
      { t: 0.55, ease: 'snap', r: { chest: [0.4, 0.6, 0], spine: [0.2, 0.25, 0], armR: [-1.71, 0, -0.01], foreR: [-0.29, 0, 0], armL: [0.5, 0, 0.5], foreL: [-0.8, 0, 0], head: [0, -0.4, 0] } },
      { t: 1, r: { chest: [0.1, 0.2, 0], armR: [-0.5, 0, 0], foreR: [-0.6, 0, 0], armL: [0.1, 0, 0.3], foreL: [-0.6, 0, 0] } },
    ],
  },
  draw: {
    dur: 0.26,
    fadeIn: 0.03,
    fadeOut: 0.14,
    upper: true,
    events: [{ t: 0.4, name: 'swap' }],
    // the shoulder dips and the hand closes at the hip, then it comes up and out in one
    // snap, the off hand flaring for balance, and settles
    keys: [
      { t: 0, r: { armR: [0.2, 0, -0.3], foreR: [-0.55, 0, 0], handR: [0.2, 0, 0], armL: [0.08, 0, 0.3], foreL: [-0.5, 0, 0], chest: [0.06, 0.16, -0.05], spine: [0.02, 0.08, 0], head: [0, -0.1, 0] } },
      { t: 0.36, ease: 'out', r: { armR: [0.4, 0, -0.34], foreR: [-1.05, 0, 0], handR: [0.3, 0, 0], armL: [0.1, 0, 0.36], foreL: [-0.6, 0, 0], chest: [0.08, 0.22, -0.08], spine: [0.03, 0.1, 0], head: [0, -0.14, 0] } },
      { t: 0.76, ease: 'snap', r: { armR: [-1.4, 0, -0.04], foreR: [-0.22, 0, 0], handR: [-0.1, 0, 0], armL: [0.3, 0, 0.5], foreL: [-0.75, 0, 0], chest: [-0.02, -0.18, 0.03], spine: [0, -0.08, 0], head: [0, 0.1, 0] } },
      { t: 1, r: { armR: [-1.15, 0, -0.1], foreR: [-0.45, 0, 0], handR: [0, 0, 0], armL: [0.12, 0, 0.3], foreL: [-0.6, 0, 0], chest: [0, -0.08, 0], spine: [0, -0.03, 0], head: [0, 0.04, 0] } },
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
      { t: 0, r: { armR: [0.1, 0, -0.5], foreR: [-0.55, 0, 0], handR: [0.2, 0, 0], armL: [0.05, 0, 0.35], foreL: [-0.3, 0, 0], chest: [0.06, -0.12, 0], head: [0.05, 0.1, 0], hips: [0, 0.09, 0.015] }, hips: [0, -0.03, 0] },
      { t: 0.5, r: { armR: [0.12, 0, -0.52], foreR: [-0.6, 0, 0], handR: [0.1, 0, 0], armL: [0.05, 0, 0.36], foreL: [-0.32, 0, 0], chest: [0.08, -0.12, 0], head: [0.05, 0.1, 0], hips: [0, 0.09, 0.015] }, hips: [0, -0.04, 0] },
      { t: 1, r: { armR: [0.1, 0, -0.5], foreR: [-0.55, 0, 0], handR: [0.2, 0, 0], armL: [0.05, 0, 0.35], foreL: [-0.3, 0, 0], chest: [0.06, -0.12, 0], head: [0.05, 0.1, 0], hips: [0, 0.09, 0.015] }, hips: [0, -0.03, 0] },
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
      { t: 0, r: { chest: [-0.08, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.9, 0, 0.6], armR: [-0.3, 0, -0.5], foreR: [-1.9, 0, -0.6], hips: [0, 0.17, 0.065], head: [0.12, 0, 0] }, hips: [0.055, -0.035, -0.05] },
      { t: 0.5, r: { chest: [-0.06, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.9, 0, 0.6], armR: [-0.3, 0, -0.5], foreR: [-1.9, 0, -0.6], hips: [0, 0.17, 0.065], head: [0.1, 0.25, 0] }, hips: [0.055, -0.035, -0.05] },
      { t: 1, r: { chest: [-0.08, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.9, 0, 0.6], armR: [-0.3, 0, -0.5], foreR: [-1.9, 0, -0.6], hips: [0, 0.17, 0.065], head: [0.12, 0, 0] }, hips: [0.055, -0.035, -0.05] },
    ],
  },
  ...SEAT_CLIPS,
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

Object.assign(C, HIT_CLIPS, ACTING_CLIPS, CHASE_CLIPS, BOSS_CLIPS, STREET_CLIPS);

const CLIPS: Record<string, Clip> = {};
for (const k of Object.keys(C)) CLIPS[k] = compile(C[k]!);
export const CLIP_NAMES = Object.keys(C);
export function clipDuration(name: string): number {
  return C[name]?.dur ?? 0;
}

/**
 * Clip seconds at `t` seconds into a blow that must land at `land`, in a clip
 * whose contact is at `hit`. A long warning is not a slow blow: it draws back,
 * holds there with the weight still going into it, and then strikes at the
 * clip's own pace. (Played evenly slow, a knife took a second to cross.)
 */
export function swingTime(t: number, land: number, hit: number, draw = 0.6): number {
  if (t >= land) return hit + (t - land);
  if (land <= hit) return (t / land) * hit;
  const coil = hit * 0.68;
  const strike = hit - coil;
  const wait = land - strike;
  if (t >= wait) return coil + (t - wait);
  // drawn back by `draw` of the wait, and the last of it still creeping
  const u = t / wait;
  const k = Math.min(1, u / draw);
  return coil * (0.94 * k * k * (3 - 2 * k) + 0.06 * u);
}

/** Clips in which any part of him may be what touches the ground. */
const GROUNDED = new Set(['death_back', 'death_fwd', 'death_side', 'death_crumple', 'rise_back', 'rise_front']);
/** The trunk: joint, how thick he is there, and how far along the bone the point lies, m. */
const TRUNK: readonly (readonly [number, number, number])[] = [[B.hips, 0.13, 0], [B.chest, 0.15, 0.1], [B.head, 0.12, 0.1]];
/** Limbs from the trunk out: a bone, the joint at its end, and how thick he is there. */
const LIMBS: readonly (readonly [number, number, number])[] = [
  [B.armL, B.foreL, 0.06], [B.armR, B.foreR, 0.06], [B.foreL, B.handL, 0.07], [B.foreR, B.handR, 0.07],
  [B.thighL, B.shinL, 0.08], [B.thighR, B.shinR, 0.08], [B.shinL, B.footL, 0.08], [B.shinR, B.footR, 0.08],
  [B.footL, -1, 0.02], [B.footR, -1, 0.02],
];
const _floor = new THREE.Matrix4();
const _fp = new THREE.Vector3();
const _fe = new THREE.Vector3();
const _fx = new THREE.Vector3();
const _fq = new THREE.Quaternion();
const _fr = new THREE.Quaternion();
const _fu = new THREE.Vector3();

// ------------------------------------------------------------------ controller

/** How the hands are carried when nothing else is going on. */
export type Carry = 'none' | 'blade' | 'heavy' | 'pistol' | 'rifle';

interface Playing {
  impact?: Impact;
  folded?: boolean;
  fadeIn?: number;
  clip: Clip;
  name: string;
  time: number;
  speed: number;
  weight: number;
  done: boolean;
  fired: number; // index of next event
  bench?: Seat; // kept while rising, after the owner has cleared the seat
  onEvent?: (name: string) => void;
  mirror: boolean;
  /** How far the body goes into the clip, 0..1 (a glancing hit flinches less than a square one). */
  gain: number;
  /** A blow timed to land `at` seconds in, at `hit` (0..1) of the clip (swingTime). */
  land?: { at: number; hit: number; draw?: number };
  /** Seconds it has been playing. */
  clock: number;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** The middle one of three. */
const mid3 = (a: number, b: number, c: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

// ---- the planted legs (stride.ts says where the feet are; this turns that into leg angles)
/** The sole under the ankle, and how far the heel and the ball of the foot are behind and ahead of it, metres. */
const ANKLE = HUMAN.hipY - 0.03 - HUMAN.thigh - HUMAN.shin;
const HEEL = 0.06;
const BALL = 0.15;
/** The furthest a planted ankle is let get from its hip: just short of a locked knee. */
const REACH = HUMAN.thigh + HUMAN.shin - 0.008;
const COAT = [B.coatB, B.coatL, B.coatR];
function hold(t: number, start: number, end: number): number {
  return easeInOut(sat((t - start) / .52)) * easeInOut(sat((end - t) / .75));
}
const _tb = { root: 0, mid: 0 };
const soleQ = new THREE.Quaternion();
const soleAngles = new THREE.Euler(0, 0, 0, 'YXZ');
let _x = 0;
let _y = 0;
let _z = 0;
/** (x, y, z) turned by a bone's pose (ZXY, as Rig.apply builds it), into _x _y _z. */
function turned(x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
  let c = Math.cos(ry);
  let s = Math.sin(ry);
  const x1 = x * c + z * s;
  const z1 = -x * s + z * c;
  c = Math.cos(rx);
  s = Math.sin(rx);
  const y2 = y * c - z1 * s;
  _z = y * s + z1 * c;
  c = Math.cos(rz);
  s = Math.sin(rz);
  _x = x1 * c - y2 * s;
  _y = x1 * s + y2 * c;
}
/** The other way: a vector in the parent's space seen from inside the bone. */
function unturned(x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
  let c = Math.cos(rz);
  let s = Math.sin(rz);
  const x1 = x * c + y * s;
  const y1 = -x * s + y * c;
  c = Math.cos(rx);
  s = Math.sin(rx);
  _y = y1 * c + z * s;
  const z2 = -y1 * s + z * c;
  c = Math.cos(ry);
  s = Math.sin(ry);
  _x = x1 * c - z2 * s;
  _z = x1 * s + z2 * c;
}

export class HumanAnim {
  /** A tool's switch: false leaves every body's legs to the pose (the swung cycle), for a before beside an after. */
  static planted = true;
  readonly rig: Rig;
  /** Has the last word on the pose each frame, after the hands and the seat are solved (the draw: game/body-draw.ts). */
  after: ((dt: number) => void) | null = null;
  // ---- inputs (set every frame by whoever drives the body)
  /** Horizontal speed, m/s. */
  speed = 0;
  /** Direction of travel relative to facing (0 = forward, + = to the left). */
  moveAngle = 0;
  grounded = true;
  vy = 0;
  carry: Carry = 'none';
  fight?: FightPose;
  gang?: GangPose;
  readonly loading = new Loading();
  shelter?: StreetAlarm;
  shutters?: ShutterRun;
  private rolls = 0;
  private rollHat?: RollHat;
  private pat?: Pet;
  private petHeld = false;
  pet(dog: Dog) {
    if (dog.petting && !this.petHeld) this.pat = new Pet(dog);
    this.petHeld = dog.petting;
  }
  surface?: FallGround;
  private flyingHat?: FlyingHat;

  loseHat(from: number) {
    if (this.rig.index.hat !== undefined && !this.flyingHat)
      this.flyingHat = new FlyingHat(this.human, from, this.seed);
  }
  /** How easily he stands: 0 as V2 did, 1 with the weight well over one hip and a blade let hang by the holster. */
  loose = 0;
  /** A scene has the lens on him: he breathes, and does nothing of his own accord (no hand to the belt or the brow, no look at the ground). */
  still = false;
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
  private landingTime = -1;
  private landingWeight = 0;
  /** Seconds since the boots touched, -1 when that is over: they stay where they touched. */
  private touch = -1;
  /** Whole-body pitch applied by roll clips (read by the owner to rotate the root). */
  flipAngle = 0;
  /** Personal rhythm so a crowd doesn't breathe in step. */
  seed = Math.random() * 100;
  /** 0..1 in the saddle: the legs hold the `ride` clip's astride pose whatever the arms are doing. */
  seated = 0;
  /** Metres the seat rises out of the saddle (posting the trot, up in the stirrups at a gallop). */
  post = 0;
  /** In the saddle: 0 sitting tall .. 1 forward over her neck at a gallop. */
  forward = 0;
  /**
   * Where the near stirrup holds the ankle, in the rider's own space (the off one is mirrored). Set on a
   * horse: the boots then stay in the stirrups whatever the seat does; without it the legs keep the clip.
   */
  stirrup: THREE.Vector3 | null = null;
  /** 0..1: the left hand has the reins, over the horn (given up while both hands are on a long gun). */
  reins = 0;
  /** Metres the rein hand goes forward with the horse's head (+) or is drawn back (-). */
  reinGive = 0;
  /** How firmly the hand has the reins right now, 0..1 (read by whoever draws them). */
  reinHold = 0;
  private reinHands = 0;
  private reinL?: THREE.Object3D;
  private reinR?: THREE.Object3D;

  /** A strap passes through the curled fingers, closer to the wrist
   * than a gun handle. The older body already has closed hands. */
  reinPalm(left: boolean): THREE.Object3D {
    const h = this.human;
    if (!h.update) return left ? h.sockets.handL : h.sockets.handR;
    const point = left ? this.reinL : this.reinR;
    if (point) return point;
    const palm = new THREE.Object3D();
    palm.position.set(left ? -.041 : .041, -.057, 0);
    h.rig.bones[left ? B.handL : B.handR].add(palm);
    if (left) this.reinL = palm;
    else this.reinR = palm;
    return palm;
  }

  private curlReins(hold: number): void {
    // The left hand gives up the leather to support a long gun. The right
    // is free to draw or cast. An explicit scene grip owns its own curl.
    const left = hold > .01 && !this.holdL && !this.weapon?.twoHanded;
    const right = hold > .01 && !this.holdR && !this.weapon && !this.isPlaying() && !this.isPlaying('lasso_spin');
    const hands = (left ? 1 : 0) | (right ? 2 : 0);
    const changed = this.reinHands ^ hands;
    this.reinHands = hands;
    if (changed & 1 && !this.holdL?.grip) this.human.sockets.handL.userData.gripCurl = left ? .79 : undefined;
    if (changed & 2 && !this.holdR?.grip) this.human.sockets.handR.userData.gripCurl = right ? .79 : undefined;
  }
  /** Phase of the stride, 0..1. `stepped` fires once per footfall. */
  phase = 0;
  stepped: 0 | 1 | 2 = 0;

  private t = 0;
  /** Seconds this body has been animated. */
  get clock(): number {
    return this.t;
  }
  private playing: Playing[] = [];
  private air = 0;
  private reachingRoof = false;
  trainClimb?: TrainClimb;
  private moveBlend = 0;
  private runBlend = 0;
  private aimSm = 0;
  private yawSm = 0;
  private pitchSm = 0;
  private springs = [new Spring(34, 5, 0.1, 1.2), new Spring(30, 5, 0.09, 1.0), new Spring(30, 5, 0.09, 1.0)];
  /** The two panels of a duster's tail, and how far their lower halves trail. */
  private tails = [new Spring(30, 4.4, 0.1, 1.25), new Spring(30, 4.4, 0.1, 1.25)];
  private tailLag = [0, 0];
  private tumble = 0;
  private tumbleKick = false;
  private scarf = new Spring(44, 5, 0.15, 1.4);
  /** How fast the body is turning, rad/s (smoothed): cloth swings wide of a turn. */
  private yawRate = 0;
  private lastYaw = NaN;
  // (which side the first one comes from is the body's own, so a crowd hit together does not flinch as one)
  private hitSide = Math.random() < 0.5;
  /** Change of speed, m/s² (smoothed): the body leans into a start and back against a stop. */
  private accel = 0;
  private lastSpeed = 0;
  private launch = 0;
  private brake = 0;
  private turnLead = 0;
  /** Where the feet are on the ground, and how far the legs are held to that (0 the pose's own legs .. 1 planted). */
  private stride = new Stride(.09);
  private plantW = 0;
  walk: Walk;
  private lastX = NaN;
  private lastZ = NaN;
  /** Metres the hips have come down so that the planted feet reach the ground. */
  private drop = 0;
  /** Metres the left foot's mark is ahead of it, standing. */
  private lunge = 0;
  /** The travel of the last two frames, body frame, m/s (x, x, z, z). */
  private tv = new Float32Array(4);
  /** Each ankle's place as seen from its hip, body frame (scratch). */
  private footAt = new Float32Array(6);
  /**
   * Revolvers out of their holsters. 'auto' empties the right one while a
   * revolver is in the hand; a number says how many are out (a body that owns
   * no revolvers wears empty leather: 2).
   */
  gunsOut: 'auto' | 0 | 1 | 2 = 'auto';
  /** The second of a pair of revolvers, in the left hand: aimed as the right one is. And whether that one fired last (the kick is its own). */
  off: WeaponModel | null = null;
  offFired = false;
  private wp = new THREE.Vector3();
  private human: Humanoid;
  /** Scene furniture, independent of the riding controller. */
  seat: Seat | null = null;
  private sling?: LapSling;
  private holdL: Contact | null = null;
  private holdR: Contact | null = null;
  /** Current scene’s prop frames, in actor space. */
  acting: Acting | null = null;

  /** A live handle stays on the prop. Its origin is the centre of the grip
   * and its local +Y runs along the shaft. Pass null on release or cut. */
  grip(side: HandSide, handle: THREE.Object3D | null, roll = 0): void {
    const current = side === 'L' ? this.holdL : this.holdR;
    if (!handle) {
      if (current?.grip) this.hold(side, null);
      return;
    }
    if (current?.grip) {
      current.grip.handle = handle;
      current.grip.roll = roll;
      return;
    }
    // Folk closes its fingers on a child of the socket. Only this empty
    // marker belongs to the hand, never the lever or another held item.
    const marker = new THREE.Object3D();
    const socket = side === 'L' ? this.human.sockets.handL : this.human.sockets.handR;
    if (this.human.update) {
      shaftGrip(marker, side);
      socket.userData.gripCurl = .60;
    }
    socket.add(marker);
    const contact = { point: new THREE.Vector3(), wrist: false, grip: { handle, marker, roll } };
    if (side === 'L') this.holdL = contact;
    else this.holdR = contact;
  }

  hold(side: HandSide, worldPoint: THREE.Vector3 | null, joint: 'palm' | 'wrist' = 'palm'): void {
    const current = side === 'L' ? this.holdL : this.holdR;
    if (current?.grip) {
      const socket = current.grip.marker.parent;
      if (socket) delete socket.userData.gripCurl;
      current.grip.marker.removeFromParent();
      current.grip = undefined;
    }
    if (worldPoint && current) {
      current.point = worldPoint;
      current.wrist = joint === 'wrist';
      return;
    }
    const contact = worldPoint ? { point: worldPoint, wrist: joint === 'wrist' } : null;
    if (side === 'L') this.holdL = contact;
    else this.holdR = contact;
  }

  /** A subtitle can remain on screen indefinitely after the voice stops. */
  inDialogue = false;
  /** While they speak to somebody: how far round from their body that one is, radians. The head is held to it, whatever the
   * rest of them does (idle, it looks about by up to 40 degrees). Null: it is free. */
  attend: number | null = null;
  private attended = 0;
  private attendYaw = 0;
  private speech: Speaking | null = null;
  /** Null cuts the previous cue immediately. A target makes this actor listen. */
  say(line: SpokenLine | null, target?: HumanAnim): void {
    this.speech = line ? new Speaking(line, target?.rig.bones[B.head]) : null;
  }

  private work: TownWork | null = null;
  private stations?: Map<Task, TownWork>;

  /** Release any mare left at the previous stop. */
  clearJobs(): void {
    this.setJob(null);
    this.stations?.forEach(work => {
      // The station owns its mare, but tool shapes and paint belong to the cache.
      disposeTree(work.station);
      delete work.group.userData.kept;
      retire(work.group);
    });
    this.stations?.clear();
  }

  /** Leave the hammer lying on the bench, still culled with its owner. */
  leaveHammer() {
    const { group, tool, spot } = this.work!;
    tool.position.set(-.18,spot!.surfaceHeight+.035,.41);
    tool.rotation.set(0,.22,Math.PI/2);
    this.setJob(null);
    this.human.root.add(group);
    group.updateWorldMatrix(true,true);
    group.matrixWorldAutoUpdate = false;
    return group;
  }

  /** For a staged worker. Walkers can use setJob on arrival at this mark. */
  workAt(spot: WorkSpot): void {
    const { position, facing } = spot;
    this.human.root.position.copy(position);
    this.human.root.rotation.y = facing;
    this.setJob(spot.job, true, spot);
  }

  setJob(job: Task | null, pin = false, spot: WorkSpot | null = null): void {
    if ((this.work?.job ?? null) === job && (this.work?.spot ?? null) === spot) return;
    if (this.human.update && (job || this.work)) {
      if (!this.holdL) this.human.sockets.handL.userData.gripCurl = job ? .68 : undefined;
      if (!this.holdR) this.human.sockets.handR.userData.gripCurl = job ? .79 : undefined;
    }
    this.work?.group.removeFromParent();
    this.work = null;
    if (!job) return;
    this.stations ??= new Map();
    let station = this.stations.get(job);
    if (!station) {
      station = new TownWork(job, this.human, this.seed);
      if (pin && !spot) station.startRound();
      station.group.userData.kept = true;
      this.stations.set(job, station);
    } else this.human.root.add(station.group);
    station.spot = spot;
    if (pin) station.pin();
    this.work = station;
  }

  constructor(human: Humanoid) {
    this.human = human;
    this.rig = human.rig;
    const { age, bulk, hair = 0 } = human.look;
    const grey = (hair >> 16) > 112 && Math.abs((hair >> 16) - (hair & 255)) < 32;
    this.walk = (age ?? 0) > .65 || grey ? 'old' : (bulk ?? 1) > 1.12 ? 'heavy'
      : (bulk ?? 1) < .93 ? 'brisk' : human.look.hat === 'miner' ? 'tired' : 'regular';
  }

  private deed?: Deed;
  private coverFire?: SiegePose;
  private glance?: number;

  /** Start the take and return the world mark for the caller to teleport to. */
  takeDeed(horse: THREE.Object3D, side: number) {
    this.play('take_deed');
    this.deed = new Deed(this.human, horse, side);
    return this.deed.mark;
  }

  siege(phase?: number, cover: number | 'window' = 1.2, peek = false) {
    if (phase === undefined) { this.coverFire = undefined; return; }
    const fire = this.coverFire ??= new SiegePose();
    fire.phase = phase;
    fire.cover = cover;
    fire.peek = peek;
  }

  siegeRun(seconds?: number) { this.glance = seconds; }

  /** Start a clip. Returns its duration in seconds (at the given speed). */
  play(name: string, opts: { impact?: Impact; folded?: boolean; speed?: number; fadeIn?: number; onEvent?: (name: string) => void; exclusive?: boolean; mirror?: boolean; gain?: number; land?: { at: number; hit: number; draw?: number } } = {}): number {
    const clip = CLIPS[name];
    if (!clip) return 0;
    if (this.deed && opts.exclusive !== false) this.stop('take_deed');
    // He was already waiting in the street. Release the idle before the draw.
    if (name === 'duel_ready') this.stop('lean');
    if (name === 'roll' && ++this.rolls % 3 === 0 && !this.rollHat && RollHat.fits(this.human)) this.rollHat = new RollHat();
    if (ACTING_CLIPS[name] || name.startsWith('death_')) this.rollHat = undefined;
    if (this.acting && (opts.exclusive !== false || ACTING_CLIPS[name])) this.stop(this.acting.name);
    if (ACTING_CLIPS[name]) {
      this.acting = new Acting(name, this.human, this);
      for (const p of this.playing) if (SEAT_CLIPS[p.name]) p.done = true;
    }
    // reactions come from either side, turn about
    let mirror = !!opts.mirror;
    if (opts.mirror === undefined && (name === 'flinch' || name === 'stagger')) mirror = this.hitSide = !this.hitSide;
    if (opts.exclusive !== false) {
      // new full-body / upper-body action replaces older one-shots
      for (const p of this.playing) if (!p.clip.def.loop || p.name === name) p.done = true;
    }
    if (SEAT_CLIPS[name]) for (const p of this.playing) if (SEAT_CLIPS[p.name]) p.done = true;
    this.playing.push({ clip, name, impact: opts.impact, folded: opts.folded, time: 0, speed: opts.speed ?? 1, weight: (opts.fadeIn ?? clip.def.fadeIn) === 0 ? 1 : 0, fadeIn: opts.fadeIn, done: false, fired: 0, onEvent: opts.onEvent, mirror, gain: opts.gain ?? 1, land: opts.land, clock: 0 });
    return clip.def.dur / (opts.speed ?? 1);
  }

  /** Debug: pin a playing clip at normalised time u, fully weighted. */
  scrub(name: string, u: number): void {
    for (const p of this.playing) {
      if (p.name !== name || p.done) continue;
      p.time = u * p.clip.def.dur;
      p.weight = 1;
      p.done = false;
    }
  }

  /** Stop a looping clip (blends out). */
  stop(name: string): void {
    if (name === 'take_deed') {
      this.deed?.end();
      this.deed = undefined;
    }
    if (this.acting?.name === name) {
      this.acting.end();
      this.acting = null;
    }
    for (const p of this.playing) if (p.name === name) p.done = true;
  }

  /** A blow held back (play with a far-off `land`) is let go: it lands `seconds` from now. */
  strike(name: string, seconds: number): void {
    for (const p of this.playing) {
      if (p.name !== name || !p.land || p.done) continue;
      const hit = p.land.hit * p.clip.def.dur;
      // from the pose it is in, on to the contact
      p.land = undefined;
      p.speed = Math.max(0.2, (hit - p.time) / Math.max(1e-3, seconds));
    }
  }

  stopAll(): void {
    if (this.deed) this.stop('take_deed');
    this.coverFire = this.glance = undefined;
    this.rollHat = undefined;
    this.acting?.end();
    this.acting = null;
    for (const p of this.playing) p.done = true;
  }

  isPlaying(name?: string): boolean {
    return this.playing.some((p) => !p.done && (name === undefined ? !p.clip.def.loop : p.name === name));
  }

  /** Kick the gun (third person). */
  fire(strength = 1): void {
    this.recoilVel += 16 * strength;
  }

  /** Solid has placed the drifter on safe ground. Start flat this frame,
   * even if the last pose was a roll. Only the animation owns this clock. */
  getUp(): void {
    this.stopAll();
    this.playing.length = 0;
    this.landingTime = this.touch = -1;
    this.air = this.crouch = this.crouchVel = 0;
    this.grounded = true;
    this.play('rise_back', { speed: clipDuration('rise_back') / .8, fadeIn: 0 });
    this.update(0);
  }

  /** Jolt from a landing (m/s of impact). */
  land(impact: number): void {
    if (impact>6 && this.speed>2.6 && Math.abs(this.moveAngle)<.7 && !this.seated && !this.isPlaying()) {
      this.landingTime=0;
      this.landingWeight=sat((impact-6)/8);
    }
    if (impact > 3 && !this.seated && !this.isPlaying()) this.touch = 0;
    // (the knees take it: the planted legs fold as far as the hips come down)
    this.crouchVel -= Math.min(6.5, impact * 0.6);
    // cloth carries on down, then flies up
    const k = Math.min(7, impact * 0.5);
    for (const s of this.tails) s.kick(-k, 0);
    for (const s of this.springs) s.kick(-k * 0.6, 0);
    this.scarf.kick(-k, 0);
  }

  update(dt: number, visitor?: THREE.Vector3): void {
    const rig = this.rig;
    const rot = rig.rot;
    const off = rig.off;
    this.t += dt;
    const t = this.t + this.seed;
    rig.clear();
    this.stepped = 0;
    const yawNow = this.human.root.rotation.y;
    // The travel as the owner measured it this frame is what the ground did to the body, and that
    // has odd single frames in it (a sprint down a bare street reads 70 degrees off, or stopped,
    // for one frame in fifty). The legs go by the middle of the last three, so one such frame is
    // not a change of direction; a real one is seen a frame late.
    const tvx = Math.sin(this.moveAngle) * this.speed;
    const tvz = Math.cos(this.moveAngle) * this.speed;
    const gx = mid3(tvx, this.tv[0]!, this.tv[1]!);
    const gz = mid3(tvz, this.tv[2]!, this.tv[3]!);
    const speed = Math.hypot(gx, gz);
    const moveAngle = speed > 0.05 ? Math.atan2(gx, gz) : 0;
    let dyaw = 0;
    if (dt > 0) {
      this.tv[1] = this.tv[0]!;
      this.tv[0] = tvx;
      this.tv[3] = this.tv[2]!;
      this.tv[2] = tvz;
      if (this.lastYaw === this.lastYaw) {
        let dy = yawNow - this.lastYaw;
        dy -= Math.round(dy / TAU) * TAU;
        dyaw = dy;
        this.yawRate += (THREE.MathUtils.clamp(dy / dt, -12, 12) - this.yawRate) * (1 - Math.exp(-dt * 12));
      }
      // A one-tick start/stop still delivers its full impulse at high frame rates.
      this.accel = THREE.MathUtils.clamp(this.accel * Math.exp(-dt * 8) + (speed - this.lastSpeed) * 8, -20, 24);
      this.lastSpeed = speed;
    }
    this.lastYaw = yawNow;

    // ---------------------------------------------------- blends
    const k = 1 - Math.exp(-dt * 10);
    const moving = speed > 0.25 ? 1 : 0;
    this.moveBlend += (moving - this.moveBlend) * k;
    this.runBlend += (sat((speed - 2.2) / 2.6) - this.runBlend) * k;
    const sprint = sat((speed - 5.4) / 2.2);
    // (the owner says so a few ticks late, for the sake of kerbs: going up this fast is no kerb)
    const climb = !!this.trainClimb || this.vy > 9.2 || this.reachingRoof;
    const aloft = !this.grounded || (!climb && this.vy > 3 && this.touch < 0);
    this.air += ((aloft ? 1 : 0) - this.air) * (1 - Math.exp(-dt * (!aloft ? 14 : climb ? 9 : 20)));
    if (aloft) this.touch = -1;
    else if (this.touch >= 0 && (this.touch += dt) > .4) this.touch = -1;
    this.aimSm += (this.aim - this.aimSm) * (1 - Math.exp(-dt * 14));
    this.yawSm += (this.lookYaw - this.yawSm) * (1 - Math.exp(-dt * 7));
    this.pitchSm += (this.lookPitch - this.pitchSm) * (1 - Math.exp(-dt * 7));
    // landing spring
    this.crouchVel += (-this.crouch * 90 - this.crouchVel * 13) * dt;
    this.crouch += this.crouchVel * dt;

    const mv = this.moveBlend;
    const run = this.runBlend;

    // ---------------------------------------------------- stride
    // The cadence is the clock; where the feet are is the stride's business (stride.ts): each stays
    // where it lands while the body passes over it, so the step is as long as the ground covered.
    const back = Math.abs(moveAngle) > 2.0;
    const style = WALKS[this.walk];
    const onFoot = this.grounded && !this.seated && !this.playing.length && !this.work;
    if (onFoot && this.speed > .25 && !moving) this.launch = 1;
    if (onFoot && this.speed <= .25 && moving) this.brake = Math.min(1, speed / 2);
    if (this.speed > .25) this.brake = 0;
    if (!onFoot) this.brake = this.launch = 0;
    this.launch = Math.max(0, this.launch - dt * 3.4);
    this.brake = Math.max(0, this.brake - dt * 2.1);
    this.turnLead += (this.yawRate - this.turnLead) * (1 - Math.exp(-dt * 5));
    // Filter the torso, never the distance the ground actually moved. NPCs can walk
    // across their facing and wear differently scaled bodies. A stationary root is
    // also used for treadmill previews and an actor riding a moving platform.
    const { position, scale } = this.human.root;
    const dx = position.x - this.lastX, dz = position.z - this.lastZ;
    const distance = Math.hypot(dx, dz);
    this.lastX = position.x;
    this.lastZ = position.z;
    const measured = dt > 0 && this.speed > 0 && distance > 0 && distance < (this.speed * scale.y + 2) * dt;
    const travel = measured ? distance / (dt * scale.y) : this.speed;
    const heading = measured ? Math.atan2(dx, dz) - yawNow : this.moveAngle;
    const hz = travel < 0.25 ? 0 : cadence(travel, sprint) * (1 + (style.tempo - 1) * (1 - run));
    // A short second step catches the run. Counting the stride that was
    // ticking in mid-air could leave both boots up after the capsule landed.
    if (this.landingTime>=0 && (!this.grounded || travel<.25 || this.landingTime>.5)) this.landingTime=-1;
    const landing=this.landingTime>=0;
    const catchHz=landing && this.landingTime<.195 ? Math.max(hz,2.75+.56*sprint) : hz;
    this.phase = this.landingTime===0 ? .25 : (this.phase + dt * catchHz) % 1;
    // (backing or strafing, the hips turn into the travel and the chest stays square)
    const hipYaw = THREE.MathUtils.clamp(back ? moveAngle - Math.sign(moveAngle) * Math.PI : moveAngle, -0.9, 0.9) * mv;
    const st = this.stride;
    if (dt > 0 && (this.plantW > 0.002 || travel > 0)) {
      // One boot goes back to catch the belt. Once planted it stays put
      // through recoil, then returns by the ordinary settling step.
      const recoil = this.playing.find(p => p.impact && !p.done && p.clock < .31);
      // The foot gets there before the blade. On the move the normal stride owns it.
      const cut = travel < .25 && this.playing.some(p => (p.name === 'slash_1' || p.name === 'slash_3') && !p.done);
      const lead = recoil ? (recoil.impact!.site === 'chest' ? -.33 : -.238) : cut ? Math.max(.28, this.lunge) : this.lunge;
      st.grounded = this.grounded;
      st.update(dt, this.phase, travel, heading, dyaw, hipYaw, run, sprint, lead, style, !!this.shelter && this.human.look.coat === 'dress');
      if (this.landingTime===0) st.land(heading);
      this.stepped = st.stepped;
    } else st.unsettled = false;
    const ph = this.phase * TAU;
    // the trunk and the arms answer the legs: backing, the leg that strikes is the one behind
    const sL = Math.sin(ph) * (back ? -1 : 1);
    const cL = Math.cos(ph);

    // ---------------------------------------------------- idle (weight 1 - mv)
    const idle = 1 - mv;
    const character = Math.sin(this.seed * 2.327);
    const restTime = t * (1 + .116 * character);
    const breath = Math.sin(restTime * 1.7);
    const sway = Math.sin(restTime * .55);
    // a hip-shot stance: the weight settles on one leg, the other knee soft, and every so
    // often it shifts across (ws: +1 on the left leg, -1 on the right, dwelling at each)
    const ws = THREE.MathUtils.clamp(Math.sin(restTime * .48 + 1.2 + .75 * Math.sin(t * .137)) * 2.75, -1, 1);
    const wsS = ws * (1.5 - 0.5 * ws * ws); // eased through the middle
    const onL = Math.max(0, wsS) * idle;
    const onR = Math.max(0, -wsS) * idle;
    const hip = 1 + 0.9 * this.loose;
    rot[B.hips * 3 + 2] = (0.045 * hip * wsS + 0.012 * sway) * idle;
    off[0] = ((.057 + .01 * this.loose + .009 * character) * wsS + .009 * sway) * idle;
    off[1] = (-.052 + .016 * Math.abs(wsS) + .004 * breath) * idle;
    rot[B.hips * 3 + 1] = (.122 * wsS + .063 * character) * idle;
    rot[B.spine * 3 + 2] = -0.03 * hip * wsS * idle;
    // (the breath is a breath: the ribs lift and the small of the back gives, a couple of centimetres at the shoulder)
    rot[B.spine * 3] = -0.016 * breath * idle;
    rot[B.chest * 3] = (0.02 + 0.04 * breath) * idle;
    rot[B.chest * 3 + 2] = -0.025 * hip * hip * wsS * idle;
    rot[B.thighL * 3] = -0.1 * onR;
    rot[B.thighL * 3 + 2] = 0.02 * onL + 0.1 * onR;
    rot[B.shinL * 3] = 0.2 * onR;
    rot[B.footL * 3] = -0.08 * onR;
    rot[B.footL * 3 + 1] = 0.18 * onL + 0.25 * onR;
    rot[B.thighR * 3] = -0.1 * onL;
    rot[B.thighR * 3 + 2] = -0.02 * onR - 0.1 * onL;
    rot[B.shinR * 3] = 0.2 * onL;
    rot[B.footR * 3] = -0.08 * onL;
    rot[B.footR * 3 + 1] = -0.18 * onR - 0.25 * onL;
    // the shoulders ride the breath; the head stays level and wanders
    off[B.armL * 3 + 1] = 0.011 * breath * idle;
    off[B.armR * 3 + 1] = 0.011 * breath * idle;
    // ...and every so often something off to one side gets a proper look, quick there and slow back
    const g1 = Math.sin(t * 0.39 + 2);
    const glance = g1 > 0.72 ? (g1 - 0.72) / 0.28 : 0;
    const gl = glance * glance * (3 - 2 * glance) * (Math.sin(t * 0.13 + 0.5) > 0 ? 1 : -1);
    rot[B.neck * 3 + 1] = 0.2 * gl * idle;
    rot[B.head * 3 + 1] = (0.12 * Math.sin(t * 0.31) + 0.34 * gl) * idle;
    rot[B.head * 3] = (0.03 * Math.sin(t * 0.43 + 1) - 0.024 * breath) * idle;
    rot[B.chest * 3 + 1] = (.12 * gl - .195 * wsS) * idle;
    rot[B.head * 3 + 2] = (.06 * character + .073 * wsS) * idle;
    // Check the glove, let a thumb rest at the belt, scan the street.
    // The look precedes the hand. A held prop, dialogue or aim owns that arm.
    if (idle > .01 && !this.still && this.grounded && !this.seated && this.aimSm < .05 && !this.playing.length && !this.work && !this.speech && !this.rollHat) {
      const beat = restTime % 16;
      const check = hold(beat, .98, 3.5);
      const belt = hold(beat, 4.6, 9.4);
      const scan = hold(beat, 10.9, 13.8);
      const right = this.carry === 'none' && !this.human.parts.hammer && character >= -.3;
      const side = right ? -1 : 1;
      const arm = 3 * (right ? B.armR : B.armL);
      const free = this.carry === 'none' || this.carry === 'blade' ? idle : 0;
      rot[arm] += (.42 * belt - .33 * check) * free;
      rot[arm + 1] -= side * (.73 * belt + .47 * check) * free;
      rot[arm + 2] += side * (.42 * belt + .16 * check) * free;
      rot[arm + 3] -= (.97 * belt + 1.64 * check) * free;
      rot[arm + 4] += side * check * (.65 + .38 * Math.sin(beat * 5)) * free;
      rot[arm + 6] += (.27 * belt - .31 * check) * free;
      rot[arm + 8] += side * (.24 * check) * free;
      rot[B.chest * 3] += (.13 * check) * free;
      const glanceDown = hold(beat, .73, 3.42) * free;
      rot[B.head * 3] += .34 * glanceDown - .105 * scan * free;
      rot[B.head * 3 + 1] += side * (.31 * glanceDown + .43 * scan * free);
      rot[B.chest * 3 + 1] += side * (.16 * scan + .08 * belt) * free;
    }

    // ---------------------------------------------------- locomotion
    if (mv > 0.001) {
      const A = lerp(0.42, 0.82, run) + sprint * 0.16; // thigh swing
      const K = lerp(0.95, 1.4, run) + sprint * 0.25; // knee lift
      const lean = lerp(.02, .216, run) + sprint * .024;
      const swingL = Math.pow(0.5 + 0.5 * cL, 1.6);
      const swingR = Math.pow(0.5 - 0.5 * cL, 1.6);
      const bias = lerp(0.05, 0.22, run);
      rot[B.thighL * 3] += (-A * sL - bias) * mv;
      rot[B.thighR * 3] += (A * sL - bias) * mv;
      rot[B.shinL * 3] += (K * swingL + lerp(0.1, 0.26, run)) * mv;
      rot[B.shinR * 3] += (K * swingR + lerp(0.1, 0.26, run)) * mv;
      rot[B.footL * 3] += (-0.34 * sL - 0.25 * swingL + 0.1) * mv;
      rot[B.footR * 3] += (0.34 * sL - 0.25 * swingR + 0.1) * mv;
      // hips: bob, twist, sway. A walker's hips fall as the feet spread (the planted legs do that
      // themselves, by their reach); a runner sinks onto each foot and rises through the flight.
      const midStance = this.phase - 0.25 - st.duty * 0.5;
      const compression = Math.cos(2 * TAU * (this.phase - .25 - lerp(.055, st.duty * .5, run)));
      off[1] -= lerp(.043 + .021 * compression, .047 + .04 * compression, run) * mv;
      off[2] += .118 * run * mv * Math.cos(moveAngle);
      const load = Math.cos(TAU * midStance) * mv;
      const walk = (1 - run) * mv;
      off[0] += load * lerp(style.weight, .018, run);
      rot[B.hips * 3 + 1] -= (.155 + .065 * run) * sL * mv;
      rot[B.hips * 3 + 2] += .122 * load * (1 - run * .28);
      rot[B.spine * 3 + 2] -= .161 * load;
      rot[B.spine * 3] += style.slouch * walk;
      rot[B.head * 3] += (this.walk === 'tired' ? .12 : -.45 * style.slouch) * walk;
      rot[B.hips * 3] += lean * 1.12 * mv;
      rot[B.spine * 3] += lean * .15 * mv;
      rot[B.chest * 3] -= lean * .27 * mv;
      rot[B.chest * 3 + 1] += (.36 + .13 * run) * (sL - .12 * cL) * mv;
      rot[B.head * 3] -= lean * mv;
      rot[B.head * 3 + 1] += -0.14 * A * sL * mv;
      if (onFoot && this.carry === 'none' && !this.shelter && walk > .001) {
        // At the pass, the shoulder over the bearing foot drops against
        // the belt. Keep the eyes level and let the loose hand clear the hip.
        const shift = load * (1 - run);
        const slope = (.071 - .24 * style.slouch) * shift;
        off[0] += .011 * shift;
        rot[B.chest * 3 + 2] -= slope;
        rot[B.head * 3 + 2] += slope + .034 * shift;
        const turn = .036 * walk * sL;
        rot[B.hips * 3 + 1] -= turn;
        rot[B.chest * 3 + 1] += turn * 2;
        rot[B.head * 3 + 1] -= turn;
        rot[B.armL * 3 + 2] += .075 * walk + slope;
        rot[B.armR * 3 + 2] += -.075 * walk + slope;
      }
      // arms counter the legs
      // The upper arm drives behind the seam. A tucked elbow brings the
      // fist up to the ribs without sweeping the forearm across the chest.
      const pump = sat((speed - 1.9) / 1.26) * mv;
      const Aa = lerp(.42 * style.swing, .66, pump);
      const elbow = lerp(this.walk === 'brisk' ? .63 : .36, 1.6, pump);
      const trail = .05 + .56 * pump;
      rot[B.armL * 3] += (Aa * sL + trail) * mv;
      rot[B.armR * 3] += (-Aa * (sL - .16 * cL) + trail) * mv;
      rot[B.armL * 3 + 1] += pump * .12;
      rot[B.armR * 3 + 1] -= pump * .12;
      rot[B.handL * 3] -= pump * .19;
      rot[B.handR * 3] -= pump * .19;
      this.human.root.userData.runningGrip = pump;
      rot[B.foreR * 3] -= (this.walk === 'old' ? .34 : .08) * walk;
      rot[B.armL * 3 + 2] += 0.1 * mv;
      rot[B.armR * 3 + 2] += -0.1 * mv;
      rot[B.foreL * 3] -= (elbow - .82 * sL * pump) * mv;
      rot[B.foreR * 3] -= (elbow + .82 * sL * pump) * mv;
      // strafing: turn the hips into the direction of travel, keep the chest square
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

    // bank into turns (the owner's lean, plus what the turn rate asks for at this speed),
    // and lean into a start, back against a stop
    const bank = this.bank + THREE.MathUtils.clamp(-this.yawRate * Math.min(speed, 8) * .021, -.33, .33) * mv;
    const lead = THREE.MathUtils.clamp(this.yawRate * .12, -.42, .42) * mv;
    const follow = THREE.MathUtils.clamp(this.turnLead * .07, -.22, .22) * mv;
    rot[B.hips * 3 + 1] -= follow;
    rot[B.chest * 3 + 1] += follow + .42 * lead;
    rot[B.head * 3 + 1] += .58 * lead;
    rot[B.hips * 3 + 2] += bank * 0.5;
    rot[B.chest * 3 + 2] += bank * 0.5;
    rot[B.head * 3 + 2] += -bank * 0.4;
    const surge = THREE.MathUtils.clamp(this.accel * 0.011, -0.16, 0.2) * (this.grounded ? 1 : 0);
    off[1] -= Math.abs(surge) * .31;
    off[2] += surge * .24;
    rot[B.hips * 3] += surge * .36;
    rot[B.spine * 3] += surge * 0.6;
    rot[B.chest * 3] += surge * 0.4;
    rot[B.head * 3] -= surge * 1.36;
    const push = this.launch * (1 - this.launch) * 4;
    const stop = Math.min(1, this.brake * 1.8);
    off[1] -= .081 * this.launch + .15 * stop;
    off[2] += .095 * push - .108 * stop;
    rot[B.hips * 3] += .18 * push - .2 * stop;
    rot[B.chest * 3] += .09 * push - .065 * stop;
    rot[B.head * 3] += .265 * stop - .27 * push;

    // ---------------------------------------------------- airborne
    // A normal jump starts at 8.9 m/s. Only the assisted launch to a
    // higher roof still climbs this fast when the boots have cleared it.
    if (this.grounded) this.reachingRoof = false;
    else if (this.vy > 9.2) this.reachingRoof = true;
    if (this.air > 0.001) {
      const a = this.air;
      const set = (bone: number, c: number, v: number) => {
        rot[bone * 3 + c] = lerp(rot[bone * 3 + c]!, v, a);
      };
      if (this.reachingRoof || this.trainClimb) {
        const rise = sat(this.vy / 7);
        const fall = sat(-this.vy / 12);
        // Scissor over a gap, then open the leading knee to meet the deck.
        // On the high arc reach with the free hand first, haul down through
        // the elbow as the knee comes over and keep the blade outside.
        const pull = this.reachingRoof ? easeInOut(sat((this.vy + 2) / 7)) : 0;
        const drive = Math.max(run, pull) * (1 - easeInOut(sat(fall * 1.9)));
        const reach = fall * run;
        set(B.thighL, 0, -.55 + .2*fall - .44*rise - .87*drive - .16*pull - .22*reach);
        set(B.shinL, 0, .95 - .4*fall + .42*rise + .22*drive);
        set(B.thighR, 0, .2 - .3*fall + .14*drive);
        set(B.shinR, 0, .75 - .3*fall + .42*drive + .49*reach);
        set(B.footL, 0, .35 - .52*reach);
        set(B.footR, 0, .45 + .22*drive);
        // Once the ladder is below the palm, drive the elbow back past the hip.
        const pushed = this.trainClimb?.pulled;
        set(B.armL, 0, pushed ? .58 * pull : lerp(-.4 - .5*fall + .93*drive, -2.86, pull));
        set(B.armL, 2, .55 + .6*fall - .28*pull);
        set(B.armR, 0, -.2 - .6*fall + .88*reach - .93*drive + 1.19*pull);
        set(B.armR, 2, -.6 - .55*fall - .18*drive);
        set(B.foreL, 0, -.7 + .42*pull);
        set(B.foreR, 0, -.8 - .24*drive);
        set(B.chest, 0, -.08 + .24*fall + .15*drive);
        set(B.hips, 0, .05 + .07*fall + .17*drive);
        rot[B.spine*3] += a * drive * .12;
        rot[B.chest*3+1] += a * (.26*drive - .54*pull);
        rot[B.head*3] -= a * (.25*drive + .28*pull);
        off[1] = lerp(off[1]!, 0, a);
      } else {
        // By the speed up or down, never by the clock, so a hop, a jump and a long drop each get what
        // they have time for: the leg that pushes is long behind the body, both knees come up over the
        // top, and the legs are let down again to find the ground.
        const push = easeInOut(sat((this.vy - 2) / 4));
        const reach = easeInOut(sat((-this.vy - 1) / 5.5));
        const over = 1 - push - reach;
        const three = (p: number, o: number, r: number) => p * push + o * over + r * reach;
        const both = (standing: number, running: number) => lerp(standing, running, run);
        // at a run one knee drives and the other leg trails: a stride drawn out over the gap
        set(B.thighL, 0, both(three(.12, -1.32, -.46), three(-1.22, -1.55, -.62)));
        set(B.shinL, 0, both(three(.14, 1.72, .5), three(1.35, 1.42, .42)));
        set(B.footL, 0, both(three(.72, .3, -.04), three(.3, .22, .16)));
        set(B.thighR, 0, both(three(.2, -1.02, -.3), three(.52, .12, .2)));
        set(B.shinR, 0, both(three(.1, 1.58, .42), three(.1, 1.5, .85)));
        set(B.footR, 0, both(three(.8, .42, -.12), three(.8, .55, .42)));
        // thrown up by the push, gathered at the top, spread wide and low to land
        set(B.armL, 0, both(three(-1.35, -.8, -.35), three(.62, .38, -.5)));
        set(B.armL, 2, three(.4, .62, 1.08));
        set(B.armR, 0, both(three(-.75, -.45, -.3), three(-1.1, -.85, -.1)));
        set(B.armR, 2, three(-.42, -.62, -1.05));
        set(B.foreL, 0, three(-.5, -1.05, -.6));
        set(B.foreR, 0, three(-.7, -1.1, -.65));
        // the back opens with the push, folds over the knees and looks for the ground
        set(B.hips, 0, both(three(-.02, .16, .12), three(.2, .24, .12)));
        set(B.chest, 0, both(three(-.1, .22, .14), three(.04, .2, .14)));
        rot[B.spine * 3] += a * three(0, .16, .06);
        rot[B.chest * 3 + 1] += a * run * three(.26, .2, 0);
        rot[B.head * 3] -= a * three(.02, .4, .12);
        off[1] = lerp(off[1]!, 0, a);
      }
    }

    // ---------------------------------------------------- carried weapon (lowest-priority arm pose)
    const carryW = 1 - this.air * 0.5;
    if (this.carry === 'blade') {
      const w = 0.85 * carryW * (1 - 0.8 * idle * this.loose);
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

    this.fight?.stance(rig, dt, t, ph, mv, !!this.playing.length);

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
        // one hand, arm straight out (a pair: both, and square on)
        const sq = this.off ? 0.15 : 1;
        set(B.chest, 1, 0.3 * sq);
        set(B.spine, 1, 0.12 * sq);
        set(B.chest, 0, -p * 0.35);
        set(B.armR, 0, -1.52 - p * 0.6);
        set(B.armR, 2, 0.18);
        set(B.foreR, 0, -0.08);
        set(B.head, 1, -0.3 * sq);
        set(B.armL, 0, 0.1);
        set(B.armL, 2, 0.3);
        set(B.foreL, 0, -0.5);
      }
    }

    this.gang?.pose(this, dt, mv);
    if (this.loading.weight) this.loading.pose(this.human);

    // ---------------------------------------------------- clips
    this.flipAngle = 0;
    for (let i = this.playing.length - 1; i >= 0; i--) {
      const p = this.playing[i]!;
      const def = p.clip.def;
      if (p.done && (ACTING_CLIPS[p.name] || (this.acting && SEAT_CLIPS[p.name]))) {
        this.playing.splice(i, 1);
        continue;
      }
      p.clock += dt;
      if (p.land) p.time = swingTime(p.clock, p.land.at, p.land.hit * def.dur, p.land.draw);
      else p.time += dt * p.speed;
      let u = p.time / def.dur;
      if (def.loop) u = u % 1;
      else if (u >= 1 || (p.name === 'rise_back' && u >= 1 - 1e-12)) { // 0.8 s rounds just short at 30 and 60 Hz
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
      const rollingUp = p.name === 'rise_back' && this.playing.some(prev => prev.name === 'death_side' || prev.name === 'death_crumple');
      const fin = p.fadeIn ?? (rollingUp ? .28 : def.fadeIn ?? .08);
      if (p.name === 'sit' && this.seat && !p.done) p.bench = this.seat;
      const fout = p.bench && this.grounded && !this.isPlaying() ? .4 : def.fadeOut ?? .15;
      // Keep the actual fallen pose underneath the get-up until it has
      // taken the full weight. Fading both to idle made the torso pop up.
      if (p.done && def.hold && this.playing.some(next => !next.done && next.name.startsWith('rise_') && next.weight < 1)) continue;
      if (p.done) p.weight -= dt / Math.max(fout, 0.001);
      else p.weight += dt / Math.max(fin, 0.001);
      if (p.weight <= 0 && p.done) {
        this.playing.splice(i, 1);
        continue;
      }
      p.weight = sat(p.weight);
    }
    // how far the clips pose the legs themselves, and how far they only move the hips over them
    let legW = 0;
    let hipW = 0;
    let spin = 0;
    let kneel = 0;
    let chair = '', sitting = 0, leaving: Seat | undefined;
    let shot = 0, take = -1;
    let rise = -1, riseWeight = 0, riseMirror = false;
    for (const p of this.playing) {
      const def = p.clip.def;
      let u = p.time / def.dur;
      u = def.loop ? u % 1 : Math.min(u, 1);
      const w = p.weight * p.weight * (3 - 2 * p.weight) * p.gain;
      if (p.name === 'death_crumple') kneel = w * easeInOut(sat((u - .1) / .15)) * easeInOut(sat((.72 - u) / .19));
      if (p.name === 'dazed') kneel = w;
      if (p.name === 'foreman_shot') shot = w * easeInOut(sat((p.time-.52)/.68)) * easeInOut(sat((1.7-p.time)/.24));
      if (p.name === 'take_deed' && !p.done) take = p.time;
      if (p.name === 'rise_back') {
        rise = u;
        riseWeight = w;
        riseMirror = p.mirror;
        kneel = w * easeInOut(sat((u - .35) / .19)) * easeInOut(sat((.76 - u) / .21));
      }
      const upperOnly = !!def.upper && mv > 0.3;
      // (a standing lunge's legs give way to the stride as the body gets going, by degrees)
      const legK = def.stride ? 1 - sat((mv - 0.15) / 0.5) : 1;
      if (def.hold && w === 1 && (GROUNDED.has(p.name) || ACTING_CLIPS[p.name])) {
        // Do not let the underlying idle shift the shoulders and neck of a body at rest.
        rot.fill(0, 0, B.coatB * 3);
        off.fill(0, 0, B.coatB * 3);
      }
      sample(p.clip, u, rot, off, w, upperOnly, p.mirror, legK);
      if (p.impact) protect(rig, p.impact, u, w);
      if (p.folded) fold(rig, p.mirror, u*w);
      if (this.acting?.name === p.name) this.acting.update(def.loop ? u * def.dur : p.time);
      const coach = this.acting?.name === p.name ? this.acting.chair : undefined;
      if (coach || SEAT_CLIPS[p.name]) {
        chair = coach ?? p.name;
        leaving = p.done ? p.bench : undefined;
        sitting = w;
      }
      if (!upperOnly) {
        if (p.clip.legs) legW = Math.max(legW, w * legK);
        if (p.clip.hips && (!p.clip.legs || legK < 1)) hipW = Math.max(hipW, w * (p.clip.legs ? 1 - legK : 1));
      }
      // the turn is over while there is still clip left to plant the feet and rise in
      if (def.flip) this.flipAngle += def.flip * TAU * easeInOut(sat((u - 0.03) / 0.77)) * (p.done ? 0 : 1);
      // (a whole turn is no turn, so the clip can fade out of it)
      if (def.spin) spin += def.spin * TAU * easeInOut(sat((u - 0.06) / 0.8));
    }
    rot[B.hips * 3 + 1] += spin;
    if (this.fight) {
      this.fight.pose(rig, dt, !!this.human.update);
      legW *= 1 - this.fight.planting;
    }

    const siege = this.coverFire && !this.isPlaying() ? this.coverFire : undefined;
    siege?.pose(this.human);
    if (this.glance !== undefined && this.glance < 1.7) glanceBack(this.human, this.glance);
    this.work?.pose(dt, mv, visitor);
    if (this.work?.seat) {
      chair = this.work.job === 'paper' ? 'sit' : 'sit_cards';
      sitting = 1;
    } else if (this.seat && !chair) {
      chair = 'sit';
      sitting = 1;
      sample(CLIPS.sit, (t / CLIPS.sit.def.dur) % 1, rot, off, 1, false);
    }
    if (sitting) {
      sitOn(this.human, chair, this.work?.seat ?? this.seat ?? leaving ?? null, sitting);
      if (leaving && this.grounded && !this.isPlaying()) {
        // Keep the old mark while the shoulders come over the feet.
        // The stride already captured both seated ankles on the last tick.
        const lean = 4 * sitting * (1 - sitting);
        off[1] -= .074 * lean;
        rot[B.spine*3] += .61 * lean;
        rot[B.chest*3] += .2 * lean;
        rot[B.head*3] -= .36 * lean;
        rot[B.armL*3] += .48 * lean;
        rot[B.armR*3] += .29 * lean;
      } else legW = Math.max(legW, sitting);
    }

    // how far the trunk is tipped, for cloth that hangs plumb whatever the body does
    const hipLean = THREE.MathUtils.clamp(rot[B.hips * 3]!, -0.6, 0.8);
    const chestLean = THREE.MathUtils.clamp(hipLean + rot[B.spine * 3]! + rot[B.chest * 3]!, -0.8, 1.2);
    rot[B.hips * 3] += this.flipAngle;
    if (this.seated > 0.001) seatLegs(rot, off, this.seated, this.post, this.forward);

    // ---------------------------------------------------- head look
    // (a talk opens on a cut: the head is there at once, and goes back to its own ways by and by)
    this.attended = this.attend === null ? this.attended * Math.exp(-dt * 5) : 1;
    if (this.attend !== null) this.attendYaw = THREE.MathUtils.clamp(this.attend, -1.1, 1.1);
    const own = 1 - this.attended;
    rot[B.neck * 3 + 1] += this.yawSm * 0.4 * own;
    rot[B.head * 3 + 1] += this.yawSm * 0.45 * own;
    rot[B.neck * 3] += -this.pitchSm * 0.3 * own;
    rot[B.head * 3] += -this.pitchSm * 0.4 * own;
    if (this.attended > 0.001) {
      const sum = (axis: number) => rot[B.hips * 3 + axis]! + rot[B.spine * 3 + axis]! + rot[B.chest * 3 + axis]! + rot[B.neck * 3 + axis]! + rot[B.head * 3 + axis]!;
      // (nods and small shakes stay as they are: only what goes past them is taken back, all of it)
      const past = (v: number, free: number) => Math.sign(v) * Math.max(0, Math.abs(v) - free);
      const round = past(this.attendYaw - sum(1), 0.1) * this.attended;
      const up = THREE.MathUtils.clamp(past(-sum(0), 0.16), -1, 1) * this.attended;
      rot[B.neck * 3 + 1] += round * 0.45;
      rot[B.head * 3 + 1] += round * 0.55;
      rot[B.neck * 3] += up * 0.4;
      rot[B.head * 3] += up * 0.6;
    }

    if (this.speech) {
      const free = !this.work && !this.weapon && this.carry === 'none' && !this.seated && !this.aim &&
        !this.isPlaying() && !this.isPlaying('duel_ready') && !(this.holdL && this.holdR);
      if (!this.speech.advance(this.human, dt, free, !!this.holdL, !!this.holdR)) this.speech = null;
    }

    if (this.rollHat) {
      const calm = this.grounded && this.speed<.3 && !this.seated && !this.aim && !this.loading.weight &&
        !this.holdL && !this.weapon?.twoHanded && !this.isPlaying() && !this.pat && !this.acting;
      if (!this.rollHat.pose(this.human,dt,calm)) this.rollHat = undefined;
    }
    this.shelter?.pose(this.human,this.seed,!this.work,!!sitting);
    this.shutters?.pose(this.human);
    if (this.pat) {
      const down = this.pat.pose(this.human,dt, !this.grounded || this.speed>.35 || !!this.seated ||
        !!this.aim || this.isPlaying() || !!this.holdR || !!this.acting);
      if (!down) this.pat = undefined;
      else legW = kneel = Math.max(legW,down);
    }

    // ---------------------------------------------------- landing crouch
    if (Math.abs(this.crouch) > 0.001) {
      const c = Math.max(0, -this.crouch);
      off[1] += -c * 0.85;
      rot[B.thighL * 3] += -c * 1.3;
      rot[B.thighR * 3] += -c * 1.3;
      rot[B.shinL * 3] += c * 2.4;
      rot[B.shinR * 3] += c * 2.4;
      rot[B.footL * 3] += -c * 1.0;
      rot[B.footR * 3] += -c * 1.0;
      rot[B.spine * 3] += c * 0.45;
      rot[B.chest * 3] += c * 0.7;
      // arms out and down to take the weight, eyes still on the horizon
      rot[B.armL * 3] += c * 0.5;
      rot[B.armR * 3] += c * 0.5;
      rot[B.armL * 3 + 2] += c * 1.3;
      rot[B.armR * 3 + 2] += -c * 1.3;
      rot[B.foreL * 3] += -c * 1.6;
      rot[B.foreR * 3] += -c * 1.6;
      rot[B.head * 3] += -c * 0.8;
    }

    if (landing) {
      // The belt sinks over the first heel, then the back and the free
      // arm follow a beat later. The eyes stay on the street ahead.
      const t=this.landingTime;
      const low=this.landingWeight*easeInOut(sat((t+.02)/.125))*easeInOut(sat((.32-t)/.215));
      const fold=this.landingWeight*easeInOut(sat((t+.01)/.15))*easeInOut(sat((.39-t)/.25));
      off[0]+=.075*low;
      off[1]-=.208*low;
      off[2]+=.062*low;
      rot[B.hips*3]+=.23*low;
      rot[B.spine*3]+=.34*fold;
      rot[B.chest*3]+=.16*fold;
      rot[B.chest*3+2]-=.21*fold;
      rot[B.head*3]-=.48*fold;
      if (!this.aim && !this.weapon) {
        rot[B.armL*3]+=.72*fold;
        rot[B.armR*3]-=.76*fold;
        rot[B.armR*3+2]-=.5*fold;
        rot[B.foreR*3]+=.97*fold;
      }
      this.landingTime+=dt;
    }
    // keep the feet from sinking: hips never lower than a deep crouch
    off[1] = Math.max(off[1]!, -0.9);

    // ---------------------------------------------------- planted legs
    // On the ground the legs are not the pose's: they go from the hips, wherever all of the above has
    // put them, to the feet where the stride has them on the ground. A clip that poses the legs
    // itself (a roll, a fall, a lunge) keeps them; one that only moves the hips gets the knees for free.
    // (hips that a clip throws forward take the left foot with them, a step into the blow: next frame's mark)
    this.lunge = this.acting ? 0 : 2.2 * Math.max(0, off[2]! - 0.02) * hipW;
    this.plantLegs(dt, (1 - legW) * (landing || this.touch >= 0 ? 1 : 1 - this.air) * (this.seated > 0.001 ? 0 : 1));

    // ---------------------------------------------------- cloth
    const human = this.human;
    const parts = human.parts;
    const root = human.root;
    const yaw = root.rotation.y;
    // All five cloth anchors are direct children of the same pelvis. Update
    // its chain once instead of walking to the scene root for each spring.
    if (parts.skirt || parts.tails) rig.root.updateWorldMatrix(true, false);
    if (parts.skirt) {
      const bones = COAT;
      for (let i = 0; i < 3; i++) {
        const s = this.springs[i]!;
        this.wp.copy(rig.bones[bones[i]].position).applyMatrix4(rig.root.matrixWorld);
        s.update(dt, this.wp, yaw, 0);
        const flap = mv * (0.1 + 0.08 * Math.sin(ph * 2 + i * 2.1)) * (0.4 + run);
        // the back panel streams behind; the fronts open outward
        rot[bones[i]! * 3] = (i === 0 ? 1 : 0.55) * (s.ax + flap) + (i === 0 ? 0.04 : -0.02);
        rot[bones[i]! * 3 + 2] = THREE.MathUtils.clamp(s.az * 0.6, -0.25, 0.25) + (i === 1 ? 0.35 : i === 2 ? -0.35 : 0) * (Math.min(Math.abs(s.ax), 0.7) * 0.5 + flap * 0.4);
        // legs push the coat fronts
        if (i === 1) rot[bones[i]! * 3] += Math.min(0, rot[B.thighL * 3]!) * 0.55;
        if (i === 2) rot[bones[i]! * 3] += Math.min(0, rot[B.thighR * 3]!) * 0.55;
      }
    }
    // how hard the body is going over (a roll), 0..1, and the moment it stops
    const flipping = this.flipAngle > 0.05 && this.flipAngle < TAU - 0.05 ? 1 : 0;
    const wasTumbling = this.tumble;
    this.tumble += (flipping - this.tumble) * (1 - Math.exp(-dt * (flipping ? 22 : 9)));
    const tumble = this.tumble;
    if (!flipping && wasTumbling > 0.6 && this.tumbleKick) {
      this.tumbleKick = false;
      for (const s of this.tails) s.kick(5, 0);
      this.scarf.kick(4.5, 0);
    }
    if (flipping) this.tumbleKick = true;
    if (parts.tails) {
      // a breath of wind when standing, so the coat is never dead still
      const gust = 0.5 * Math.sin(t * 0.7) + 0.5 * Math.sin(t * 1.93 + 1.3);
      const swing = THREE.MathUtils.clamp(this.yawRate, -9, 9);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const b1 = i === 0 ? B.tailL : B.tailR;
        const b2 = b1 + 1;
        const thigh = rot[(i === 0 ? B.thighL : B.thighR) * 3]!;
        const s = this.tails[i]!;
        this.wp.copy(rig.bones[b1].position).applyMatrix4(rig.root.matrixWorld);
        s.update(dt, this.wp, yaw, 0);
        const flap = mv * (0.35 + run) * (0.09 * Math.sin(ph * 2 + side * 1.1) + 0.05 * Math.sin(t * 11.3 + i * 2.4));
        // streams behind with speed, is carried back by its own leg, and hangs plumb when the body leans
        let ax = s.ax + flap + Math.max(0, thigh) * 0.55 + 0.03 + gust * 0.03 * (1 - mv) - hipLean * 0.8;
        // (V3's duster is waxed canvas and long: a gale on a train's roof lifts it, but not off the seat)
        // A train's speed alone saturates the spring. Keep the split
        // below the belt and let the driving knee lift its own panel.
        const wind = this.loose * mv * run * sat((s.ax - .62) * 3);
        ax = THREE.MathUtils.clamp(ax, -.22, lerp(1.4, .8, this.loose) - wind * (.27 - .12 * sL * side));
        // in the saddle the tails go back over the cantle and lie on the horse's rump, lifting as she runs
        const sat1 = this.seated;
        // (a long duster lies there and only stirs: lifted as V2's short tails were, it stood up behind the rider and hid their back)
        const stir = 1 - 0.85 * this.loose;
        if (sat1 > 0.001) ax = lerp(ax, 1.42 + (THREE.MathUtils.clamp(s.ax * 0.35, -0.05, 0.5) + this.post * 1.5 + this.forward * 0.25) * stir + gust * 0.02, sat1);
        // Going over in a roll the coat is not a board on the hips: each tail folds in two round its own
        // leg, the upper half over the seat and the lower half on along the back of the thigh, and is
        // let go as the body comes up (the spring throws it out behind).
        // (Carried part of the way in one piece and spread wide, the tails stood off the tuck as two flat
        // ears, dark lining out; carried all the way with the thigh they left the seat bare.)
        const tuck = THREE.MathUtils.clamp(thigh * 0.56, -1.2, 0.3);
        if (tumble > 0.001) ax = lerp(ax, tuck + 0.04 * Math.sin(t * 23 + i * 2), tumble);
        // the split opens as the tails lift, and they swing wide of a turn
        // (a little: tails that stream out behind a runner lie together in his wake, they do not spread like wings)
        const open = 0.03 + Math.min(Math.abs(s.ax), 0.6) * 0.09 * (1 - sat1) + Math.max(0, flap) * 0.18 + Math.abs(swing) * 0.03 + sat1 * 0.16 + Math.max(0, -thigh) * 0.05 * (1 - sat1) * (1 - tumble) + tumble * 0.05;
        // (the sway of a stride moves the hips under them more than it throws them out sideways)
        const az = THREE.MathUtils.clamp(s.az * 0.55, -0.2, 0.2) - swing * 0.035 + side * open;
        // As the knees touch down, break the hem back over the heels.
        if (kneel) ax = Math.max(ax, .65 * kneel);
        rot[b1 * 3] = ax;
        rot[b1 * 3 + 2] = az;
        // the lower half trails the upper: a soft whip
        const lag = (this.tailLag[i] = this.tailLag[i]! + (ax - this.tailLag[i]!) * (1 - Math.exp(-dt * 7)));
        rot[b2 * 3] = THREE.MathUtils.clamp((lag - ax) * 0.9 * (1 - tumble) + s.ax * 0.22 + mv * (0.3 + run) * 0.08 * Math.sin(ph * 2 + side * 1.1 - 1.3), -0.7, 0.9);
        if (wind) rot[b2 * 3] -= .23 * wind * (1 - sat1) * (1 - tumble);
        if (kneel) rot[b2 * 3] = Math.max(rot[b2 * 3]!, (rise >= 0 ? .52 : this.pat ? .59 : .89) * kneel);
        // (in the tuck the lower half goes on round with the thigh)
        if (tumble > 0.001) rot[b2 * 3] = lerp(rot[b2 * 3]!, THREE.MathUtils.clamp((thigh - tuck) * 0.95, -1.1, 0.2), tumble);
        // (seated: the lower half breaks over the bedroll and follows the slope of her croup)
        if (sat1 > 0.001) rot[b2 * 3] = lerp(rot[b2 * 3]!, -0.85 + (THREE.MathUtils.clamp(s.ax * 0.5, -0.1, 0.6) + this.forward * 0.3) * stir + 0.03 * Math.sin(t * 9 + i * 2) * Math.min(1, Math.abs(s.ax) * 3), sat1);
        rot[b2 * 3 + 2] = side * open * 0.5 - swing * 0.02 + side * sat1 * 0.3;
      }
    }
    if (parts.scarf) {
      const s = this.scarf;
      this.rig.bones[B.scarf]!.getWorldPosition(this.wp);
      s.update(dt, this.wp, yaw, 0);
      const fl = mv * (0.4 + run) * (0.16 * Math.sin(t * 13.7) + 0.1 * Math.sin(t * 8.3 + 1)) + 0.03 * Math.sin(t * 1.3);
      // a cape is heavy: it lifts and sways a third as far as a neckerchief's ends
      const wt = parts.cape ? 0.36 : 1;
      rot[B.scarf * 3] = THREE.MathUtils.clamp((s.ax * 1.5 + fl) * wt - chestLean * 0.8, -0.25, parts.cape ? 0.75 : 1.6);
      rot[B.scarf * 3 + 2] = (s.az * 1.3 + fl * 0.6 - this.yawRate * 0.03) * wt;
    }
    if (parts.guns) {
      // iron in the hand is not also in the leather
      const out = this.gunsOut === 'auto' ? (this.weapon?.cls === 'revolvers' ? 1 : 0) : this.gunsOut;
      this.rig.bones[B.gunR]!.scale.setScalar(out >= 1 ? 0.001 : 1);
      this.rig.bones[B.gunL]!.scale.setScalar(out >= 2 ? 0.001 : 1);
    }

    if (!sitting && human.look.coat === 'dress') {
      if (this.shelter) this.shelter.hem(human);
      else if (onFoot && mv > .001) {
        // A closed skirt has one front. Both pleats ride over whichever
        // knee is coming through, with the waistband still on the belt.
        const knee = Math.max(0,-Math.sin(rot[B.thighL*3]),-Math.sin(rot[B.thighR*3]));
        const push = mv * Math.min(1,knee*1.4);
        for (const j of [B.coatL,B.coatR]) {
          rot[3*j] *= 1-.86*mv;
          off[3*j] += (j===B.coatL ? .052 : -.052)*push;
          off[3*j+2] += .025*mv+.25*push;
        }
      }
    }
    if (sitting) seatCloth(this.human, sitting, chair === 'sit_stool');
    rig.apply();
    // Cancel the complete parent orientation. Subtracting Euler angles rolls
    // the boot sideways on a bank and turns the toe with the twisting pelvis.
    if (this.plantW > .002) for (let i = 0; i < 2; i++) {
      const th = i ? B.thighR : B.thighL;
      const f = this.acting?.feet[i] ?? st.feet[i];
      soleQ.copy(rig.bones[B.hips].quaternion).multiply(rig.bones[th].quaternion)
        .multiply(rig.bones[th + 1].quaternion).invert();
      soleQ.multiply(_fq.setFromEuler(soleAngles.set(f.pitch, f.yaw, 0, 'YXZ')));
      rig.bones[th + 2].quaternion.slerp(soleQ, this.plantW);
    }
    // Down, or on the way down or up, it lies ON the ground: the trunk is lifted clear of the
    // floor and each limb swung up to lie along it. (A man on his face had a hand and a hat 40 cm in it.)
    if (this.flipAngle || this.isPlaying('roll')) this.offFloor(true);
    else if (this.playing.some((p) => GROUNDED.has(p.name))) this.offFloor();
    this.pat?.feet(this.human);
    this.acting?.count?.dress();
    if (human.update) human.root.userData.drawing = !!this.weapon || !!this.work || this.isPlaying('duel_ready') || this.air>.02 || landing || rise >= 0 || take >= 0;
    this.solveHands(dt, shot, siege?.aim);
    this.fight?.hands(this.human, this.weapon, this.aimPitch);
    if (this.loading.weight && this.weapon) this.loading.hands(this.human, this.weapon, !!this.off);
    if (siege && this.weapon) siege.hands(human, this.weapon);
    this.solveSeat(dt);
    if (this.deed) {
      if (take < 0) this.stop('take_deed');
      else this.deed.hands(take);
    }
    if (rise >= 0 && !this.surface?.fitted) supportRise(human, rise, riseWeight, riseMirror);
    if (this.trainClimb && !this.trainClimb.pose(human, dt, this.vy <= 0 || this.isPlaying() ||
      !!this.aim || !!this.holdL || !!this.weapon?.twoHanded)) this.trainClimb = undefined;
    this.work?.solve();
    if (sitting && this.human.sockets.back.children.length) this.sling ??= new LapSling();
    this.sling?.update(this.human, sitting > .5);
    if (chair === 'sit_head' && !this.holdR && sitting === 1) cradleHead(this.human);
    if (this.holdL) holdPoint(this.human, 'L', this.holdL);
    if (this.holdR) holdPoint(this.human, 'R', this.holdR);
    this.after?.(dt);
    if (parts.hammer) carryHammer(human, parts.hammer,
      onFoot && !this.holdR && !this.weapon && !this.aim && !this.speech && !this.acting && !this.pat && !this.rollHat && this.carry === 'none');
    this.pat?.hand(this.human);
    this.shutters?.hands(this.human);
    this.rollHat?.dress(this.human);
    this.flyingHat?.update(this.human,dt);
  }

  /**
   * The legs from the hips to the planted feet, at weight w, written into the pose (so it costs a
   * dozen sines, no matrices). At w = 0 the pose keeps its own legs and the stride is told where
   * they have the feet, so that the next step starts from there.
   */
  private offFloor(rolling = false): void {
    const { bones } = this.rig;
    const root = this.human.root;
    root.updateWorldMatrix(true, false);
    const hips = bones[B.hips]!;
    placeBelow(hips, true);
    _floor.copy(root.matrixWorld).invert();
    const k = root.matrixWorld.getMaxScaleOnAxis();
    const base = root.matrixWorld.elements[13];
    let low = rolling ? Infinity : 0;
    for (const [bone, r, along] of TRUNK) {
      _fp.set(0, along, 0).applyMatrix4(bones[bone]!.matrixWorld);
      const y = _fx.copy(_fp).applyMatrix4(_floor).y;
      const lift = this.surface?.lift(bone, y, _fp.y, base, k) ?? 0;
      low = Math.min(low, y - r - lift);
    }
    if (rolling) {
      // Contact passes from hands to shoulder, back, then boots. Include
      // the hat crown when inverted. Never pull an extended limb underground.
      _fp.set(0,.245,0).applyMatrix4(bones[B.head].matrixWorld).applyMatrix4(_floor);
      low = Math.min(low,_fp.y-.061);
      let gap = low;
      for (const [,end,r] of LIMBS) if (end >= 0) {
        _fp.setFromMatrixPosition(bones[end].matrixWorld).applyMatrix4(_floor);
        gap = Math.min(gap,_fp.y-r);
      }
      if (low > 0) low = Math.max(0,gap);
    }
    if (low !== 0) {
      hips.position.y -= low;
      placeBelow(hips, true);
    }
    _fu.set(0, 1, 0);
    if (!this.surface?.fitted) _fu.transformDirection(root.matrixWorld);
    for (const [bone, end, r] of LIMBS) {
      const b = bones[bone]!;
      _fp.setFromMatrixPosition(b.matrixWorld);
      // (a foot's far end is its toe)
      if (end < 0) _fe.set(0, -0.06, 0.17).applyMatrix4(b.matrixWorld);
      else _fe.setFromMatrixPosition(bones[end]!.matrixWorld);
      const y = _fx.copy(_fe).applyMatrix4(_floor).y;
      const j = end < 0 ? bone : end;
      let under = r - y + (this.surface?.lift(j, y, _fe.y, base, k) ?? 0);
      if (under <= 0) {
        if (!this.surface || j === B.shinL || j === B.shinR || j === B.foreL || j === B.foreR) continue;
        under = this.surface.settle(j, -under);
        if (!under) continue;
      }
      // swung up about its own joint until the far end lies on the ground
      _fe.sub(_fp);
      const len = _fe.length();
      const up = _fe.dot(_fu) / len;
      const to = THREE.MathUtils.clamp(up + (under * k) / len, -.995, .98);
      _fx.crossVectors(_fe, _fu).normalize();
      _fq.setFromAxisAngle(_fx, Math.asin(to) - Math.asin(THREE.MathUtils.clamp(up, -1, 1)));
      b.parent!.getWorldQuaternion(_fr);
      b.quaternion.premultiply(_fr).premultiply(_fq).premultiply(_fr.invert());
      placeBelow(b, true);
    }
  }

  private plantLegs(dt: number, w: number): void {
    const rot = this.rig.rot;
    const off = this.rig.off;
    const st = this.stride;
    if (!HumanAnim.planted) w = 0;
    this.plantW = w;
    const hx = rot[B.hips * 3]!;
    const hy = rot[B.hips * 3 + 1]!;
    const hz = rot[B.hips * 3 + 2]!;
    const px = off[0]!;
    const pz = off[2]!;
    if (w < 0.002) {
      for (let i = 0; i < 2; i++) {
        const th = i === 0 ? B.thighL : B.thighR;
        const knee = rot[(th + 1) * 3]!;
        turned(0, -HUMAN.thigh - HUMAN.shin * Math.cos(knee), -HUMAN.shin * Math.sin(knee), rot[th * 3]!, rot[th * 3 + 1]!, rot[th * 3 + 2]!);
        turned(this.rig.rest[th].x + _x, -0.03 + _y, _z, hx, hy, hz);
        st.capture(i as 0 | 1, px + _x, pz + _z);
      }
      this.drop = 0;
      return;
    }
    const tg = this.footAt;
    const reach = this.work && this.speed < .1 ? HUMAN.thigh + HUMAN.shin - .0015 : REACH;
    // where each ankle must be (a foot rolls over its heel and then over the ball of the foot), and
    // how far the hips must come down for the ones on the ground to be within reach
    let need = 0;
    for (let i = 0; i < 2; i++) {
      const f = this.acting?.feet[i] ?? st.feet[i]!;
      const p = f.pitch;
      const c = Math.cos(p);
      const s = Math.sin(p);
      const along = (p >= 0 ? BALL : -HEEL) * (1 - c) + ANKLE * s;
      const up = (p >= 0 ? BALL : -HEEL) * s + ANKLE * c + f.y;
      // The older bodies vary the hip sockets with the width of the belt.
      turned(this.rig.rest[i === 0 ? B.thighL : B.thighR].x, -0.03, 0, hx, hy, hz);
      const dx = f.x + Math.sin(f.yaw) * along - px - _x;
      const dz = f.z + Math.cos(f.yaw) * along - pz - _z;
      const dy = up - (HUMAN.hipY + off[1]! + _y);
      tg[i * 3] = dx;
      tg[i * 3 + 1] = dy;
      tg[i * 3 + 2] = dz;
      if (f.down) need = Math.max(need, -dy - Math.sqrt(Math.max(reach * reach - dx * dx - dz * dz, 0.16)));
    }
    // (no further than a braced knee: a foot left far behind by a dead stop trails until it steps up)
    // Absorb contact now, then extend smoothly on release.
    this.drop = this.acting ? need : Math.max(Math.min(need, .28), this.drop * Math.exp(-dt * 18));
    off[1] = off[1]! - this.drop * w;
    for (let i = 0; i < 2; i++) {
      const th = i === 0 ? B.thighL : B.thighR;
      // the ankle as the hips see it
      unturned(tg[i * 3]!, tg[i * 3 + 1]! + this.drop * w, tg[i * 3 + 2]!, hx, hy, hz);
      const lat = Math.hypot(_x, _y);
      twoBone(HUMAN.thigh, HUMAN.shin, Math.hypot(lat, _z), _tb);
      const out = Math.atan2(_x, -_y);
      const thigh = Math.atan2(-_z, lat) - _tb.root;
      const o = th * 3;
      rot[o] = lerp(rot[o]!, thigh, w);
      rot[o + 1] = lerp(rot[o + 1]!, 0, w);
      rot[o + 2] = lerp(rot[o + 2]!, out, w);
      rot[o + 3] = lerp(rot[o + 3]!, _tb.mid, w);
      rot[o + 4] = lerp(rot[o + 4]!, 0, w);
      rot[o + 5] = lerp(rot[o + 5]!, 0, w);
      // The sole is oriented after Rig.apply, in the root frame.
    }
  }

  /** In the saddle: boots in the stirrups whatever the seat is doing, the rein hand over the horn. */
  private solveSeat(dt: number): void {
    const hold = this.reins * this.seated * (1 - this.supportW) * (this.isPlaying('throw') ? 0 : 1);
    this.reinHold += (hold - this.reinHold) * (1 - Math.exp(-dt * 10));
    if (this.human.update && (this.reinHands || hold > .01)) this.curlReins(hold);
    if (this.seated < 0.002) return;
    const root = this.human.root;
    const bones = this.rig.bones;
    placeBelow(root, true);
    if (this.stirrup) {
      root.getWorldQuaternion(_wq);
      for (const side of [1, -1]) {
        const th = side > 0 ? B.thighL : B.thighR;
        _g.set(this.stirrup.x * side, this.stirrup.y, this.stirrup.z);
        root.localToWorld(_g);
        // heels down, toes a little out
        _e.set(-0.12, side * 0.22, 0, 'YXZ');
        _hq.setFromEuler(_e).premultiply(_wq);
        solveLimb(bones[B.hips]!, bones[th]!, bones[th + 1]!, bones[th + 2]!, _g, side > 0 ? KNEE_L : KNEE_R, _hq, this.seated);
      }
    }
    if (this.reinHold > 0.002) {
      _g.set(0.05, 1.17 + this.post * 0.5 - this.forward * 0.05, 0.31 + this.reinGive + this.forward * 0.1);
      root.localToWorld(_g);
      solveLimb(bones[B.chest]!, bones[B.armL]!, bones[B.foreL]!, bones[B.handL]!, _g, POLE_REIN, null, this.reinHold);
    }
  }

  /** Put the hands where the weapon needs them. */
  private solveHands(dt: number, shot: number, siege?: number): void {
    this.recoilVel += (-this.recoil * 240 - this.recoilVel * 24) * dt;
    this.recoil += this.recoilVel * dt;
    const w = this.weapon;
    const aimW = w && w.ranged ? (siege ?? (shot || this.aimSm)) : 0;
    const wantSupport = w && w.twoHanded && !this.isPlaying('throw') && !this.isPlaying('interact') ? 1 : 0;
    this.supportW += (wantSupport - this.supportW) * (1 - Math.exp(-dt * 12));
    if (!w || (aimW < 0.002 && this.supportW < 0.002)) return;
    // (the seat is solved after this, in solveSeat)
    const human = this.human;
    const root = human.root;
    const bones = this.rig.bones;
    placeBelow(root, true);
    const sc = root.scale.x;
    const chest = bones[B.chest]!;
    if (aimW >= 0.002) {
      // A mounted rider inherits the horse's yaw from the saddle.
      const yaw = shot ? Math.atan2(root.matrixWorld.elements[8], root.matrixWorld.elements[10]) - 2.98
        : root.rotation.y + this.aimYaw;
      const back = this.off && this.offFired ? 0 : this.recoil;
      const p = (shot ? -.12 : this.aimPitch) + back * 0.22;
      _e.set(-p, yaw, 0, 'YXZ');
      _wq.setFromEuler(_e);
      _f.set(0, 0, 1).applyQuaternion(_wq);
      _r.set(-Math.cos(yaw), 0, Math.sin(yaw));
      bones[B.armR]!.getWorldPosition(_g);
      const rifle = w.twoHanded;
      _g.addScaledVector(_f, (rifle ? 0.27 : 0.5) * sc - back * 0.07 * sc);
      _g.y += (rifle ? -0.04 : 0.03) * sc;
      _g.addScaledVector(_r, (rifle ? -0.05 : this.off ? 0.02 : -0.1) * sc);
      // hand orientation that puts the socket (and so the gun) on that frame
      const sock = human.sockets.handR;
      _hq.copy(sock.quaternion).invert().premultiply(_wq);
      _o.copy(sock.position).multiplyScalar(sc).applyQuaternion(_hq);
      _g.sub(_o);
      solveLimb(chest, bones[B.armR]!, bones[B.foreR]!, bones[B.handR]!, _g, POLE_R, _hq, aimW);
      placeBelow(bones[B.armR]!, true);
      if (this.off) {
        const kick = this.recoil - back;
        _e.set(-this.aimPitch - kick * 0.22, yaw, 0, 'YXZ');
        _wq.setFromEuler(_e);
        _f.set(0, 0, 1).applyQuaternion(_wq);
        bones[B.armL]!.getWorldPosition(_g);
        // (held wide: from over the right shoulder it is behind his own back otherwise)
        _g.addScaledVector(_f, (0.44 - kick * 0.07) * sc);
        _g.y += 0.02 * sc;
        _g.addScaledVector(_r, -0.27 * sc);
        const left = human.sockets.handL;
        _hq.copy(left.quaternion).invert().premultiply(_wq);
        _o.copy(left.position).multiplyScalar(sc).applyQuaternion(_hq);
        _g.sub(_o);
        solveLimb(chest, bones[B.armL]!, bones[B.foreL]!, bones[B.handL]!, _g, POLE_L, _hq, aimW);
        placeBelow(bones[B.armL]!, true);
      }
    }
    const support = this.supportW * (1 - (this.fight?.release ?? this.gang?.free ?? 0));
    if (support >= 0.002) {
      _g.copy(w.support);
      // (a crank is for firing: walked with, it is carried by the rail under its barrels)
      if (w.cls === 'crank') _g.set(0.02, -0.015, 0.2);
      w.mesh.localToWorld(_g);
      bones[B.armL]!.getWorldPosition(_o);
      _o.sub(_g).normalize();
      _g.addScaledVector(_o, 0.07 * sc);
      solveLimb(chest, bones[B.armL]!, bones[B.foreL]!, bones[B.handL]!, _g, POLE_L, null, support);
      if (w.cls === 'crank' && aimW >= 0.002) crankHand(human, w, null, support * aimW);
    }
  }
}

const POLE_R = new THREE.Vector3(-0.75, -0.65, -0.15);
const POLE_L = new THREE.Vector3(0.45, -0.88, -0.1);
const POLE_REIN = new THREE.Vector3(0.7, -0.6, -0.4);
const KNEE_L = new THREE.Vector3(0.42, 0, 1);
const KNEE_R = new THREE.Vector3(-0.42, 0, 1);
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
