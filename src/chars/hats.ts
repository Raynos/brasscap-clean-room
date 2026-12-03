// Hats: a creased crown, a band that stands off it, a brim with thickness and
// a shaped edge. Each style keeps its name from the wardrobe. A hat is built
// round the bare skull's numbers (see head.ts); the caller scales it with the
// head. Everything rides the head bone.
import { MeshBuilder, type Col } from './build';
import type { HumanLook } from './humanoid';
import { B } from './skeleton';
import { bevelBox, chisel, chunk, facing, mul, patch, tube, type CV, type V3 } from './sculpt';

const TAU = Math.PI * 2;
const BRASS = 0xc9973a;
/** Where a hat sits: the height of its sweatband on the brow, and the skull it must clear there. */
const SEAT = 1.798;
const HX = 0.098;
const HZ = 0.109;
/** Sides of a hat: fewer on a lean build. */
let N = 14;

interface Loop {
  y: number;
  rx: number;
  rz: number;
  col: Col;
  /** Narrowing toward the front, 0..1. */
  pinch?: number;
  /** Front higher (+) or lower (-) than the back, metres. */
  tilt?: number;
  /** Pushed back (-) or forward (+), metres. */
  z?: number;
  /** A dimple each side of the front, metres. */
  dent?: number;
  gloss?: number;
}

function loopPts(l: Loop): CV[] {
  const n = N;
  const out: CV[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const frontQ = s > 0.3 && Math.abs(c) > 0.35 && Math.abs(c) < 0.85 ? 1 : 0;
    const k = 1 - (l.pinch ?? 0) * Math.max(0, s) - (l.dent ?? 0) * frontQ * 8;
    out.push({ p: [c * l.rx * k, l.y + (l.tilt ?? 0) * s, s * l.rz * (1 - (l.dent ?? 0) * frontQ * 3) + (l.z ?? 0)], col: l.col, gloss: l.gloss ?? 0.04, skin: B.head });
  }
  return out;
}

/** A crown through loops bottom to top, closed over a middle point. */
function crown(m: MeshBuilder, loops: Loop[], top: { y: number; z?: number; col: Col }): void {
  const rr = loops.map((l) => loopPts(l));
  const last = rr[rr.length - 1]!;
  // the last loop is drawn to the middle by a tiny ring so the tube can cap it
  rr.push(last.map((v) => ({ ...v, p: [v.p[0] * 0.05, top.y, (top.z ?? 0) + v.p[2] * 0.05] as V3, col: top.col })));
  tube(m, rr, false, true);
}

interface Brim {
  y: number;
  /** Outer half width and half depth. */
  rx: number;
  rz: number;
  /** The sides rolled up by this much. */
  curl?: number;
  /** The whole edge turned up by this much (a sombrero, a bowler). */
  lip?: number;
  /** The front dropped by this much (and the back by half of it). */
  dip?: number;
  thick?: number;
  col: Col;
  edge?: Col;
}

function brim(m: MeshBuilder, b: Brim): void {
  const t = b.thick ?? 0.007;
  const under = mul(b.col, 0.55);
  const edge = b.edge ?? mul(b.col, 0.8);
  const curl = b.curl ?? 0;
  const lip = b.lip ?? 0;
  const dip = b.dip ?? 0;
  const loops: CV[][] = [[], [], [], [], [], [], []];
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const side = Math.abs(c);
    const fall = dip * (s > 0 ? s * s : 0.5 * s * s);
    const pull = 1 - 0.07 * side * (curl > 0.04 ? 1 : 0);
    const yMid = b.y - 0.004 - fall * 0.45 + curl * 0.16 * side;
    const yOut = b.y + curl * side * side * side - fall + lip;
    const mid: V3 = [c * (HX + (b.rx - HX) * 0.6), yMid, s * (HZ + (b.rz - HZ) * 0.6)];
    const out: V3 = [c * b.rx * pull, yOut, s * b.rz];
    const put = (k: number, p: V3, col: Col) => loops[k]!.push({ p, col, gloss: 0.03, skin: B.head });
    put(0, [c * HX * 0.96, b.y + 0.004, s * HZ * 0.96], mul(b.col, 0.85));
    put(1, mid, b.col);
    put(2, out, mul(b.col, 1.06));
    put(3, [out[0] * 1.012, out[1] - t * 0.5, out[2] * 1.012], edge);
    put(4, [out[0] * 0.985, out[1] - t, out[2] * 0.985], under);
    put(5, [mid[0], mid[1] - t, mid[2]], under);
    put(6, [c * HX * 0.96, b.y - t, s * HZ * 0.96], mul(under, 0.8));
  }
  tube(m, N < 14 ? [loops[0]!, loops[1]!, loops[2]!, loops[4]!, loops[6]!] : loops, false, false);
}

