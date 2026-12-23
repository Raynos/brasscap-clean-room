// Two in one picture when the foe is over his head or under his feet: a
// vulture hovering above the top edge, a gunman below the ledge he stands on.
// How far the view tilts and how much longer the arm gets. Pure numbers: no
// three.js, no DOM. camera.ts does the casting and the easing.

export const TILT = {
  /**
   * The part of the picture the two are kept in, as shares of half its height
   * over and under the middle: clear of the name at the top and the hotbar at
   * the bottom, and on a tall screen of the tracker and the thumbs.
   */
  top: 0.74,
  bottom: 0.62,
  topTall: 0.6,
  bottomTall: 0.5,
  /** Rate it eases at, per second. */
  rate: 4.5,
  /** It holds still while the thumb moves the view, and this long after, seconds. */
  rest: 0.45,
  /** The most the arm grows to take in both, metres. */
  longer: 3.4,
} as const;

/** How high on a foe `height` metres tall counts as seeing him: the whole of a man, most of something huge. */
export const foeTop = (height: number): number => (height <= 2.6 ? height * 0.9 : 2.34 + (height - 2.6) * 0.45);

/**
 * The least change of `pitch` that has everything from `low` to `high`
 * (elevations at the lens, radians) in the part of the picture kept for them.
 * `half` is half the lens's upright width. More than fits: the middle of it,
 * and `over` says by how much (radians; less than none is room to spare).
 */
export function tiltFor(pitch: number, low: number, high: number, half: number, tall: boolean): { pitch: number; over: number } {
  const t = Math.tan(half);
  const up = Math.atan((tall ? TILT.topTall : TILT.top) * t);
  const down = Math.atan((tall ? TILT.bottomTall : TILT.bottom) * t);
  const least = high - up;
  const most = low + down;
  if (least > most) return { pitch: (least + most) / 2, over: least - most };
  return { pitch: Math.min(most, Math.max(least, pitch)), over: least - most };
}

/**
 * How long the arm must be for both to fit: from `want` up. He stands at the
 * end of it, `up` radians under the lens; the lens is `root` metres over his
 * feet and rises with the arm; the foe's feet are `rise` metres over his, his
 * top `top` metres over them, `ahead` metres off along the view (behind him:
 * less than none) and `across` to the side.
 */
export function armFor(want: number, up: number, root: number, rise: number, top: number, ahead: number, across: number, half: number, tall: boolean): number {
  const s = Math.sin(up);
  const c = Math.cos(up);
  let L = want;
  for (; L < want + TILT.longer; L += 0.4) {
    const y = root + L * s;
    const near = Math.max(0.4, L * c);
    const far = Math.max(0.4, Math.hypot(near + ahead, across));
    const a = Math.atan2(0.5 - y, near);
    const b = Math.atan2(1.8 - y, near);
    const p = Math.atan2(rise + top * 0.3 - y, far);
    const q = Math.atan2(rise + top - y, far);
    if (tiltFor(0, Math.min(a, p), Math.max(b, q), half, tall).over <= 0) break;
  }
  return Math.min(L, want + TILT.longer);
}

/**
 * The foe the fight is with never goes to a ghost: he is what the picture is
 * of. The arm swings aside for him (director-logic.ts `partSwing`), and only
 * against the lens itself, where he would be all there is, does he fade.
 * `near`: metres from the lens to his surface.
 */
export const FOE = { gone: 0.15, whole: 0.6 } as const;
export function foeAlpha(near: number): number {
  const t = Math.min(1, Math.max(0, (near - FOE.gone) / (FOE.whole - FOE.gone)));
  return t * t * (3 - 2 * t);
}
