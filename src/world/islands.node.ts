// Pieces of the baked rock that touch no other: for tools/world/islands.ts and islands.test.ts.
//
// Joins the triangles of all chunks at their shared corners and sorts every piece but the great one, by
// the way its faces point and by how often a line from it up to the sky goes through the great one:
//   hangs    a chip in the air: one sees it
//   set in   a block that lies in the wall or the ground, or on it (world/ledges.ts lays such at the mouths)
//   bubble   a hollow inside the rock: nobody sees it, and it costs its triangles
import { ZONE } from './layout';

interface Mesh { positions: ArrayLike<number>; indices: ArrayLike<number> }
interface Piece { n: number; vol: number; lo: number[]; hi: number[] }
export interface Island { kind: 'hangs' | 'set in' | 'bubble'; mid: number[]; size: number[]; triangles: number; volume: number; below: number }

/** Corners nearer than this are one, metres (a chunk stores its own to about a centimetre). */
const WELD = 0.04;

/** This near over the ground (m) a block lies on it, or is let into it: it does not hang. */
const LIES = 2;

export function islands(chunks: readonly Mesh[]): { great: number; list: Island[] } {
  const at = new Map<string, number>();
  const pts: number[] = [];
  const up: number[] = [];
  const find = (a: number): number => {
    while (up[a] !== a) a = up[a] = up[up[a]!]!;
    return a;
  };
  const join = (a: number, b: number): void => {
    const [x, y] = [find(a), find(b)];
    if (x !== y) up[x] = y;
  };
  const cell = (v: number) => Math.floor(v / WELD);
  /** The number of the corner at a place: one already there within WELD, or a new one. */
  const corner = (x: number, y: number, z: number): number => {
    const [i, j, k] = [cell(x), cell(y), cell(z)];
    let got = -1;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++) {
          const p = at.get(`${i + a},${j + b},${k + c}`);
          if (p === undefined || Math.hypot(pts[p * 3]! - x, pts[p * 3 + 1]! - y, pts[p * 3 + 2]! - z) > WELD) continue;
          if (got < 0) got = p;
          else join(got, p);
        }
    if (got >= 0) return got;
    const n = up.length;
    up.push(n);
    pts.push(x, y, z);
    at.set(`${i},${j},${k}`, n);
    return n;
  };

  const tris: number[] = [];
  for (const c of chunks) {
    const own: number[] = [];
    const p = c.positions;
    for (let i = 0; i < p.length; i += 3) own.push(corner(p[i]!, p[i + 1]!, p[i + 2]!));
    for (let i = 0; i < c.indices.length; i += 3) {
      const [a, b, d] = [own[c.indices[i]!]!, own[c.indices[i + 1]!]!, own[c.indices[i + 2]!]!];
      join(a, b);
      join(b, d);
      tris.push(a, b, d);
    }
  }

  const all = new Map<number, Piece>();
  for (let v = 0; v < up.length; v++) {
    const r = find(v);
    let q = all.get(r);
    if (!q) all.set(r, (q = { n: 0, vol: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }));
    for (let k = 0; k < 3; k++) {
      q.lo[k] = Math.min(q.lo[k]!, pts[v * 3 + k]!);
      q.hi[k] = Math.max(q.hi[k]!, pts[v * 3 + k]!);
    }
  }
  const V = (v: number, k: number): number => pts[v * 3 + k]!;
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, d] = [tris[t]!, tris[t + 1]!, tris[t + 2]!];
    const q = all.get(find(a))!;
    q.n++;
    // (from a corner of the piece's own box, or the sum loses a small piece's volume in the rounding)
    const [ax, ay, az] = [V(a, 0) - q.lo[0]!, V(a, 1) - q.lo[1]!, V(a, 2) - q.lo[2]!];
    const [bx, by, bz] = [V(b, 0) - q.lo[0]!, V(b, 1) - q.lo[1]!, V(b, 2) - q.lo[2]!];
    const [dx, dy, dz] = [V(d, 0) - q.lo[0]!, V(d, 1) - q.lo[1]!, V(d, 2) - q.lo[2]!];
    q.vol += (ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx)) / 6;
  }
  const list = [...all.values()].filter((q) => q.n).sort((a, b) => b.n - a.n);
  const great = list.shift()!;
  const root = [...all].find(([, q]) => q === great)![0];

  // The great piece's triangles by the squares of the map they lie over, to find the few over a place.
  const GRID = 4;
  const over = new Map<string, number[]>();
  for (let t = 0; t < tris.length; t += 3) {
    if (find(tris[t]!) !== root) continue;
    const xs = [0, 1, 2].map((c) => V(tris[t + c]!, 0));
    const zs = [0, 1, 2].map((c) => V(tris[t + c]!, 2));
    for (let i = Math.floor(Math.min(...xs) / GRID); i <= Math.floor(Math.max(...xs) / GRID); i++)
      for (let j = Math.floor(Math.min(...zs) / GRID); j <= Math.floor(Math.max(...zs) / GRID); j++) {
        const key = `${i},${j}`;
        const got = over.get(key);
        if (got) got.push(t);
        else over.set(key, [t]);
      }
  }
  /** How often the way up from a place goes through the great piece, and how far down the next of it is. */
  const ask = (x0: number, y: number, z0: number): { up: number; down: number } => {
    // (a hair aside, or the way up runs along an edge)
    const [x, z] = [x0 + 0.0137, z0 + 0.0137];
    const out = { up: 0, down: Infinity };
    for (const t of over.get(`${Math.floor(x / GRID)},${Math.floor(z / GRID)}`) ?? []) {
      const [a, b, d] = [tris[t]!, tris[t + 1]!, tris[t + 2]!];
      const det = (V(b, 2) - V(d, 2)) * (V(a, 0) - V(d, 0)) + (V(d, 0) - V(b, 0)) * (V(a, 2) - V(d, 2));
      if (!det) continue;
      const u = ((V(b, 2) - V(d, 2)) * (x - V(d, 0)) + (V(d, 0) - V(b, 0)) * (z - V(d, 2))) / det;
      const w = ((V(d, 2) - V(a, 2)) * (x - V(d, 0)) + (V(a, 0) - V(d, 0)) * (z - V(d, 2))) / det;
      if (u < 0 || w < 0 || u + w > 1) continue;
      const h = u * V(a, 1) + w * V(b, 1) + (1 - u - w) * V(d, 1);
      if (h > y) out.up++;
      else out.down = Math.min(out.down, y - h);
    }
    return out;
  };
  // (every corner is asked, not the middle alone: the blocks over a tunnel's mouth are an arch round open air)
  const corners = new Map<Piece, number[]>();
  for (let v = 0; v < up.length; v++) {
    const q = all.get(find(v))!;
    if (q === great) continue;
    const got = corners.get(q);
    if (got) got.push(v);
    else corners.set(q, [v]);
  }
  return {
    great: great.n,
    list: list.map((q): Island => {
      const size = q.hi.map((v, k) => v - q.lo[k]!);
      const mid = q.lo.map((v, k) => (v + q.hi[k]!) / 2);
      const under = ask(mid[0]!, mid[1]!, mid[2]!);
      const below = under.down - size[1]! / 2;
      // (past the zone's edge the great piece is cut open, and "inside" means nothing there)
      const past = mid[0]! < 0 || mid[2]! < 0 || mid[0]! > ZONE || mid[2]! > ZONE;
      const holds = below < LIES || (!past && (under.up % 2 === 1 || corners.get(q)!.some((v) => ask(V(v, 0), V(v, 1), V(v, 2)).up % 2 === 1)));
      return { kind: q.vol < 0 ? 'bubble' : holds ? 'set in' : 'hangs', mid, size, triangles: q.n, volume: q.vol, below };
    }),
  };
}
