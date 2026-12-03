// The Tin Hand's plate: beaten out of boiler tin and stove iron, so every
// piece is flat facets knocked a little out of true, with a rolled edge, a
// row of rivets, soot in the dents and shine on the ridges (vertex alpha is
// gloss). Each rank's helm keeps its name and has its own outline.
import { Rng } from '../core/noise';
import { MeshBuilder, type Col, type Skin } from './build';
import type { Body } from './figure';
import type { HumanLook } from './humanoid';
import { B, REST } from './skeleton';
import { add, chisel, chunk, facing, mul, norm3, patch, sheet, slab, stud, sub, tube, type CV, type V3 } from './sculpt';

const TAU = Math.PI * 2;
const LEATHER = 0x3a2618;
/** The Tin Hand's red. */
const RED = 0x8a2f28;

/** A beaten plate's own tone at a point: darker low and in the dents, brighter on what stands proud. */
function beaten(col: Col, rng: Rng): (k?: number) => Col {
  return (k = 1) => mul(col, k * (0.54 + rng.next() * 0.34));
}

/** Rivets along a line of points, standing off along `n`. */
function rivets(m: MeshBuilder, pts: V3[], n: V3 | ((p: V3) => V3), col: Col, skin: Skin | ((p: V3) => Skin), r = 0.0095): void {
  for (const p of pts) stud(m, p, typeof n === 'function' ? n(p) : n, r, r * 0.8, mul(col, 0.5), 0.95, typeof skin === 'function' ? skin(p) : skin, 5);
}

/**
 * Breast and back: two plates hung from shoulder straps and buckled at the
 * sides, a keel down the front, and the hand painted on it.
 */
export function cuirass(m: MeshBuilder, body: Body, col: Col, rng: Rng, over = 0): void {
  const tone = beaten(col, rng);
  // `over` is the thickness of the coat it is strapped on top of
  const g = 0.019 + over;
  for (const face of [1, -1]) {
    const rowsY = face > 0 ? [1.5, 1.44, 1.34, 1.2, 1.085] : [1.505, 1.42, 1.3, 1.14];
    const cols = body.lean ? 5 : 7;
    const rows: CV[][] = rowsY.map((y, k) => {
      const row: CV[] = [];
      for (let i = 0; i < cols; i++) {
        const t = i / (cols - 1);
        // the front plate spans the chest, the back plate the shoulders; both stop short of the sides
        const span = k === 0 ? 0.5 : 1.36;
        const a = (face > 0 ? Math.PI / 2 : -Math.PI / 2) + (t - 0.5) * 2 * span;
        const keel = face > 0 ? Math.max(0, 1 - Math.abs(t - 0.5) * 3) * 0.012 * (k > 0 && k < rowsY.length - 1 ? 1 : 0.4) : 0;
        const dent = (rng.next() - 0.5) * 0.007;
        const p = body.at(y, a, g + keel + dent + (face > 0 && k === 2 ? 0.006 : 0));
        row.push({ p, col: tone(k === rowsY.length - 1 ? 0.82 : 1 + dent * 14), gloss: 0.8 + dent * 12, skin: body.skinAt(y) });
      }
      return row;
    });
    sheet(m, rows, { thick: 0.01, rim: { left: true, right: true, top: true, bottom: true }, rimCol: mul(col, 0.95) });
    // rivets along the top and bottom edges
    for (const k of [0, rowsY.length - 1]) {
      const row = rows[k]!;
      const pts = row.filter((_v, i) => i % 2 === 1 || (k > 0 && !body.lean)).map((v) => add(v.p, [0, k === 0 ? -0.016 : 0.018, 0]));
      rivets(m, pts, (p) => norm3([p[0], 0, p[2]]), col, (p) => body.skinAt(p[1]));
    }
  }
  // straps over the shoulders and buckled at the sides
  for (const s of [1, -1]) {
    const f = body.at(1.5, s > 0 ? 1.1 : Math.PI - 1.1, g);
    const b = body.at(1.505, s > 0 ? -1.1 : Math.PI + 1.1, g);
    const top: V3 = [s * 0.105 * body.sw, 1.535, -0.006];
    chisel(m, [add(f, [-0.018, 0, 0]), add(f, [0.018, 0, 0]), add(top, [-0.018, 0, 0]), add(top, [0.018, 0, 0]), add(b, [-0.018, 0, 0]), add(b, [0.018, 0, 0]), add(top, [-0.016, -0.012, 0]), add(top, [0.016, -0.012, 0])], LEATHER, 0.05, B.chest);
    for (const y of [1.36, 1.17]) {
      const p = body.at(y, s > 0 ? 0 : Math.PI, g - 0.004);
      slab(m, p, 0.012, 0.034, 0.1 * body.dp, LEATHER, 0.05, body.skinAt(y));
      if (!body.lean) slab(m, [p[0] + s * 0.006, p[1], p[2] + 0.02], 0.01, 0.042, 0.03, mul(col, 1.2), 0.9, body.skinAt(y));
    }
  }
  // the hand: daubed on the plate in the gang's red, the one mark to aim for
  const hy = 1.345;
  const hz = (x: number, y: number): V3 => {
    const a = body.angleAt(y, Math.abs(x));
    const p = body.at(y, x >= 0 ? a : Math.PI - a, g + 0.0225);
    return [p[0], y, p[2]];
  };
  const quad = (x0: number, y0: number, x1: number, y1: number, k: number) => patch(m, [hz(x0, y0), hz(x1, y0), hz(x1, y1), hz(x0, y1)], [0, 0, 1], mul(RED, k), 0.2, B.chest);
  quad(-0.03, hy - 0.04, 0.03, hy + 0.008, 1);
  const fingers: [number, number][] = [
    [-0.027, 0.04],
    [-0.012, 0.052],
    [0.003, 0.05],
    [0.018, 0.038],
  ];
  for (const [x, h] of fingers) quad(x, hy + 0.012, x + 0.011, hy + 0.012 + h, 1.1);
  patch(m, [hz(0.03, hy - 0.03), hz(0.052, hy - 0.006), hz(0.045, hy + 0.004), hz(0.03, hy - 0.012)], [0, 0, 1], mul(RED, 1.1), 0.2, B.chest);
}

