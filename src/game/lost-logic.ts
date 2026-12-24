// The browser may take the graphics chip away at any moment: a phone does it
// to a page in the background, or when memory runs short. Everything drawn is
// gone then and only a fresh page brings it all back. What to do about it, as
// rules: save, come straight back to where he stood, and if it keeps
// happening ask for less of the chip, and wait longer between tries.

export const LOST = {
  /** Losses further back than this are forgotten, ms. */
  memory: 5 * 60_000,
  /** This many within that time: no more coming back at once (a page that loads and dies for ever is worse than a button). */
  asks: 3,
  /** After that a lost card is asked for again this much later, ms. */
  wait: 12_000,
  /** The picture's scale after one loss, two, and more. */
  scale: [1, 0.8, 0.65, 0.6],
} as const;

export const LOST_KEY = 'brasscap.lost';

/** The losses still counted, from what the last page left behind. */
export function lossesFrom(text: string | null, now: number): number[] {
  try {
    const a: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(a) ? a.filter((t): t is number => typeof t === 'number' && t <= now && now - t < LOST.memory) : [];
  } catch {
    return [];
  }
}

/** With `losses` (this one among them): does the page come back of itself? */
export const comesBack = (losses: readonly number[]): boolean => losses.length < LOST.asks;

/** How sharp the picture starts after them. */
export const scaleAfter = (losses: readonly number[]): number => LOST.scale[Math.min(losses.length, LOST.scale.length - 1)]!;

/** The address that plays on from the save, keeping a forced touch layout, a chosen look and the like. */
export function backTo(path: string, search: string): string {
  const q = new URLSearchParams(search);
  // (a new game's address would wipe or replay; the save has what came of it)
  for (const k of ['ride', 'new', 'title', 'drifter', 'back']) q.delete(k);
  q.set('back', '1');
  return `${path}?${q.toString()}`;
}
