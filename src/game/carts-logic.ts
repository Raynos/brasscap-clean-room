// The ore cart's rules, free of the renderer so they can be tested: how the
// grade pulls, what the brake and a lifted wheel cost, when a curve tips her.

export const CART = {
  /** Pull of the grade, m/s² per unit of sin(slope). A little over true: it should feel like falling. */
  gravity: 14,
  roll: 0.35,
  drag: 0.011,
  brake: 11,
  /** Speed the push-off gives. */
  push: 4,
  /** Sideways pull (v² × curvature) the tub takes sitting square, leaning in, and leaning the wrong way. */
  hold: 5.2,
  holdLean: 12.5,
  holdWrong: 3.2,
  /** What a lifted wheel costs, m/s² at full tip. */
  scrub: 12,
  /** The sand drag at the bottom starts this far from the buffer. */
  runout: 17,
  /** Where the tub stands at the top, and where the buffer stops it short of the end. */
  top: 3,
  stopShort: 2.6,
} as const;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** How far over the limit the tub is, 0 (wheels down) .. 1 (on two wheels). `lean` +1 = right, `turn` > 0 = the line bends right. */
export function cartTip(v: number, turn: number, lean: number): number {
  const need = v * v * Math.abs(turn);
  const into = clamp(lean * Math.sign(turn), -1, 1);
  const hold = into >= 0 ? CART.hold + (CART.holdLean - CART.hold) * into : CART.hold + (CART.hold - CART.holdWrong) * into;
  return clamp((need - hold) / 4, 0, 1);
}

/** Acceleration along the line. `sin` is the grade (positive downhill). */
export function cartAccel(v: number, sin: number, brake: boolean, tip: number): number {
  let a = CART.gravity * sin - CART.drag * v * v;
  if (v > 0.05) a -= CART.roll + (brake ? CART.brake : 0) + CART.scrub * tip;
  return a;
}

/** The speed limit of the sand drag `left` metres short of the buffer. */
export function runoutSpeed(left: number): number {
  return Math.sqrt(Math.max(0, 2 * 9.5 * left)) + 0.4;
}