/** A band round the crown, a hair proud of it, with a keeper on the left. */
function band(m: MeshBuilder, y0: number, y1: number, rx: number, rz: number, col: Col, keeper: Col | null, z = 0, tilt = 0): void {
  const g = 0.0035;
  tube(
    m,
    [
      loopPts({ y: y0, rx: rx + g * 0.3, rz: rz + g * 0.3, col: mul(col, 0.8), z, tilt }),
      loopPts({ y: y0 + 0.004, rx: rx + g, rz: rz + g, col, z, tilt }),
      loopPts({ y: y1 - 0.004, rx: rx + g - 0.001, rz: rz + g - 0.001, col: mul(col, 1.1), z, tilt }),
      loopPts({ y: y1, rx: rx + g * 0.2, rz: rz + g * 0.2, col: mul(col, 0.9), z, tilt }),
    ],
    false,
    false,
  );
  if (keeper !== null) bevelBox(m, [rx + g + 0.002, (y0 + y1) / 2, 0.02 + z], 0.008, (y1 - y0) * 1.15, 0.03, 0.004, keeper, 0.9, B.head);
}

/** A short stiff peak over the eyes. */
function visor(m: MeshBuilder, y: number, w: number, reach: number, col: Col, gloss: number, drop = 0.018): void {
  const pts: V3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const a = (0.12 + t * 0.76) * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pts.push([c * HX * 0.98, y + 0.004, s * HZ * 0.9]);
    pts.push([c * HX * 0.98, y - 0.004, s * HZ * 0.9]);
    pts.push([c * w, y - drop * s + 0.003, HZ * 0.55 + s * reach]);
    pts.push([c * w, y - drop * s - 0.004, HZ * 0.55 + s * reach * 0.98]);
  }
  chunk(m, pts, (_p, n) => facing(n[1] < -0.3 ? mul(col, 0.6) : col, n, 0.12, 0.1), gloss, B.head);
}