/** A shoulder plate: a beaten dome over the joint and two lames lapped down the arm, each wrapping it front to back. */
export function pauldron(m: MeshBuilder, body: Body, side: number, ps: number, col: Col, rng: Rng): void {
  const arm = side > 0 ? B.armL : B.armR;
  const x = side * body.armX;
  const cy = REST.shoulderY;
  const tone = beaten(col, rng);
  const N = body.lean ? 5 : 7;
  // top, bottom (from the joint), reach, half depth, wrap half-angle, tone
  const lames: [number, number, number, number, number, number][] = [
    [0.07, -0.022, 0.094, 0.102, 1.95, 1],
    [-0.012, -0.078, 0.086, 0.094, 1.7, 0.84],
    [-0.066, -0.128, 0.078, 0.086, 1.5, 0.74],
  ];
  // a small one (worn over a plated arm) has a single lame under the dome
  (ps < 1 ? lames.slice(0, 2) : lames).forEach(([y0, y1, R, D, wrap, k], li) => {
    const pts: V3[] = [];
    for (let i = 0; i < N; i++) {
      const th = ((i / (N - 1)) * 2 - 1) * wrap;
      const c = Math.cos(th);
      const sn = Math.sin(th);
      const d = 1 + (rng.next() - 0.5) * 0.09;
      const P = (r: number, y: number): V3 => [x + side * R * r * d * c * ps, cy + y * ps, D * r * d * sn * ps];
      // the rim, turned out a little like a rolled edge
      pts.push(P(1.03, y1), P(1, y1 + 0.012));
      if (li === 0) pts.push(P(0.9, y1 + (y0 - y1) * 0.55), P(0.52, y0 - 0.008));
      else pts.push(P(0.95, y0), P(0.8, y0 + 0.004));
    }
    if (li === 0) pts.push([x - side * 0.012 * ps, cy + y0 * ps, 0]);
    chunk(m, pts, (p, nn) => facing(tone(k * (p[1] < cy + (y1 + 0.014) * ps ? 1.25 : 1)), nn, 0.1, 0.34), 0.85, arm);
    if (li === 0) {
      rivets(m, [[x + side * R * 0.74 * ps, cy + (y1 + 0.03) * ps, D * 0.66 * ps], [x + side * R * 0.74 * ps, cy + (y1 + 0.03) * ps, -D * 0.66 * ps], [x + side * R * 0.98 * ps, cy + (y1 + 0.03) * ps, 0]], (q) => norm3([side * 0.8, 0.3, q[2] * 6]), col, arm, 0.009 * ps);
    }
  });
}

