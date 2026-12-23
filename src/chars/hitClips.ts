// How a body answers a blow, by the side it came from: four flinches, three
// reels, four falls, two ways up again, a man on one knee with his head
// swimming, and the turn of the blade that sends a blow aside. Written as
// struck from the front, from behind, or from HIS LEFT (played mirrored for
// the right). Same key format and signs as humanAnim.ts.
import type { ClipDef } from './humanAnim';

export const HIT_CLIPS: Record<string, ClipDef> = {
  // struck from behind: the back arches off it and the head is left behind
  flinch_back: {
    dur: .38,
    fadeIn: .035,
    fadeOut: .13,
    keys: [
      { t: .18, r: { hips: [.18, -.17, -.09], chest: [.46, .22, .09], spine: [.18, .14, 0], head: [-.25, .16, .07],
        armL: [-.88, -.2, .49], armR: [.72, -.1, -.85], foreL: [-.54, 0, 0], foreR: [-1.21, 0, 0] }, hips: [.045, -.116, .135] },
      { t: .57, r: { hips: [-.06, .08, 0] }, hips: [.016, -.052, .057] },
      { t: 1, r: { hips: [0, 0, 0] } },
      { t: 0, r: { chest: [0.34, 0.2, 0.06], spine: [-0.2, 0.08, 0], neck: [-0.16, 0, 0], head: [-0.4, -0.12, 0], armL: [0.7, 0, 0.6], foreL: [-0.8, 0, 0], armR: [0.6, 0, -0.6], foreR: [-0.7, 0, 0] }, hips: [0, -0.03, 0.07] },
      { t: 0.42, ease: 'out', r: { chest: [0.02, -0.06, 0], spine: [0.08, 0, 0], neck: [0.05, 0, 0], head: [0.16, 0.1, 0], armL: [0.1, 0, 0.3], foreL: [-0.6, 0, 0], armR: [0.1, 0, -0.3], foreR: [-0.55, 0, 0] }, hips: [0, -0.02, 0.02] },
      { t: 1, r: { chest: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.15], foreL: [-0.4, 0, 0], armR: [0, 0, -0.15], foreR: [-0.4, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
  // struck from his left: he folds away from it over the other hip, the head a beat behind
  flinch_side: {
    dur: .38,
    fadeIn: .035,
    fadeOut: .13,
    keys: [
      { t: .18, r: { hips: [.04, -.27, .17], chest: [.19, -.33, .4], spine: [.13, -.08, .16], head: [.22, .23, -.18],
        armL: [-.6, -.31, 1.16], armR: [.22, .4, -.44], foreL: [-1.18, 0, 0], foreR: [-.62, 0, 0] }, hips: [-.136, -.124, .027] },
      { t: .58, r: { hips: [-.04, .09, -.09] }, hips: [-.043, -.05, .015] },
      { t: 1, r: { hips: [0, 0, 0] } },
      { t: 0, r: { chest: [0.06, -0.24, 0.36], spine: [0, -0.1, 0.2], neck: [0, 0.08, -0.12], head: [0.05, 0.2, -0.36], armL: [-0.3, 0, 0.9], foreL: [-0.9, 0, 0], armR: [0.1, 0, -0.2], foreR: [-0.9, 0, 0] }, hips: [-0.07, -0.03, 0] },
      { t: 0.42, ease: 'out', r: { chest: [0.06, 0.08, -0.1], spine: [0, 0.03, -0.05], neck: [0, 0, 0.04], head: [0, -0.06, 0.12], armL: [0, 0, 0.35], foreL: [-0.7, 0, 0], armR: [0, 0, -0.3], foreR: [-0.6, 0, 0] }, hips: [-0.02, -0.02, 0] },
      { t: 1, r: { chest: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.15], foreL: [-0.4, 0, 0], armR: [0, 0, -0.15], foreR: [-0.4, 0, 0] }, hips: [0, 0, 0] },
    ],
  },
  // two running steps to stay over his feet
  stagger_back: {
    stride: true,
    dur: 0.7,
    fadeIn: 0.04,
    fadeOut: 0.25,
    keys: [
      { t: 0, r: { chest: [0.4, 0.1, 0], spine: [0.1, 0, 0], head: [-0.4, 0, 0], armL: [0.8, 0, 0.8], foreL: [-0.4, 0, 0], armR: [0.6, 0, -0.8], foreR: [-0.5, 0, 0], thighL: [-0.7, 0, 0], shinL: [0.6, 0, 0], thighR: [0.45, 0, 0], shinR: [0.3, 0, 0] }, hips: [0, -0.1, 0.12] },
      { t: 0.45, r: { chest: [0.55, -0.1, 0], spine: [0.25, 0, 0], head: [-0.2, 0, 0], armL: [-0.7, 0, 0.6], foreL: [-0.5, 0, 0], armR: [-0.4, 0, -0.7], foreR: [-0.5, 0, 0], thighL: [0.35, 0, 0], shinL: [0.35, 0, 0], thighR: [-0.75, 0, 0], shinR: [0.75, 0, 0] }, hips: [0, -0.14, 0.2] },
      { t: 1, r: { chest: [0.1, 0, 0], spine: [0.05, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.2], foreL: [-0.4, 0, 0], armR: [0, 0, -0.2], foreR: [-0.4, 0, 0] }, hips: [0, -0.03, 0.12] },
    ],
  },
  // a step across himself, and an arm thrown out for balance
  stagger_side: {
    stride: true,
    dur: 0.7,
    fadeIn: 0.04,
    fadeOut: 0.25,
    keys: [
      { t: .24, r: { hips: [.16, -.42, .29], chest: [.12, -.3, .33], armL: [-.63, -.38, 1.48], foreL: [-.25, 0, 0],
        armR: [-.54, .3, -.71], thighL: [-.79, -.23, -.21], shinL: [1.27, 0, 0] }, hips: [-.246, -.212, .049] },
      { t: .94, r: { hips: [0, .07, -.04] } },
      { t: 0, r: { chest: [0.05, -0.3, 0.42], spine: [0, -0.1, 0.24], head: [0, 0.25, -0.35], armL: [-0.4, 0, 1.2], foreL: [-0.5, 0, 0], armR: [0.1, 0, -0.5], foreR: [-0.8, 0, 0], thighL: [-0.15, 0, -0.22], shinL: [0.35, 0, 0], thighR: [-0.1, 0, -0.35], shinR: [0.35, 0, 0] }, hips: [-0.12, -0.08, 0] },
      { t: 0.5, r: { chest: [0.15, 0.1, 0.16], spine: [0.05, 0, 0.1], head: [0, 0, -0.1], armL: [-0.2, 0, 0.7], foreL: [-0.6, 0, 0], armR: [-0.1, 0, -1.0], foreR: [-0.5, 0, 0], thighL: [-0.35, 0, -0.1], shinL: [0.6, 0, 0], thighR: [0.05, 0, -0.3], shinR: [0.3, 0, 0] }, hips: [-0.2, -0.13, 0] },
      { t: 1, r: { chest: [0.08, 0, 0], spine: [0.04, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.2], foreL: [-0.4, 0, 0], armR: [0, 0, -0.2], foreR: [-0.4, 0, 0] }, hips: [-0.16, -0.03, 0] },
    ],
  },
  // taken off his feet from the left: over his right hip, the shoulder, and half onto his back
  death_side: {
    dur: 1.0,
    fadeIn: 0.04,
    hold: true,
    keys: [
      { t: 0, r: { hips: [0, -.11, .09] } },
      { t: .4, r: { hips: [.24, .36, .88], armR: [-1.23, .52, -.89], foreR: [-.28, 0, 0], armL: [.17, -.36, 1.18],
        thighL: [-.12, .14, .39], shinL: [1.14, 0, 0] }, hips: [-.456, -.56, .073] },
      { t: 0, r: { chest: [0.05, -0.3, 0.45], spine: [0, -0.1, 0.25], head: [0, 0.25, -0.4], armL: [-0.4, 0, 1.3], foreL: [-0.4, 0, 0], armR: [0, 0, -0.5], foreR: [-0.8, 0, 0], thighL: [-0.1, 0, -0.1], shinL: [0.3, 0, 0], thighR: [-0.3, 0, -0.2], shinR: [0.7, 0, 0] }, hips: [-0.08, -0.06, 0] },
      { t: 0.24, ease: 'out', r: { hips: [0, 0.1, 0.4], chest: [0.1, -0.2, 0.25], spine: [0.05, 0, 0.15], head: [0, 0.1, -0.35], armL: [-0.6, 0, 1.3], foreL: [-0.6, 0, 0], armR: [-0.5, 0, -0.9], foreR: [-0.5, 0, 0], thighL: [-0.3, 0, 0.35], shinL: [0.5, 0, 0], thighR: [-0.9, 0, -0.1], shinR: [1.6, 0, 0] }, hips: [-0.24, -0.34, 0] },
      { t: 0.5, ease: 'in', r: { hips: [0.05, 0.2, 1.3], chest: [0.05, 0, 0.08], spine: [0, 0, 0.05], head: [0, 0, 0.35], armL: [-0.9, 0, 0.7], foreL: [-0.6, 0, 0], armR: [-1.5, 0, -0.5], foreR: [-0.5, 0, 0], thighL: [-0.4, 0, 0.3], shinL: [0.8, 0, 0], thighR: [-0.6, 0, 0], shinR: [1.2, 0, 0] }, hips: [-0.55, -0.72, 0] },
      { t: 0.62, ease: 'out', r: { hips: [0, 0.2, 1.42], chest: [0, 0.1, -0.06], spine: [0, 0, 0], head: [0.1, 0.1, 0.05], armL: [-0.7, 0, 0.95], foreL: [-0.7, 0, 0], armR: [-1.6, 0, -0.5], foreR: [-0.6, 0, 0], thighL: [-0.5, 0, 0.12], shinL: [0.7, 0, 0], thighR: [-0.4, 0, 0], shinR: [0.9, 0, 0] }, hips: [-0.6, -0.72, 0] },
      // The top leg rolls across the long leg. The palm slaps down after it.
      { t: .86, r: { thighL: [-.95, -.75, -1.12], shinL: [1.29, 0, 0],
        armR: [-2.53, -1.21, .66], foreR: [-1.14, 0, 0],
        armL: [-.25, -1.27, -.73], foreL: [-.52, 0, 0], handL: [-.33, 0, 0] } },
      { t: 1, ease: 'io', r: { hips: [-.38, .2, 1.46], chest: [.08, .26, 0], spine: [.11, .1, 0],
        head: [.14, .33, .12], armL: [-.14, -1.37, -.99], foreL: [-.39, 0, 0], handL: [.07, 0, 0],
        armR: [-2.6, -1.34, .76], foreR: [-1.07, 0, 0], thighL: [-.87, -.85, -1.22], shinL: [1.19, 0, 0],
        footL: [.13, .01, 0], thighR: [-.08, 0, 0], shinR: [.23, 0, 0], footR: [.4, 0, 0] }, hips: [-.62, -.75, 0] },
    ],
  },
  // nothing left in him: down onto both knees, a breath there, and over
  death_crumple: {
    dur: 1.35,
    fadeIn: 0.06,
    hold: true,
    keys: [
      { t: .34, r: { hips: [.08, -.16, -.19], spine: [.24, .11, -.1], head: [.63, -.17, .13],
        armL: [-.51, -.34, .25], foreL: [-1.31, 0, 0], armR: [.21, 0, -.58] }, hips: [.082, -.535, .041] },
      { t: 0, r: { chest: [0.2, 0, 0], spine: [0.1, 0, 0], head: [0.35, 0, 0], armL: [0, 0, 0.2], foreL: [-0.3, 0, 0], armR: [0, 0, -0.2], foreR: [-0.3, 0, 0], thighL: [-0.4, 0, 0], shinL: [0.8, 0, 0], thighR: [-0.4, 0, 0], shinR: [0.8, 0, 0] }, hips: [0, -0.12, 0] },
      { t: 0.24, ease: 'in', r: { hips: [0, 0, 0], chest: [0.25, 0, 0], spine: [0.15, 0, 0], head: [0.2, 0, 0], armL: [0.1, 0, 0.35], foreL: [-0.2, 0, 0], armR: [0.1, 0, -0.35], foreR: [-0.2, 0, 0], thighL: [-0.12, 0, 0.1], shinL: [1.72, 0, 0], footL: [0.7, 0, 0], thighR: [-0.12, 0, -0.1], shinR: [1.72, 0, 0], footR: [0.7, 0, 0] }, hips: [0, -0.43, 0.02] },
      { t: 0.48, ease: 'out', r: { hips: [-0.1, 0, 0.04], chest: [0.35, 0.05, 0.05], spine: [0.2, 0, 0], head: [0.55, 0.1, 0.1], armL: [0, 0, 0.12], foreL: [-0.15, 0, 0], armR: [0, 0, -0.12], foreR: [-0.15, 0, 0], thighL: [-0.3, 0, 0.1], shinL: [1.95, 0, 0], footL: [0.7, 0, 0], thighR: [-0.3, 0, -0.1], shinR: [1.95, 0, 0], footR: [0.7, 0, 0] }, hips: [0, -0.5, -0.06] },
      { t: 0.78, ease: 'in', r: { hips: [0.25, 0.2, -1.2], chest: [0.2, 0, -0.1], spine: [0.15, 0, 0], head: [0.3, 0, -0.3], armL: [-0.9, 0, 0.3], foreL: [-0.4, 0, 0], armR: [-0.4, 0, -0.3], foreR: [-0.5, 0, 0], thighL: [-0.6, 0, 0], shinL: [1.6, 0, 0], footL: [0.5, 0, 0], thighR: [-0.4, 0, -0.1], shinR: [1.4, 0, 0], footR: [0.5, 0, 0] }, hips: [0.4, -0.7, 0.04] },
      // Both knees stay folded, the upper arm slips off the stomach.
      { t: .91, ease: 'out', r: { hips: [.36, .14, -1.48], armR: [-.66, .72, .03], thighR: [-1.33, .45, 1.08],
        foreR: [-1.94, 0, 0], shinL: [2.18, 0, 0], head: [.51, -.29, -.09] }, hips: [.46, -.74, .04] },
      { t: 1, ease: 'in', r: { hips: [.31, .15, -1.48], chest: [.29, .07, 0], spine: [.28, 0, 0],
        head: [.41, -.28, -.07], armL: [-1.47, 0, .29], foreL: [-1.06, 0, 0],
        armR: [-.73, .8, .14], foreR: [-1.59, 0, 0], thighL: [-1.03, 0, 0], shinL: [2.07, 0, 0],
        footL: [.5, 0, 0], thighR: [-1.34, .5, 1.2], shinR: [1.42, 0, 0], footR: [.44, -.32, 0] }, hips: [.45, -.74, .04] },
    ],
  },
  // up off his back: sits, gets the feet under him, stands
  rise_back: {
    dur: 0.95,
    fadeIn: 0.16,
    fadeOut: 0.2,
    keys: [
      // Roll onto one elbow before loading the opposite knee.
      { t: .19, r: { hips: [-1.22, .4, .28], chest: [.31, .37, .13], spine: [.22, .15, .13], head: [.42, -.18, 0],
        armL: [.28, .3, .84], foreL: [-.93, 0, 0], armR: [-.62, .21, -.56], foreR: [-.76, 0, 0] }, hips: [-.082, -.82, -.73] },
      { t: .48, r: { hips: [-.28, .29, .24], chest: [.49, .16, .17], head: [.18, -.25, -.18],
        armL: [1.05, .09, .58], foreL: [-.21, 0, 0], armR: [-.93, .17, -.23], thighL: [-1.5, 0, .32], shinL: [2.07, 0, 0] }, hips: [-.117, -.68, -.44] },
      { t: 0, r: { hips: [-1.54, 0.2, 0], chest: [0.02, 0.1, 0], spine: [0.02, 0, 0], head: [0.1, 0.4, 0], armL: [0.07, 0.25, 1.3], foreL: [-0.16, 0, 0], armR: [0.1, 0.6, -0.9], foreR: [-0.8, 0, 0], thighL: [-0.06, 0.3, 0.3], shinL: [0.14, 0, 0], thighR: [-0.34, -0.4, -0.3], shinR: [0.7, 0, 0] }, hips: [0, -0.86, -0.8] },
      { t: 0.32, ease: 'io', r: { hips: [-0.75, 0.15, 0.08], chest: [0.35, 0, 0], spine: [0.45, 0, 0], head: [0.35, 0, 0], armL: [0.9, 0, 0.4], foreL: [-0.2, 0, 0], armR: [0.6, 0, -0.4], foreR: [-0.6, 0, 0], thighL: [-0.95, 0, 0.2], shinL: [1.5, 0, 0], footL: [0.1, 0, 0], thighR: [-0.55, 0, -0.15], shinR: [0.9, 0, 0] }, hips: [0, -0.77, -0.62] },
      { t: 0.62, ease: 'io', r: { hips: [0.3, 0.05, 0], chest: [0.4, 0, 0], spine: [0.3, 0, 0], head: [-0.2, 0, 0], armL: [-0.8, 0, 0.3], foreL: [-0.5, 0, 0], armR: [-0.3, 0, -0.3], foreR: [-0.9, 0, 0], thighL: [-1.75, 0, 0.12], shinL: [1.95, 0, 0], footL: [-0.4, 0, 0], thighR: [-0.75, 0, -0.1], shinR: [1.9, 0, 0], footR: [0.2, 0, 0] }, hips: [0, -0.5, -0.24] },
      { t: 1, ease: 'out', r: { hips: [0.02, 0, 0], chest: [0.12, 0, 0], spine: [0.06, 0, 0], head: [0, 0, 0], armL: [-0.1, 0, 0.18], foreL: [-0.4, 0, 0], armR: [-0.1, 0, -0.18], foreR: [-0.4, 0, 0], thighL: [-0.15, 0, 0.03], shinL: [0.25, 0, 0], footL: [-0.1, 0, 0], thighR: [0, 0, -0.03], shinR: [0.2, 0, 0], footR: [-0.1, 0, 0] }, hips: [0, -0.03, -0.02] },
    ],
  },
  // up off his face: hands, a knee, and up
  rise_front: {
    dur: 0.95,
    fadeIn: 0.12,
    fadeOut: 0.2,
    keys: [
      { t: 0, r: { hips: [1.54, 0, 0.1], chest: [-0.02, 0, 0.1], head: [-0.15, 0.8, 0], thighL: [-0.05, 0, 0.15], shinL: [0.2, 0, 0], thighR: [0.02, 0, -0.2], shinR: [0.45, 0, 0], armL: [-2.3, 0, 0.7], foreL: [-0.8, 0, 0], armR: [-0.6, 0, -0.8], foreR: [-1.2, 0, 0] }, hips: [0, -0.87, 0.74] },
      { t: 0.34, ease: 'io', r: { hips: [1.15, 0, 0], chest: [-0.15, 0, 0], spine: [-0.1, 0, 0], head: [-0.5, 0, 0], armL: [-1.2, 0, 0.25], foreL: [-0.3, 0, 0], armR: [-1.1, 0, -0.25], foreR: [-0.35, 0, 0], thighL: [-0.95, 0, 0.1], shinL: [1.5, 0, 0], footL: [0.6, 0, 0], thighR: [-0.95, 0, -0.1], shinR: [1.5, 0, 0], footR: [0.6, 0, 0] }, hips: [0, -0.48, 0.36] },
      { t: 0.64, ease: 'io', r: { hips: [0.35, 0, 0], chest: [0.35, 0, 0], spine: [0.2, 0, 0], head: [-0.25, 0, 0], armL: [-0.8, 0, 0.2], foreL: [-0.6, 0, 0], armR: [-0.3, 0, -0.25], foreR: [-0.8, 0, 0], thighL: [-1.65, 0, 0.1], shinL: [1.5, 0, 0], footL: [-0.1, 0, 0], thighR: [-0.25, 0, -0.08], shinR: [1.65, 0, 0], footR: [0.7, 0, 0] }, hips: [0, -0.44, 0.12] },
      { t: 1, ease: 'out', r: { hips: [0.02, 0, 0], chest: [0.12, 0, 0], spine: [0.06, 0, 0], head: [0, 0, 0], armL: [-0.1, 0, 0.18], foreL: [-0.4, 0, 0], armR: [-0.1, 0, -0.18], foreR: [-0.4, 0, 0], thighL: [-0.15, 0, 0.03], shinL: [0.25, 0, 0], footL: [-0.1, 0, 0], thighR: [0, 0, -0.03], shinR: [0.2, 0, 0], footR: [-0.1, 0, 0] }, hips: [0, -0.03, 0.02] },
    ],
  },
  // guard broken: down on one knee, chin on his chest, swaying
  dazed: {
    dur: 1.5,
    loop: true,
    fadeIn: 0.16,
    fadeOut: 0.28,
    keys: [
      { t: 0, r: { hips: [0.1, 0, 0.05], chest: [0.4, 0.1, 0.06], spine: [0.2, 0, 0.04], head: [0.4, -0.15, 0.12], armL: [-0.75, 0, 0.2], foreL: [-0.75, 0, 0], armR: [-0.15, 0, -0.2], foreR: [-0.35, 0, 0], thighL: [-1.55, 0, 0.12], shinL: [1.5, 0, 0], footL: [-0.05, 0, 0], thighR: [-0.02, 0, -0.08], shinR: [1.6, 0, 0], footR: [0.75, 0, 0] }, hips: [0, -0.42, 0] },
      { t: 0.5, ease: 'io', r: { hips: [0.14, 0, -0.05], chest: [0.48, -0.08, -0.06], spine: [0.22, 0, -0.04], head: [0.5, 0.18, -0.14], armL: [-0.8, 0, 0.24], foreL: [-0.7, 0, 0], armR: [-0.25, 0, -0.16], foreR: [-0.4, 0, 0], thighL: [-1.6, 0, 0.14], shinL: [1.5, 0, 0], footL: [-0.05, 0, 0], thighR: [-0.05, 0, -0.06], shinR: [1.6, 0, 0], footR: [0.75, 0, 0] }, hips: [0.015, -0.43, 0.02] },
      { t: 1, ease: 'io', r: { hips: [0.1, 0, 0.05], chest: [0.4, 0.1, 0.06], spine: [0.2, 0, 0.04], head: [0.4, -0.15, 0.12], armL: [-0.75, 0, 0.2], foreL: [-0.75, 0, 0], armR: [-0.15, 0, -0.2], foreR: [-0.35, 0, 0], thighL: [-1.55, 0, 0.12], shinL: [1.5, 0, 0], footL: [-0.05, 0, 0], thighR: [-0.02, 0, -0.08], shinR: [1.6, 0, 0], footR: [0.75, 0, 0] }, hips: [0, -0.42, 0] },
    ],
  },
  // the blade comes across, meets it, and throws it wide
  parry: {
    dur: 0.4,
    fadeIn: 0.02,
    fadeOut: 0.16,
    upper: true,
    keys: [
      { t: 0, r: { chest: [0.02, 0.35, 0], spine: [0, 0.12, 0], armR: [-1.45, 0, 0.45], foreR: [-1.0, 0, 0], armL: [-0.7, 0, 0.3], foreL: [-1.2, 0, 0], head: [0, -0.3, 0] }, hips: [0, -0.05, 0.03] },
      { t: 0.35, ease: 'snap', r: { chest: [0.06, -0.55, 0], spine: [0, -0.2, 0], armR: [-1.35, 0, -1.0], foreR: [-0.45, 0, 0], armL: [-0.2, 0, 0.5], foreL: [-1.0, 0, 0], head: [0, 0.45, 0] }, hips: [0, -0.07, 0.06] },
      { t: 1, r: { chest: [0.03, -0.25, 0], spine: [0, -0.1, 0], armR: [-0.7, 0, -0.5], foreR: [-0.9, 0, 0], armL: [-0.1, 0, 0.3], foreL: [-0.7, 0, 0], head: [0, 0.2, 0] }, hips: [0, -0.03, 0.02] },
    ],
  },
};