export function buildHat(m: MeshBuilder, look: HumanLook): void {
  N = look.lean ? 10 : 14;
  const style = look.hat ?? 'none';
  if (style === 'none' || style === 'hood') return;
  const col = look.hatCol ?? 0x4a3524;
  const bandCol = look.hatBand ?? mul(col, 0.5);
  m.skin = B.head;
  const y = SEAT;
  const rx = HX;
  const rz = HZ;
  if (style === 'stetson') {
    // a cattleman's crown: creased down the middle, pinched at the front, the brim rolled at the sides
    brim(m, { y, rx: 0.262, rz: 0.298, curl: 0.056, dip: 0.032, col, edge: mul(col, 0.7) });
    crown(
      m,
      [
        { y: y - 0.002, rx, rz, col: mul(col, 0.82) },
        { y: y + 0.04, rx: rx - 0.001, rz, col: mul(col, 0.92) },
        { y: y + 0.085, rx: rx - 0.004, rz: rz + 0.001, col, pinch: 0.14, tilt: 0.004 },
        { y: y + 0.118, rx: rx - 0.012, rz: rz - 0.003, col: mul(col, 1.08), pinch: 0.34, tilt: 0.01, dent: 0.014 },
        { y: y + 0.13, rx: rx - 0.034, rz: rz - 0.016, col: mul(col, 1.12), pinch: 0.38, tilt: 0.012 },
        { y: y + 0.102, rx: 0.028, rz: rz - 0.042, col: mul(col, 0.68), pinch: 0.2 },
      ],
      { y: y + 0.094, col: mul(col, 0.6) },
    );
    band(m, y + 0.003, y + 0.036, rx, rz, bandCol, 0xd8dde2);
  } else if (style === 'gambler') {
    // a flat telescope crown and a flat brim with a pencil curl
    brim(m, { y, rx: 0.232, rz: 0.244, curl: 0.008, lip: 0.006, col });
    crown(
      m,
      [
        { y: y - 0.002, rx, rz, col: mul(col, 0.85) },
        { y: y + 0.05, rx: rx + 0.001, rz: rz + 0.001, col },
        { y: y + 0.096, rx: rx + 0.004, rz: rz + 0.004, col: mul(col, 1.05) },
        { y: y + 0.104, rx: rx - 0.006, rz: rz - 0.006, col: mul(col, 1.1) },
        { y: y + 0.09, rx: rx - 0.02, rz: rz - 0.02, col: mul(col, 0.78) },
      ],
      { y: y + 0.088, col: mul(col, 0.74) },
    );
    band(m, y + 0.003, y + 0.034, rx, rz, bandCol, null);
  } else if (style === 'bowler') {
    brim(m, { y, rx: 0.152, rz: 0.166, curl: 0.022, lip: 0.008, col, thick: 0.008 });
    crown(
      m,
      [
        { y: y - 0.002, rx, rz, col: mul(col, 0.85) },
        { y: y + 0.05, rx, rz, col },
        { y: y + 0.095, rx: rx - 0.006, rz: rz - 0.006, col: mul(col, 1.08) },
        { y: y + 0.126, rx: rx - 0.03, rz: rz - 0.03, col: mul(col, 1.16) },
        { y: y + 0.14, rx: rx - 0.062, rz: rz - 0.064, col: mul(col, 1.22) },
      ],
      { y: y + 0.144, col: mul(col, 1.22) },
    );
    band(m, y + 0.003, y + 0.03, rx, rz, bandCol, null);
  } else if (style === 'cavalry') {
    // a forage cap: the flat top tipped forward over a short peak, a brass badge
    crown(
      m,
      [
        { y: y - 0.004, rx: rx + 0.001, rz: rz + 0.001, col: bandCol },
        { y: y + 0.03, rx, rz, col: mul(col, 0.95) },
        { y: y + 0.09, rx: rx - 0.012, rz: rz - 0.014, col, tilt: -0.02, z: 0.012 },
        { y: y + 0.094, rx: rx - 0.02, rz: rz - 0.022, col: mul(col, 1.1), tilt: -0.02, z: 0.012 },
        { y: y + 0.084, rx: rx - 0.034, rz: rz - 0.036, col: mul(col, 0.8), tilt: -0.02, z: 0.012 },
      ],
      { y: y + 0.082, z: 0.012, col: mul(col, 0.78) },
    );
    visor(m, y + 0.004, 0.082, 0.078, mul(col, 0.45), 0.5);
    bevelBox(m, [0, y + 0.05, rz + 0.004], 0.036, 0.03, 0.008, 0.004, BRASS, 0.9, B.head);
  } else if (style === 'sombrero') {
    brim(m, { y, rx: 0.37, rz: 0.37, lip: 0.05, curl: 0.02, col, thick: 0.01, edge: bandCol });
    crown(
      m,
      [
        { y: y - 0.002, rx, rz, col: mul(col, 0.85) },
        { y: y + 0.04, rx: rx - 0.002, rz: rz - 0.002, col },
        { y: y + 0.12, rx: rx - 0.03, rz: rz - 0.034, col: mul(col, 1.05) },
        { y: y + 0.175, rx: rx - 0.056, rz: rz - 0.062, col: mul(col, 1.1) },
        { y: y + 0.2, rx: 0.024, rz: 0.026, col: mul(col, 0.9) },
      ],
      { y: y + 0.206, col: mul(col, 0.9) },
    );
    band(m, y + 0.003, y + 0.04, rx, rz, bandCol, null);
  } else if (style === 'miner') {
    // a felt cap gone soft, a stub of a peak, the lamp on its bracket
    crown(
      m,
      [
        { y: y - 0.006, rx: rx + 0.003, rz: rz + 0.003, col: mul(col, 0.7) },
        { y: y + 0.03, rx: rx + 0.002, rz: rz + 0.002, col: mul(col, 0.9) },
        { y: y + 0.07, rx: rx - 0.006, rz: rz - 0.004, col, tilt: -0.006 },
        { y: y + 0.098, rx: rx - 0.034, rz: rz - 0.03, col: mul(col, 1.1), tilt: -0.008 },
      ],
      { y: y + 0.104, col: mul(col, 1.1) },
    );
    visor(m, y, 0.074, 0.058, mul(col, 0.6), 0.1, 0.012);
    // the carbide lamp: a brass pot, a reflector, the flame (colour over 1 glows)
    bevelBox(m, [0, y + 0.05, rz + 0.012], 0.034, 0.046, 0.03, 0.006, BRASS, 0.9, B.head);
    const dish: V3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      dish.push([Math.cos(a) * 0.026, y + 0.052 + Math.sin(a) * 0.026, rz + 0.034]);
      dish.push([Math.cos(a) * 0.012, y + 0.052 + Math.sin(a) * 0.012, rz + 0.022]);
    }
    chunk(m, dish, (_p, n) => (n[2] > 0.5 ? mul(BRASS, 1.3) : mul(BRASS, 0.8)), 1, B.head);
    patch(m, [[-0.009, y + 0.044, rz + 0.0352], [0.009, y + 0.044, rz + 0.0352], [0.009, y + 0.062, rz + 0.0352], [-0.009, y + 0.062, rz + 0.0352]], [0, 0, 1], [3.4, 2.4, 1.0], 0, B.head);
  } else if (style === 'top') {
    // an undertaker's stovepipe
    brim(m, { y, rx: 0.166, rz: 0.18, curl: 0.026, col, thick: 0.008 });
    crown(
      m,
      [
        { y: y - 0.002, rx, rz, col: mul(col, 0.85) },
        { y: y + 0.06, rx: rx - 0.003, rz: rz - 0.003, col },
        { y: y + 0.2, rx: rx + 0.006, rz: rz + 0.006, col: mul(col, 1.1) },
        { y: y + 0.224, rx: rx + 0.008, rz: rz + 0.008, col: mul(col, 1.2) },
        { y: y + 0.226, rx: rx - 0.006, rz: rz - 0.006, col: mul(col, 0.95) },
      ],
      { y: y + 0.224, col: mul(col, 0.9) },
    );
    band(m, y + 0.003, y + 0.042, rx, rz, bandCol, null);
  } else if (style === 'parson') {
    // a preacher's hat: a wide dead-flat brim and a low round crown
    brim(m, { y, rx: 0.29, rz: 0.29, col, thick: 0.008 });
    crown(
      m,
      [
        { y: y - 0.002, rx, rz, col: mul(col, 0.85) },
        { y: y + 0.045, rx, rz, col },
        { y: y + 0.085, rx: rx - 0.008, rz: rz - 0.008, col: mul(col, 1.1) },
        { y: y + 0.108, rx: rx - 0.04, rz: rz - 0.042, col: mul(col, 1.2) },
      ],
      { y: y + 0.114, col: mul(col, 1.2) },
    );
    band(m, y + 0.003, y + 0.032, rx, rz, bandCol, null);
  } else if (style === 'engineer') {
    // a railroad cap: a pleated crown fuller than its band, a short peak
    crown(
      m,
      [
        { y: y - 0.006, rx: rx + 0.002, rz: rz + 0.002, col: mul(bandCol, 0.9) },
        { y: y + 0.028, rx: rx + 0.002, rz: rz + 0.002, col: bandCol },
        { y: y + 0.032, rx: rx + 0.006, rz: rz + 0.006, col: mul(col, 0.92) },
        { y: y + 0.092, rx: rx + 0.02, rz: rz + 0.02, col: mul(col, 1.1), tilt: -0.004 },
        { y: y + 0.112, rx: rx - 0.012, rz: rz - 0.012, col, tilt: -0.004 },
      ],
      { y: y + 0.114, col: mul(col, 0.92) },
    );
    // pleats: a dark stripe down every other panel
    for (let i = 0; i < N; i += 2) {
      const a = ((i + 0.5) / N) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      patch(m, [[c * (rx + 0.0075), y + 0.034, s * (rz + 0.0075)], [c * (rx + 0.0215), y + 0.092, s * (rz + 0.0215)], [Math.cos(a + 0.12) * (rx + 0.0215), y + 0.092, Math.sin(a + 0.12) * (rz + 0.0215)]], [c, 0.2, s], mul(col, 0.62), 0, B.head);
    }
    visor(m, y + 0.002, 0.082, 0.082, mul(col, 0.4), 0.4);
  }
  if (look.plume !== undefined) {
    // a quill stuck in the band, raked back
    const q = look.plume;
    chisel(m, [[rx + 0.002, y + 0.02, -0.012], [rx + 0.006, y + 0.03, -0.03], [rx + 0.03, y + 0.15, -0.07], [rx + 0.07, y + 0.2, -0.16], [rx + 0.1, y + 0.27, -0.15], [rx + 0.045, y + 0.21, -0.09], [rx + 0.05, y + 0.2, -0.12]], q, 0.1, B.head, 0.2, 0.3);
  }
}

