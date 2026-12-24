// The opening, in sums: where the train starts, when somebody shouts DOWN, and
// what a fall costs before the hand on the cord has been seen (nothing).

/** How fast the train is held through the opening, m/s. */
export const RUN = 13;
/**
 * From the first step on the roof to the tunnel mouth (s). Long enough that somebody finding their
 * feet has met the first of them in the open, over the river: the dark is the second beat, not the
 * first. (At 24 a stranger's first fight in the game was in the tunnel.)
 */
export const TO_TUNNEL = 36;
/** The shout comes this long before the mouth reaches you (s). */
export const WARN = 2.6;
/** A roll this recently is down (s). */
export const DOWN_FOR = 1.3;
/** Down here a body can never go under this share of its health: the river is the only way off. */
export const FLOOR = 0.35;
/**
 * Off the car this long and you are caught; or `past` under the lowest deck there is still to land on (a
 * flatcar's is nearly three metres under a coach's roof, and is no fall); or, with no deck under you, this far
 * `under` where you stood. (On top of the freight is not off; on a rock the train has gone on from is.)
 */
export const CAUGHT = { secs: 2.5, past: 0.5, under: 2.2, ground: 1.2, away: 16 } as const;
/** Caught this often at one gap, and the hint says how it is done. */
export const TELL = 2;

/** Where to put the head of the train so a rider `behind` it meets the tunnel mouth at `mouth` in TO_TUNNEL. */
export const startS = (mouth: number, behind: number, L: number): number => (((mouth + behind - RUN * TO_TUNNEL) % L) + L) % L;

/** Metres from a rider at `s` along the line to a mark ahead of them, round the loop. */
export const ahead = (s: number, mark: number, L: number): number => (((mark - s) % L) + L) % L;

/** The mouth goes over: were they down for it? A flatcar's deck is low enough already. */
export const ducked = (sinceRoll: number, onRoof: boolean): boolean => !onRoof || sinceRoll <= DOWN_FOR;

/** Is this body lost to the roof, and due to be hauled back onto it? */
export function lost(o: { riding: boolean; offFor: number; under: number; grounded: boolean; away: number; /** Height over the lowest deck left to land on, if one is. */ over?: number | null }): boolean {
  if (o.riding) return false;
  if (o.grounded) return o.under > CAUGHT.ground || (o.offFor > CAUGHT.secs && o.away > CAUGHT.away);
  return o.offFor > CAUGHT.secs || (o.over == null ? o.under > CAUGHT.under : o.over < -CAUGHT.past);
}

/**
 * Somebody who has not moved since the picture came up, or stands with nobody near: a voice from the coach at
 * `call` seconds, and at `come` the nearest of the lookouts sets out for them over the roofs.
 */
export const IDLE = { call: 6.5, come: 10 } as const;

export type OpeningMode = 'roof' | 'river';
/** Which opening a page gets: the roof, or straight to the bank with `?opening=river`. Null: none, a tool wants the world. */
export function openingFor(search: string, step: number): OpeningMode | null {
  if (step !== 0) return null;
  const q = new URLSearchParams(search);
  const asked = q.get('opening');
  if (asked === 'river' || asked === 'roof') return asked;
  if (asked) return null;
  // (a tool's address: a place, a level, a camera, an empty world)
  for (const k of ['at', 'poi', 'fly', 'look', 'lvl', 'gear', 'peace', 'train', 'horse', 'unlock', 'bench', 'title']) if (q.has(k)) return null;
  return 'roof';
}
