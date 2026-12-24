// Bess tears the train in two: the numbers of it. No three.js, no DOM.
// (The piece itself: bess-cut.ts.)

/**
 * Her health, as a share: at `tears` she is ready to do it, and does it at the next good place; no lower than `waits`
 * before that, `apart` while she is out of reach, and `last` till the last blow.
 */
export const BESS_AT = { tears: 0.55, waits: 0.2, apart: 0.16, last: 0.06 } as const;

/** The same where she also knocks him over the side (bess-side.ts): there is more of her left to do it with. */
export const BESS_MORE = { waits: 0.36, apart: 0.32 } as const;

/**
 * Over the side of her tender. `at`: her health as she does it. The edge he hangs from (x, y, and how far either way of
 * the middle), how far under his hands his boots are, how fast he goes along it (m/s). Her blows: seconds between two,
 * the warning, how wide, what one costs him, how fast she walks over him before it. `dodges` of them missed, or `most`
 * in all, and the maul is stuck for `stuck` seconds; the climb takes `climbs`, and she is open for `open` after it.
 */
export const SIDE = {
  at: 0.17, x: 1.56, y: 2.75, end: 2.4, reach: 2.02, shimmy: 1.7,
  between: 1, warns: 1.15, wide: 0.65, hurts: 0.55, walks: 2.4, stands: 0.78,
  dodges: 2, most: 4, stuck: 5, climbs: 0.55, open: 4, waits: 8,
} as const;

export const CUT = {
  /** Metres between the tender and the red boxcar as the drifter gets his feet back, the least and the most of it after that, and the seconds of one breath of it. */
  least: 4.4,
  most: 12.6,
  breath: 9,
  /** Taken in stride at a run, or jumped with room to spare: any wider and it is a fall. */
  leap: 5.6,
  /** A rope reaches this far, from this near the end of the roof, this long after she has torn it. */
  rope: 15,
  edge: 4.5,
  ropeAfter: 1.4,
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
  { cars: [7, 6], at: 2.5 },
  { cars: [5, 4], at: 6.5 },
  { cars: [3], at: 11 },
];

/**
 * How far along the red boxcar's roof the fire has come, in the car's own metres (it runs from -4.95 to 4.95), `t`
 * seconds in. It stops short: there is always room to stand, and time to think.
 */
export const FIRE = { from: 0, pace: 0.5, stops: 0.9, back: -4.95 } as const;
export function fireAt(t: number): number {
  return Math.min(FIRE.stops, FIRE.back + Math.max(0, t - FIRE.from) * FIRE.pace);
}

export const PLACE = {
  /** The coupling behind her tender is this far behind the head of the train, m. */
  hitch: 17.4,
  /** The pin goes this long after she lifts the maul (s), and that has to be over the drop: from this far before a trestle to this far on to it, m. */
  breaks: 1, before: 1, after: 9,
  /** Speeds, m/s: making for the place, tearing it, and on after that with half a train behind the fire. */
  toward: 21, tearing: 13, after_it: 10,
} as const;

/** Is this the place: will the coupling be on the near end of a trestle as the pin goes? */
export function overDrop(s: number, spans: readonly { kind: string; s0: number; s1: number }[], length: number): boolean {
  const at = s - PLACE.hitch + PLACE.tearing * PLACE.breaks;
  return spans.some((p) => p.kind === 'trestle' && [at, at + length, at - length].some((q) => q > p.s0 - PLACE.before && q < p.s0 + PLACE.after));
}

/** Can the gap be leapt now, or will it be in a moment? */
export const leapable = (gap: number): boolean => gap <= CUT.leap;

/** A car's way home or away: how far back it is after `dt`, going to `to` at no more than `pace`. */
export function draw(lag: number, to: number, pace: number, dt: number): number {
  return lag < to ? Math.min(to, lag + pace * dt) : Math.max(to, lag - pace * dt);
}
