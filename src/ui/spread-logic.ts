// Labels in a fight kept apart on the glass: the logic half. Floating numbers
// spawn at the point of a blow, and in a scrum several blows land at one
// point (two numbers once read as one, "10" and "0" as "100"); name plates
// of foes standing one behind another lay over each other. Pure sums, no DOM.

export interface Rect {
  /** Centre x, centre y (numbers) or foot y (plates), width and height, in screen pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Clear air kept between two labels. */
export const LABEL_GAP = 4;

/**
 * Where a new number goes, given the live ones: its own point if that is
 * clear, else the first clear place along a fan to either side and up. `k`
 * scales the fan (1 on a phone, the desktop's type size over the phone's).
 * Always whole on the screen (`sw` by `sh`, `pad` from the edge).
 */
export function placeNumber(x: number, y: number, w: number, h: number, live: readonly Rect[], sw: number, sh: number, k = 1, pad = 6): { x: number; y: number } {
  const dx = Math.max(w, 34 * k) * 0.75 + LABEL_GAP;
  const dy = h + LABEL_GAP;
  const fan: [number, number][] = [
    [0, 0],
    [dx, -dy * 0.35],
    [-dx, -dy * 0.35],
    [0, -dy],
    [dx, -dy * 1.35],
    [-dx, -dy * 1.35],
    [dx * 2, 0],
    [-dx * 2, 0],
    [0, -dy * 2],
  ];
  const clampX = (v: number): number => (sw - 2 * pad >= w ? Math.max(pad + w / 2, Math.min(sw - pad - w / 2, v)) : v);
  const clampY = (v: number): number => Math.max(pad + h / 2, Math.min(sh - pad - h / 2, v));
  let best = { x: clampX(x), y: clampY(y) };
  let bestHit = Infinity;
  for (const [ox, oy] of fan) {
    const cx = clampX(x + ox);
    const cy = clampY(y + oy);
    let hit = 0;
    for (const o of live) {
      const ix = (w + o.w) / 2 + LABEL_GAP - Math.abs(cx - o.x);
      const iy = (h + o.h) / 2 + LABEL_GAP - Math.abs(cy - o.y);
      if (ix > 0 && iy > 0) hit += ix * iy;
    }
    if (hit === 0) return { x: cx, y: cy };
    if (hit < bestHit) {
      bestHit = hit;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

/**
 * Name plates stacked so none lies over another: in the order given (the
 * nearest foe first, who keeps his place), each later plate that would
 * cover one already placed is lifted above it. A plate hangs above its foot
 * point (`y` is its bottom). Returns how far each is lifted.
 */
export function stackPlates(plates: readonly Rect[]): number[] {
  const lift: number[] = [];
  const placed: Rect[] = [];
  for (const p of plates) {
    let y = p.y;
    // (lifting over one can land it on the next: a few goes)
    for (let pass = 0; pass < 6; pass++) {
      const hit = placed.find((o) => Math.abs(p.x - o.x) < (p.w + o.w) / 2 + LABEL_GAP && y > o.y - o.h - LABEL_GAP && y - p.h < o.y + LABEL_GAP);
      if (!hit) break;
      y = hit.y - hit.h - LABEL_GAP;
    }
    lift.push(p.y - y);
    placed.push({ ...p, y });
  }
  return lift;
}

/** A label `w` wide centred at x, kept whole on a screen `sw` wide (`pad` from either edge). */
export function clampLabel(x: number, w: number, sw: number, pad = 6): number {
  if (sw - 2 * pad < w) return x;
  return Math.max(pad + w / 2, Math.min(sw - pad - w / 2, x));
}

/** A stream's blows on one foe, told as one number that counts up. */
export interface Tally {
  of: object;
  sum: number;
  /** One of them was a critical: the number is gold from then on. */
  gold: boolean;
}

/** A foe the stream has left this long gets a new number when it comes back (s). */
export const TALLY_GAP = 0.6;

/**
 * The live number a stream's next blow on `of` belongs to, with the blow added;
 * none if it needs a number of its own. Eight a second, each with its own, lay
 * over each other above one man's head ("26" and "25" read "225").
 */
export function countUp<N extends { live: boolean; t: number; tally?: Tally }>(nums: readonly N[], of: object, amount: number, gold: boolean): N | null {
  const n = nums.find((x) => x.live && x.tally?.of === of && x.t < TALLY_GAP);
  if (!n) return null;
  n.tally!.sum += amount;
  n.tally!.gold ||= gold;
  return n;
}
