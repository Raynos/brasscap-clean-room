// Bess tears the train in two: the numbers of it. No three.js, no DOM.
// (The piece itself: bess-cut.ts.)

/** Her health, as a share: as far down as she goes on the red boxcar; while she is out of reach; and at the last blow. */
export const BESS_AT = { tears: 0.42, apart: 0.31, last: 0.06 } as const;

export const CUT = {
  /** Metres between the tender and the red boxcar as the drifter gets his feet back, the least and the most of it after that, and the seconds of one breath of it. */
  least: 4.3,
  most: 12.6,
  breath: 9,
  /** Taken in stride at a run, or jumped with room to spare: any wider and it is a fall. */
  leap: 5.6,
  /** A rope reaches this far, from this near the end of the roof, this long after she has torn it. */
  rope: 15,
  edge: 4.5,
  ropeAfter: 2.2,
  /** Metres a car left behind falls back at most, and how fast it goes and how fast it comes home, m/s. */
  far: 95,
  drop: 11,
  home: 9,
} as const;

/** Metres between the halves `t` seconds after the drifter has his feet back: she labours, and the loose half runs on. */
export function gapAt(t: number): number {
  const mid = (CUT.least + CUT.most) / 2;
  return mid - (mid - CUT.least) * Math.cos((Math.PI * 2 * Math.max(0, t)) / CUT.breath);
}

/** When each car behind the red boxcar burns through its coupling, seconds: from the back, two by two, then one. */
export const DROPS: readonly { cars: readonly number[]; at: number }[] = [
  { cars: [7, 6], at: 4 },
  { cars: [5, 4], at: 9 },
  { cars: [3], at: 14 },
];

/**
 * How far along the red boxcar's roof the fire has come, in the car's own metres (it runs from -4.95 to 4.95), `t`
 * seconds in. It stops short: there is always room to stand, and time to think.
 */
export const FIRE = { from: 3, pace: 0.62, stops: 0.9, back: -4.95 } as const;
export function fireAt(t: number): number {
  return Math.min(FIRE.stops, FIRE.back + Math.max(0, t - FIRE.from) * FIRE.pace);
}

/** Out of the rock is where it wants to be seen: she waits this long for the end of a tunnel, seconds, and no longer. */
export const DAYLIGHT = 5;

/** Can the gap be leapt now, or will it be in a moment? */
export const leapable = (gap: number): boolean => gap <= CUT.leap;

/** A car's way home or away: how far back it is after `dt`, going to `to` at no more than `pace`. */
export function draw(lag: number, to: number, pace: number, dt: number): number {
  return lag < to ? Math.min(to, lag + pace * dt) : Math.max(to, lag - pace * dt);
}
