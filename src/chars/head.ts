// The head: a chiselled mask of planes, pushed about by a Face, with eyes set
// into real sockets, a nose with a bridge, lips, ears, and hair, beard and
// moustache cut as chunks. The head faces +z and rides the head bone; every
// number is metres at height 1 in the body's rest pose.
import { MeshBuilder, type Col } from './build';
import type { Face } from './face';
import type { HumanLook } from './humanoid';
import { B } from './skeleton';
import { add, both, chisel, chunk, cross, facing, flesh, lerpCol, links, luma, mix3, mul, norm3, patch, scl, sub, tube, type CV, type RGB, type V3 } from './sculpt';

// Rows of the mask, chin to crown. Each row has eight points on the body's
// left half, from the middle of the face (col 0) round to the middle of the
// back of the head (col 7); the right half is the mirror.
//   col 0 middle  1 beside the nose  2 under the pupil  3 outer eye
//       4 cheekbone / temple  5 ear line  6 back corner  7 back middle
export const ROW = { under: 0, jaw: 1, chin: 2, mouth: 3, nose: 4, orbit: 5, eyeB: 6, eyeT: 7, brow: 8, fore: 9, foreU: 10, hair: 11, top: 12 } as const;
const BASE: V3[][] = [
  // under: tucked in round the top of the neck
  [[0, 1.6, 0.04], [0.016, 1.6, 0.04], [0.03, 1.602, 0.034], [0.042, 1.606, 0.022], [0.05, 1.612, 0.004], [0.05, 1.618, -0.022], [0.036, 1.615, -0.05], [0, 1.612, -0.06]],
  // jaw: the edge of the jaw from chin to the corner under the ear, then the nape
  [[0, 1.597, 0.086], [0.018, 1.598, 0.083], [0.036, 1.603, 0.067], [0.052, 1.612, 0.042], [0.064, 1.626, 0.014], [0.068, 1.642, -0.014], [0.048, 1.628, -0.066], [0, 1.622, -0.082]],
  // chin: the front of the chin and the flat of the jaw
  [[0, 1.617, 0.099], [0.019, 1.619, 0.095], [0.038, 1.627, 0.079], [0.055, 1.639, 0.053], [0.068, 1.653, 0.022], [0.074, 1.668, -0.012], [0.058, 1.662, -0.078], [0, 1.656, -0.094]],
  // mouth
  [[0, 1.651, 0.099], [0.02, 1.652, 0.095], [0.04, 1.657, 0.081], [0.058, 1.665, 0.058], [0.072, 1.677, 0.026], [0.08, 1.69, -0.01], [0.066, 1.692, -0.084], [0, 1.69, -0.102]],
  // nose: the foot of the nose and the apple of the cheek
  [[0, 1.674, 0.1], [0.02, 1.676, 0.097], [0.042, 1.684, 0.091], [0.062, 1.692, 0.071], [0.076, 1.702, 0.036], [0.085, 1.712, -0.008], [0.072, 1.722, -0.088], [0, 1.722, -0.108]],
  // orbit: the lower rim of the socket and the cheekbone
  [[0, 1.706, 0.103], [0.016, 1.706, 0.098], [0.038, 1.708, 0.095], [0.062, 1.713, 0.079], [0.079, 1.72, 0.04], [0.088, 1.73, -0.008], [0.076, 1.746, -0.088], [0, 1.748, -0.11]],
  // eyeB, eyeT: the flat floor of the socket the eye lies on
  [[0, 1.72, 0.1], [0.015, 1.719, 0.09], [0.036, 1.718, 0.087], [0.059, 1.72, 0.073], [0.08, 1.731, 0.04], [0.089, 1.743, -0.008], [0.078, 1.762, -0.086], [0, 1.766, -0.108]],
  [[0, 1.74, 0.101], [0.015, 1.738, 0.091], [0.037, 1.739, 0.088], [0.06, 1.738, 0.074], [0.081, 1.744, 0.041], [0.09, 1.756, -0.008], [0.078, 1.777, -0.083], [0, 1.782, -0.104]],
  // brow: the ridge that overhangs the eyes
  [[0, 1.75, 0.108], [0.016, 1.751, 0.108], [0.04, 1.754, 0.105], [0.064, 1.751, 0.087], [0.083, 1.757, 0.044], [0.091, 1.77, -0.008], [0.076, 1.792, -0.078], [0, 1.8, -0.098]],
  // fore, foreU: the forehead
  [[0, 1.767, 0.104], [0.018, 1.767, 0.103], [0.042, 1.769, 0.098], [0.064, 1.769, 0.08], [0.082, 1.775, 0.042], [0.09, 1.787, -0.008], [0.072, 1.807, -0.07], [0, 1.815, -0.088]],
  [[0, 1.8, 0.1], [0.02, 1.8, 0.098], [0.044, 1.802, 0.088], [0.064, 1.802, 0.068], [0.079, 1.806, 0.036], [0.085, 1.812, -0.008], [0.064, 1.826, -0.058], [0, 1.832, -0.072]],
  // hair: where the hair starts on a full head of it
  [[0, 1.83, 0.078], [0.02, 1.83, 0.076], [0.04, 1.832, 0.066], [0.056, 1.832, 0.048], [0.066, 1.834, 0.024], [0.068, 1.838, -0.008], [0.048, 1.842, -0.04], [0, 1.844, -0.05]],
  // top
  [[0, 1.848, 0.04], [0.018, 1.848, 0.038], [0.03, 1.849, 0.03], [0.036, 1.85, 0.016], [0.04, 1.85, 0], [0.038, 1.85, -0.012], [0.024, 1.85, -0.024], [0, 1.85, -0.03]],
];
const ROWS = BASE.length;
const COLS = 8;
const EYE_Y = 1.729;

/** A head's mask, moved by a face: `at(row, col, side)` is a point on it (side +1 = the body's left, +x). */
export interface Mask {
  at(row: number, col: number, side?: number): V3;
  face: Face;
  /** A skin tone at a point of the mask (shading of sockets, jaw, cheeks baked in). */
  tone(row: number, col: number): RGB;
}

