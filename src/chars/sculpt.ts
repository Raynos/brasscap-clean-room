// Chisel work on top of MeshBuilder: the shapes people are cut from.
//
// The look is faceted, so every piece here is planes on purpose: a convex
// chunk cut from a handful of points (`chunk`), a skin through rings of points
// (`tube`), a sheet of cloth or plate with a turned edge that gives it
// thickness (`sheet`), and small hard marks (rivets, buttons, studs).
// Colours are linear albedo; a chunk may tone each plane by the way it faces,
// which is how a jaw gets a darker underside before any light is on it.
import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';
import { MeshBuilder, rgb, type Col, type Skin } from './build';

export type V3 = [number, number, number];
export type RGB = [number, number, number];
export type CV = { p: V3; col?: Col; gloss?: number; skin?: Skin };

export const toRgb = (c: Col): RGB => (typeof c === 'number' ? rgb(c) : c);
export const mul = (c: Col, r: number, g = r, b = r): RGB => {
  const x = toRgb(c);
  return [x[0] * r, x[1] * g, x[2] * b];
};
export const lerpCol = (a: Col, b: Col, t: number): RGB => {
  const x = toRgb(a);
  const y = toRgb(b);
  return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
};
/** Perceived brightness of a linear colour. */
export const luma = (c: Col): number => {
  const x = toRgb(c);
  return x[0] * 0.2126 + x[1] * 0.7152 + x[2] * 0.0722;
};
/** Pull a colour toward its own grey (k = 1 keeps it, 0 is grey). */
export const sat = (c: Col, k: number): RGB => {
  const x = toRgb(c);
  const l = luma(x);
  return [l + (x[0] - l) * k, l + (x[1] - l) * k, l + (x[2] - l) * k];
};

/**
 * Skin as it should be modelled: the wardrobe's skin colours are a little
 * hot for the mesa's gold sun, which turns them to pumpkin, so they are
 * calmed here once for face, neck and hands alike.
 */
