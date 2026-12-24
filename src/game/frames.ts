// The game steps once a frame, and a frame is a twentieth of a second on an old
// phone and a two-hundredth on a desk. Everything was tuned at sixty a second;
// what is here comes to the same at any rate, and to exactly the old numbers at
// sixty (frames.test.ts plays it at five rates). Pure.

const AT = 1 / 60;

/**
 * Something falling steps its speed first (v -= g dt) and then its place (y += v dt): the longer the frame, the
 * lower a jump. Add this to that step, m, and it is where sixty frames a second would have had it.
 */
export const fall = (g: number, dt: number): number => 0.5 * g * dt * (dt - AT);

/**
 * A push that dies away by exp(-k dt) after each step: the place moves by the push times this (s) and not times dt,
 * or a long frame carries it a fifth further.
 */
export const coast = (k: number, dt: number): number => ((1 - Math.exp(-k * dt)) / (1 - Math.exp(-k * AT))) * AT;

/** The share of the way to go this frame, for what went `share` of it each frame at sixty. */
export const ease = (share: number, dt: number): number => 1 - (1 - share) ** (dt / AT);

/** The chance this frame, for what was thrown for each frame at sixty with the chance `p`: as many a second. */
export const often = (p: number, dt: number): number => (p >= 1 ? dt / AT : ease(p, dt));
