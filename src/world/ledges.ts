// The rock over the two mouths of the train's bore: a pale cap ledge that juts out and throws its shade
// on the arch, a lower step of the same bed, the buttress under its tip, and what has fallen at the foot
// (docs/v3/art/packs/b01-rock.jpg). Drawn by hand here in few big planes, and laid into the country's own
// mesh by the bake (tools/bake/bake.ts), so it has the cliff's material, its light and its collision and
// is no draw of its own.
//
// It is not in the density: a ledge there would be the top of the ground over the line, and all that asks
// how high the ground stands (the railroad's own survey first) would take the track before the mouth for
// tunnel. Pure numbers: no three.js, the bake reads it in Node.
import { MAT, trackPath } from './layout';

export type V3 = [number, number, number];

export interface Facet {
  p: [V3, V3, V3];
  /** layout.ts `MAT`. */
  mat: number;
  /** The tone of its block, 0 to 1, as density.ts `toneAt` gives the wall's. */
  tone: number;
}
/** One closed block, its facets wound to face the air. */
export type Block = Facet[];

/**
 * Where the stonework stands (rail.ts finds it again from the ground; ledges.test.ts holds the two together):
 * metres along the line, which way is out, and on which side the wall runs back, where the ledge has its tip.
 */
export const MOUTHS = [
  { id: 'west', s: 525.8, out: -1, tip: 1 },
  { id: 'east', s: 23.15, out: 1, tip: -1 },
] as const;

const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const far = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Six times the volume its facets close, positive when they face outward. */
const volume = (b: Block): number => b.reduce((s, f) => s + dot(f.p[0], cross(f.p[1], f.p[2])), 0);

/**
 * A block through rings of points (all of one length), shut at both ends. `mat(k, r)` is the material of
 * the band between point k and k + 1 of the rings r and r + 1; each band's facet between two rings is one
 * plane of the rock, and has its own small shift of tone.
 */
function loft(rings: V3[][], mat: (k: number, r: number) => number, tone: number, seed: number): Block {
  const out: Block = [];
  const n = rings[0]!.length;
  const last = rings.length - 1;
  let c = seed * 57;
  const put = (a: V3, b: V3, d: V3, m: number, t: number): void => {
    out.push({ p: [a, b, d], mat: m, tone: Math.min(1, Math.max(0, t)) });
  };
  for (let r = 0; r < last; r++)
    for (let k = 0; k < n; k++) {
      const a = rings[r]![k]!;
      const b = rings[r]![(k + 1) % n]!;
      const d = rings[r + 1]![k]!;
      const e = rings[r + 1]![(k + 1) % n]!;
      const t = tone + (hash(c++) - 0.5) * 0.4;
      if (far(a, e) < far(b, d)) put(a, b, e, mat(k, r), t), put(a, e, d, mat(k, r), t);
      else put(a, b, d, mat(k, r), t), put(b, e, d, mat(k, r), t);
    }
  for (const r of [0, last]) {
    const ring = rings[r]!;
    for (let k = 1; k + 1 < n; k++) r ? put(ring[0]!, ring[k]!, ring[k + 1]!, mat(k, r), tone) : put(ring[0]!, ring[k + 1]!, ring[k]!, mat(k, r), tone);
  }
  if (volume(out) < 0) for (const f of out) f.p = [f.p[0], f.p[2], f.p[1]];
  return out;
}

// Across the wall (the tip's side is +), out from it, and up, in metres from the middle of the arch at the
// rail. The parapet's top is at 10.2 and its front at 0.8.

/** How far out the cliff's face stands over the arch, by the place across: it runs back on the tip's side. */
const WALL: [number, number][] = [[-18, 2.6], [-14, 1.4], [-11, -0.6], [-7, -1.4], [-3, -2.4], [1, -3.8], [5, -5.2], [9, -7], [11, -8.8], [14, -10.4], [20, -11]];
const wallAt = (x: number): number => {
  for (let i = 0; i + 1 < WALL.length; i++) {
    const [a, u] = WALL[i]!;
    const [b, v] = WALL[i + 1]!;
    if (x <= b) return u + ((v - u) * Math.max(0, x - a)) / (b - a);
  }
  return WALL[WALL.length - 1]![1];
};

/**
 * One slab of a ledge between two joints: where it starts and ends across, how far out its nose is at each
 * end, its top at each end, and how thick it is.
 */
type Slab = [x0: number, x1: number, nose0: number, nose1: number, top0: number, top1: number, thick: number];

/**
 * A ledge of slabs side by side, each broken off at its own length. The cap is two layers, the lower worn
 * back a step under the upper: pale, with a hard lip. The red rock under it falls back to the wall at `root`
 * metres up, or, with `post`, stands under it as a column to the ground.
 */