export const flesh = (c: Col): RGB => sat(mul(c, 0.94), 0.74);

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const len3 = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const norm3 = (a: V3): V3 => {
  const l = len3(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The same points on the other side of the body. */
export const mirror = (pts: V3[]): V3[] => pts.map((p) => [-p[0], p[1], p[2]]);
/** Points given for one side, and their mirror: for a piece that straddles the middle. */
export const both = (pts: V3[]): V3[] => {
  const out: V3[] = [];
  for (const p of pts) {
    out.push(p);
    if (Math.abs(p[0]) > 1e-6) out.push([-p[0], p[1], p[2]]);
  }
  return out;
};

export type Tone = Col | ((p: V3, n: V3) => Col);
export type SkinFn = Skin | ((p: V3) => Skin);

/**
 * How much a plane's own colour shifts with the way it faces: tops a little
 * lighter, undersides darker. Small on purpose; the light does the rest.
 */
export function facing(col: Col, n: V3, up = 0.06, down = 0.16): RGB {
  const k = n[1] > 0 ? 1 + up * n[1] : 1 + down * n[1];
  return mul(col, k);
}

const _hull = new ConvexHull();
const _pool: THREE.Vector3[] = [];

/**
 * A convex chunk cut from a set of points: every plane flat, every edge hard.
 * Points inside the hull are ignored, so a piece can be over-described.
 * `tone` may colour each plane from its position and normal.
 */
export function chunk(m: MeshBuilder, pts: V3[], tone: Tone = m.color, gloss = m.gloss, skin: SkinFn = m.skin): void {
  if (pts.length < 4) return;
  while (_pool.length < pts.length) _pool.push(new THREE.Vector3());
  const vs: THREE.Vector3[] = [];
  for (let i = 0; i < pts.length; i++) vs.push(_pool[i]!.set(pts[i]![0], pts[i]![1], pts[i]![2]));
  _hull.setFromPoints(vs);
  const flat = typeof tone !== 'function';
  for (const f of _hull.faces) {
    const n: V3 = [f.normal.x, f.normal.y, f.normal.z];
    const ids: number[] = [];
    let e = f.edge;
    do {
      const q = e.head().point;
      const p: V3 = [q.x, q.y, q.z];
      ids.push(m.vert(p[0], p[1], p[2], flat ? (tone as Col) : (tone as (p: V3, n: V3) => Col)(p, n), gloss, typeof skin === 'function' ? skin(p) : skin));
      e = e.next;
    } while (e !== f.edge);
    for (let i = 1; i < ids.length - 1; i++) m.idx.push(ids[0]!, ids[i]!, ids[i + 1]!);
  }
}

/**
 * A bent or arched piece as a chain of chunks, one between each pair of
 * stations (a station is a few points across the piece). Use it where one
 * hull would fill in the hollow of the bend: lids, brows, moustaches, fingers.
 */
export function links(m: MeshBuilder, stations: V3[][], tone: Tone = m.color, gloss = m.gloss, skin: SkinFn = m.skin): void {
  for (let i = 0; i < stations.length - 1; i++) chunk(m, [...stations[i]!, ...stations[i + 1]!], tone, gloss, skin);
}

/** A chunk whose planes are toned by their facing (see `facing`). */
export function chisel(m: MeshBuilder, pts: V3[], col: Col, gloss = m.gloss, skin: SkinFn = m.skin, up = 0.06, down = 0.16): void {
  chunk(m, pts, (_p, n) => facing(col, n, up, down), gloss, skin);
}

/**
 * A box with its long edges cut off (a chamfer of `bev`): the plain bevelled
 * block that buckles, plates, studs and soles are made of.
 */
export function bevelBox(m: MeshBuilder, c: V3, w: number, h: number, d: number, bev: number, col: Tone, gloss = m.gloss, skin: SkinFn = m.skin): void {
  const pts: V3[] = [];
  const hx = w / 2;
  const hy = h / 2;
  const hz = d / 2;
  const b = Math.min(bev, hx * 0.9, hy * 0.9, hz * 0.9);
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        pts.push([c[0] + sx * (hx - b), c[1] + sy * hy, c[2] + sz * (hz - b)]);
        pts.push([c[0] + sx * hx, c[1] + sy * (hy - b), c[2] + sz * (hz - b)]);
        pts.push([c[0] + sx * (hx - b), c[1] + sy * (hy - b), c[2] + sz * hz]);
      }
  chunk(m, pts, col, gloss, skin);
}

/** A plain block, shaded by plane: the cheap stand-in for a bevelled one where nobody will get close. */
export function slab(m: MeshBuilder, c: V3, w: number, h: number, d: number, col: Col, gloss = m.gloss, skin: SkinFn = m.skin): void {
  const pts: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push([c[0] + (sx * w) / 2, c[1] + (sy * h) / 2, c[2] + (sz * d) / 2]);
  chunk(m, pts, (_p, n) => facing(col, n, 0.1, 0.2), gloss, skin);
}

/** n points round a centre in the xz plane, in loft order (anticlockwise seen from above). `r(a)` gives [rx, rz] or a radius at angle a. */
export function ringOf(cx: number, y: number, cz: number, n: number, r: (a: number, i: number) => number | [number, number], phase = 0): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + phase) / n) * Math.PI * 2;
    const q = r(a, i);
    const rx = typeof q === 'number' ? q : q[0];
    const rz = typeof q === 'number' ? q : q[1];
    out.push([cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]);
  }
  return out;
}

/**
 * A squared-off oval: |cos|^e keeps the corners. e = 1 is an ellipse, 0.6 is
 * nearly a box with cut corners. Front and back may differ in depth.
 */
export function oval(a: number, rx: number, rzFront: number, rzBack = rzFront, e = 0.8): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [Math.sign(c) * Math.pow(Math.abs(c), e) * rx, Math.sign(s) * Math.pow(Math.abs(s), e) * (s > 0 ? rzFront : rzBack)];
}

/** A ring of a squared-off oval (see `oval`), in loft order. */
export function ovalRing(cx: number, y: number, cz: number, n: number, rx: number, rzFront: number, rzBack = rzFront, e = 0.8, phase = 0.5): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + phase) / n) * Math.PI * 2;
    const [x, z] = oval(a, rx, rzFront, rzBack, e);
    out.push([cx + x, y, cz + z]);
  }
  return out;
}