/** A bracer on the forearm: a split tube of plate, strapped on. */
export function bracer(m: MeshBuilder, body: Body, side: number, col: Col, rng: Rng): void {
  const fore = side > 0 ? B.foreL : B.foreR;
  const x = side * body.armX;
  const b = 0.84 + 0.16 * body.bulk;
  const tone = beaten(col, rng);
  const lay: [number, number, number][] = [
    [REST.elbowY - 0.045, 0.062, 1.2],
    [REST.elbowY - 0.055, 0.064, 1],
    [1.04, 0.058, 0.9],
    [0.975, 0.05, 1],
    [0.965, 0.048, 1.2],
  ];
  const rr: CV[][] = lay.map(([y, r, k]) => {
    const row: CV[] = [];
    const BN = body.lean ? 6 : 8;
    for (let i = 0; i < BN; i++) {
      const a = ((i + 0.5) / BN) * TAU;
      const d = (rng.next() - 0.5) * 0.004;
      row.push({ p: [x + Math.cos(a) * (r * b + d), y, Math.sin(a) * (r * b * 1.05 + d)], col: tone(k), gloss: 0.82, skin: fore });
    }
    return row;
  });
  tube(m, rr, false, false);
  for (const y of body.lean ? [1.04] : [1.075, 1.0]) slab(m, [x - side * 0.058 * b, y, 0], 0.012, 0.02, 0.07, LEATHER, 0.05, fore);
}

/** A greave: a plate over the shin and the top of the boot. */
export function greave(m: MeshBuilder, body: Body, side: number, col: Col, rng: Rng): void {
  const shin = side > 0 ? B.shinL : B.shinR;
  const x = side * body.legX;
  const b = 0.85 + 0.15 * body.bulk;
  const tone = beaten(col, rng);
  const ys = [0.5, 0.44, 0.32, 0.2];
  const rs = [0.062, 0.069, 0.063, 0.055];
  const rows: CV[][] = ys.map((y, k) => {
    const row: CV[] = [];
    for (let i = 0; i < 6; i++) {
      // round the front of the shin only
      const a = Math.PI / 2 + ((i / 5) * 2 - 1) * 1.45;
      const d = (rng.next() - 0.5) * 0.005;
      const keel = Math.max(0, 1 - Math.abs(i - 2.5) * 0.6) * 0.008;
      row.push({ p: [x + Math.cos(a) * (rs[k]! * b + d), y + (k === 0 ? 0.03 * Math.max(0, Math.sin(a)) : 0), Math.sin(a) * (rs[k]! * b * 1.12 + d + keel) - 0.004], col: tone(k === 0 ? 1.15 : 1), gloss: 0.82, skin: shin });
    }
    return row;
  });
  sheet(m, rows, { thick: 0.008, rim: { left: true, right: true, top: true, bottom: true }, rimCol: mul(col, 0.95), axis: (p) => [x, p[1], -0.004] });
  for (const y of body.lean ? [0.34] : [0.42, 0.26]) slab(m, [x, y, -0.062 * b], 0.1 * b, 0.018, 0.012, LEATHER, 0.05, shin);
}

