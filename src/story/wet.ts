// Out of the river: cloth that is dark and shines, and dries from the
// shoulders down in the first two minutes after (chars/folk/mats.ts `uWet`).
import type { Humanoid } from '../chars/humanoid';

/** From the bank to dry, seconds. */
export const DRY = 130;

/** How wet: 1 is just out of it, 0 is dry. A body of the old kind does not show it. */
export function soak(h: Humanoid | null | undefined, k: number): void {
  const u = h?.material.uniforms.uWet;
  if (u) u.value = k;
}

/** Goes on drying after the scene (Story.goOn). `who` is asked each time: a body may be changed for its better one. */
export class Drying {
  private t = 0;
  constructor(private readonly who: () => (Humanoid | null | undefined)[]) {}
  update(dt: number): boolean {
    this.t += dt;
    // (it drips for a while before it dries)
    const k = Math.max(0, 1 - Math.max(0, this.t - 12) / (DRY - 12));
    for (const h of this.who()) soak(h, k);
    return k > 0;
  }
  dispose(): void {
    for (const h of this.who()) soak(h, 0);
  }
}
