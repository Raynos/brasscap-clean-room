// Ladder numbers, free of the renderer.

export const CLIMB = { up: 2.7, down: 3.6, slide: 11.5, slideAccel: 26, rung: 0.62, mount: 0.32 } as const;

/** Speed down a ladder while sliding: quick to build, hard braking in the last metre and a half. */
export function slideSpeed(v: number, left: number, dt: number): number {
  const brake = Math.sqrt(2 * 40 * Math.max(0, left) + 4);
  return Math.min(CLIMB.slide, brake, v + CLIMB.slideAccel * dt);
}