/** Tassets: plates hung from the belt, one over each thigh and one on each hip. */
export function tassets(m: MeshBuilder, body: Body, col: Col, rng: Rng): void {
  const tone = beaten(col, rng);
  for (const s of [1, -1]) {
    const thigh = s > 0 ? B.thighL : B.thighR;
    const plates: [number, number, number][] = [
      // angle from the front, width in angle, length
      [0.42, 0.34, 0.25],
      [1.42, 0.3, 0.2],
    ];
    for (const [da, w, len] of plates) {
      const a0 = Math.PI / 2 - s * (da - w);
      const a1 = Math.PI / 2 - s * (da + w);
      const y = 0.975;
      const P = (a: number, yy: number, off: number): V3 => {
        const p = body.at(0.94, a, 0.03 + off + (y - yy) * 0.12);
        return [p[0], yy, p[2]];
      };
      const mid = (a0 + a1) / 2;
      chunk(
        m,
        [P(a0, y, 0), P(a1, y, 0), P(mid, y, 0.008), P(a0, y - len * 0.8, 0), P(a1, y - len * 0.8, 0), P(mid, y - len, 0.012), P(a0, y, -0.012), P(a1, y, -0.012), P(a0, y - len * 0.8, -0.012), P(a1, y - len * 0.8, -0.012), P(mid, y - len * 0.5, 0.016)],
        (_p, n) => facing(tone(), n, 0.16, 0.3),
        0.85,
        [B.hips, thigh, da > 1 ? 0.6 : 0.75],
      );
      rivets(m, [P(mid + 0.12, y - 0.02, 0.012), P(mid - 0.12, y - 0.02, 0.012)], norm3([Math.cos(mid), 0, Math.sin(mid)]), col, [B.hips, thigh, 0.6]);
    }
  }
}

// ------------------------------------------------------------------ helms

const HX = 0.117;
const HZ = 0.132;
/** Sides of a helm: fewer on a lean build. */
let HN = 14;

interface PotRow {
  y: number;
  k?: number;
  /** Radius scale. */
  r?: number;
  /** The front is cut away here into the eye slit. */
  slit?: boolean;
  z?: number;
}

/** The pot of a helm: rows bottom to top; where a row is `slit` the front of it is sunk and black. */
function pot(m: MeshBuilder, rows: PotRow[], col: Col, rng: Rng, top: { y: number; z?: number }, dents = 0.006): void {
  const rr: CV[][] = rows.map((row) => {
    const out: CV[] = [];
    for (let i = 0; i < HN; i++) {
      const a = ((i + 0.5) / HN) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const d = (rng.next() - 0.5) * dents;
      const sunk = !!row.slit && s > 0.22;
      const r = (row.r ?? 1) + d / HX;
      out.push({
        p: sunk ? [c * HX * r * 0.86, row.y, s * HZ * r - 0.022 + (row.z ?? 0)] : [c * HX * r, row.y, s * HZ * r + (row.z ?? 0)],
        col: sunk ? 0x050404 : mul(col, (row.k ?? 1) * (0.56 + rng.next() * 0.32)),
        gloss: sunk ? 0.05 : 0.82 + d * 10,
        skin: B.head,
      });
    }
    return out;
  });
  const last = rr[rr.length - 1]!;
  rr.push(last.map((v) => ({ ...v, p: [v.p[0] * 0.05, top.y, (top.z ?? 0) + v.p[2] * 0.05] as V3 })));
  tube(m, rr, true, true);
}

/** A band of plate round the pot, standing proud, riveted. */
function hoop(m: MeshBuilder, y0: number, y1: number, r: number, col: Col, rivetsN = 0): void {
  const loop = (y: number, rr: number, k: number): CV[] => {
    const out: CV[] = [];
    for (let i = 0; i < HN; i++) {
      const a = ((i + 0.5) / HN) * TAU;
      out.push({ p: [Math.cos(a) * HX * rr, y, Math.sin(a) * HZ * rr], col: mul(col, k), gloss: 0.8, skin: B.head });
    }
    return out;
  };
  tube(m, [loop(y0, r - 0.02, 0.7), loop(y0 + 0.004, r, 0.95), loop(y1 - 0.004, r, 1.15), loop(y1, r - 0.02, 0.85)], false, false);
  for (let i = 0; i < rivetsN; i++) {
    const a = ((i + 0.5) / rivetsN) * TAU;
    stud(m, [Math.cos(a) * HX * r, (y0 + y1) / 2, Math.sin(a) * HZ * r], [Math.cos(a), 0, Math.sin(a)], 0.0085, 0.007, mul(col, 0.5), 0.95, B.head, 5);
  }
}

