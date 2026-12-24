// What the drifter does in the bosses' own shots (game/boss-stage.ts). Same key
// format and signs as humanAnim.ts.
import type { ClipDef } from './humanAnim';

export const BOSS_CLIPS: Record<string, ClipDef> = {
  // on his feet on Old Thunder's skull, a horn in each fist, knees taking it
  rodeo: {
    dur: 0.62,
    loop: true,
    fadeIn: 0.12,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { spine: [0.34, 0, 0], chest: [0.3, 0.04, 0], neck: [-0.1, 0, 0], head: [-0.42, 0, 0], armL: [-0.72, 0, 0.5], foreL: [-0.34, 0, 0], armR: [-0.72, 0, -0.5], foreR: [-0.34, 0, 0], thighL: [-0.86, 0, 0.34], shinL: [1.18, 0, 0], footL: [-0.3, 0, 0], thighR: [-0.62, 0, -0.34], shinR: [1.12, 0, 0], footR: [-0.3, 0, 0] }, hips: [0, -0.24, -0.1] },
      { t: 0.5, r: { spine: [0.24, 0, 0], chest: [0.2, -0.04, 0], neck: [-0.06, 0, 0], head: [-0.3, 0, 0], armL: [-0.84, 0, 0.44], foreL: [-0.2, 0, 0], armR: [-0.84, 0, -0.44], foreR: [-0.2, 0, 0], thighL: [-0.6, 0, 0.34], shinL: [0.84, 0, 0], footL: [-0.22, 0, 0], thighR: [-0.38, 0, -0.34], shinR: [0.78, 0, 0], footR: [-0.22, 0, 0] }, hips: [0, -0.13, -0.06] },
      { t: 1, r: { spine: [0.34, 0, 0], chest: [0.3, 0.04, 0], neck: [-0.1, 0, 0], head: [-0.42, 0, 0], armL: [-0.72, 0, 0.5], foreL: [-0.34, 0, 0], armR: [-0.72, 0, -0.5], foreR: [-0.34, 0, 0], thighL: [-0.86, 0, 0.34], shinL: [1.18, 0, 0], footL: [-0.3, 0, 0], thighR: [-0.62, 0, -0.34], shinR: [1.12, 0, 0], footR: [-0.3, 0, 0] }, hips: [0, -0.24, -0.1] },
    ],
  },
  // a boot drawn well back, and through what lies in front of it (it lands at 0.3 s)
  keg_kick: {
    dur: 0.95,
    fadeIn: 0.04,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { spine: [0.1, 0, 0], chest: [0.05, 0, 0], armL: [-0.2, 0, 0.2], armR: [-0.2, 0, -0.2], thighL: [-0.1, 0, 0], shinL: [0.15, 0, 0], thighR: [0, 0, 0], shinR: [0.1, 0, 0] } },
      { t: 0.17, r: { spine: [0.22, -0.2, 0], chest: [0.12, -0.2, 0], head: [0.15, 0.2, 0], armL: [-0.9, 0, 0.5], foreL: [-0.5, 0, 0], armR: [0.6, 0, -0.5], foreR: [-0.4, 0, 0], thighL: [-0.25, 0, 0], shinL: [0.4, 0, 0], footL: [-0.15, 0, 0], thighR: [0.75, 0, 0], shinR: [1.35, 0, 0], footR: [0.3, 0, 0] }, hips: [0, -0.05, 0.02] },
      { t: 0.32, r: { spine: [-0.08, 0.2, 0], chest: [-0.05, 0.2, 0], head: [0.2, -0.2, 0], armL: [0.55, 0, 0.6], foreL: [-0.3, 0, 0], armR: [-0.8, 0, -0.5], foreR: [-0.5, 0, 0], thighL: [0.1, 0, 0], shinL: [0.2, 0, 0], thighR: [-1.05, 0, 0], shinR: [0.18, 0, 0], footR: [0.35, 0, 0] }, hips: [0, -0.03, 0.08] },
      { t: 0.5, r: { spine: [-0.2, 0.15, 0], chest: [-0.1, 0.15, 0], head: [0.25, -0.15, 0], armL: [0.6, 0, 0.7], foreL: [-0.3, 0, 0], armR: [-0.7, 0, -0.6], foreR: [-0.5, 0, 0], thighL: [0.12, 0, 0], shinL: [0.22, 0, 0], thighR: [-1.4, 0, 0], shinR: [0.3, 0, 0], footR: [0.2, 0, 0] }, hips: [0, -0.03, 0.08] },
      { t: 1, r: { spine: [0.06, 0, 0], chest: [0.02, 0, 0], armL: [-0.1, 0, 0.16], armR: [-0.1, 0, -0.16], thighL: [-0.05, 0, 0], shinL: [0.1, 0, 0], thighR: [-0.1, 0, 0], shinR: [0.12, 0, 0] } },
    ],
  },
  // down on his hunkers at the end of a footplate, both hands on something below it
  pull_pin: {
    dur: 1.1,
    loop: true,
    fadeIn: 0.05,
    fadeOut: 0.22,
    keys: [
      { t: 0, r: { spine: [0.62, 0, 0], chest: [0.5, 0.06, 0], neck: [-0.2, 0, 0], head: [-0.5, 0, 0], armL: [-0.75, 0, -0.12], foreL: [-0.12, 0, 0], armR: [-0.75, 0, 0.12], foreR: [-0.12, 0, 0], thighL: [-1.62, 0, 0.3], shinL: [1.92, 0, 0], footL: [-0.3, 0, 0], thighR: [-1.5, 0, -0.34], shinR: [1.86, 0, 0], footR: [-0.3, 0, 0] }, hips: [0, -0.5, -0.06] },
      { t: 0.5, r: { spine: [0.54, 0, 0], chest: [0.42, -0.04, 0], neck: [-0.2, 0, 0], head: [-0.46, 0, 0], armL: [-0.68, 0, -0.12], foreL: [-0.26, 0, 0], armR: [-0.68, 0, 0.12], foreR: [-0.26, 0, 0], thighL: [-1.54, 0, 0.3], shinL: [1.84, 0, 0], footL: [-0.3, 0, 0], thighR: [-1.42, 0, -0.34], shinR: [1.78, 0, 0], footR: [-0.3, 0, 0] }, hips: [0, -0.46, -0.08] },
      { t: 1, r: { spine: [0.62, 0, 0], chest: [0.5, 0.06, 0], neck: [-0.2, 0, 0], head: [-0.5, 0, 0], armL: [-0.75, 0, -0.12], foreL: [-0.12, 0, 0], armR: [-0.75, 0, 0.12], foreR: [-0.12, 0, 0], thighL: [-1.62, 0, 0.3], shinL: [1.92, 0, 0], footL: [-0.3, 0, 0], thighR: [-1.5, 0, -0.34], shinR: [1.86, 0, 0], footR: [-0.3, 0, 0] }, hips: [0, -0.5, -0.06] },
    ],
  },
  // hauled through the air on a rope, both hands on it
  haul: {
    dur: 0.8,
    loop: true,
    fadeIn: 0.08,
    fadeOut: 0.12,
    keys: [
      { t: 0, r: { spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], head: [-0.3, 0, 0], armL: [-2.5, 0, 0.12], foreL: [-0.5, 0, 0], armR: [-2.75, 0, -0.12], foreR: [-0.3, 0, 0], thighL: [0.3, 0, 0.1], shinL: [0.7, 0, 0], thighR: [-0.5, 0, -0.1], shinR: [1, 0, 0] }, hips: [0, 0, 0] },
      { t: 0.5, r: { spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], head: [-0.3, 0, 0], armL: [-2.5, 0, 0.12], foreL: [-0.5, 0, 0], armR: [-2.75, 0, -0.12], foreR: [-0.3, 0, 0], thighL: [-0.3, 0, 0.1], shinL: [0.9, 0, 0], thighR: [0.2, 0, -0.1], shinR: [0.7, 0, 0] }, hips: [0, 0, 0] },
      { t: 1, r: { spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], head: [-0.3, 0, 0], armL: [-2.5, 0, 0.12], foreL: [-0.5, 0, 0], armR: [-2.75, 0, -0.12], foreR: [-0.3, 0, 0], thighL: [0.3, 0, 0.1], shinL: [0.7, 0, 0], thighR: [-0.5, 0, -0.1], shinR: [1, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
  // in the air over an open mouth, belly down, the gun straight at it
  plunge_aim: {
    dur: 1.6,
    loop: true,
    fadeIn: 0.05,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { spine: [-0.16, 0.1, 0], chest: [-0.2, 0.14, 0], neck: [-0.2, 0, 0], head: [-0.42, 0, 0], armR: [-2.86, 0, 0.06], foreR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-0.5, 0, 1.5], foreL: [-0.5, 0, 0], thighL: [0.34, 0, 0.26], shinL: [0.5, 0, 0], footL: [0.5, 0, 0], thighR: [-0.34, 0, -0.2], shinR: [1.05, 0, 0], footR: [0.5, 0, 0] }, hips: [0, 0, 0] },
      { t: 0.5, r: { spine: [-0.16, 0.06, 0], chest: [-0.2, 0.1, 0], neck: [-0.2, 0, 0], head: [-0.42, 0, 0], armR: [-2.86, 0, 0.06], foreR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-0.3, 0, 1.72], foreL: [-0.36, 0, 0], thighL: [0.2, 0, 0.3], shinL: [0.66, 0, 0], footL: [0.5, 0, 0], thighR: [-0.2, 0, -0.24], shinR: [0.86, 0, 0], footR: [0.5, 0, 0] }, hips: [0, 0, 0] },
      { t: 1, r: { spine: [-0.16, 0.1, 0], chest: [-0.2, 0.14, 0], neck: [-0.2, 0, 0], head: [-0.42, 0, 0], armR: [-2.86, 0, 0.06], foreR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-0.5, 0, 1.5], foreL: [-0.5, 0, 0], thighL: [0.34, 0, 0.26], shinL: [0.5, 0, 0], footL: [0.5, 0, 0], thighR: [-0.34, 0, -0.2], shinR: [1.05, 0, 0], footR: [0.5, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
  // down on one knee and a fist, and up out of it, unhurried
  land_hero: {
    dur: 1.5,
    fadeIn: 0.03,
    fadeOut: 0.3,
    keys: [
      { t: 0, r: { spine: [0.6, 0, 0], chest: [0.42, 0, 0], head: [0.1, 0, 0], armR: [0.5, 0, -0.9], foreR: [-0.3, 0, 0], armL: [-0.7, 0, 0.1], foreL: [-0.1, 0, 0], thighL: [-1.7, 0, 0.1], shinL: [2, 0, 0], footL: [-0.3, 0, 0], thighR: [-0.1, 0, -0.1], shinR: [1.7, 0, 0], footR: [0.4, 0, 0] }, hips: [0, -0.52, 0] },
      { t: 0.42, r: { spine: [0.54, 0, 0], chest: [0.38, 0, 0], head: [0.06, 0, 0], armR: [0.3, 0, -0.7], foreR: [-0.4, 0, 0], armL: [-0.7, 0, 0.1], foreL: [-0.1, 0, 0], thighL: [-1.66, 0, 0.1], shinL: [1.96, 0, 0], footL: [-0.3, 0, 0], thighR: [-0.1, 0, -0.1], shinR: [1.66, 0, 0], footR: [0.4, 0, 0] }, hips: [0, -0.5, 0] },
      { t: 1, r: { spine: [0, 0, 0], chest: [0, 0, 0], head: [0.05, 0, 0], armR: [0.05, 0, -0.2], foreR: [-0.3, 0, 0], armL: [0.05, 0, 0.2], foreL: [-0.3, 0, 0], thighL: [0, 0, 0], shinL: [0, 0, 0], footL: [0, 0, 0], thighR: [0, 0, 0], shinR: [0, 0, 0], footR: [0, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
};
