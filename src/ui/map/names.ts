// Where the names stand on the map. No two lie on each other, and none lies on
// a mark, a pin, a diamond or the buttons: each has six places round its own
// mark and takes the first clear one, the more important first and the nearer
// of two alike. A name with no clear place waits for the wheel: zoomed in, its
// mark has room about it. Rails and the drawn way are only kept clear of where
// there is a choice.

export interface Box { x0: number; y0: number; x1: number; y1: number }

export interface Name {
  /** Its mark, and how far out the mark reaches (CSS px). */
  x: number;
  y: number;
  r: number;
  /** The words' width. */
  w: number;
  /** 0 goes first. */
  rank: number;
  /** From the drifter: of two alike the nearer goes first. */
  far: number;
}

/** Half a line's height, with a little air. */
export const HALF = 10;
const AIR = 4;

const hits = (a: Box, b: Box): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** A name's box when its words begin at `lx`, on the line `ly`. */
export function nameBox(n: Pick<Name, 'w'>, lx: number, ly: number): Box {
  return { x0: lx - AIR, y0: ly - HALF, x1: lx + n.w + AIR, y1: ly + HALF };
}

/** The six places round a mark, best first. */
function places(n: Name): [number, number][] {
  const right = n.x + n.r + 6, left = n.x - n.r - 6 - n.w, mid = n.x - n.w / 2, off = n.r + HALF + 2;
  return [[right, n.y], [left, n.y], [mid, n.y + off], [mid, n.y - off], [right - 4, n.y + off], [right - 4, n.y - off]];
}

/**
 * For each name where its words begin and on what line, or null where it has to wait. `solid`: what no name may
 * lie on. `lines`: points (x, y, x, y ...) of what it rather would not. `W`, `H`: the sheet.
 */
export function placeNames(names: readonly Name[], solid: readonly Box[], lines: readonly number[], W: number, H: number): ({ x: number; y: number } | null)[] {
  const out: ({ x: number; y: number } | null)[] = names.map(() => null);
  const taken = [...solid];
  const order = names.map((_, i) => i).sort((a, b) => names[a]!.rank - names[b]!.rank || names[a]!.far - names[b]!.far || a - b);
  for (const i of order) {
    const n = names[i]!;
    let best: Box | null = null, bestCost = Infinity;
    const at = places(n);
    for (let p = 0; p < at.length && p < bestCost; p++) {
      const [lx, ly] = at[p]!;
      const b = nameBox(n, lx, ly);
      if (b.x0 < 0 || b.x1 > W || b.y0 < 1 || b.y1 > H - 1 || taken.some((t) => hits(b, t))) continue;
      let crossed = 0;
      for (let q = 0; q < lines.length; q += 2) if (lines[q]! > b.x0 && lines[q]! < b.x1 && lines[q + 1]! > b.y0 && lines[q + 1]! < b.y1) crossed++;
      const cost = p + (crossed ? 4 + Math.min(4, crossed / 4) : 0);
      if (cost >= bestCost) continue;
      bestCost = cost;
      best = b;
    }
    if (!best) continue;
    taken.push(best);
    out[i] = { x: best.x0 + AIR, y: best.y0 + HALF };
  }
  return out;
}