/** A tin helm: a riveted pot with one dark slit, and whatever its rank adds. Built round the skull's own numbers; the caller scales it with the head. */
export function buildHelm(m: MeshBuilder, look: HumanLook, rng: Rng, col: Col): void {
  const style = look.helm ?? 'bucket';
  HN = look.lean ? 10 : 14;
  m.skin = B.head;
  const kelly = style === 'kelly';
  const plume = look.plume ?? RED;
  // the neck shows between helm and collar: a dark gorget of cloth
  tube(
    m,
    [1.5, 1.6].map((y, k) => {
      const out: CV[] = [];
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * TAU;
        out.push({ p: [Math.cos(a) * (0.07 - k * 0.012), y, Math.sin(a) * (0.072 - k * 0.012)], col: mul(look.shirt === look.skin ? 0x2a2420 : look.shirt, 0.6), skin: (k ? B.head : B.chest) as Skin });
      }
      return out;
    }),
    false,
    false,
  );
  if (kelly) {
    // a tall flat-topped pot, like the one the bushranger wore, with a riveted browband
    pot(
      m,
      [
        { y: 1.548, k: 0.72, r: 1.0 },
        { y: 1.62, r: 1.03 },
        { y: 1.712, r: 1.04 },
        { y: 1.716, r: 1.04, slit: true },
        { y: 1.75, r: 1.04, slit: true },
        { y: 1.754, r: 1.045 },
        { y: 1.84, r: 1.05, k: 1.06 },
        { y: 1.925, r: 1.02, k: 0.9 },
        { y: 1.93, r: 0.9, k: 0.8 },
      ],
      col,
      rng,
      { y: 1.928 },
    );
    hoop(m, 1.762, 1.806, 1.09, mul(col, 0.7), 7);
    hoop(m, 1.548, 1.572, 1.06, mul(col, 0.8), 0);
  } else {
    pot(
      m,
      [
        { y: 1.558, k: 0.74, r: 0.98 },
        { y: 1.64, r: 1.0 },
        { y: 1.71, r: 1.0 },
        { y: 1.714, r: 1.0, slit: true },
        { y: 1.748, r: 1.0, slit: true },
        { y: 1.752, r: 1.0 },
        { y: 1.82, r: 0.99, k: 1.06 },
        { y: 1.872, r: 0.9, k: 0.95 },
        { y: 1.895, r: 0.6, k: 0.85 },
      ],
      col,
      rng,
      { y: 1.9 },
    );
    hoop(m, 1.558, 1.58, 1.035, mul(col, 0.8), 0);
    // the seam where the pot was closed: a riveted strap up the back
    for (let i = 0; i < 4; i++) stud(m, [0, 1.62 + i * 0.06, -HZ - 0.001], [0, 0, -1], 0.0085, 0.007, mul(col, 0.5), 0.95, B.head, 5);
  }
  const er = kelly ? 1.04 : 1.0;
  // the nose bar, and breathing holes punched each side of it
  chisel(m, [[-0.012, 1.762, HZ * er + 0.002], [0.012, 1.762, HZ * er + 0.002], [-0.01, 1.62, HZ * er + 0.004], [0.01, 1.62, HZ * er + 0.004], [0, 1.76, HZ * er + 0.014], [0, 1.625, HZ * er + 0.012], [-0.012, 1.7, HZ * er - 0.03], [0.012, 1.7, HZ * er - 0.03]], mul(col, 0.74), 0.75, B.head, 0.2, 0.3);
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 - s * (0.3 + (i % 2) * 0.16);
      const y = 1.675 - i * 0.022;
      const p: V3 = [Math.cos(a) * HX * er * 1.003, y, Math.sin(a) * HZ * er * 1.003];
      patch(m, [add(p, [-0.005, 0.005, 0]), add(p, [0.005, 0.005, 0]), add(p, [0.005, -0.005, 0]), add(p, [-0.005, -0.005, 0])], [Math.cos(a), 0, Math.sin(a)], 0x050404, 0, B.head);
    }
    rivets(m, [[s * 0.094, 1.79, HZ * er * 0.62], [s * 0.094, 1.61, HZ * er * 0.62]], [s * 0.7, 0, 0.7], col, B.head);
  }
  const topY = kelly ? 1.93 : 1.9;
  if (style === 'visor') {
    // a peak like a railroad man's cap, and his hatband
    const pts: V3[] = [];
    for (let i = 0; i <= 6; i++) {
      const a = (0.1 + (i / 6) * 0.8) * Math.PI;
      pts.push([Math.cos(a) * HX, 1.782, Math.sin(a) * HZ * 0.9], [Math.cos(a) * HX, 1.77, Math.sin(a) * HZ * 0.9]);
      pts.push([Math.cos(a) * 0.1, 1.768 - 0.02 * Math.sin(a), HZ * 0.6 + Math.sin(a) * 0.13], [Math.cos(a) * 0.1, 1.758 - 0.02 * Math.sin(a), HZ * 0.6 + Math.sin(a) * 0.126]);
    }
    chunk(m, pts, (_p, n) => facing(mul(col, n[1] < -0.3 ? 0.4 : 0.66), n, 0.2, 0.1), 0.7, B.head);
    if (look.hatBand !== undefined) hoop(m, 1.79, 1.832, 1.03, look.hatBand, 0);
  } else if (style === 'crown') {
    // a ring of points hammered up from the rim
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const tx = -s * 0.034;
      const tz = c * 0.034;
      chisel(m, [[c * HX * 0.94 + tx, 1.85, s * HZ * 0.94 + tz], [c * HX * 0.94 - tx, 1.85, s * HZ * 0.94 - tz], [c * HX * 0.8 + tx, 1.86, s * HZ * 0.8 + tz], [c * HX * 0.8 - tx, 1.86, s * HZ * 0.8 - tz], [c * HX * 1.16, 1.975, s * HZ * 1.16], [c * HX * 1.1, 1.97, s * HZ * 1.1]], mul(col, 1.12), 0.9, B.head, 0.2, 0.3);
    }
    hoop(m, 1.83, 1.862, 0.97, mul(col, 0.8), 7);
  } else if (style === 'beak') {
    // a crow's bill hammered out of the face plate, a ridge up between the eyes
    chisel(m, [[-0.05, 1.71, HZ - 0.004], [0.05, 1.71, HZ - 0.004], [-0.036, 1.62, HZ - 0.006], [0.036, 1.62, HZ - 0.006], [0, 1.74, HZ + 0.03], [0, 1.585, HZ + 0.21], [0, 1.6, HZ + 0.19], [0, 1.6, HZ - 0.01], [-0.014, 1.64, HZ + 0.1], [0.014, 1.64, HZ + 0.1]], mul(col, 0.6), 0.85, B.head, 0.25, 0.35);
    chisel(m, [[-0.01, 1.752, HZ], [0.01, 1.752, HZ], [0, 1.755, HZ + 0.02], [-0.008, 1.9, HZ * 0.5], [0.008, 1.9, HZ * 0.5], [0, 1.915, HZ * 0.55], [0, 1.9, HZ * 0.3]], mul(col, 0.8), 0.85, B.head, 0.25, 0.3);
  }
  if (style === 'crest' || style === 'beak' || (look.plume !== undefined && style !== 'visor')) {
    // a comb of horsehair, front to back, with a tail down the neck
    const st: V3[][] = [];
    const spine: [number, number, number, number][] = [
      // z, y, height, half width
      [HZ * 0.74, topY - 0.05, 0.02, 0.008],
      [HZ * 0.4, topY - 0.008, 0.07, 0.016],
      [0, topY, 0.09, 0.018],
      [-HZ * 0.5, topY - 0.012, 0.085, 0.017],
      [-HZ * 0.95, topY - 0.07, 0.07, 0.014],
      [-HZ * 1.2, topY - 0.19, 0.04, 0.008],
    ];
    for (const [z, y, h, w] of spine) st.push([[-w, y - 0.012, z], [w, y - 0.012, z], [-w * 0.8, y + h * 0.7, z - h * 0.2], [w * 0.8, y + h * 0.7, z - h * 0.2], [0, y + h, z - h * 0.35]]);
    for (let i = 0; i < st.length - 1; i++) chunk(m, [...st[i]!, ...st[i + 1]!], (_p, n) => facing(mul(plume, i % 2 ? 0.86 : 1.06), n, 0.2, 0.35), 0.1, B.head);
    // the holder it is set in
    chisel(m, [[-0.012, topY - 0.02, HZ * 0.6], [0.012, topY - 0.02, HZ * 0.6], [-0.012, topY - 0.004, -HZ * 0.6], [0.012, topY - 0.004, -HZ * 0.6], [-0.01, topY + 0.012, HZ * 0.3], [0.01, topY + 0.012, HZ * 0.3], [-0.01, topY + 0.014, -HZ * 0.4], [0.01, topY + 0.014, -HZ * 0.4]], mul(col, 0.7), 0.8, B.head);
  }
  void sub;
}