function shapeMask(f: Face): V3[][] {
  const P: V3[][] = BASE.map((row) => row.map((p) => [p[0], p[1], p[2]] as V3));
  const each = (rows: number[], cols: number[], fn: (p: V3, r: number, c: number) => void) => {
    for (const r of rows) for (const c of cols) fn(P[r]![c]!, r, c);
  };
  // the lower face stretches from the eye line
  for (let r = 0; r <= ROW.orbit; r++) for (let c = 0; c < 6; c++) P[r]![c]![1] = EYE_Y + (P[r]![c]![1] - EYE_Y) * (1 + (f.faceLen - 1) * (1 - c / 7));
  // skull width
  each([5, 6, 7, 8, 9, 10, 11], [3, 4, 5, 6], (p) => (p[0] *= f.skullW));
  // jaw: width and squareness at the corner
  each([ROW.jaw, ROW.chin], [2, 3, 4, 5], (p, _r, c) => {
    p[0] *= 1 + (f.jawW - 1) * (c >= 3 ? 1 : 0.5);
    if (c >= 3) p[1] -= f.jawSq * (c === 5 ? 1 : c === 4 ? 0.8 : 0.4);
  });
  each([ROW.mouth], [3, 4, 5], (p) => (p[0] *= 1 + (f.jawW - 1) * 0.6));
  each([ROW.under], [2, 3, 4, 5], (p) => (p[0] *= 1 + (f.jawW - 1) * 0.5));
  // chin
  each([ROW.jaw, ROW.chin], [0, 1, 2], (p, r, c) => {
    if (c > 0) p[0] *= c === 1 ? f.chinW : 1 + (f.chinW - 1) * 0.4;
    p[1] -= f.chinLen * (r === ROW.jaw ? 1 : 0.6);
    p[2] += f.chinOut * (c === 2 ? 0.4 : 1);
  });
  // cheeks: fullness pushes the flat of the cheek out, gauntness pulls it in under the bone
  each([ROW.mouth, ROW.chin], [2, 3, 4], (p, r, c) => {
    const k = (r === ROW.mouth ? 1 : 0.6) * (c === 3 ? 1 : 0.6);
    const n = norm3([p[0], 0, p[2] * 0.6]);
    p[0] += n[0] * f.cheek * k;
    p[2] += n[2] * f.cheek * k;
    if (f.cheek > 0) p[1] -= f.cheek * 0.5 * k;
  });
  each([ROW.nose, ROW.orbit], [3, 4], (p, r) => {
    const n = norm3([p[0], 0, p[2] * 0.5]);
    const k = r === ROW.orbit ? 1 : 0.7;
    p[0] += n[0] * f.cheekbone * k;
    p[2] += n[2] * f.cheekbone * k;
  });
  // brow
  each([ROW.brow], [0, 1, 2, 3], (p, _r, c) => (p[2] += f.browOut * (c === 3 ? 0.6 : 1)));
  each([ROW.fore], [0, 1, 2, 3], (p) => (p[2] += f.browOut * 0.35));
  // the sockets are cut well back under the brow
  each([ROW.eyeB, ROW.eyeT], [1, 2, 3], (p) => (p[2] -= 0.004));
  // eyes apart
  each([ROW.eyeB, ROW.eyeT, ROW.orbit], [1, 2, 3], (p) => (p[0] += f.eyeGap));
  return P;
}

export function makeMask(f: Face, skin: Col, stubble?: Col): Mask {
  const P = shapeMask(f);
  const a = f.asym;
  const at = (row: number, col: number, side = 1): V3 => {
    const p = P[row]![col]!;
    if (side > 0 || col === 0 || col === 7) return [p[0], p[1], p[2]];
    // the right half is not quite the left: a millimetre here and there
    const k = 0.0011;
    const j = (row * 3 + col) % 8;
    return [-p[0] * (1 + a[j]! * 0.012), p[1] + a[(j + 3) % 8]! * k * (col < 5 ? 1 : 0), p[2] + a[(j + 5) % 8]! * k * (col < 5 ? 1 : 0)];
  };
  const tone = (row: number, col: number): RGB => {
    let c: RGB = mul(skin, 1);
    const front = col <= 4;
    if (row === ROW.under) c = mul(c, 0.7, 0.68, 0.7);
    else if (row === ROW.jaw && front) c = mul(c, 0.84, 0.82, 0.83);
    if ((row === ROW.eyeB || row === ROW.eyeT) && col >= 1 && col <= 3) c = mul(c, 0.74, 0.69, 0.7);
    if (row === ROW.eyeT && col === 0) c = mul(c, 0.9, 0.87, 0.87);
    if (row === ROW.nose && (col === 2 || col === 3)) c = mul(c, 1.04, 0.95, 0.93);
    if (row === ROW.orbit && col >= 1 && col <= 3) c = mul(c, 0.96, 0.92, 0.92);
    if (row === ROW.foreU && col <= 3) c = mul(c, 1.04, 1.03, 1.02);
    if (row === ROW.mouth && col === 3 && f.cheek < 0) c = mul(c, 0.9, 0.87, 0.88);
    if (stubble !== undefined && front) {
      const k = row === ROW.jaw || row === ROW.chin ? 0.36 : row === ROW.mouth ? (col <= 2 ? 0.3 : 0.26) : row === ROW.under ? 0.3 : row === ROW.nose && col >= 3 ? 0.12 : 0;
      if (k) c = lerpCol(c, mul(stubble, 0.8), k);
    }
    return c;
  };
  return { at, face: f, tone };
}

/** Ring index (0..13, the loft's order starting at the front) to the mask's column and side. */
const ringCol = (k: number): [number, number] => (k <= 7 ? [k, -1] : [14 - k, 1]);

/** The skin of the head. `hidden(row, colA, colB)` names the cells nobody can see (under hair, a hat, a mask): they are not drawn. */
function emitMask(m: MeshBuilder, mask: Mask, hidden: (r: number, ca: number, cb: number) => boolean, crown: boolean): void {
  const N = 14;
  const start = m.count;
  for (let r = 0; r < ROWS; r++) {
    for (let k = 0; k < N; k++) {
      const [c, s] = ringCol(k);
      const p = mask.at(r, c, s);
      m.vert(p[0], p[1], p[2], mask.tone(r, c), 0, B.head);
    }
  }
  // split each quad along its shorter diagonal, measured on the left half so both halves crease alike
  const d2 = (p: V3, q: V3) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  for (let r = 0; r < ROWS - 1; r++) {
    for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N;
      const a = start + r * N + k;
      const b = start + r * N + k1;
      const c = a + N;
      const d = b + N;
      const [ca] = ringCol(k);
      const [cb] = ringCol(k1);
      if (hidden(r, ca, cb)) continue;
      const pa = mask.at(r, ca, 1);
      const pb = mask.at(r, cb, 1);
      const pc = mask.at(r + 1, ca, 1);
      const pd = mask.at(r + 1, cb, 1);
      if (d2(pb, pc) <= d2(pa, pd)) m.idx.push(a, c, b, b, c, d);
      else m.idx.push(a, c, d, a, d, b);
    }
  }
  if (!crown) return;
  const top = m.vert(0, 1.853, 0.004, mask.tone(ROW.top, 0), 0, B.head);
  const last = start + (ROWS - 1) * N;
  for (let k = 0; k < N; k++) m.idx.push(top, last + ((k + 1) % N), last + k);
}

const WHITE: RGB = [0.3, 0.29, 0.28];
const LASH = 0x17100d;

