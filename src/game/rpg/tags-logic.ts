// Where a floating tag (a name, a quest mark, a speech bubble) may stand on
// the glass: whole on the screen when it carries words to read, and never
// under the HUD's own pieces. Pure sums, no DOM.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Nothing slides round this one (a banner's strip): a tag that meets it is put out. */
  hard?: boolean;
}

export interface Fit {
  /** Where the middle of the tag's foot goes. */
  x: number;
  y: number;
  /** No clear place within reach of its owner: do not draw it. */
  hide: boolean;
}

/** Clear air kept between a tag and a piece of the HUD. */
export const TAG_GAP = 6;

const meets = (l: number, t: number, r: number, b: number, o: Box): boolean => l < o.right + TAG_GAP && r > o.left - TAG_GAP && t < o.bottom + TAG_GAP && b > o.top - TAG_GAP;

/**
 * Place a tag `w` wide and `h` tall that hangs centred above the point (x, y).
 * `whole` keeps it inside `safe` (a bubble is words; a bare name may leave by
 * the edge with its owner). It slides sideways off anything in `blocks`, no
 * further than `reach` from its owner, and failing that is hidden.
 */
export function fitTag(x: number, y: number, w: number, h: number, safe: Box, blocks: readonly Box[], whole: boolean, reach: number): Fit {
  let cx = x;
  let by = y;
  const half = w / 2;
  if (whole) {
    if (safe.right - safe.left >= w) cx = Math.max(safe.left + half, Math.min(safe.right - half, cx));
    if (by - h < safe.top) by = Math.min(safe.top + h, safe.bottom);
  }
  // (each slide can land it on the next piece along: a few goes, then give up)
  for (let pass = 0; pass < 3; pass++) {
    let hit: Box | null = null;
    for (const b of blocks) {
      if (meets(cx - half, by - h, cx + half, by, b)) {
        hit = b;
        break;
      }
    }
    if (!hit) return { x: cx, y: by, hide: false };
    if (hit.hard) break;
    const toLeft = hit.left - TAG_GAP - half;
    const toRight = hit.right + TAG_GAP + half;
    const okL = toLeft - half >= safe.left && x - toLeft <= reach;
    const okR = toRight + half <= safe.right && toRight - x <= reach;
    if (!okL && !okR) break;
    cx = okL && (!okR || x - toLeft <= toRight - x) ? toLeft : toRight;
  }
  return { x: cx, y: by, hide: true };
}

/** Sort by distance in place. Two trade places only when the nearer is so by more than `slack` metres. */
export function nearestFirst(list: { dist: number }[], slack: number): void {
  for (let i = 1; i < list.length; i++) {
    const t = list[i]!;
    let j = i;
    for (; j > 0 && t.dist < list[j - 1]!.dist - slack; j--) list[j] = list[j - 1]!;
    list[j] = t;
  }
}
