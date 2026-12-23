// Beats and places the scenes (scenes.ts, data) and their sets (code) share.
// Numbers only: the tests read them in node.

/** The whistle cord in the cab, in the engine's own space: where a hand comes to it at the height of a chin. */
export const CORD = { x: -0.3, y: 3.02, z: -1.62 } as const;

/** 2. Up the wall, seconds from the lever: the lever, the cage from the side, the player's own look, the street (the ride takes 17.2: a test). */
export const LIFT = { side: 3.9, own: 7.8, crest: 14.8, top: 17.6, end: 23.6 } as const;

/** 6. Daylight: the lens at the rim, out over the river, round to the portal; the ride is the player's again. */
export const DAYLIGHT = { out: 3, train: 5, end: 8.6 } as const;

/** 8. The empty chain, seconds: the coach, the cab door, the cuff, the drifter, outside; then, after that cut, their call and the canyon's. */
export const EMPTY = { door: 3.0, cuff: 5.8, you: 9.1, out: 11.6, end: 18.0, call: 0.45, echo: 3.1 } as const;

/** 1. Thrown off the train: when each picture comes. */
export const HAND = { you: 2.9, sam: 4.1, bess: 5.5, blow: 7.5, drop: 8.5, black: 10.5 } as const;

/**
 * Down the aisle of the coach, seen three times: nine on one chain (1), the benches empty and the cuffs open (8),
 * full and nobody chained (13). One lens: high in the glass of the end door, and in until its frame has left the
 * picture. Long enough to count to nine.
 */
export const COACH = {
  laid: { in: 'coach', from: [0.08, 2.92, -5.95], look: [-0.03, 2.42, 0.6], to: [0.04, 2.92, -5.5], sway: 0.006 },
  fov: 38,
  tall: 72,
  secs: 4.6,
} as const;