/** A cowl: the face is a dark hollow with a mask in it and two glints for eyes. */
export function buildHood(m: MeshBuilder, look: HumanLook): void {
  const col = look.hatCol ?? look.coatCol ?? 0x24201f;
  m.skin = B.head;
  const VOID = 0x070505;
  const n = 14;
  // loops from the shoulders to the point; at the face the cloth turns in to a hollow
  const lay: [number, number, number, number, number][] = [
    // y, rx, rz, z, how much of a hollow (0..1)
    [1.5, 0.165, 0.135, -0.005, 0],
    [1.585, 0.122, 0.124, 0.004, 0],
    [1.64, 0.118, 0.13, 0.008, 1],
    [1.72, 0.124, 0.138, 0.01, 1],
    [1.8, 0.122, 0.138, 0.012, 1],
    [1.845, 0.112, 0.134, 0.01, 0],
    [1.89, 0.082, 0.112, -0.012, 0],
    [1.93, 0.04, 0.062, -0.06, 0],
  ];
  const rr: CV[][] = lay.map(([y, rx, rz, z, hollow], k) => {
    const row: CV[] = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const face = hollow > 0 && s > 0.75;
      const jig = 1 + (((i * 7 + k * 3) % 5) - 2) * 0.012;
      row.push({
        p: face ? [c * rx * 0.86, y, s * rz - 0.05 + z] : [c * rx * jig, y + (k === 0 ? -0.02 * Math.abs(c) : 0), s * rz * jig + z],
        col: face ? VOID : mul(col, 0.82 + 0.06 * k + (s > 0.6 && hollow ? 0.1 : 0)),
        skin: k === 0 ? ([B.chest, B.head, 0.25] as [number, number, number]) : k === 1 ? ([B.chest, B.head, 0.7] as [number, number, number]) : B.head,
      });
    }
    return row;
  });
  rr.push(rr[rr.length - 1]!.map((v) => ({ ...v, p: [v.p[0] * 0.1, 1.95, -0.085 + v.p[2] * 0.05] as V3 })));
  tube(m, rr, false, true);
  // what shows in the hollow: a strip of mask or chin, and the eyes
  const mk = look.bandana ?? mul(look.skin, 0.5);
  chisel(m, [[-0.06, 1.7, 0.094], [0.06, 1.7, 0.094], [-0.05, 1.63, 0.09], [0.05, 1.63, 0.09], [0, 1.69, 0.112], [0, 1.64, 0.104], [-0.06, 1.66, 0.07], [0.06, 1.66, 0.07]], mk, 0, B.head, 0.1, 0.3);
  for (const s of [1, -1]) patch(m, [[s * 0.022, 1.742, 0.097], [s * 0.046, 1.746, 0.094], [s * 0.04, 1.736, 0.095]], [0, 0, 1], [1.7, 1.45, 1.0], 0, B.head);
}