function eyes(m: MeshBuilder, mask: Mask, look: HumanLook, skin: Col): void {
  const f = mask.face;
  const fem = !!look.female;
  for (const s of [1, -1]) {
    if (look.patch && s > 0) continue;
    const inB = mask.at(ROW.eyeB, 1, s);
    const inT = mask.at(ROW.eyeT, 1, s);
    const ouB = mask.at(ROW.eyeB, 3, s);
    const ouT = mask.at(ROW.eyeT, 3, s);
    const inner = mix3(inB, inT, 0.5);
    const outer = mix3(ouB, ouT, 0.5);
    const mid = mix3(mask.at(ROW.eyeB, 2, s), mask.at(ROW.eyeT, 2, s), 0.5);
    const u = norm3(sub(outer, inner));
    const v: V3 = [0, 1, 0];
    let n = norm3(cross(u, v));
    if (n[2] < 0) n = scl(n, -1);
    // the eye sits a little toward the nose from the middle of the socket
    const c = add(mix3(mix3(inner, outer, 0.47), mid, 0.5), scl(n, 0.0022));
    const A = 0.0152 * f.eyeSize;
    const H = 0.0072 * f.eyeSize;
    const tilt = f.eyeTilt;
    const at = (x: number, y: number, h = 0): V3 => add(add(add(c, scl(u, x * A)), scl(v, y * H + (x > 0 ? tilt * x : 0))), scl(n, h));
    // the white: an almond
    const almond: [number, number][] = [
      [-1, -0.12],
      [-0.42, 0.92],
      [0.3, 1],
      [1, 0.2],
      [0.42, -0.86],
      [-0.4, -0.8],
    ];
    patch(m, almond.map(([x, y]) => at(x, y)), n, WHITE, 0.25, B.head);
    // iris, cut flat by the lids; pupil; one catch-light
    const ir = 0.98;
    const iris: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      iris.push([(Math.cos(a) * ir * H) / A - 0.02, Math.max(-0.82, Math.min(0.94, Math.sin(a) * ir + 0.06))]);
    }
    patch(m, iris.map(([x, y]) => at(x, y, 0.0009)), n, mul(f.iris, 0.62), 0.5, B.head);
    const pr = 0.46;
    const pupil: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pupil.push([(Math.cos(a) * pr * H) / A - 0.02, Math.sin(a) * pr + 0.06]);
    }
    if (!look.lean) patch(m, pupil.map(([x, y]) => at(x, y, 0.0016)), n, 0x060404, 0.7, B.head);
    const gx = -0.02 - (0.4 * H) / A;
    if (!look.lean) patch(m, [at(gx, 0.5, 0.0022), at(gx + (0.26 * H) / A, 0.56, 0.0022), at(gx + (0.08 * H) / A, 0.24, 0.0022)], n, [1.3, 1.24, 1.14], 1, B.head);
    // the upper lid: a fold of skin over the top of the eye, a dark line of lash under it
    const drop = f.lid;
    const lidCol = mul(skin, 0.8, 0.76, 0.76);
    const lash = fem ? 1.5 : 1;
    const top: [number, number][] = [
      [-1.04, -0.1],
      [-0.44, 1.0],
      [0.32, 1.08],
      [1.1, 0.3 + (fem ? 0.25 : 0)],
    ];
    const lidSt: V3[][] = top.map(([x, y]) => {
      const edge = Math.abs(x) > 0.9;
      return [at(x, y + (edge ? 0.3 : 0.75), 0.0002), at(x, y - (edge ? 0 : drop), 0.003), at(x, y + (edge ? 0.2 : 0.6), 0.0036), at(x, y - (edge ? 0 : drop) + 0.05, -0.002)];
    });
    links(m, lidSt, (_p, nn) => (nn[1] < -0.35 ? mul(LASH, 1) : facing(lidCol, nn, 0.05, 0.2)), 0, B.head);
    // the lash line along the lid's front edge
    const ll: V3[] = [];
    const lt = 0.3 * lash;
    for (const [x, y] of top) ll.push(at(x, y - (Math.abs(x) > 0.9 ? 0 : drop) + lt * (Math.abs(x) > 0.9 ? 0.5 : 1), 0.0034));
    for (const [x, y] of [...top].reverse()) ll.push(at(x, y - (Math.abs(x) > 0.9 ? 0 : drop) - (Math.abs(x) > 0.9 ? 0.02 : 0.06), 0.0034));
    if (!look.lean) lashStrip(m, ll, n);
    // the lower lid: a thin lip of skin
    const low: [number, number][] = [
      [-0.9, -0.3],
      [-0.4, -0.86],
      [0.42, -0.92],
      [1.0, 0.0],
    ];
    const lowSt: V3[][] = low.map(([x, y]) => [at(x, y + 0.08, 0.0018), at(x, y - 0.5, 0.0012), at(x, y - 0.2, -0.002)]);
    if (!look.lean) links(m, lowSt, (_p, nn) => facing(mul(skin, 0.93, 0.89, 0.89), nn, 0.08, 0.1), 0, B.head);
  }
}

/** A strip given as its outline (top edge then bottom edge back again), as quads. */
function lashStrip(m: MeshBuilder, outline: V3[], n: V3): void {
  const h = outline.length / 2;
  for (let i = 0; i < h - 1; i++) {
    patch(m, [outline[i]!, outline[i + 1]!, outline[outline.length - 2 - i]!, outline[outline.length - 1 - i]!], n, LASH, 0.1, B.head);
  }
}

function brows(m: MeshBuilder, mask: Mask, hair: Col, lean: boolean): void {
  const f = mask.face;
  const col = mul(hair, 0.82);
  for (const s of [1, -1]) {
    const b1 = mask.at(ROW.brow, 1, s);
    const b2 = mask.at(ROW.brow, 2, s);
    const b3 = mask.at(ROW.brow, 3, s);
    const lift = s < 0 ? f.asym[0]! * 0.001 : 0;
    const t = 0.0066 * f.browThick;
    // inner end (thick, low when stern), the arch, the tail
    const stations: [V3, number, number, number][] = [
      [mix3(b1, b2, -0.12), -f.browTilt, t, 0.004],
      [mix3(b1, b2, 0.55), f.browArch * 0.6, t * 1.05, 0.0045],
      [mix3(b2, b3, 0.5), f.browArch, t * 0.8, 0.004],
      [mix3(b2, b3, 1.08), f.browArch * 0.2 - 0.001, t * 0.4, 0.003],
    ];
    const st: V3[][] = stations.map(([p, dy, th, out]) => {
      const y = p[1] + dy + lift + 0.0015;
      return [
        [p[0], y - th * 0.35, p[2] + out * 0.6],
        [p[0], y + th * 0.3, p[2] + out],
        [p[0], y + th, p[2] + out * 0.2 - 0.003],
        [p[0], y, p[2] - 0.006],
      ] as V3[];
    });
    links(m, lean ? [st[0]!, st[2]!, st[3]!] : st, (_p, n) => facing(col, n, 0.1, 0.25), 0, B.head);
  }
}

function nose(m: MeshBuilder, mask: Mask, skin: Col): void {
  const f = mask.face;
  const zB = mask.at(ROW.eyeT, 0)[2];
  const z0 = mask.at(ROW.nose, 0)[2];
  const yBase = mask.at(ROW.nose, 0)[1] - f.noseLen * 0.5;
  const yTip = yBase + 0.014 + f.noseUp - f.noseLen * 0.5;
  const tipZ = z0 + 0.034 + f.noseOut;
  const w = f.noseW;
  const lean = f.asym[1]! * 0.0012;
  const yTop = mask.at(ROW.eyeT, 0)[1] + 0.002;
  const midY = yTop + (yTip - yTop) * 0.45;
  const midZ = zB + 0.004 + (tipZ - zB - 0.004) * 0.4 + f.noseHook;
  const pts: V3[] = [
    // the root between the eyes
    [0, yTop, zB + 0.005],
    [0.0075, yTop - 0.004, zB - 0.001],
    [-0.0075, yTop - 0.004, zB - 0.001],
    // the ridge
    [lean * 0.5, midY, midZ],
    [0.009 * w, midY - 0.004, zB - 0.004 + (z0 - zB)],
    [-0.009 * w, midY - 0.004, zB - 0.004 + (z0 - zB)],
    // the tip: a small flat
    [0.0045 + lean, yTip + 0.004, tipZ],
    [-0.0045 + lean, yTip + 0.004, tipZ],
    [0.0062 + lean, yTip - 0.005, tipZ - 0.002],
    [-0.0062 + lean, yTip - 0.005, tipZ - 0.002],
    // the wings and the foot
    [0.0185 * w, yBase + 0.005, z0 + 0.005],
    [-0.0185 * w, yBase + 0.005, z0 + 0.005],
    [0.0155 * w, yBase + 0.016, z0 + 0.007],
    [-0.0155 * w, yBase + 0.016, z0 + 0.007],
    [0.014 * w, yBase + 0.001, z0 + 0.012],
    [-0.014 * w, yBase + 0.001, z0 + 0.012],
    [lean * 0.5, yBase - 0.001, z0 + 0.009],
    // buried in the face
    [0.012, yBase + 0.02, z0 - 0.02],
    [-0.012, yBase + 0.02, z0 - 0.02],
    [0, yBase, z0 - 0.015],
  ];
  const side = mul(skin, 0.97, 0.92, 0.91);
  chunk(m, pts, (p, n) => (n[1] < -0.55 ? mul(skin, 0.82, 0.76, 0.76) : facing(Math.abs(n[0]) > 0.5 ? side : skin, n, 0.05, 0.12)), 0, B.head);
  // nostrils: two dark cuts on the underside
  for (const s of [1, -1]) {
    const c: V3 = [s * 0.0088 * w + lean * 0.5, yBase + 0.0012, z0 + 0.016];
    patch(m, [add(c, [-0.0036, -0.0007, 0.006]), add(c, [0.004, -0.0005, 0.001]), add(c, [-0.002, -0.0003, -0.005])], [0, -1, 0.2], 0x140b09, 0, B.head);
  }
}

