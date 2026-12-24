// Ma Hobb sends her own wharf up, a row of kegs at a time: where the rows
// stand, how the spark runs, and what ground is left. No three.js, no DOM.

/** The deck of the Landing (world/houses.ts, wharf). */
export const DECK = { x0: 78, x1: 96, z0: 328, z1: 342, y: 18.2 } as const;
/** Shares of her health: the first row, the kegs she rolls, the second row, the keg on the chain, the last of it. */
export const HOBB_AT = { first: 0.66, rolls: 0.5, second: 0.33, chain: 0.18, last: 0.05 } as const;

/** The kegs she rolls (`mark`: seconds each one's mark is on the boards before it goes off there): how many, seconds before the first and between two, how fast (m/s), how near one goes off and how far it rolls, how wide it blows, from how near it is sent back, and how long she is open when one goes up beside her. */
export const ROLL = { n: 5, warns: 1.3, every: 1.05, speed: 6, near: 1.3, mark: 1.15, far: 17, blast: 2.6, kick: 2.6, open: 4 } as const;

/** The keg on the drifter's ankle: seconds in its fuse, metres of chain, the share of their pace it takes, and how near the water is near enough. */
export const CHAIN = { fuse: 14, long: 2, heavy: 0.62, wet: 1.7 } as const;
/** The two ways across what is left of the deck, clear of the cage and the table: where the drifter finds it on his ankle, and where the rain butt stands. */
export const WALKS: readonly { from: { x: number; z: number }; to: { x: number; z: number } }[] = [
  { from: { x: 81, z: 336.2 }, to: { x: 90.2, z: 330 } },
  { from: { x: 89.6, z: 330.8 }, to: { x: 79.6, z: 337.6 } },
];
export const BUTTS = WALKS.map((w) => w.to);
/** Where she stands to roll them, the one furthest from the drifter. */
export const ROLLS_FROM: readonly { x: number; z: number }[] = [{ x: 81, z: 330 }, { x: 90, z: 330 }, { x: 81, z: 340 }, { x: 89.5, z: 340 }];
/** The cage in the middle of her deck: no shot of it is taken through the bars. */
export const CAGE = { x: 87.5, z: 335.5, r: 1.5 } as const;

export interface Row {
  /** The kegs, in the order the spark comes to them, and where the match is lit. */
  kegs: readonly { x: number; z: number }[];
  from: { x: number; z: number };
  /** The strip of deck that goes with them. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const line = (n: number, x: number, z: number, dx: number, dz: number) => Array.from({ length: n }, (_, i) => ({ x: x + dx * i, z: z + dz * i }));

/** The river side first, then the front of it. What is left is her end, with the cage: about half. */
export const ROWS: readonly Row[] = [
  { kegs: line(7, 94.7, 330.4, 0, 1.45), from: { x: 90.4, z: 329.4 }, x0: 91.4, x1: 96, z0: 328, z1: 342 },
  { kegs: line(6, 90.4, 341, -2.1, 0), from: { x: 91, z: 337.6 }, x0: 78, x1: 91.4, z0: 338.8, z1: 342 },
];

export const MATCH = {
  /** Seconds the spark takes to the first keg, and from one keg to the next. */
  runs: 1.5, step: 0.13,
  /** In the open fight it is slower: time to look down, see where it is going and get off. */
  slow: 2.6,
  /** A keg's own blast, m. */
  blast: 3.2,
} as const;

/** Seconds after the match is lit at which keg `i` goes. */
export const goes = (i: number, runs: number): number => runs + i * MATCH.step;

export function inStrip(r: Row, x: number, z: number, grow = 0): boolean {
  return x > r.x0 - grow && x < r.x1 + grow && z > r.z0 - grow && z < r.z1 + grow;
}

/** The nearest place out of the strips that are gone, `inset` metres clear of them and of the deck's own edge. */
export function offFire(gone: number, x: number, z: number, inset: number): { x: number; z: number } {
  const x1 = (gone > 0 ? ROWS[0]!.x0 : DECK.x1) - inset;
  const z1 = (gone > 1 ? ROWS[1]!.z0 : DECK.z1) - inset;
  return { x: Math.min(x, x1), z: Math.min(z, z1) };
}
