// A face as numbers. Every person's head is the same chiselled mask pushed
// about by this vector: jaw, chin, cheeks, brow, eyes, nose, mouth, ears, age.
// The numbers come from the look (sex, build, grey in the hair) and a seed, so
// a town of people has no two faces alike and their ages span decades.
import { Rng } from '../core/noise';
import { rgb, type Col } from './build';
import type { HumanLook } from './humanoid';
import { luma, toRgb } from './sculpt';

export interface Face {
  /** Width at the jaw corners (1 = average). */
  jawW: number;
  /** How low and square the jaw corner sits, metres (+ = squarer). */
  jawSq: number;
  chinW: number;
  /** Chin: metres longer, metres forward. */
  chinLen: number;
  chinOut: number;
  /** Length of the face below the eyes (1 = average). */
  faceLen: number;
  /** Fullness of the lower cheek, metres (+ full, - gaunt). */
  cheek: number;
  /** Cheekbones, metres outward. */
  cheekbone: number;
  skullW: number;
  /** Brow ridge, metres forward. */
  browOut: number;
  /** Brow hair: inner end down (+, stern) or up (-, worried), metres. */
  browTilt: number;
  browThick: number;
  /** Arch of the brow hair, metres. */
  browArch: number;
  eyeSize: number;
  /** Added to the half spacing of the eyes, metres. */
  eyeGap: number;
  /** Outer corner up (+) or down (-), metres. */
  eyeTilt: number;
  /** How far the upper lid comes down over the eye, 0..1. */
  lid: number;
  iris: Col;
  /** Nose: metres longer, metres further out, width scale, a bump on the ridge, the tip turned up. */
  noseLen: number;
  noseOut: number;
  noseW: number;
  noseHook: number;
  noseUp: number;
  mouthW: number;
  lipFull: number;
  /** Mouth lower (+) or higher (-), metres. */
  mouthY: number;
  /** Corners of the mouth up (+) or down (-), metres. */
  smile: number;
  earOut: number;
  earSize: number;
  /** 0 = twenty, 1 = seventy. */
  age: number;
  /** Which cut of moustache, beard and hair, 0..1 each. */
  cut: [number, number, number];
  /** A handful of signed numbers, about ±1, for left-right asymmetry. */
  asym: number[];
}

/** A number from the things that tell two looks apart, so one seed still gives two faces. */
function lookHash(look: HumanLook): number {
  let h = 2166136261;
  const eat = (n: number) => {
    h ^= n & 0xffff;
    h = Math.imul(h, 16777619);
    h ^= n >>> 16;
    h = Math.imul(h, 16777619);
  };
  eat(look.skin);
  eat(look.hair ?? 0);
  eat(look.shirt);
  eat(look.pants);
  eat(look.coatCol ?? 0);
  eat(look.hatCol ?? 0);
  eat((look.female ? 1 : 0) | (look.beard ? 2 : 0) | (look.moustache ? 4 : 0));
  return h >>> 0;
}

/** How grey the hair is, 0..1: the one sign of age a look carries. */
function greyness(hair: Col): number {
  const c = toRgb(hair);
  const mx = Math.max(c[0], c[1], c[2]);
  const mn = Math.min(c[0], c[1], c[2]);
  const s = mx > 0 ? (mx - mn) / mx : 0;
  const l = luma(c);
  // pale and unsaturated is grey or white; blond keeps some colour
  return Math.max(0, Math.min(1, (0.42 - s) / 0.3)) * Math.max(0, Math.min(1, (l - 0.1) / 0.25));
}

const IRIS_DARK = [0x2a1a10, 0x3a2414, 0x21160e, 0x33200f];
const IRIS_LIGHT = [0x3d5a78, 0x4a6a5a, 0x5a6a78, 0x6a5a3a, 0x3a4a3a];

export function faceFor(look: HumanLook, seed: number): Face {
  const rng = new Rng((seed * 2654435761 + lookHash(look)) >>> 0);
  // a bell-ish number in -1..1
  const g = () => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;
  const fem = !!look.female;
  const bulk = look.bulk ?? 1;
  const fat = Math.max(-0.5, Math.min(1.5, (bulk - 1) / 0.25));
  const grey = greyness(look.hair ?? 0x3a2a1c);
  const child = (look.height ?? 1) < 0.8;
  const age = child ? 0 : Math.max(0, Math.min(1, look.age ?? (grey > 0.3 ? 0.62 + grey * 0.3 + g() * 0.08 : 0.16 + rng.next() * 0.42)));
  const skinL = luma(rgb(look.skin));
  const f: Face = {
    jawW: (fem ? 0.9 : 1.02) + g() * 0.1 + fat * 0.06,
    jawSq: (fem ? -0.004 : 0.003) + g() * 0.004,
    chinW: (fem ? 0.82 : 1.05) + g() * 0.2,
    chinLen: (fem ? -0.003 : 0.002) + g() * 0.006,
    chinOut: (fem ? -0.002 : 0.001) + g() * 0.004,
    faceLen: (fem ? 0.95 : 1.0) + g() * 0.06,
    cheek: (fem ? 0.002 : -0.001) + g() * 0.005 + fat * 0.006 - age * 0.003,
    cheekbone: (fem ? 0.002 : 0.002) + g() * 0.005,
    skullW: 1 + g() * 0.05 + fat * 0.015,
    browOut: (fem ? -0.005 : 0.0) + 0.002 + g() * 0.005 + age * 0.001,
    browTilt: (fem ? 0.0005 : 0.002) + g() * 0.002,
    browThick: (fem ? 0.74 : 1.0) + g() * 0.25 + (grey > 0.5 ? 0.2 : 0),
    browArch: (fem ? 0.003 : 0.001) + g() * 0.0012,
    eyeSize: (fem ? 1.1 : 0.98) + g() * 0.07 + (child ? 0.14 : 0),
    eyeGap: g() * 0.003,
    eyeTilt: (fem ? 0.0012 : 0.0002) + g() * 0.0012,
    lid: 0.5 + g() * 0.12 + age * 0.2,
    iris: skinL < 0.2 || rng.chance(0.55) ? rng.pick(IRIS_DARK) : rng.pick(IRIS_LIGHT),
    noseLen: (fem ? -0.003 : 0.001) + g() * 0.007 + age * 0.003,
    noseOut: (fem ? -0.004 : 0.001) + g() * 0.008,
    noseW: (fem ? 0.84 : 1.0) + g() * 0.22 + fat * 0.06,
    noseHook: Math.max(0, g() * 0.005 + (fem ? -0.002 : 0.001)),
    noseUp: (fem ? 0.002 : 0) + g() * 0.002,
    mouthW: (fem ? 0.92 : 1.0) + g() * 0.15,
    lipFull: (fem ? 1.3 : 0.85) + g() * 0.2 - age * 0.2,
    mouthY: g() * 0.002,
    smile: g() * 0.0016 - 0.0006,
    earOut: g() * 0.007,
    earSize: 1 + g() * 0.1 + age * 0.08,
    age,
    cut: [rng.next(), rng.next(), rng.next()],
    asym: [g(), g(), g(), g(), g(), g(), g(), g()],
  };
  if (child) {
    f.jawW *= 0.92;
    f.faceLen *= 0.9;
    f.noseLen -= 0.004;
    f.noseOut -= 0.005;
    f.browOut -= 0.004;
    f.cheek += 0.004;
  }
  return look.face ? { ...f, ...look.face } : f;
}