/**
 * A skin through rings of points, every ring wound the same way; the faces
 * are turned outward whichever way that is. Ends are capped with a fan about
 * the ring's middle. Positions must be final (no transform on the builder).
 */
export function tube(m: MeshBuilder, rings: CV[][], capStart = true, capEnd = true): void {
  const n = rings[0]!.length;
  const start = m.count;
  const i0 = m.idx.length;
  m.grid(rings, true, false);
  const cap = (k: number, flip: boolean) => {
    const ring = rings[k]!;
    const c: V3 = [0, 0, 0];
    for (const v of ring) {
      c[0] += v.p[0] / n;
      c[1] += v.p[1] / n;
      c[2] += v.p[2] / n;
    }
    const v0 = ring[0]!;
    const ci = m.vert(c[0], c[1], c[2], v0.col ?? m.color, v0.gloss ?? m.gloss, v0.skin ?? m.skin);
    const base = start + k * n;
    for (let i = 0; i < n; i++) {
      const a = base + i;
      const b = base + ((i + 1) % n);
      if (flip) m.idx.push(ci, a, b);
      else m.idx.push(ci, b, a);
    }
  };
  if (capStart) cap(0, true);
  if (capEnd) cap(rings.length - 1, false);
  // whichever way the rings were given, the skin faces out: flip it if its volume came out negative
  const mid = rings[rings.length >> 1]![0]!.p;
  const first = rings[0]!;
  const lastR = rings[rings.length - 1]!;
  const o: V3 = [0, 0, 0];
  for (const r of [first, lastR]) for (const v of r) { o[0] += v.p[0] / (2 * n); o[1] += v.p[1] / (2 * n); o[2] += v.p[2] / (2 * n); }
  void mid;
  let vol = 0;
  const P = m.pos;
  for (let i = i0; i < m.idx.length; i += 3) {
    const a = m.idx[i]! * 3;
    const b = m.idx[i + 1]! * 3;
    const c = m.idx[i + 2]! * 3;
    const ax = P[a]! - o[0], ay = P[a + 1]! - o[1], az = P[a + 2]! - o[2];
    const bx = P[b]! - o[0], by = P[b + 1]! - o[1], bz = P[b + 2]! - o[2];
    const cx = P[c]! - o[0], cy = P[c + 1]! - o[1], cz = P[c + 2]! - o[2];
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (vol < 0) {
    for (let i = i0; i < m.idx.length; i += 3) {
      const t = m.idx[i + 1]!;
      m.idx[i + 1] = m.idx[i + 2]!;
      m.idx[i + 2] = t;
    }
  }
}

/** Rings from plain points with one colour, gloss and skin per ring. */
export function rings(spec: { pts: V3[]; col?: Col; gloss?: number; skin?: Skin }[]): CV[][] {
  return spec.map((r) => r.pts.map((p) => ({ p, col: r.col, gloss: r.gloss, skin: r.skin })));
}

/**
 * How fine to cut. A lean body (an enemy's budget) is seen across a fight,
 * never in a close-up: its sheets have no turned edges and its studs fewer
 * sides. Set by buildHumanoid for the length of one build.
 */
export const detail = { lean: false };

/**
 * A sheet of cloth, leather or plate with thickness. Rows run top to bottom
 * and columns anticlockwise seen from above (the face is outside). The open
 * edges asked for in `rim` are turned in by `thick` toward `axis` (a point
 * per height the sheet wraps), so the edge shows a wall and not a knife line.
 * `lining` draws the inside in its own colour.
 */
export function sheet(
  m: MeshBuilder,
  rows: CV[][],
  o: { thick?: number; rim?: { left?: boolean; right?: boolean; top?: boolean; bottom?: boolean }; rimCol?: Col; lining?: Col; closed?: boolean; axis?: (p: V3) => V3 } = {},
): void {
  const n = rows[0]!.length;
  const R = rows.length;
  const closed = !!o.closed;
  const cols = closed ? n : n - 1;
  const start = m.count;
  for (const row of rows) for (const v of row) m.vert(v.p[0], v.p[1], v.p[2], v.col ?? m.color, v.gloss ?? m.gloss, v.skin ?? m.skin);
  for (let k = 0; k < R - 1; k++) {
    for (let i = 0; i < cols; i++) {
      const a = start + k * n + i;
      const b = start + k * n + ((i + 1) % n);
      const c = a + n;
      const d = b + n;
      m.idx.push(a, b, c, b, d, c);
    }
  }
  const thick = detail.lean ? 0 : (o.thick ?? 0);
  const axis = o.axis ?? ((p: V3): V3 => [0, p[1], 0]);
  const inward = (v: CV): V3 => {
    const ax = axis(v.p);
    const d = norm3(sub(ax, v.p));
    return add(v.p, scl(d, thick));
  };
  if (o.lining !== undefined) {
    const s2 = m.count;
    for (const row of rows)
      for (const v of row) {
        const q = thick > 0 ? inward(v) : v.p;
        m.vert(q[0], q[1], q[2], o.lining, 0, v.skin ?? m.skin);
      }
    for (let k = 0; k < R - 1; k++) {
      for (let i = 0; i < cols; i++) {
        const a = s2 + k * n + i;
        const b = s2 + k * n + ((i + 1) % n);
        const c = a + n;
        const d = b + n;
        m.idx.push(a, c, b, b, c, d);
      }
    }
  }
  if (thick > 0 && o.rim) {
    // a wall along each open edge, both faces so the winding never matters
    const wall = (line: CV[]) => {
      const s3 = m.count;
      for (const v of line) {
        const col = o.rimCol ?? v.col ?? m.color;
        m.vert(v.p[0], v.p[1], v.p[2], col, v.gloss ?? m.gloss, v.skin ?? m.skin);
        const q = inward(v);
        m.vert(q[0], q[1], q[2], col, v.gloss ?? m.gloss, v.skin ?? m.skin);
      }
      for (let i = 0; i < line.length - 1; i++) {
        const a = s3 + i * 2;
        m.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3, a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
    };
    const loop = (row: CV[]) => (closed ? [...row, row[0]!] : row);
    if (o.rim.top) wall(loop(rows[0]!));
    if (o.rim.bottom) wall(loop(rows[R - 1]!));
    if (!closed && o.rim.left) wall(rows.map((r) => r[0]!));
    if (!closed && o.rim.right) wall(rows.map((r) => r[n - 1]!));
  }
}

/** A small hard stud standing off a surface at `p` along `n`: a rivet, a button, a concho. */
export function stud(m: MeshBuilder, p: V3, n: V3, r: number, h: number, col: Col, gloss: number, skin: Skin = m.skin, sides = 4): void {
  if (detail.lean) sides = Math.min(sides, 3);
  const nn = norm3(n);
  const ref: V3 = Math.abs(nn[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm3(cross(ref, nn));
  const v = cross(nn, u);
  const tip = m.vert(p[0] + nn[0] * h, p[1] + nn[1] * h, p[2] + nn[2] * h, mul(col, 1.25), gloss, skin);
  const ids: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    ids.push(m.vert(p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s, mul(col, 0.8), gloss, skin));
  }
  for (let i = 0; i < sides; i++) m.idx.push(tip, ids[i]!, ids[(i + 1) % sides]!);
}

/** A flat patch facing `n` (a fan through `pts`, in order round its edge): marks, eyes, patches. */
export function patch(m: MeshBuilder, pts: V3[], n: V3, col: Col, gloss = 0, skin: Skin = m.skin): void {
  if (pts.length < 3) return;
  const a = pts[0]!;
  const fn = cross(sub(pts[1]!, a), sub(pts[2]!, a));
  const flip = dot(fn, n) < 0;
  const ids = pts.map((p) => m.vert(p[0], p[1], p[2], col, gloss, skin));
  for (let i = 1; i < ids.length - 1; i++) {
    if (flip) m.idx.push(ids[0]!, ids[i + 1]!, ids[i]!);
    else m.idx.push(ids[0]!, ids[i]!, ids[i + 1]!);
  }
}

/** Number of triangles a builder holds. */
export const triCount = (m: MeshBuilder): number => m.idx.length / 3;