function mouth(m: MeshBuilder, mask: Mask, skin: Col): { y: number; z: number; w: number } {
  const f = mask.face;
  const c = mask.at(ROW.mouth, 0);
  const y = c[1] - f.mouthY;
  const z = c[2];
  const w = 0.0235 * f.mouthW;
  const full = f.lipFull;
  const cz = mask.at(ROW.mouth, 1)[2] - 0.0035 - (w - 0.02) * 0.5;
  const up = f.smile;
  const tilt = f.asym[2]! * 0.0008;
  const dark = luma(mul(skin, 1)) < 0.1;
  const lipU = dark ? mul(skin, 0.88, 0.76, 0.78) : mul(skin, 0.86, 0.68, 0.66);
  const lipL = dark ? mul(skin, 0.98, 0.84, 0.86) : mul(skin, 0.96, 0.76, 0.73);
  const cornerL: V3 = [w, y + up + tilt, cz];
  const cornerR: V3 = [-w, y + up - tilt, cz];
  // the upper lip: two peaks and a dip, over a dark line
  const hU = 0.0056 * full;
  chunk(
    m,
    [
      [0, y + hU * 0.82, z + 0.0048],
      [0.0075, y + hU, z + 0.0042],
      [-0.0075, y + hU, z + 0.0042],
      [0, y + 0.0006, z + 0.0058],
      [0.011, y + 0.0008, z + 0.0046],
      [-0.011, y + 0.0008, z + 0.0046],
      add(cornerL, [0, 0.0006, 0.0006]),
      add(cornerR, [0, 0.0006, 0.0006]),
      [0, y + 0.003, z - 0.008],
      [0.012, y + 0.004, z - 0.01],
      [-0.012, y + 0.004, z - 0.01],
    ],
    (_p, n) => (n[1] < -0.5 ? mul(lipU, 0.45) : facing(lipU, n, 0.1, 0.2)),
    0.12,
    B.head,
  );
  // the lower lip: fuller, catches the light
  const hL = 0.0066 * full;
  chunk(
    m,
    [
      [0, y - 0.0008, z + 0.005],
      [0.011, y - 0.0008, z + 0.004],
      [-0.011, y - 0.0008, z + 0.004],
      [0.009, y - hL * 0.62, z + 0.0058],
      [-0.009, y - hL * 0.62, z + 0.0058],
      [0.008, y - hL, z + 0.002],
      [-0.008, y - hL, z + 0.002],
      add(cornerL, [0, -0.0008, 0.0004]),
      add(cornerR, [0, -0.0008, 0.0004]),
      [0, y - 0.003, z - 0.008],
      [0.012, y - 0.004, z - 0.01],
      [-0.012, y - 0.004, z - 0.01],
    ],
    (_p, n) => facing(lipL, n, 0.12, 0.25),
    0.18,
    B.head,
  );
  // the line between them, and the corners
  patch(m, [add(cornerR, [-0.0016, 0, 0.0008]), [-0.011, y - 0.0012, z + 0.0036], [0, y - 0.0012, z + 0.0046], [0.011, y - 0.0012, z + 0.0036], add(cornerL, [0.0016, 0, 0.0008]), [0.011, y + 0.0012, z + 0.0036], [0, y + 0.001, z + 0.0046], [-0.011, y + 0.0012, z + 0.0036]], [0, 0, 1], 0x1c0f0d, 0, B.head);
  return { y, z, w };
}

function ears(m: MeshBuilder, mask: Mask, skin: Col): void {
  const f = mask.face;
  const col = mul(skin, 1.0, 0.9, 0.88);
  for (const s of [1, -1]) {
    const a = mask.at(ROW.orbit, 5, s);
    const x0 = Math.abs(a[0]) - 0.004;
    const k = f.earSize;
    const out = 0.016 + f.earOut + (s < 0 ? f.asym[3]! * 0.0015 : 0);
    const y0 = 1.722;
    const P = (x: number, y: number, z: number): V3 => [s * (x0 + x), y0 + y * k, -0.004 + z * k];
    chunk(
      m,
      [
        P(0, 0.026, 0.01),
        P(0, -0.024, 0.012),
        P(0, 0.02, -0.02),
        P(0, -0.012, -0.014),
        P(out, 0.032, -0.012),
        P(out + 0.003, 0.016, -0.024),
        P(out * 0.8, -0.008, -0.018),
        P(out * 0.45, -0.028, -0.002),
        P(out * 0.55, 0.026, 0.004),
        P(out * 0.35, -0.01, 0.01),
      ],
      (p, n) => (Math.sign(n[0]) === s && Math.abs(n[0]) > 0.75 ? mul(col, 0.8, 0.72, 0.72) : facing(col, n, 0.06, 0.14)),
      0,
      B.head,
    );
    // the hollow of the ear
    patch(m, [P(out * 0.7 + 0.003, 0.02, -0.006), P(out * 0.92 + 0.003, 0.012, -0.017), P(out * 0.74 + 0.003, -0.008, -0.012), P(out * 0.5 + 0.003, -0.004, 0.002)], [s, 0, 0.2], mul(skin, 0.56, 0.44, 0.44), 0, B.head);
  }
}

/** Age written on the face as cuts: folds from nose to mouth, crow's feet, a line or two on the forehead. */
function lines(m: MeshBuilder, mask: Mask, skin: Col): void {
  const f = mask.face;
  if (f.age < 0.45) return;
  const k = (f.age - 0.45) / 0.55;
  const col = mul(skin, 0.62, 0.55, 0.56);
  const w = 0.0011 + 0.0009 * k;
  const cut = (a: V3, b: V3, n: V3, lift = 0.0008) => {
    const d = norm3(sub(b, a));
    const side = norm3(cross(d, n));
    const o = scl(norm3(n), lift);
    patch(m, [add(a, o), add(add(mix3(a, b, 0.5), scl(side, w)), o), add(b, o), add(add(mix3(a, b, 0.5), scl(side, -w)), o)], n, col, 0, B.head);
  };
  for (const s of [1, -1]) {
    // nose to the corner of the mouth
    const n1 = mask.at(ROW.nose, 1, s);
    const m2 = mask.at(ROW.mouth, 2, s);
    const m1 = mask.at(ROW.mouth, 1, s);
    cut(add(n1, [s * 0.004, 0.004, 0.002]), add(mix3(m1, m2, 0.62), [0, -0.004, 0.0014]), norm3([s * 0.5, 0.1, 1]), 0.0012);
    if (k > 0.3) {
      // crow's feet
      const o = mix3(mask.at(ROW.eyeB, 3, s), mask.at(ROW.eyeT, 3, s), 0.5);
      const t4 = mix3(mask.at(ROW.eyeB, 4, s), mask.at(ROW.eyeT, 4, s), 0.5);
      const nn = norm3([s * 0.8, 0, 0.6]);
      cut(mix3(o, t4, 0.22), add(mix3(o, t4, 0.62), [0, 0.006, 0]), nn);
      cut(mix3(o, t4, 0.22), add(mix3(o, t4, 0.6), [0, -0.005, 0]), nn);
    }
  }
  // forehead
  const fy = (mask.at(ROW.fore, 0)[1] + mask.at(ROW.foreU, 0)[1]) / 2;
  const fz = (mask.at(ROW.fore, 1)[2] + mask.at(ROW.foreU, 1)[2]) / 2;
  cut([-0.03, fy - 0.004, fz - 0.001], [0.03, fy - 0.003, fz - 0.001], [0, 0.1, 1], 0.0016);
  if (k > 0.45) cut([-0.024, fy + 0.008, fz - 0.003], [0.026, fy + 0.009, fz - 0.003], [0, 0.15, 1], 0.0018);
}