function ledge(slabs: Slab[], root: number, post: boolean, seed: number): Block {
  let c = seed * 91;
  const j = (a: number): number => (hash(c++) - 0.5) * 2 * a;
  const rings: V3[][] = [];
  slabs.forEach(([x0, x1, n0, n1, t0, t1, thick], i) => {
    // (no two slabs alike: in one the lower layer is worn far back, in the next the two are one face; the
    // brow is broken off square or in a long slope, and the nose bends where it has chipped)
    const worn = 0.12 + 1.5 * hash(seed * 7 + i) ** 1.6;
    const split = 0.34 + 0.34 * hash(seed * 3 + i * 1.7);
    const slope = 0.2 + 1.5 * hash(seed * 5 + i * 2.3) ** 2;
    const bend = 0.3 + 0.4 * hash(seed * 11 + i);
    const chip = (hash(seed * 17 + i * 3.1) - 0.35) * 1.3;
    const ends: [number, number, number, number][] = [
      [x0 + (i ? 0.12 : 0), n0, t0, 1],
      [x0 + (x1 - x0) * bend, n0 + (n1 - n0) * bend + chip, t0 + (t1 - t0) * bend + 0.12, 0.7],
      [x1 - 0.12, n1, t1, 1.15],
    ];
    for (const [x, nose, top, k] of ends) {
      const back = wallAt(x) - 2.6;
      const deep = nose - back;
      const mid = top - thick * Math.min(0.72, split * k + Math.abs(j(0.08)));
      const under = top - thick;
      const low = post ? root : Math.min(under - 1.2, root + Math.max(0, under - root - 4) * 0.5);
      rings.push([
        [x, top + 0.7, back],
        [x + j(0.2), top + 0.4 + j(0.2), back + deep * 0.5],
        [x, top + j(0.12), nose - slope * k],
        [x + j(0.2), mid + j(0.2), nose + j(0.3)],
        [x, mid - 0.14, nose - 0.8 * worn],
        [x + j(0.2), under + j(0.2), nose - 0.25 - worn],
        [x + j(0.3), under - 0.35, nose - (post ? 1.7 : 1.3 + deep * 0.12)],
        post ? [x + j(0.4), under * 0.42, nose - 1.3 + j(0.4)] : [x + j(0.5), under - 0.3 - (under - low) * 0.38, nose - deep * 0.42],
        post ? [x, root, nose - 0.3] : [x, low, wallAt(x) + 0.7],
        [x, low - 0.6, back],
      ]);
    }
  });
  return loft(rings, (k) => (k <= 5 ? MAT.CAP : MAT.ROCK), 0.6, seed);
}

/** A broken block lying at x, z: half sizes, a turn, a lean, and how much of it is under the ground. */
function fallen(x: number, z: number, y: number, h: V3, yaw: number, lean: number, seed: number, cap: boolean): Block {
  let c = seed * 37;
  const j = (): number => 0.74 + 0.4 * hash(c++);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean);
  const at = (a: number, b: number, d: number): V3 => {
    const px = a * h[0] * cl - b * h[1] * sl;
    const py = a * h[0] * sl + b * h[1] * cl;
    const pz = d * h[2];
    return [x + px * cy + pz * sy, y + py, z - px * sy + pz * cy];
  };
  const ring = (b: number, s: number): V3[] => [at(-s * j(), b, -s * j()), at(s * j(), b, -s * j()), at(s * 1.12 * j(), b * j(), 0), at(s * j(), b, s * j()), at(-s * j(), b, s * j())];
  // (a piece of the cap is pale on top and in its upper half, and red under that, as the bed was)
  return loft([ring(-1, 1), ring(0.1, 1.08), ring(1, 0.8)], (_, r) => (cap && r > 0 ? MAT.CAP : MAT.ROCK), 0.3 + 0.4 * hash(seed * 5.7), seed);
}

