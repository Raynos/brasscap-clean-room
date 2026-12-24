/** Where a thing on the screen is. */
export interface Box { left: number; right: number; top: number; bottom: number }

/** How far down words must go to be clear of the cards they would lie on or touch: 0 where they are clear as they are. */
export function below(words: Box, cards: readonly Box[], gap: number): number {
  let y = 0;
  // (from the top down: clear of one card, they may come to lie on the next)
  for (const c of [...cards].sort((a, b) => a.top - b.top))
    if (c.bottom > c.top && c.right > words.left && c.left < words.right && c.bottom + gap > words.top + y && c.top < words.bottom + y) y = c.bottom + gap - words.top;
  return y;
}