// ------------------------------------------------------------------ hair

type Cover = (row: number, col: number) => number;

/**
 * Hair as a shell over the mask: where `cover` is above zero the shell stands
 * off the skull by that many times `thick`, elsewhere it dives under the skin,
 * so the hairline is a real edge with a wall to it.
 */
function hairShell(m: MeshBuilder, mask: Mask, hair: Col, cover: Cover, thick: number, fromRow: number, hatted: boolean): void {
  const N = 14;
  const start = m.count;
  const w: number[][] = [];
  const ys: number[][] = [];
  for (let r = fromRow; r < ROWS; r++) {
    const wr: number[] = [];
    const yr: number[] = [];
    for (let k = 0; k < N; k++) {
      const [c, s] = ringCol(k);
      const p = mask.at(r, c, s);
      const cw = cover(r, c);
      const up = r >= ROW.hair ? (r === ROW.top ? 1.2 : 0.55) : 0.08;
      const n = norm3([p[0], up * 0.1, p[2] + 0.004]);
      const d = cw > 0 ? thick * cw : -0.006;
      // lighter on top where the sun combs it, darker at the nape
      const t = (r - fromRow) / (ROWS - 1 - fromRow);
      const jig = ((r * 5 + c * 3) % 4) * 0.035 - 0.05;
      m.vert(p[0] + n[0] * d, p[1] + n[1] * d + (r >= ROW.hair ? d * 0.6 : 0), p[2] + n[2] * d, mul(hair, 0.82 + 0.3 * t + jig), 0.12, B.head);
      wr.push(cw);
      yr.push(p[1]);
    }
    w.push(wr);
    ys.push(yr);
  }
  // only what shows: not the cells that lie wholly under the skin, nor those wholly inside a hat's crown
  const HID = 1.835;
  const R = w.length;
  for (let k = 0; k < R - 1; k++) {
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      if (w[k]![i]! <= 0 && w[k]![j]! <= 0 && w[k + 1]![i]! <= 0 && w[k + 1]![j]! <= 0) continue;
      if (hatted && ys[k]![i]! > HID && ys[k]![j]! > HID) continue;
      const a = start + k * N + i;
      const b = start + k * N + j;
      m.idx.push(a, a + N, b, b, a + N, b + N);
    }
  }
  if (hatted) return;
  // the crown
  const ci = m.vert(0, 1.853 + thick * cover(ROW.top, 0) * 1.1, 0.002, mul(hair, 1.15), 0.12, B.head);
  const base = ci - N;
  for (let k = 0; k < N; k++) m.idx.push(ci, base + ((k + 1) % N), base + k);
}

function hairCover(look: HumanLook, f: Face, hatted: boolean): { cover: Cover; from: number; thick: number } | null {
  const style = look.hairStyle ?? 'short';
  const fem = !!look.female;
  const receding = !fem && f.age > 0.55 && f.cut[2] > 0.35;
  if (style === 'bald') {
    // a horseshoe of what is left
    const cover: Cover = (r, c) => (c >= 5 && r >= ROW.nose && r <= ROW.brow ? 1 : c === 4 && r >= ROW.eyeB && r <= ROW.eyeT ? 0.7 : 0);
    return { cover, from: ROW.mouth, thick: 0.006 };
  }
  const long = style === 'long' || style === 'bun';
  // the shell is the back and sides and the top; what lies on the forehead and by the ears is cut as locks
  const cover: Cover = (r, c) => {
    if (r >= ROW.hair) return r === ROW.top ? (hatted ? 0.9 : 1.3) : receding && c <= 1 ? 0 : 1.1;
    if (r === ROW.foreU) return c >= 4 ? 1 : c === 3 && !receding ? 0.8 : 0;
    if (r === ROW.fore) return c >= 4 ? 1 : 0;
    if (r === ROW.brow) return c >= 5 ? 1 : 0;
    if (r === ROW.eyeT || r === ROW.eyeB || r === ROW.orbit) return c >= 6 ? 1 : 0;
    if (r === ROW.nose) return c >= 6 ? 1 : 0;
    if (r === ROW.mouth) return c >= 6 && (long || f.cut[2] > 0.4) ? 1 : 0;
    if (r === ROW.chin) return c >= 6 && long ? 0.9 : 0;
    return 0;
  };
  return { cover, from: ROW.jaw, thick: hatted ? 0.0075 : 0.009 };
}

/**
 * A lock of hair lying on the head: a chunk through points of the mask pushed
 * out by `out` (and the same points sunk under the skin, so it has a wall).
 */
function lock(m: MeshBuilder, mask: Mask, side: number, cells: [number, number, number?, V3?][], col: Col): void {
  const pts: V3[] = [];
  for (const [r, c, out = 0.007, nudge] of cells) {
    const p = mask.at(r, c, side);
    const n = norm3([p[0], r >= ROW.hair ? 0.03 : 0, p[2] + 0.004]);
    const q = nudge ? add(p, [nudge[0] * side, nudge[1], nudge[2]]) : p;
    pts.push(add(q, scl(n, out)));
    pts.push(add(q, scl(n, -0.005)));
  }
  chunk(m, pts, (_p, n) => facing(col, n, 0.16, 0.3), 0.12, B.head);
}

