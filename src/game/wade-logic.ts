// The Sorrow, on foot. Its bed lies four metres down, and there was nothing to
// keep the drifter off it: they ran along the bottom as if it were dry, with
// the water for a sky. Now the river bears them at the chest, slows them, and
// the lens stays over it. Pure: the heights are passed in.

/** How deep a drifter goes in, m of water over their boots. */
export const WADE = { deep: 1.15, from: 0.3, slow: 0.4, lens: 0.35 } as const;

/**
 * The height of the feet of somebody at `y`, over a bed at `bed`, in a river
 * whose surface is at `surface`: their own, or as deep as they sink. Whoever
 * is under the bed is in a mine, where the river does not run.
 */
export function borne(y: number, bed: number, surface: number): number {
  const floor = surface - WADE.deep;
  return bed < floor && y < floor && y > bed - 1 ? floor : y;
}

/** How fast they go for their feet at `y`: 1 on the bank, a good third less at the chest. */
export function wadePace(y: number, bed: number, surface: number): number {
  if (y < bed - 1) return 1;
  const u = Math.min(1, Math.max(0, (surface - y - WADE.from) / (WADE.deep - WADE.from)));
  return 1 - WADE.slow * u * u * (3 - 2 * u);
}

/** The lens at `y` over a bed at `bed`: never under the water. */
export function overWater(y: number, bed: number, surface: number): number {
  return bed < surface && y > bed - 1 ? Math.max(y, surface + WADE.lens) : y;
}
