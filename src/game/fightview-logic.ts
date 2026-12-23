// How a fight is shown. Pure numbers: no three.js, no DOM.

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