function hairDo(m: MeshBuilder, mask: Mask, look: HumanLook, hair: Col, hatted: boolean): void {
  const f = mask.face;
  const style = look.hairStyle ?? 'short';
  const fem = !!look.female;
  const hc = hairCover(look, f, hatted);
  if (hc) hairShell(m, mask, hair, hc.cover, hc.thick, hc.from, hatted);
  const dark = mul(hair, 0.78);
  if (style !== 'bald') {
    const receding = !fem && f.age > 0.55 && f.cut[2] > 0.35;
    for (const s of [1, -1]) {
      // in front of the ear: a sideburn on a man, a soft wing on a woman
      const burn = fem ? 0.5 : f.cut[2] > 0.5 ? 1 : 0.45;
      lock(m, mask, s, [[ROW.fore, 4, 0.0075], [ROW.fore, 5, 0.0075], [ROW.brow, 4, 0.006, [0.004, 0, -0.008]], [ROW.brow, 5, 0.007], [ROW.eyeT, 4, 0.005, [0.002, 0, -0.016]], [ROW.eyeT, 5, 0.005, [0, 0, 0.012]], [ROW.orbit, 4, 0.004, [0.004, 0.012 - burn * 0.02, -0.024]], [ROW.orbit, 5, 0.004, [0, 0.012 - burn * 0.02, 0.014]]], mul(hair, 0.95));
      if (receding) continue;
      // across the forehead: parted to one side, the heavy side sweeps lower
      const heavy = (f.asym[5]! > 0 ? 1 : -1) === s;
      const low = fem ? (heavy ? 0.022 : 0.012) : heavy ? 0.01 : 0.004;
      lock(m, mask, s, [[ROW.hair, 0, 0.0085, [heavy ? -0.012 : 0.012, 0, 0]], [ROW.hair, 2, 0.0085], [ROW.hair, 4, 0.0085], [ROW.foreU, 4, 0.008], [ROW.foreU, 3, 0.0075, [0, -low * 0.9, 0]], [ROW.foreU, 2, 0.007, [0, -low * 0.5, 0]], [ROW.foreU, 1, 0.006, [heavy ? -0.004 : 0.008, heavy ? -low * 0.15 : 0.012, 0]], [ROW.fore, 4, 0.0075, [-0.004, -low * 0.6, 0.012]]], mul(hair, heavy ? 1.08 : 0.98));
    }
  }
  if (style === 'bun') {
    // hair drawn back into a knot: high on a bare head, low on the nape under a hat
    const low = hatted || f.cut[2] > 0.6;
    const c: V3 = low ? [0, 1.685, -0.118] : [0, 1.8, -0.108];
    const r = fem ? 0.046 : 0.036;
    const pts: V3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.92, c[2] - 0.006]);
      pts.push([c[0] + Math.cos(a + 0.5) * r * 0.62, c[1] + Math.sin(a + 0.5) * r * 0.6, c[2] - 0.034]);
      pts.push([c[0] + Math.cos(a + 0.5) * r * 0.7, c[1] + Math.sin(a + 0.5) * r * 0.7, c[2] + 0.03]);
    }
    chunk(m, pts, (_p, n) => facing(hair, n, 0.18, 0.3), 0.15, B.head);
    // the band that ties it
    chisel(m, [[0.02, c[1] + 0.012, c[2] + 0.012], [-0.02, c[1] + 0.012, c[2] + 0.012], [0.02, c[1] - 0.012, c[2] + 0.012], [-0.02, c[1] - 0.012, c[2] + 0.012], [0.03, c[1] + 0.016, c[2] + 0.002], [-0.03, c[1] + 0.016, c[2] + 0.002], [0.03, c[1] - 0.016, c[2] + 0.002], [-0.03, c[1] - 0.016, c[2] + 0.002], [0, c[1], c[2] + 0.03]], dark, 0.1, B.head);
    if (fem) {
      // a loose lock in front of each ear
      for (const s of [1, -1]) {
        const t = mask.at(ROW.brow, 4, s);
        const e = mask.at(ROW.nose, 4, s);
        const len = s > 0 ? 1 : 0.8 + f.asym[4]! * 0.15;
        chisel(m, [add(t, [s * 0.006, 0.01, 0.006]), add(t, [s * 0.008, 0.008, -0.014]), add(t, [s * 0.001, 0.01, -0.004]), add(mix3(t, e, 0.6 * len), [s * 0.009, 0, 0.012]), add(mix3(t, e, 0.6 * len), [s * 0.008, 0, -0.004]), add(mix3(t, e, 1.05 * len), [s * 0.006, 0, 0.008])], hair, 0.12, B.head, 0.12, 0.25);
      }
    }
  } else if (style === 'long') {
    // a fall of hair down the back in heavy locks, tied or loose
    const tied = !fem || f.cut[2] > 0.55;
    const locks = tied ? 1 : 3;
    for (let i = 0; i < locks; i++) {
      const off = locks === 1 ? 0 : (i - 1) * 0.052;
      const wide = tied ? 0.05 : 0.036;
      const lenY = (tied ? 1.36 : 1.4) + Math.abs(off) * 0.9 + (i === 1 ? -0.03 : 0);
      const z0 = -0.088 + Math.abs(off) * 0.55;
      const sect = (y: number, w: number, d: number, z: number, x: number): V3[] => [
        [x + w, y, z],
        [x + w * 0.4, y, z + d],
        [x - w * 0.4, y, z + d],
        [x - w, y, z],
        [x - w * 0.5, y, z - d],
        [x + w * 0.5, y, z - d],
      ];
      const sk = (y: number) => (y > 1.62 ? B.head : y > 1.5 ? ([B.chest, B.head, 0.5] as [number, number, number]) : B.chest);
      const ys = [1.74, 1.64, 1.54, 1.44, lenY];
      const ws = [wide * 1.1, wide * 1.25, wide * 1.15, wide * 0.9, wide * 0.25];
      const ds = [0.018, 0.026, 0.026, 0.022, 0.008];
      const zs = [z0 + 0.012, z0 - 0.012, z0 - 0.03, z0 - 0.036, z0 - 0.04];
      const rr: CV[][] = ys.map((y, k) => sect(y, ws[k]!, ds[k]!, zs[k]!, off * (1 + k * 0.08)).map((p) => ({ p, col: mul(hair, 1.05 - k * 0.07 + (i === 1 ? 0.05 : 0)), gloss: 0.12, skin: sk(y) })));
      tube(m, rr.reverse(), true, true);
      if (tied && i === 0) chisel(m, [[0.03, 1.615, z0 - 0.045], [-0.03, 1.615, z0 - 0.045], [0.03, 1.59, z0 - 0.048], [-0.03, 1.59, z0 - 0.048], [0.024, 1.615, z0 + 0.004], [-0.024, 1.615, z0 + 0.004], [0.024, 1.59, z0 + 0.002], [-0.024, 1.59, z0 + 0.002]], look.bandana ?? 0x5a3a24, 0, [B.chest, B.head, 0.6]);
    }
    if (fem) {
      for (const s of [1, -1]) {
        const t = mask.at(ROW.fore, 4, s);
        const e = mask.at(ROW.mouth, 5, s);
        chisel(m, [add(t, [s * 0.008, 0.012, 0.012]), add(t, [s * 0.01, 0.01, -0.02]), add(mix3(t, e, 0.5), [s * 0.014, 0, 0.018]), add(mix3(t, e, 0.5), [s * 0.016, 0, -0.016]), add(e, [s * 0.008, -0.02, 0.022]), add(e, [s * 0.01, -0.03, -0.006]), add(mix3(t, e, 0.5), [s * -0.004, 0, 0])], hair, 0.12, B.head, 0.12, 0.25);
      }
    }
  }
  if (hc && !hatted && style !== 'bald') {
    // without a hat the top is cut in a few big locks so it is not a cap
    const sweep = f.asym[5]! > 0 ? 1 : -1;
    const y = 1.846;
    chisel(m, [[sweep * 0.066, y - 0.012, 0.03], [sweep * 0.05, y + 0.014, 0.05], [-sweep * 0.03, y + 0.02, 0.06], [-sweep * 0.062, y - 0.004, 0.036], [sweep * 0.06, y - 0.008, -0.03], [-sweep * 0.056, y, -0.03], [0, y + 0.022, 0], [sweep * 0.02, y + 0.012, 0.078], [-sweep * 0.04, y + 0.002, 0.07]], mul(hair, 1.12), 0.15, B.head, 0.14, 0.3);
  }
}

// ------------------------------------------------------------------ beard and moustache