/** All of one mouth, in metres from its arch. `ground`: how high the ground stands over the rail there. */
function mouth(ground: (x: number, z: number) => number, seed: number): Block[] {
  const out: Block[] = [];
  // the cap: low and short on the near side, out to a tip over the place where the wall runs back
  out.push(
    ledge(
      [
        [-14.6, -11.2, 3.0, 3.9, 12.9, 13.2, 1.5],
        [-11.2, -6.6, 5.0, 4.5, 13.8, 14.1, 2.2],
        [-6.6, -2.4, 5.6, 6.2, 14.0, 14.5, 2.6],
        [-2.4, 2.6, 5.3, 6.6, 14.9, 15.4, 2.5],
        [2.6, 6.4, 7.5, 8.2, 15.5, 16.4, 2.3],
        [6.4, 10.2, 8.6, 9.4, 16.9, 17.9, 1.8],
        [10.2, 12.6, 7.6, 3.6, 17.7, 17.3, 1.6],
        [12.6, 15.6, 2.2, -5.2, 16.9, 16.2, 1.7],
      ],
      10.7,
      false,
      seed,
    ),
  );
  // the same bed a storey lower, on a corner of the cliff that has come forward
  out.push(
    ledge(
      [
        [-17.6, -14.8, 4.6, 5.0, 7.6, 7.8, 1.3],
        [-14.8, -11.4, 5.9, 5.3, 8.5, 8.7, 1.8],
        [-11.4, -8.9, 4.4, 3.4, 8.1, 7.9, 1.4],
      ],
      -3,
      true,
      seed + 3,
    ),
  );
  // the buttress the tip grows out of, beside the arch: blocks one on another, each set back or out
  const plan: [number, number][] = [[7.0, -3.4], [7.2, 0.4], [9.6, 2.4], [12.9, 1.2], [14.9, -2.6], [14.4, -7.5], [9, -11.5]];
  const course: [y: number, out: number][] = [[-3.6, 1.2], [3.9, 0.1], [4.3, -0.5], [9.4, -1.1], [10.2, 0.2], [15.6, 1.3]];
  let c = seed * 13;
  out.push(
    loft(
      course.map(([y, o]) => plan.map(([x, z]): V3 => {
        const q = Math.hypot(x - 10.4, z + 4);
        // (the blocks slope to one side, and no corner runs straight up through them)
        return [Math.max(6.6, x + ((x - 10.4) / q) * o + (hash(c++) - 0.5) * 1.3), y + (x - 10.4) * -0.16 + (hash(c++) - 0.5) * 0.9 * (y > 0 && y < 15 ? 1 : 0), z + ((z + 4) / q) * o + (hash(c++) - 0.5) * 1.2];
      })),
      () => MAT.ROCK,
      0.45,
      seed + 5,
    ),
  );
  // at the foot: a slab down off the cap, leaning on the column, and what broke round it
  const lie = (x: number, z: number, h: V3, yaw: number, lean: number, up: number, k: number, cap = false): void =>
    void out.push(fallen(x, z, ground(x, z) + h[1] * up, h, yaw, lean, seed * 11 + k, cap));
  lie(-11.4, 6.9, [2.2, 0.75, 1.7], 1.9, 0.62, 1.7, 1, true);
  lie(-14.6, 7.2, [1.7, 1.2, 1.4], 0.9, 0.12, 0.5, 2);
  lie(-8.6, 5.4, [1.2, 0.9, 1.0], 0.2, -0.1, 0.45, 3);
  lie(-12.8, 9.4, [1.0, 0.7, 0.8], 1.7, 0.15, 0.4, 4);
  lie(-17.0, 8.6, [0.9, 0.7, 1.1], 2.4, 0, 0.35, 5);
  lie(-9.6, 8.4, [0.6, 0.45, 0.7], 0.8, 0.1, 0.4, 6);
  lie(-15.2, 10.4, [0.6, 0.45, 0.5], 2.9, 0, 0.4, 7, true);
  lie(7.6, 3.6, [1.1, 0.8, 0.9], 0.6, 0.1, 0.4, 8);
  lie(10.8, 4.8, [1.5, 1.0, 1.2], 1.9, 0.16, 0.4, 9);
  lie(13.8, 3.2, [0.9, 0.7, 0.9], 0.3, 0, 0.4, 10);
  lie(12.8, 6.8, [0.6, 0.4, 0.5], 1.1, 0, 0.4, 11);
  return out;
}

/** The rock of both mouths, where it stands. `heightAt`: the country's ground. */
export function mouthRocks(heightAt: (x: number, z: number) => number): Block[] {
  const path = trackPath();
  const P: V3 = [0, 0, 0];
  const T: V3 = [0, 0, 0];
  return MOUTHS.flatMap((m, i) => {
    path.at(m.s, P);
    path.tangent(m.s, T);
    const [px, py, pz] = P;
    const l = Math.hypot(T[0], T[2]);
    const ox = (T[0] * m.out) / l;
    const oz = (T[2] * m.out) / l;
    const world = (a: number, b: number): [number, number] => [px + oz * a * m.tip + ox * b, pz - ox * a * m.tip + oz * b];
    const blocks = mouth((a, b) => heightAt(...world(a, b)) - py, i + 1);
    for (const b of blocks)
      for (const f of b) {
        const q = f.p.map((v): V3 => {
          const [x, z] = world(v[0], v[2]);
          return [x, py + v[1], z];
        }) as [V3, V3, V3];
        // (the east mouth is the west's in a mirror, and a mirror turns a facet round)
        f.p = m.tip > 0 ? q : [q[0], q[2], q[1]];
      }
    return blocks;
  });
}

/** Is a point inside a block? By the facets over it: an odd number of them and it is. */
export function inside(b: Block, x: number, y: number, z: number): boolean {
  let n = 0;
  for (const { p } of b) {
    const [a, c, d] = p;
    const e = sub(c, a);
    const f = sub(d, a);
    const det = e[2] * f[0] - e[0] * f[2];
    if (Math.abs(det) < 1e-9) continue;
    const qx = x - a[0];
    const qz = z - a[2];
    const u = (qz * f[0] - qx * f[2]) / det;
    const v = (e[2] * qx - e[0] * qz) / det;
    if (u < 0 || v < 0 || u + v > 1) continue;
    if (a[1] + u * e[1] + v * f[1] > y) n++;
  }
  return n % 2 === 1;
}

/** The normal of a facet. */
export function normalOf(f: Facet): V3 {
  const n = cross(sub(f.p[1], f.p[0]), sub(f.p[2], f.p[0]));
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
