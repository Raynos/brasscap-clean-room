// The lid on the plain beside the canyon's further reaches.
//
// The plain is drawn first and leaves no depth, so that every real thing covers it. But a canyon goes down
// through it: from the Mission one looked over 100 m of plain and saw, through it, the canyon's far wall down
// to the river. The rock has only 27 m of ground of its own along the rim. The rest of that ground is this:
// the plain's own triangles, a little lower, drawn after the plain and before the rock, as depth alone.
//
// Pure: no DOM, no renderer (farland.ts makes the mesh).
import { CANYON_ON, FAR_C, FAR_HALF } from './far';
import { ZONE } from './layout';
import { sampleSpline } from './spline';

/** The lid ends this far outside the rim, metres. (The rock's own ground reaches 27 m out, and the true rim wanders 12 m either way.) */
export const LID_RIM = 14;
/** How far out from a rim it goes, and how far under the plain it lies. */
const REACH = 700;
const UNDER = 3;

const span = (x: number, z: number): number => Math.sqrt(x * x + z * z);

type Corner = readonly [x: number, y: number, z: number, rim: number];

/** How far a place is outside one of the canyon's further reaches (0 the east one, 1 the west; less than 0: over it). */
export function outsideRim(side: number): (x: number, z: number) => number {
  const line = sampleSpline(CANYON_ON[side]!.map((p) => [...p]), 60);
  const n = line.length - 1;
  // (asked some ten thousand times: a start, a run, one over its square, a half width and how that grows)
  const s = new Float64Array(n * 7);
  for (let i = 0; i < n; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const [ex, ez] = [b[0]! - a[0]!, b[1]! - a[1]!];
    s.set([a[0]!, a[1]!, ex, ez, 1 / (ex * ex + ez * ez || 1), a[2]!, b[2]! - a[2]!], i * 7);
  }
  return (x, z) => {
    let best = Infinity;
    for (let i = 0; i < s.length; i += 7) {
      const px = x - s[i]!;
      const pz = z - s[i + 1]!;
      const ex = s[i + 2]!;
      const ez = s[i + 3]!;
      let t = (px * ex + pz * ez) * s[i + 4]!;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - ex * t;
      const dz = pz - ez * t;
      const d = Math.sqrt(dx * dx + dz * dz) - s[i + 5]! - s[i + 6]! * t;
      if (d < best) best = d;
    }
    return best;
  };
}

/**
 * How far inside the shape the zone and a reach span together (less than 0: outside it). Whoever stands in the zone
 * looks over no other place on the way to that reach, so the lid is wanted nowhere else.
 */
function between(side: number): (x: number, z: number) => number {
  const all = [[0, 0], [ZONE, 0], [0, ZONE], [ZONE, ZONE], ...CANYON_ON[side]!].map((p) => [p[0]!, p[1]!]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
  const chain = (pts: number[][]): number[][] => {
    const out: number[][] = [];
    for (const p of pts) {
      for (let a, b; (a = out.at(-2)) && (b = out.at(-1)) && (b[0]! - a[0]!) * (p[1]! - a[1]!) - (b[1]! - a[1]!) * (p[0]! - a[0]!) <= 0; ) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const ring = [...chain(all), ...chain(all.toReversed())];
  const sides = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const l = span(b[0]! - a[0]!, b[1]! - a[1]!);
    return [a[0]!, a[1]!, (b[0]! - a[0]!) / l, (b[1]! - a[1]!) / l] as const;
  });
  return (x, z) => {
    let least = Infinity;
    for (const [ax, az, ex, ez] of sides) least = Math.min(least, ex * (z - az) - ez * (x - ax));
    return least;
  };
}

/** The lid's triangles by one reach, three corners each, from the plain's (`pos`, and the corners `idx` names). */
export function lidOf(pos: ArrayLike<number>, idx: ArrayLike<number>, side: number): Float32Array {
  const rimAt = outsideRim(side);
  const way = between(side);
  // (the plain's first ring lies under the zone's own edge, where the zone's own canyon runs out)
  const beyond = (v: number): boolean => Math.max(Math.abs(pos[v * 3]! - FAR_C), Math.abs(pos[v * 3 + 2]! - FAR_C)) > FAR_HALF - 0.5;
  const known = new Map<number, number>();
  const corner = (v: number): Corner => {
    const x = pos[v * 3]!;
    const z = pos[v * 3 + 2]!;
    let r = known.get(v);
    if (r === undefined) known.set(v, (r = rimAt(x, z)));
    return [x, pos[v * 3 + 1]! - UNDER, z, r];
  };
  const out: number[] = [];

  /** The part of a triangle that lies outside the rim. */
  const cut = (tri: readonly Corner[]): void => {
    const kept: Corner[] = [];
    for (let i = 0; i < 3; i++) {
      const a = tri[i]!;
      const b = tri[(i + 1) % 3]!;
      if (a[3] >= LID_RIM) kept.push(a);
      if (a[3] >= LID_RIM !== b[3] >= LID_RIM) {
        const t = (LID_RIM - a[3]) / (b[3] - a[3]);
        kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, LID_RIM]);
      }
    }
    for (let i = 2; i < kept.length; i++) for (const c of [kept[0]!, kept[i - 1]!, kept[i]!]) out.push(c[0], c[1], c[2]);
  };

  /**
   * Halve an edge that is long for how near the rim it is. (Asked of the edge alone, so the triangles on its two sides
   * answer alike, and no crack opens between them.)
   */
  const half = (a: Corner, b: Corner): Corner | null => {
    const long = span(a[0] - b[0], a[2] - b[2]);
    if (long <= 40 || Math.min(a[3], b[3]) - long > 0) return null;
    const x = (a[0] + b[0]) / 2;
    const z = (a[2] + b[2]) / 2;
    return [x, (a[1] + b[1]) / 2, z, rimAt(x, z)];
  };
  const lay = (a: Corner, b: Corner, c: Corner): void => {
    const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
    if (ab && bc && ca) {
      lay(a, ab, ca);
      lay(ab, b, bc);
      lay(ca, bc, c);
      lay(ab, bc, ca);
    } else if (ab && bc) {
      lay(ab, b, bc);
      lay(a, ab, bc);
      lay(a, bc, c);
    } else if (bc && ca) {
      lay(bc, c, ca);
      lay(b, bc, ca);
      lay(b, ca, a);
    } else if (ca && ab) {
      lay(ca, a, ab);
      lay(c, ca, ab);
      lay(c, ab, b);
    } else if (ab) {
      lay(a, ab, c);
      lay(ab, b, c);
    } else if (bc) {
      lay(b, bc, a);
      lay(bc, c, a);
    } else if (ca) {
      lay(c, ca, b);
      lay(ca, a, b);
    } else cut([a, b, c]);
  };

  for (let i = 0; i + 2 < idx.length; i += 3) {
    if (!beyond(idx[i]!) || !beyond(idx[i + 1]!) || !beyond(idx[i + 2]!)) continue;
    const at = (k: number, d: number): number => pos[idx[i + k]! * 3 + d]!;
    const size = Math.max(span(at(0, 0) - at(1, 0), at(0, 2) - at(1, 2)), span(at(1, 0) - at(2, 0), at(1, 2) - at(2, 2)), span(at(2, 0) - at(0, 0), at(2, 2) - at(0, 2)));
    if (way(at(0, 0), at(0, 2)) < -size) continue;
    const [a, b, c] = [corner(idx[i]!), corner(idx[i + 1]!), corner(idx[i + 2]!)];
    if (Math.min(a[3], b[3], c[3]) - size > REACH) continue;
    lay(a, b, c);
  }
  return new Float32Array(out);
}