function moustache(m: MeshBuilder, mask: Mask, hair: Col, mo: { y: number; z: number; w: number }): void {
  const f = mask.face;
  const kind = f.cut[0] < 0.34 ? 'walrus' : f.cut[0] < 0.67 ? 'handlebar' : 'chevron';
  const col = mul(hair, 0.92);
  const top = mask.at(ROW.nose, 0)[1] - 0.003;
  for (const s of [1, -1]) {
    const w = mo.w * (kind === 'handlebar' ? 1.5 : 1.22);
    const drop = kind === 'walrus' ? 0.012 : kind === 'handlebar' ? -0.004 : 0.004;
    const thick = kind === 'walrus' ? 0.012 : 0.009;
    const pts: V3[] = [
      [0, top, mo.z + 0.008],
      [0, top - thick, mo.z + 0.011],
      [0, top - thick * 0.5, mo.z - 0.004],
      [s * w * 0.5, top - 0.001, mo.z + 0.006],
      [s * w * 0.5, top - thick - drop * 0.4, mo.z + 0.009],
      [s * w * 0.5, top - thick * 0.5, mo.z - 0.008],
      [s * w, mo.y - drop + 0.002, mo.z - 0.012],
      [s * w * 0.96, mo.y - drop - 0.005, mo.z - 0.01],
      [s * w * 0.9, mo.y - drop, mo.z - 0.02],
    ];
    if (kind === 'handlebar') pts.push([s * (w + 0.012), mo.y + 0.012, mo.z - 0.02]);
    chisel(m, pts, col, 0.08, B.head, 0.14, 0.3);
  }
}

function beard(m: MeshBuilder, mask: Mask, hair: Col, mo: { y: number; z: number; w: number }, long: boolean): void {
  const f = mask.face;
  const kind = long ? 'long' : f.cut[1] < 0.4 ? 'full' : f.cut[1] < 0.7 ? 'boxed' : 'goatee';
  const out = 0.009;
  const P = (r: number, c: number, s: number, o = out, dy = 0): V3 => {
    const p = mask.at(r, c, s);
    const n = norm3([p[0], 0, p[2]]);
    return [p[0] + n[0] * o, p[1] + dy, p[2] + n[2] * o];
  };
  const tone = (_p: V3, n: V3) => facing(hair, n, 0.14, 0.3);
  if (kind !== 'goatee') {
    // the cheeks: a slab each side from the sideburn down to the jaw
    for (const s of [1, -1]) {
      chunk(m, [P(ROW.orbit, 4, s, 0.004), P(ROW.orbit, 5, s, 0.003), P(ROW.nose, 4, s, 0.007), P(ROW.nose, 5, s, 0.005), P(ROW.mouth, 3, s), P(ROW.mouth, 4, s), P(ROW.mouth, 5, s, 0.006), P(ROW.chin, 3, s), P(ROW.chin, 4, s), P(ROW.chin, 5, s, 0.006), P(ROW.jaw, 3, s, out, -0.008), P(ROW.jaw, 4, s, out, -0.008), P(ROW.jaw, 5, s, 0.005, -0.004), P(ROW.mouth, 4, s, -0.01), P(ROW.jaw, 4, s, -0.01)], tone, 0.08, B.head);
    }
  }
  // the chin: one mass, cut to the kind
  const dropY = kind === 'long' ? 0.17 : kind === 'full' ? 0.05 : kind === 'boxed' ? 0.022 : 0.03;
  const cw = kind === 'goatee' ? 1 : 3;
  const pts: V3[] = [];
  for (const s of [1, -1]) {
    for (let c = 0; c <= cw; c++) {
      pts.push(P(ROW.chin, c, s, out + 0.002));
      pts.push(P(ROW.jaw, c, s, out, -0.004));
    }
    pts.push([s * mo.w * 1.05, mo.y - 0.007, mo.z - 0.004]);
    pts.push([s * 0.012, mo.y - 0.0105, mo.z + 0.005]);
    const j = mask.at(ROW.jaw, 0);
    if (kind === 'long') {
      pts.push([s * 0.05, j[1] - 0.05, j[2] - 0.012]);
      pts.push([s * 0.04, j[1] - 0.11, j[2] - 0.006]);
      pts.push([s * 0.012, j[1] - dropY, j[2] - 0.004]);
      pts.push([s * 0.03, j[1] - 0.08, j[2] - 0.05]);
    } else {
      pts.push([s * (kind === 'goatee' ? 0.012 : 0.03), j[1] - dropY, j[2] - (kind === 'full' ? 0.004 : 0.01)]);
      pts.push([s * (kind === 'goatee' ? 0.01 : 0.034), j[1] - dropY * 0.7, j[2] - 0.045]);
    }
  }
  pts.push([0, mask.at(ROW.chin, 0)[1], mask.at(ROW.chin, 0)[2] - 0.03]);
  chunk(m, pts, tone, 0.08, kind === 'long' ? (p) => (p[1] < 1.56 ? ([B.head, B.chest, 0.35] as [number, number, number]) : B.head) : B.head);
}

// ------------------------------------------------------------------ what is worn on the face

function bandanaMask(m: MeshBuilder, mask: Mask, kc: Col): void {
  // pulled up over the nose: it tents from the nose to the cheeks and hangs in a point under the chin
  const o = 0.006;
  const P = (r: number, c: number, s: number, dy = 0): V3 => {
    const p = mask.at(r, c, s);
    const n = norm3([p[0], 0, p[2]]);
    return [p[0] + n[0] * o, p[1] + dy, p[2] + n[2] * o];
  };
  const pts: V3[] = [];
  const tipZ = mask.at(ROW.nose, 0)[2] + 0.034 + mask.face.noseOut + 0.012 + Math.max(0, mask.face.noseHook);
  const ny = mask.at(ROW.nose, 0)[1];
  pts.push([0, ny + 0.036, tipZ - 0.012], [0, ny + 0.012, tipZ], [0, ny - 0.006, tipZ - 0.004]);
  for (const s of [1, -1]) {
    pts.push(P(ROW.orbit, 2, s, -0.002), P(ROW.orbit, 3, s, -0.002), P(ROW.orbit, 4, s, 0.002), P(ROW.nose, 5, s, 0.012));
    pts.push(P(ROW.nose, 4, s), P(ROW.mouth, 4, s), P(ROW.mouth, 5, s), P(ROW.chin, 3, s), P(ROW.chin, 4, s), P(ROW.chin, 5, s));
    pts.push(P(ROW.jaw, 2, s, -0.006), P(ROW.jaw, 4, s, -0.004));
    pts.push([s * 0.02, 1.598, mask.at(ROW.jaw, 0)[2] + 0.004]);
  }
  pts.push([0, 1.545, mask.at(ROW.jaw, 0)[2] - 0.012], [0, 1.6, 0.02]);
  chunk(m, pts, (p, n) => facing(mul(kc, p[1] < 1.6 ? 0.82 : 1), n, 0.1, 0.28), 0, (p) => (p[1] < 1.57 ? ([B.head, B.chest, 0.3] as [number, number, number]) : B.head));
  // the fold along its top edge, and the tie round the back
  const band: CV[][] = [[], []];
  for (let k = 0; k < 14; k++) {
    const [c, s] = ringCol(k);
    const lo = mask.at(ROW.nose, c, s);
    const hi = mask.at(ROW.orbit, c, s);
    const front = c <= 4;
    const n = norm3([lo[0], 0, lo[2]]);
    const oo = front ? 0.0075 : 0.005;
    band[0]!.push({ p: [lo[0] + n[0] * oo, (front ? hi[1] - 0.006 : lo[1] - 0.004) + (c === 0 ? 0.012 : c === 1 ? 0.008 : 0), lo[2] + n[2] * oo + (c <= 1 ? 0.012 : 0)], col: mul(kc, 0.78), skin: B.head });
    band[1]!.push({ p: [hi[0] + n[0] * oo, (front ? hi[1] + 0.002 : lo[1] + 0.012) + (c === 0 ? 0.012 : c === 1 ? 0.008 : 0), hi[2] + n[2] * oo + (c <= 1 ? 0.012 : 0)], col: mul(kc, 1.08), skin: B.head });
  }
  m.grid(band, true, true);
}

function spectacles(m: MeshBuilder, mask: Mask): void {
  const WIRE = 0xb89a52;
  for (const s of [1, -1]) {
    const c = mix3(mix3(mask.at(ROW.eyeB, 2, s), mask.at(ROW.eyeT, 2, s), 0.5), mask.at(ROW.brow, 2, s), 0.1);
    const z = mask.at(ROW.brow, 1)[2] + 0.004;
    const r = 0.017;
    const pane: V3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      pane.push([c[0] - s * 0.002 + Math.cos(a) * r, c[1] - 0.002 + Math.sin(a) * r * 0.92, z - Math.abs(Math.cos(a) * r + (s > 0 ? 1 : -1) * r * 0.2) * 0.25]);
    }
    // the rim: a thin wall of wire round the pane
    for (let i = 0; i < 8; i++) {
      const a = pane[i]!;
      const b = pane[(i + 1) % 8]!;
      const mid: V3 = [c[0] - s * 0.002, c[1] - 0.002, z];
      const ao = add(a, scl(norm3(sub(a, mid)), 0.0026));
      const bo = add(b, scl(norm3(sub(b, mid)), 0.0026));
      patch(m, [add(a, [0, 0, 0.001]), add(b, [0, 0, 0.001]), add(bo, [0, 0, 0.001]), add(ao, [0, 0, 0.001])], [0, 0, 1], WIRE, 0.9, B.head);
    }
    // the glass: mostly clear, one bright cut of reflection
    patch(m, [pane[0]!, pane[1]!, pane[2]!, add(mix3(pane[1]!, pane[5]!, 0.3), [0, 0, 0.0004])], [0, 0, 1], [1.5, 1.45, 1.3], 1, B.head);
    // the arm back to the ear
    const ear = mask.at(ROW.eyeT, 5, s);
    const hinge: V3 = [c[0] + s * (r - 0.001), c[1], z - 0.008];
    patch(m, [add(hinge, [0, 0.0014, 0]), add(hinge, [0, -0.0014, 0]), [ear[0] + s * 0.004, ear[1] - 0.004, ear[2] + 0.01], [ear[0] + s * 0.004, ear[1] - 0.001, ear[2] + 0.01]], [s, 0, 0], WIRE, 0.9, B.head);
    patch(m, [add(hinge, [0, 0.0014, 0]), add(hinge, [0, -0.0014, 0]), [ear[0] + s * 0.004, ear[1] - 0.004, ear[2] + 0.01], [ear[0] + s * 0.004, ear[1] - 0.001, ear[2] + 0.01]], [-s, 0, 0], WIRE, 0.9, B.head);
  }
  const z = mask.at(ROW.brow, 0)[2] + 0.004;
  const y = mask.at(ROW.eyeT, 0)[1] - 0.004;
  patch(m, [[-0.0125, y - 0.0012, z], [0.0125, y - 0.0012, z], [0.0125, y + 0.0012, z], [0, y + 0.004, z + 0.002], [-0.0125, y + 0.0012, z]], [0, 0, 1], WIRE, 0.9, B.head);
}

function eyePatch(m: MeshBuilder, mask: Mask): void {
  const s = 1;
  const c = mix3(mask.at(ROW.eyeB, 2, s), mask.at(ROW.eyeT, 2, s), 0.5);
  const z = mask.at(ROW.brow, 2, s)[2];
  const BLACK = 0x0f0c0b;
  chisel(m, [[c[0] - 0.022, c[1] + 0.016, z], [c[0] + 0.022, c[1] + 0.017, z - 0.014], [c[0] - 0.018, c[1] - 0.02, z - 0.004], [c[0] + 0.016, c[1] - 0.02, z - 0.014], [c[0], c[1] - 0.026, z - 0.006], [c[0], c[1], z + 0.006], [c[0] - 0.014, c[1], z - 0.02], [c[0] + 0.014, c[1], z - 0.028]], BLACK, 0.3, B.head);
  // the cord: up across the brow and round the back of the head
  const band: CV[][] = [[], []];
  for (let k = 0; k < 14; k++) {
    const [cc, ss] = ringCol(k);
    const p = mask.at(ROW.fore, cc, ss);
    const n = norm3([p[0], 0, p[2]]);
    const tiltY = -p[0] * 0.2;
    band[0]!.push({ p: [p[0] + n[0] * 0.0022, p[1] + tiltY - 0.016 - (cc >= 5 ? 0.02 : 0), p[2] + n[2] * 0.0022], col: BLACK, skin: B.head });
    band[1]!.push({ p: [p[0] + n[0] * 0.0022, p[1] + tiltY - 0.011 - (cc >= 5 ? 0.02 : 0), p[2] + n[2] * 0.0022], col: BLACK, skin: B.head });
  }
  m.grid(band, true, true);
}

// ------------------------------------------------------------------ the whole head

export interface HeadOpts {
  /** A hat is worn: keep the hair under its crown. */
  hatted: boolean;
}

/** Skull, face, hair and whatever is worn on the face. Returns the mask so hats and hoods can fit it. */
export function buildHead(m: MeshBuilder, look: HumanLook, f: Face, o: HeadOpts): Mask {
  const skin = flesh(look.skin);
  const hair = look.hair ?? 0x3a2a1c;
  const covered = !!look.mask && look.bandana !== undefined;
  const mask = makeMask(f, skin, look.stubble || (look.beard && !look.female) ? hair : undefined);
  m.skin = B.head;
  // what the hair, a hat or a pulled-up neckerchief covers is not drawn
  const hc = hairCover(look, f, o.hatted);
  const hidden = (r: number, ca: number, cb: number): boolean => {
    if (o.hatted && r >= ROW.hair) return true;
    if (covered && r < ROW.nose && ca <= 4 && cb <= 4) return true;
    if (hc && hc.cover(r, ca) > 0 && hc.cover(r, cb) > 0 && hc.cover(r + 1, ca) > 0 && hc.cover(r + 1, cb) > 0) return true;
    return false;
  };
  emitMask(m, mask, hidden, !o.hatted && !(hc && hc.cover(ROW.top, 0) > 0));
  eyes(m, mask, look, skin);
  if (look.patch) eyePatch(m, mask);
  brows(m, mask, hair, !!look.lean);
  nose(m, mask, skin);
  ears(m, mask, skin);
  if (!look.lean) lines(m, mask, skin);
  // under a pulled-up neckerchief there is no mouth to cut
  const mo = covered ? { y: 0, z: 0, w: 0 } : mouth(m, mask, skin);
  hairDo(m, mask, look, hair, o.hatted);
  if (covered) bandanaMask(m, mask, look.bandana!);
  else {
    if (look.beard) beard(m, mask, hair, mo, (look.hairStyle === 'bald' || f.age > 0.8) && f.cut[1] > 0.45);
    if (look.moustache) moustache(m, mask, hair, mo);
    if (look.smoke) {
      // a cheroot in the corner of the mouth, lit
      const cx = -mo.w * 0.7;
      chisel(m, both([[0.005, 0.005, 0], [0.005, -0.005, 0], [0.004, 0.004, 0.06], [0.004, -0.004, 0.06]]).map((p) => add(p, [cx, mo.y - 0.001, mo.z - 0.004]) as V3), 0x3a2a1c, 0, B.head);
      chisel(m, both([[0.0045, 0.0045, 0.058], [0.0045, -0.0045, 0.058], [0.003, 0.003, 0.068], [0.003, -0.003, 0.068]]).map((p) => add(p, [cx, mo.y - 0.001, mo.z - 0.004]) as V3), [5, 1.8, 0.4], 0, B.head);
    }
  }
  if (look.specs) spectacles(m, mask);
  return mask;
}
