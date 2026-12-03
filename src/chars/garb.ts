// Clothes, as layers with thickness over the figure: a shirt with a collar
// and a placket, a waistcoat with lapels, a duster with a storm collar and a
// cape, frock coats, ponchos, aprons, dresses; a neckerchief with a knot; a
// belt with a buckle; a gun belt with holsters, straps and the irons in them.
// Every garment wraps the body's own cross-sections (figure.ts), so it fits
// whatever the build, and every open edge is turned in so cloth has a wall.
import { MeshBuilder, type Col, type Skin } from './build';
import type { Body } from './figure';
import type { HumanLook } from './humanoid';
import { B, REST } from './skeleton';
import { add, bevelBox, chisel, chunk, facing, links, mul, norm3, patch, sheet, slab, stud, sub, tube, type CV, type V3 } from './sculpt';

const TAU = Math.PI * 2;
const BRASS = 0x8f6a2a;
const LEATHER = 0x5a3a24;
const BLUED = 0x23262c;
const GRIP = 0x6a3d22;
/** Where the skirts of a coat leave the body and hang from the hips. */
const HIP_Y = 0.93;

/** Which coat bone owns a point at angle `a` round the waist. */
export function sectorBone(a: number): number {
  const s = Math.sin(a);
  const c = Math.cos(a);
  if (s < -0.35) return B.coatB;
  return c > 0 ? B.coatL : B.coatR;
}

/** A point of a garment at height y and angle a: on the body above the hips, hanging and flaring below. */
function onBody(body: Body, y: number, a: number, grow: number, flare = 0): V3 {
  if (y >= HIP_Y) return body.at(y, a, grow);
  const p = body.at(HIP_Y, a, grow + flare);
  return [p[0], y, p[2]];
}

interface WrapRow {
  y: number;
  /** x of the open front edge, metres from the middle. */
  edge: number;
  grow: number;
  /** Extra radius below the hips. */
  flare?: number;
  /** The front hangs lower than the back by this much. */
  drop?: number;
  col?: Col;
}

/**
 * A garment that wraps the trunk and is open down the front: a waistcoat, a
 * frock coat, the body of a duster. Rows top to bottom; the columns start at
 * the right front edge and go round the back to the left front edge.
 */
function wrap(
  m: MeshBuilder,
  body: Body,
  rows: WrapRow[],
  o: { col: Col; n?: number; thick?: number; lining?: Col; edgeCol?: Col; hemCol?: Col; gloss?: number; skin?: (y: number, a: number, k: number) => Skin; rimTop?: boolean },
): CV[][] {
  const n = body.lean ? 11 : (o.n ?? 13);
  const hem = rows[rows.length - 1]!.y;
  const out: CV[][] = rows.map((r, k) => {
    const row: CV[] = [];
    const ya = Math.max(r.y, HIP_Y);
    const d = Math.PI / 2 - body.angleAt(ya, Math.min(r.edge, body.section(ya).rx * 0.98));
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + d + (i / (n - 1)) * (TAU - 2 * d);
      const p = onBody(body, r.y, a, r.grow, r.flare ?? 0);
      if (r.drop) p[1] -= r.drop * Math.pow(Math.max(0, Math.sin(a)), 2);
      const edge = i === 0 || i === n - 1;
      const sk: Skin = o.skin ? o.skin(r.y, a, k) : r.y >= 1.0 ? body.skinAt(r.y) : [B.hips, sectorBone(a), Math.min(1, (1.0 - r.y) / Math.max(0.05, 1.0 - hem) + 0.2)];
      row.push({ p, col: edge && o.edgeCol !== undefined ? o.edgeCol : k === rows.length - 1 && o.hemCol !== undefined ? o.hemCol : (r.col ?? o.col), gloss: o.gloss ?? 0, skin: sk });
    }
    return row;
  });
  // the inside is only drawn where a skirt hangs open below the belt
  sheet(m, out, { thick: o.thick ?? 0.01, rim: { left: true, right: true, bottom: true, top: !!o.rimTop }, lining: hem < 0.9 && !body.lean ? o.lining : undefined, rimCol: o.edgeCol });
  return out;
}

/** The inside of a closed garment, seen up a skirt or under a hem: a coarse skin through a few of its rows, facing in. */
function inside(m: MeshBuilder, rows: CV[][], col: Col): void {
  m.grid(rows.map((r) => r.map((v) => ({ p: [v.p[0] * 0.97, v.p[1], v.p[2] * 0.97] as V3, col, skin: v.skin }))), true, false);
}

// ------------------------------------------------------------------ shirt

/** What shows of a shirt: a stand collar with two points, a placket down the front, buttons. */
export function shirtFront(m: MeshBuilder, body: Body, look: HumanLook, collar: boolean, toY: number): void {
  const col = look.shirt;
  if (look.shirt === look.skin) return;
  // the placket: a strip a little proud of the cloth
  const rows: CV[][] = [];
  for (const y of [1.5, 1.42, 1.34, 1.24, 1.14, Math.max(toY, 1.03)]) {
    if (y < toY - 0.001) break;
    const z = body.at(y, Math.PI / 2, 0.003)[2];
    const w = 0.013;
    rows.push([
      { p: [-w, y, z], col: mul(col, 1.1), skin: body.skinAt(y) },
      { p: [w, y, z], col: mul(col, 1.1), skin: body.skinAt(y) },
    ]);
  }
  if (rows.length > 1) sheet(m, rows, { thick: 0.004, rim: { left: true, right: true } });
  for (let y = 1.46; y > toY + 0.02; y -= 0.085) {
    const p = body.at(y, Math.PI / 2, 0.0035);
    stud(m, [0, y, p[2]], [0, 0, 1], 0.006, 0.004, mul(col, 0.5), 0.5, body.skinAt(y), 4);
  }
  if (!collar) return;
  // the collar: a band round the neck and two points folded down on the chest
  const nr = body.fem ? 0.05 : 0.058;
  const loop = (y: number, r: number, k: number): CV[] => {
    const out: CV[] = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      out.push({ p: [Math.cos(a) * r, y + (Math.sin(a) < 0 ? 0.008 : 0), -0.004 + Math.sin(a) * r * 1.1], col: mul(col, k), skin: B.chest });
    }
    return out;
  };
  tube(m, [loop(1.535, nr + 0.014, 0.9), loop(1.572, nr + 0.008, 1.08), loop(1.574, nr + 0.001, 0.8)], false, false);
  for (const s of [1, -1]) {
    const zc = body.at(1.5, Math.PI / 2, 0)[2];
    chisel(
      m,
      [
        [s * 0.012, 1.548, nr + 0.012],
        [s * 0.058, 1.556, 0.022],
        [s * 0.074, 1.512, zc - 0.012],
        [s * 0.05, 1.468, zc + 0.012],
        [s * 0.016, 1.52, zc + 0.01],
        [s * 0.04, 1.52, zc - 0.012],
        [s * 0.03, 1.55, 0.03],
      ],
      mul(col, 1.12),
      0,
      B.chest,
      0.08,
      0.2,
    );
  }
}

// ------------------------------------------------------------------ waistcoat

export function vest(m: MeshBuilder, body: Body, look: HumanLook, col: Col, trim: Col): void {
  const g = 0.013;
  wrap(
    m,
    body,
    [
      { y: 1.502, edge: 0.074, grow: g - 0.002 },
      { y: 1.44, edge: 0.06, grow: g },
      { y: 1.36, edge: 0.042, grow: g + 0.001, col: mul(col, 1.05) },
      { y: 1.27, edge: 0.022, grow: g },
      { y: 1.2, edge: 0.008, grow: g, col: mul(col, 0.95) },
      { y: 1.09, edge: 0.008, grow: g },
      { y: 1.04, edge: 0.026, grow: g + 0.002, drop: 0.05, col: mul(col, 0.92) },
    ],
    { col, thick: 0.011, lining: mul(col, 0.5), edgeCol: trim, n: 13 },
  );
  // lapels: a notched fold of the facing lying along the V
  const lap = mul(col, 1.22);
  for (const s of [1, -1]) {
    const st: V3[][] = [];
    const spec: [number, number, number][] = [
      [1.5, 0.078, 0.022],
      [1.43, 0.062, 0.05],
      [1.4, 0.055, 0.03],
      [1.32, 0.036, 0.04],
      [1.215, 0.012, 0.006],
    ];
    for (const [y, e, w] of spec) {
      const P = (x: number, grow: number): V3 => {
        const a = body.angleAt(y, Math.min(x, body.section(y).rx * 0.97));
        const p = body.at(y, s > 0 ? a : Math.PI - a, grow);
        return p;
      };
      st.push([P(e, g + 0.002), P(e, g + 0.009), P(e + w, g + 0.008), P(e + w, g + 0.002)]);
    }
    links(m, st, (_p, n) => facing(lap, n, 0.1, 0.2), 0, (p) => body.skinAt(p[1]));
  }
  // buttons, pocket welts, and the cinch across the small of the back
  for (const y of [1.185, 1.145, 1.105]) {
    const z = body.at(y, Math.PI / 2, g + 0.001)[2];
    stud(m, [0.002, y, z], [0, 0, 1], 0.0075, 0.005, BRASS, 0.85, body.skinAt(y), 5);
  }
  for (const s of [1, -1]) {
    const a = body.angleAt(1.125, 0.09 * body.sw);
    const p = body.at(1.125, s > 0 ? a : Math.PI - a, g + 0.003);
    slab(m, [p[0], p[1], p[2]], 0.062, 0.014, 0.008, mul(col, 1.3), 0, body.skinAt(1.125));
  }
  const bz = body.at(1.12, -Math.PI / 2, g + 0.004)[2];
  slab(m, [0, 1.12, bz], 0.13 * body.sw, 0.024, 0.006, mul(col, 0.7), 0, B.spine);
  slab(m, [0, 1.12, bz - 0.004], 0.03, 0.032, 0.008, mul(BRASS, 0.8), 0.8, B.spine);
}

// ------------------------------------------------------------------ neckerchief

/** A neckerchief: a roll round the neck, a folded triangle on the chest (unless it is up over the face), a knot, two ends. Returns true when the ends fly. */
export function bandana(m: MeshBuilder, body: Body, look: HumanLook): boolean {
  const kc = look.bandana!;
  const nr = body.fem ? 0.05 : 0.058;
  const masked = !!look.mask;
  const loop = (y: number, r: number, k: number, lift = 0): CV[] => {
    const out: CV[] = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      const j = 1 + (((i * 5) % 3) - 1) * 0.05;
      out.push({ p: [Math.cos(a) * r * j, y + (Math.sin(a) > 0 ? -lift : lift * 0.6), -0.004 + Math.sin(a) * r * 1.12 * j], col: mul(kc, k), skin: y > 1.56 ? ([B.chest, B.neck, 0.6] as Skin) : B.chest });
    }
    return out;
  };
  tube(m, [loop(1.525, nr + 0.024, 0.8, 0.012), loop(1.552, nr + 0.03, 1.02, 0.008), loop(1.585, nr + 0.022, 1.1, 0.002), loop(1.6, nr + 0.006, 0.82)], false, false);
  if (!masked) {
    // the triangle: two folds of it, the under one longer
    const zt = body.at(1.42, Math.PI / 2, 0)[2];
    const zm = body.at(1.5, Math.PI / 2, 0)[2];
    chisel(m, [[-0.084, 1.545, 0.045], [0.084, 1.545, 0.045], [-0.05, 1.555, nr + 0.03], [0.05, 1.555, nr + 0.03], [0.004, 1.385, zt + 0.006], [0.004, 1.4, zt + 0.02], [-0.04, 1.48, zm + 0.022], [0.045, 1.48, zm + 0.02], [0, 1.5, zm - 0.02]], mul(kc, 0.9), 0, B.chest, 0.1, 0.25);
    chisel(m, [[-0.07, 1.552, 0.052], [0.066, 1.552, 0.052], [-0.04, 1.565, nr + 0.036], [0.04, 1.565, nr + 0.036], [-0.012, 1.44, zt + 0.026], [-0.01, 1.455, zt + 0.034], [0.03, 1.5, zm + 0.03], [-0.04, 1.5, zm + 0.03], [0, 1.52, zm - 0.01]], mul(kc, 1.08), 0, B.chest, 0.1, 0.25);
  }
  // the knot rides at the nape, a little to the right
  const kx = -0.03;
  chisel(m, [[kx - 0.024, 1.575, -nr - 0.02], [kx + 0.024, 1.58, -nr - 0.02], [kx - 0.02, 1.61, -nr - 0.026], [kx + 0.02, 1.612, -nr - 0.026], [kx, 1.565, -nr - 0.05], [kx, 1.615, -nr - 0.05], [kx - 0.012, 1.59, -nr - 0.06], [kx + 0.014, 1.592, -nr - 0.058]], mul(kc, 0.82), 0, B.chest, 0.12, 0.25);
  const fly = !!look.scarfTails;
  const tail = (x2: number, y2: number, w: number, k: number) => {
    const pts: V3[] = [
      [kx, 1.59, -nr - 0.05],
      [(kx + x2) / 2, (1.59 + y2) / 2 + 0.01, -nr - 0.085],
      [x2, y2, -nr - 0.1],
    ];
    const rows: CV[][] = pts.map((p, i) => {
      const hw2 = (i === 0 ? 0.014 : i === 1 ? w * 0.9 : w) / 2;
      const sk: Skin = fly ? B.scarf : B.chest;
      return [
        { p: [p[0] - hw2, p[1], p[2]], col: mul(kc, i === 2 ? k * 0.85 : k), skin: sk },
        { p: [p[0] + hw2, p[1], p[2] + 0.004], col: mul(kc, i === 2 ? k * 0.85 : k), skin: sk },
      ];
    });
    sheet(m, rows, { lining: mul(kc, 0.6) });
  };
  if (fly) {
    tail(-0.1, 1.41, 0.064, 1);
    tail(-0.005, 1.37, 0.054, 0.92);
  } else {
    tail(-0.07, 1.5, 0.05, 1);
    tail(-0.012, 1.48, 0.044, 0.9);
  }
  return fly;
}

// ------------------------------------------------------------------ belts

/** A buckle: a brass frame with a dark middle and a prong. */
function buckle(m: MeshBuilder, c: V3, w: number, h: number, skin: Skin, col: Col = BRASS): void {
  bevelBox(m, c, w, h, 0.014, 0.005, (_p, n) => facing(col, n, 0.2, 0.25), 0.85, skin);
  slab(m, [c[0], c[1], c[2] + 0.004], w * 0.56, h * 0.52, 0.01, mul(col, 0.34), 0.5, skin);
  slab(m, [c[0] + w * 0.06, c[1], c[2] + 0.008], w * 0.6, h * 0.12, 0.006, mul(col, 1.2), 0.95, skin);
}

/** A band round the body between two heights, `grow` off it, with a bevel top and bottom. `tilt` lowers it toward the left (+) or right (-). */
function strap(m: MeshBuilder, body: Body, y0: number, y1: number, grow: number, col: Col, skin: Skin | ((a: number) => Skin), tilt = 0, sag = 0, gloss = 0.06): (a: number, t: number, off?: number) => V3 {
  const n = body.lean ? 10 : 12;
  const at = (a: number, t: number, off = 0): V3 => {
    const yy = y0 + (y1 - y0) * t - tilt * Math.cos(a) - sag * Math.max(0, Math.sin(a));
    const p = body.at(Math.max(HIP_Y - 0.02, y0 + (y1 - y0) * t), a, grow + off);
    return [p[0], yy, p[2]];
  };
  const loop = (t: number, off: number, k: number): CV[] => {
    const out: CV[] = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      out.push({ p: at(a, t, off), col: mul(col, k), gloss, skin: typeof skin === 'function' ? skin(a) : skin });
    }
    return out;
  };
  tube(m, [loop(0, -grow * 0.7, 0.7), loop(0.08, 0, 0.9), loop(0.92, 0, 1.12), loop(1, -grow * 0.7, 0.85)], false, false);
  return at;
}

/** The trouser belt. Under a gun belt its buckle is a small plain one, so the two do not stack as twins. */
export function belt(m: MeshBuilder, body: Body, plain = false): void {
  const at = strap(m, body, 0.982, 1.026, 0.008, LEATHER, B.hips);
  const f = at(Math.PI / 2, 0.5, 0.003);
  if (plain) buckle(m, [0, f[1], f[2]], 0.034, 0.04, B.hips, 0x6a6a6e);
  else buckle(m, [0, f[1], f[2]], 0.05, 0.05, B.hips);
  // loops of the trousers
  for (const a of body.lean ? [] : [0.55, Math.PI - 0.55, -1.1, Math.PI + 1.1]) {
    const p = at(a, 0.5, 0.004);
    slab(m, p, 0.014, 0.056, 0.014, mul(LEATHER, 0.6), 0, B.hips);
  }
}

/**
 * The gun belt: wide leather low on the hips, cartridges in their loops
 * across the back, a big buckle, and a holster on the thigh for each iron,
 * with its retaining strap, its tie-down, and the revolver in it.
 */
export function gunbelt(m: MeshBuilder, body: Body, look: HumanLook, guns: 1 | 2, over: number): void {
  const leather = mul(LEATHER, 0.78);
  const grow = 0.016 + over;
  const skinA = (a: number): Skin => B.hips;
  const tilt = guns === 2 ? 0 : -0.028;
  const at = strap(m, body, 0.925, 0.982, grow, leather, skinA, tilt, guns === 2 ? 0.02 : 0.008, 0.08);
  if (guns === 2 && !body.lean) strap(m, body, 0.94, 0.985, grow + 0.006, mul(leather, 0.9), skinA, 0, -0.015, 0.08);
  // cartridges across the small of the back
  for (let i = -2; i <= 2; i += body.lean ? 2 : 1) {
    const a = -Math.PI / 2 + i * 0.2;
    const p = at(a, 0.5, 0.006);
    const n = norm3([Math.cos(a) * 0.5, 0, Math.sin(a)]);
    chisel(m, [add(p, [-0.006, -0.02, 0]), add(p, [0.006, -0.02, 0]), add(p, [-0.006, 0.02, 0]), add(p, [0.006, 0.02, 0]), add(add(p, n.map((v) => v * 0.008) as V3), [0, -0.018, 0]), add(add(p, n.map((v) => v * 0.008) as V3), [0, 0.016, 0]), add(add(p, n.map((v) => v * 0.006) as V3), [0, 0.026, 0])], BRASS, 0.9, B.hips, 0.2, 0.2);
  }
  const f = at(Math.PI / 2, 0.5, 0.004);
  buckle(m, [0, f[1], f[2]], 0.066, 0.064, B.hips);
  for (const s of guns === 2 ? [-1, 1] : [-1]) {
    const thigh = s > 0 ? B.thighL : B.thighR;
    const gun = s > 0 ? B.gunL : B.gunR;
    const a = s > 0 ? 0.12 : Math.PI - 0.12;
    const top = at(a, 0.2, 0.004);
    const x = top[0] + s * 0.026;
    const y = top[1];
    const hol = mul(LEATHER, 0.95);
    // the drop loop over the belt
    chisel(m, [[x - s * 0.03, y + 0.058, -0.03], [x - s * 0.03, y + 0.058, 0.034], [x + s * 0.002, y + 0.06, -0.03], [x + s * 0.002, y + 0.06, 0.034], [x - s * 0.026, y - 0.05, -0.034], [x - s * 0.026, y - 0.05, 0.04], [x + s * 0.004, y - 0.05, -0.034], [x + s * 0.004, y - 0.05, 0.04]], mul(hol, 0.85), 0.08, [B.hips, thigh, 0.5]);
    // the pouch: wide at the mouth, raked forward, narrow at the toe
    const yM = y - 0.04;
    const pouch: V3[] = [
      [x - s * 0.022, yM + 0.012, -0.036],
      [x + s * 0.03, yM + 0.004, -0.034],
      [x - s * 0.022, yM + 0.03, 0.062],
      [x + s * 0.032, yM + 0.018, 0.064],
      [x + s * 0.04, yM - 0.05, 0.02],
      [x - s * 0.02, yM - 0.12, -0.03],
      [x + s * 0.03, yM - 0.12, -0.03],
      [x - s * 0.016, yM - 0.165, 0.004],
      [x + s * 0.02, yM - 0.165, 0.004],
      [x - s * 0.016, yM - 0.16, 0.044],
      [x + s * 0.02, yM - 0.16, 0.044],
      [x + s * 0.034, yM - 0.1, 0.058],
      [x - s * 0.02, yM - 0.1, 0.058],
    ];
    chunk(m, pouch, (_p, n) => facing(n[1] > 0.7 ? 0x0e0907 : hol, n, 0.1, 0.25), 0.1, thigh);
    // stitching edge: a lighter welt down the front of the pouch
    if (!body.lean) chisel(m, [[x + s * 0.036, yM + 0.012, 0.062], [x + s * 0.042, yM - 0.05, 0.06], [x + s * 0.036, yM - 0.1, 0.062], [x + s * 0.022, yM - 0.162, 0.048], [x + s * 0.03, yM + 0.012, 0.07], [x + s * 0.03, yM - 0.1, 0.068], [x + s * 0.016, yM - 0.162, 0.052], [x + s * 0.02, yM - 0.1, 0.05]], mul(hol, 1.3), 0.1, thigh, 0.1, 0.2);
    // the tie-down round the thigh
    const ty = yM - 0.14;
    const ring = (yy: number, r: number, k: number): CV[] => {
      const out: CV[] = [];
      for (let i = 0; i < 8; i++) {
        const aa = ((i + 0.5) / 8) * TAU;
        out.push({ p: [s * body.legX + Math.cos(aa) * (0.074 * (0.82 + 0.18 * body.bulk) + r), yy, 0.002 + Math.sin(aa) * (0.085 * (0.82 + 0.18 * body.bulk) + r)], col: mul(leather, k), skin: thigh });
      }
      return out;
    };
    if (body.lean) tube(m, [ring(ty - 0.007, 0.006, 0.8), ring(ty + 0.007, 0.006, 1.1)], false, false);
    else tube(m, [ring(ty - 0.008, 0.002, 0.7), ring(ty - 0.006, 0.007, 1), ring(ty + 0.006, 0.007, 1.15), ring(ty + 0.008, 0.002, 0.8)], false, false);
    // the iron: frame, hammer and a walnut grip standing out of the mouth
    chisel(m, [[x - s * 0.012, yM + 0.005, -0.02], [x + s * 0.016, yM + 0.005, -0.02], [x - s * 0.012, yM + 0.005, 0.05], [x + s * 0.016, yM + 0.005, 0.05], [x - s * 0.012, yM + 0.05, 0.0], [x + s * 0.016, yM + 0.05, 0.0], [x - s * 0.012, yM + 0.046, 0.05], [x + s * 0.016, yM + 0.046, 0.05], [x + s * 0.002, yM + 0.064, 0.012]], BLUED, 0.8, gun, 0.3, 0.2);
    chisel(m, [[x - s * 0.013, yM + 0.04, -0.012], [x + s * 0.017, yM + 0.04, -0.012], [x - s * 0.013, yM + 0.044, 0.016], [x + s * 0.017, yM + 0.044, 0.016], [x - s * 0.016, yM + 0.1, -0.064], [x + s * 0.02, yM + 0.1, -0.064], [x - s * 0.016, yM + 0.125, -0.04], [x + s * 0.02, yM + 0.125, -0.04], [x - s * 0.012, yM + 0.08, -0.004], [x + s * 0.016, yM + 0.08, -0.004]], GRIP, 0.3, gun, 0.15, 0.25);
    // the strap that keeps it there
    chisel(m, [[x - s * 0.024, yM + 0.004, 0.03], [x + s * 0.034, yM, 0.03], [x - s * 0.024, yM + 0.004, 0.044], [x + s * 0.034, yM, 0.044], [x + s * 0.004, yM + 0.07, 0.022], [x + s * 0.004, yM + 0.07, 0.036], [x + s * 0.022, yM + 0.062, 0.03]], mul(leather, 1.2), 0.08, gun);
  }
  void look;
}

/** The sheriff's star: five points and a boss, in metal that catches the sun. */
export function star(m: MeshBuilder, body: Body, grow: number): void {
  const y = 1.39;
  const a = body.angleAt(y, 0.1 * body.sw);
  const c = body.at(y, a, grow + 0.004);
  const n = norm3(sub(body.at(y, a, grow + 0.02), body.at(y, a, grow)));
  const u = norm3([n[2], 0, -n[0]]);
  const v: V3 = [0, 1, 0];
  const GOLD = 0xb8963e;
  const P = (x: number, yy: number, h = 0): V3 => [c[0] + u[0] * x + n[0] * h, c[1] + yy + n[1] * h, c[2] + u[2] * x + n[2] * h];
  void v;
  const R = 0.034;
  const r = 0.014;
  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI / 2 + (i / 5) * TAU;
    const a1 = a0 + TAU / 10;
    const a2 = a0 - TAU / 10;
    const tip = P(Math.cos(a0) * R, Math.sin(a0) * R, 0.001);
    const l = P(Math.cos(a1) * r, Math.sin(a1) * r, 0.001);
    const rr = P(Math.cos(a2) * r, Math.sin(a2) * r, 0.001);
    const mid = P(0, 0, 0.008);
    patch(m, [tip, l, mid], n, mul(GOLD, 1.1), 1, B.chest);
    patch(m, [tip, mid, rr], n, mul(GOLD, 0.8), 1, B.chest);
    // a ball on each point
    stud(m, P(Math.cos(a0) * R, Math.sin(a0) * R, 0.001), n, 0.005, 0.004, GOLD, 1, B.chest, 4);
  }
}

// ------------------------------------------------------------------ the duster

/** The long coat: storm collar, lapels, a shoulder cape, a body open down the front, and a tail split to the belt for the saddle. */
export function duster(m: MeshBuilder, body: Body, look: HumanLook, col: Col, trim: Col): void {
  // (the inside of the tails is what shows when the wearer goes over in a roll: near black, it made
  // a tucked body one dark lump; it is the same cloth in its own shade)
  const lining = mul(col, 0.74);
  const g = 0.022;
  // ---- body, collar base to the belt
  wrap(
    m,
    body,
    [
      { y: 1.505, edge: 0.082, grow: g - 0.006 },
      { y: 1.44, edge: 0.074, grow: g },
      { y: 1.36, edge: 0.068, grow: g + 0.002 },
      { y: 1.22, edge: 0.07, grow: g, col: mul(col, 0.94) },
      { y: 1.06, edge: 0.075, grow: g + 0.002 },
      { y: 0.975, edge: 0.095, grow: g + 0.006, col: mul(col, 0.96) },
    ],
    { col, thick: 0.012, lining, edgeCol: trim, n: 13, skin: (y) => (y < 1.0 ? B.hips : body.skinAt(y)) },
  );
  // ---- tail: two panels from the small of the back round to the hip bones, parted up the middle
  const sy = [0.975, 0.85, 0.69, 0.52, 0.36];
  const fl = [0.006, 0.03, 0.058, 0.082, 0.102];
  const vent = [0, 0.03, 0.06, 0.085, 0.11];
  const front = [2.45, 2.36, 2.26, 2.16, 2.06];
  const M = body.lean ? 5 : 6;
  for (const side of [1, -1]) {
    const b1 = side > 0 ? B.tailL : B.tailR;
    const b2 = side > 0 ? B.tailL2 : B.tailR2;
    const rows: CV[][] = [];
    sy.forEach((y, k) => {
      const row: CV[] = [];
      const sk: Skin = k === 0 ? B.hips : k === 1 ? [B.hips, b1, 0.7] : k === 2 ? [b1, b2, 0.4] : b2;
      for (let j = 0; j < M; j++) {
        // columns anticlockwise: the left panel from the back forward, the right panel from the front back
        const t = side > 0 ? j / (M - 1) : 1 - j / (M - 1);
        const a = -Math.PI / 2 + side * (vent[k]! + t * (front[k]! - vent[k]!));
        const hemUp = k === sy.length - 1 ? 0.09 * t * t : 0;
        const edge = t === 0 || t === 1;
        const p = onBody(body, y, a, g + 0.006, fl[k]!);
        // a fold or two in the hang of it
        const fold = k > 0 && j % 2 === 1 ? 0.006 * k : 0;
        row.push({ p: [p[0] * (1 + fold), y + hemUp, p[2] * (1 + fold)], col: k === sy.length - 1 || (edge && k > 0) ? trim : mul(col, k === 1 ? 0.93 : j % 2 ? 1.03 : 0.98), skin: sk });
      }
      rows.push(row);
    });
    sheet(m, rows, { thick: 0.012, lining, rim: { left: true, right: true, bottom: true }, rimCol: trim });
  }
  // ---- lapels: broad, lying open on the chest
  for (const s of [1, -1]) {
    const st: V3[][] = [];
    const spec: [number, number, number][] = [
      [1.505, 0.086, 0.03],
      [1.44, 0.078, 0.07],
      [1.41, 0.074, 0.045],
      [1.33, 0.07, 0.052],
      [1.2, 0.072, 0.008],
    ];
    for (const [y, e, w] of spec) {
      const P = (x: number, grow: number): V3 => {
        const a = body.angleAt(y, Math.min(x, body.section(y).rx * 0.97));
        return body.at(y, s > 0 ? a : Math.PI - a, grow);
      };
      st.push([P(e, g + 0.002), P(e, g + 0.011), P(e + w, g + 0.01), P(e + w, g + 0.002)]);
    }
    links(m, st, (_p, n) => facing(mul(col, 1.12), n, 0.1, 0.2), 0, (p) => body.skinAt(p[1]));
  }
  // ---- storm collar: stands up round the back of the neck, its points open at the throat
  const CN = 8;
  const cg = 0.62;
  const top: CV[] = [];
  const mid: CV[] = [];
  const bot: CV[] = [];
  for (let i = 0; i < CN; i++) {
    const a = Math.PI / 2 + cg + (i / (CN - 1)) * (TAU - cg * 2);
    const backness = Math.max(0, -Math.sin(a));
    const edge = i === 0 || i === CN - 1;
    top.push({ p: [Math.cos(a) * (edge ? 0.15 : 0.132), 1.6 + 0.04 * backness - (edge ? 0.04 : 0), Math.sin(a) * 0.126 - 0.012 + (edge ? 0.024 : 0)], col: edge ? trim : mul(col, 1.06), skin: [B.chest, B.neck, 0.3] });
    mid.push({ p: [Math.cos(a) * 0.118, 1.55, Math.sin(a) * 0.108 - 0.008], col, skin: B.chest });
    bot.push({ p: [Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.092 - 0.006], col: mul(col, 0.9), skin: B.chest });
  }
  sheet(m, [top, mid, bot], { thick: 0.01, lining: mul(trim, 0.8), rim: { top: true, left: true, right: true }, rimCol: trim, axis: (p) => [0, p[1] - 0.004, -0.006] });
  // ---- shoulder cape
  if (look.yoke) {
    const YN = body.lean ? 9 : 11;
    const yg = 0.52;
    const rows: CV[][] = [[], [], []];
    for (let i = 0; i < YN; i++) {
      const a = Math.PI / 2 + yg + (i / (YN - 1)) * (TAU - yg * 2);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const sideness = Math.abs(c);
      const arm = c > 0 ? B.armL : B.armR;
      const over = sideness > 0.75;
      const sx = body.sw;
      rows[0]!.push({ p: [c * 0.125, 1.518, s * 0.1 - 0.006], col: mul(col, 1.04), skin: B.chest });
      rows[1]!.push({ p: [c * 0.262 * sx, 1.5 - 0.02 * sideness, s * 0.16 * body.dp], col, skin: over ? [B.chest, arm, 0.4] : B.chest });
      // it falls over the point of the shoulder and down the arm, not out like eaves
      rows[2]!.push({ p: [c * (0.268 + 0.014 * sideness) * sx, 1.345 + 0.012 * sideness + (i % 2 ? 0.008 : 0), s * 0.176 * body.dp + (s > 0 ? -0.01 : 0)], col: mul(col, i % 2 ? 0.9 : 0.97), skin: over ? [B.chest, arm, 0.75] : B.chest });
    }
    sheet(m, rows, { thick: 0.012, rim: { bottom: true, left: true, right: true }, rimCol: trim });
  }
  // ---- the back: a seam down the middle to the vent, and a half belt across the small of it with a button at each end
  const back = (y: number, da: number, grow: number): V3 => body.at(y, -Math.PI / 2 + da, grow);
  for (const [y0, y1] of [
    [1.47, 1.3],
    [1.3, 1.13],
    [1.13, 0.985],
  ] as [number, number][]) {
    patch(m, [back(y0, -0.02, g + 0.002), back(y0, 0.02, g + 0.002), back(y1, 0.02, g + 0.002), back(y1, -0.02, g + 0.002)], [0, 0, -1], mul(col, 0.7), 0, body.skinAt((y0 + y1) / 2));
  }
  if (!body.lean) {
    const hb: V3[] = [];
    for (const da of [-0.6, 0, 0.6]) hb.push(back(1.1, da, g + 0.011), back(1.058, da, g + 0.011), back(1.104, da, g), back(1.054, da, g));
    chunk(m, hb, (_p, n) => facing(mul(col, 1.08), n, 0.1, 0.24), 0, body.skinAt(1.08));
    for (const da of [-0.5, 0.5]) stud(m, back(1.079, da, g + 0.011), [Math.sin(da) * -1, 0, -1], 0.009, 0.006, mul(trim, 0.7), 0.4, body.skinAt(1.08), 5);
  }
  // ---- buttons down the left front, a flap over each hip pocket
  for (const y of [1.3, 1.2, 1.1]) {
    const a = body.angleAt(y, 0.09);
    const p = body.at(y, a, g + 0.003);
    stud(m, p, [0.2, 0, 1], 0.009, 0.006, mul(trim, 0.7), 0.4, body.skinAt(y), 5);
  }
  for (const s of [1, -1]) {
    const a = s > 0 ? 0.5 : Math.PI - 0.5;
    const p = onBody(body, 0.9, a, g + 0.012, 0.02);
    const q = onBody(body, 0.9, a + s * 0.42, g + 0.012, 0.02);
    chisel(m, [p, q, add(p, [0, -0.05, 0]), add(q, [0, -0.045, 0]), add(p, [s * 0.006, -0.002, 0.008]), add(q, [s * 0.008, -0.002, 0.004]), add(p, [s * 0.004, -0.046, 0.007]), add(q, [s * 0.006, -0.042, 0.004])], mul(col, 1.1), 0, [B.hips, s > 0 ? B.tailL : B.tailR, 0.5], 0.1, 0.25);
  }
}

/** A turned-back cuff on a coat sleeve. */
export function coatCuff(m: MeshBuilder, body: Body, side: number, trim: Col, fat: number): void {
  const fore = side > 0 ? B.foreL : B.foreR;
  const x = side * body.armX;
  const b = (0.84 + 0.16 * body.bulk) * (body.fem ? 0.88 : 1);
  const lay: [number, number, number][] = [
    [REST.wristY + 0.012, 0.014, 0.8],
    [REST.wristY + 0.008, 0.024, 1],
    [REST.wristY + 0.08, 0.028, 1.12],
    [REST.wristY + 0.086, 0.016, 0.85],
  ];
  const rr: CV[][] = lay.map(([y, grow, k]) => {
    const r: CV[] = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      r.push({ p: [x + Math.cos(a) * (0.034 * b * fat + grow), y, Math.sin(a) * (0.038 * b * fat + grow)], col: mul(trim, k), skin: fore });
    }
    return r;
  });
  tube(m, rr, false, false);
  // a button on the outside of the cuff
  stud(m, [x + side * (0.034 * b * fat + 0.028), REST.wristY + 0.045, -0.01], [side, 0, 0], 0.007, 0.005, mul(trim, 0.6), 0.5, fore, 5);
}

// ------------------------------------------------------------------ frock coat

/** A frock coat buttoned to the neck (the wardrobe's 'cavalry'): stand collar, two rows of brass, skirts to the knee. */
export function frock(m: MeshBuilder, body: Body, look: HumanLook, col: Col, trim: Col): void {
  const g = 0.018;
  wrap(
    m,
    body,
    [
      { y: 1.508, edge: 0.05, grow: g - 0.004 },
      { y: 1.45, edge: 0.03, grow: g },
      { y: 1.36, edge: 0.004, grow: g + 0.002, col: mul(col, 1.05) },
      { y: 1.2, edge: 0.004, grow: g, col: mul(col, 0.95) },
      { y: 1.05, edge: 0.004, grow: g + 0.002 },
      { y: 0.975, edge: 0.012, grow: g + 0.006 },
      { y: 0.86, edge: 0.04, grow: g + 0.006, flare: 0.03, col: mul(col, 0.95) },
      { y: 0.735, edge: 0.07, grow: g + 0.006, flare: 0.062 },
    ],
    { col, thick: 0.012, lining: mul(col, 0.45), edgeCol: trim, hemCol: trim, n: 13 },
  );
  // the overlap: the left front laid over the right, its edge a line down the chest
  const rows: CV[][] = [];
  for (const y of [1.44, 1.36, 1.2, 1.05, 0.98]) {
    const z = body.at(y, Math.PI / 2, g + 0.006)[2];
    const zo = body.at(y, body.angleAt(y, 0.05), g + 0.005);
    rows.push([
      { p: [-0.012, y, z], col: trim, skin: body.skinAt(y) },
      { p: [0.05, y, zo[2]], col: mul(col, 1.04), skin: body.skinAt(y) },
    ]);
  }
  sheet(m, rows, { thick: 0.006, rim: { left: true } });
  // a stand collar, open at the throat
  const CN = 9;
  const top: CV[] = [];
  const bot: CV[] = [];
  for (let i = 0; i < CN; i++) {
    const a = Math.PI / 2 + 0.3 + (i / (CN - 1)) * (TAU - 0.6);
    top.push({ p: [Math.cos(a) * 0.082, 1.585 + 0.012 * Math.max(0, -Math.sin(a)), Math.sin(a) * 0.084 - 0.006], col: trim, skin: [B.chest, B.neck, 0.3] });
    bot.push({ p: [Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.094 - 0.006], col: mul(col, 0.9), skin: B.chest });
  }
  sheet(m, [top, bot], { thick: 0.009, rim: { top: true, left: true, right: true }, rimCol: trim, lining: mul(trim, 0.7), axis: (p) => [0, p[1], -0.006] });
  // two rows of buttons
  for (let i = 0; i < 4; i++) {
    const y = 1.41 - i * 0.095;
    for (const s of [1, -1]) {
      const a = body.angleAt(y, 0.052);
      const p = body.at(y, s > 0 ? a : Math.PI - a, g + 0.008);
      stud(m, p, [s * 0.2, 0, 1], 0.0095, 0.006, BRASS, 0.9, body.skinAt(y), 5);
    }
  }
}

// ------------------------------------------------------------------ poncho

/** A blanket with a slit for the head: it hangs to a point front and back, banded in its trim colour, with a fringe. */
export function poncho(m: MeshBuilder, body: Body, look: HumanLook, col: Col, trim: Col): void {
  const n = 12;
  const sw = body.sw;
  const dp = body.dp;
  const spec: [number, number, number, Col][] = [
    [1.565, 0.082, 0.08, mul(col, 0.8)],
    [1.5, 0.25, 0.15, col],
    [1.385, 0.303, 0.199, mul(col, 0.96)],
    [1.383, 0.304, 0.2, trim],
    [1.343, 0.313, 0.205, mul(trim, 0.9)],
    [1.341, 0.314, 0.205, mul(col, 0.9)],
    [1.3, 0.324, 0.21, col],
    [1.16, 0.345, 0.225, mul(col, 0.86)],
    [1.158, 0.345, 0.225, trim],
    [1.1, 0.35, 0.23, mul(trim, 0.9)],
    [1.098, 0.35, 0.23, mul(col, 0.9)],
    [1.0, 0.352, 0.236, mul(col, 0.98)],
  ];
  const rows: CV[][] = spec.map(([y, rxv, rzv, c], k) => {
    const row: CV[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const t = k / (spec.length - 1);
      // front and back hang to a point; the cloth breaks in folds toward the hem
      const point = Math.pow(Math.abs(Math.sin(a)), 3) * t * 0.22;
      const fold = k >= 2 ? 1 + (i % 2 ? 0.035 : -0.02) * t : 1;
      row.push({ p: [Math.cos(a) * rxv * sw * fold, y - point, Math.sin(a) * rzv * dp * fold], col: c, skin: k < 2 ? B.chest : [B.chest, sectorBone(a), t * 0.55] });
    }
    return row;
  });
  sheet(m, rows, { closed: true, thick: 0.012, rim: { bottom: true, top: true }, rimCol: trim });
  inside(m, [rows[1]!, rows[6]!, rows[rows.length - 1]!], mul(col, 0.45));
  // the fringe: a tassel at every corner of the hem
  const hem = rows[rows.length - 1]!;
  for (let i = 0; i < n; i++) {
    const p = hem[i]!.p;
    const q = hem[(i + 1) % n]!.p;
    for (const t of body.lean ? [0.5] : [0.25, 0.75]) {
      const c: V3 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      chisel(m, [add(c, [-0.008, 0, 0]), add(c, [0.008, 0, 0]), add(c, [0, 0, 0.006]), add(c, [0, 0, -0.006]), add(c, [0, -0.03, 0])], mul(trim, 0.8), 0, hem[i]!.skin!, 0.1, 0.2);
    }
  }
}

// ------------------------------------------------------------------ apron

/** A work apron: a bib on a neck strap, tied at the back, to the knee. In boiler plate it is riveted. */
export function apron(m: MeshBuilder, body: Body, look: HumanLook, col: Col, tin: number): void {
  const gl = look.coatGloss ?? 0;
  const off = tin >= 1 ? 0.03 : 0.012;
  // over a breastplate the apron is a skirt of plate hung from its lower edge
  const over = tin >= 1;
  const plate = gl > 0.5;
  const rowAt = (y: number, w: number, k: number, sk: Skin | ((s: number) => Skin)): CV[] => {
    const out: CV[] = [];
    const cols = 5;
    for (let i = 0; i < cols; i++) {
      const t = (i / (cols - 1)) * 2 - 1;
      const x = t * w;
      const ya = Math.max(y, HIP_Y);
      const a = body.angleAt(ya, Math.min(Math.abs(x), body.section(ya).rx * 0.96));
      const p = body.at(ya, x >= 0 ? a : Math.PI - a, off + (y < HIP_Y ? (HIP_Y - y) * 0.06 : 0));
      // columns run anticlockwise seen from above: across the front that is left to right of the body, +x to -x
      out.push({ p: [p[0], y, p[2]], col: mul(col, k * (i % 2 ? 1.04 : 0.98)), gloss: gl, skin: typeof sk === 'function' ? sk(t) : sk });
    }
    return out.reverse();
  };
  const legSk = (t: number): Skin => [B.hips, t > 0 ? B.coatL : B.coatR, 0.55];
  const bib: CV[][] = over ? [rowAt(1.13, 0.14 * body.hw, 1.06, [B.hips, B.spine, 0.7])] : [rowAt(1.43, 0.085 * body.sw, 1.06, B.chest), rowAt(1.3, 0.11 * body.sw, 1, B.chest)];
  const rows: CV[][] = [...bib, rowAt(1.1, 0.15 * body.hw, 0.96, [B.hips, B.spine, 0.6]), rowAt(1.0, 0.165 * body.hw, 1, B.hips), rowAt(0.82, 0.18 * body.hw, 0.94, legSk), rowAt(0.6, 0.19 * body.hw, 0.86, legSk)];
  sheet(m, rows, { thick: plate ? 0.008 : 0.006, rim: { left: true, right: true, top: true, bottom: true }, rimCol: mul(col, 0.7), lining: mul(col, 0.5), axis: (p) => [p[0] * 0.9, p[1], p[2] - 0.2] });
  // neck strap and waist tie
  const strapCol = plate ? mul(col, 0.6) : mul(col, 0.8);
  for (const s of over ? [] : [1, -1]) {
    const a: V3 = [s * 0.08 * body.sw, 1.43, rows[0]![0]!.p[2]];
    const b: V3 = [s * 0.07, 1.545, 0.02];
    const c: V3 = [s * 0.05, 1.555, -0.06];
    links(m, [a, b, c].map((p) => [add(p, [-0.012, 0, 0]), add(p, [0.012, 0, 0]), add(p, [-0.012, 0.004, 0.008]), add(p, [0.012, 0.004, 0.008])]), strapCol, gl * 0.5, B.chest);
  }
  strap(m, body, 1.035, 1.07, off - 0.004, strapCol, [B.hips, B.spine, 0.5], 0, 0, gl * 0.5);
  if (plate) {
    // boiler plate: a riveted seam across the belly and the knees, a row of rivets under the collar
    const riv = mul(col, 1.4);
    const z = (y: number, x: number): V3 => {
      const ya = Math.max(y, HIP_Y);
      const a = body.angleAt(ya, Math.min(Math.abs(x), body.section(ya).rx * 0.96));
      const p = body.at(ya, x >= 0 ? a : Math.PI - a, off + 0.003 + (y < HIP_Y ? (HIP_Y - y) * 0.06 : 0));
      return [p[0], y, p[2]];
    };
    for (const [y, w, sk] of [
      [1.05, 0.155 * body.hw, B.hips as Skin],
      [0.68, 0.18 * body.hw, legSk(0.2)],
    ] as [number, number, Skin][]) {
      for (let i = -3; i <= 3; i++) stud(m, z(y, (i / 3) * w * 0.9), [0, 0, 1], 0.009, 0.007, riv, 0.95, sk, 5);
      const l = z(y - 0.022, -w);
      const r = z(y - 0.022, w);
      const c = z(y - 0.022, 0);
      patch(m, [l, c, add(c, [0, -0.008, 0.001]), add(l, [0, -0.008, 0])], [0, 0, 1], mul(col, 0.55), gl, sk);
      patch(m, [c, r, add(r, [0, -0.008, 0]), add(c, [0, -0.008, 0.001])], [0, 0, 1], mul(col, 0.55), gl, sk);
    }
    if (!over) for (let i = -1; i <= 1; i++) stud(m, z(1.385, i * 0.06 * body.sw), [0, 0, 1], 0.009, 0.007, riv, 0.95, B.chest, 5);
  } else {
    // a pocket across the front
    const p0 = rows[3]![1]!.p;
    const p1 = rows[3]![3]!.p;
    chisel(m, [add(p0, [0, -0.02, 0.002]), add(p1, [0, -0.02, 0.002]), add(p0, [0, -0.13, 0.004]), add(p1, [0, -0.13, 0.004]), add(p0, [0, -0.02, 0.01]), add(p1, [0, -0.02, 0.01]), add(p0, [0, -0.125, 0.014]), add(p1, [0, -0.125, 0.014])], mul(col, 1.14), 0, [B.hips, B.coatL, 0.2], 0.1, 0.25);
  }
}

// ------------------------------------------------------------------ dress

/** A dress: the bodice is the trunk itself; this is the skirt in pleats to the ankle, the waistband, a collar and a hem in the trim. */
export function dress(m: MeshBuilder, body: Body, look: HumanLook, col: Col, trim: Col): void {
  const n = 14;
  const ys = [1.045, 0.98, 0.8, 0.5, 0.235, 0.232, 0.17];
  const fl = [0.006, 0.03, 0.1, 0.17, 0.214, 0.215, 0.228];
  const rows: CV[][] = ys.map((y, k) => {
    const row: CV[] = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      const pleat = k >= 2 ? (i % 2 ? 1.09 : 0.92) : 1;
      const p = k === 0 ? body.at(y, a, 0.008) : onBody(body, y, a, 0.01, fl[k]!);
      row.push({ p: k === 0 ? p : [p[0] * pleat, y + (k === ys.length - 1 && i % 2 ? 0.012 : 0), p[2] * pleat * 0.94], col: k >= ys.length - 2 ? mul(trim, k === ys.length - 1 ? 0.85 : 1) : mul(col, (i % 2 ? 1.04 : 0.9) * (k === 4 ? 0.9 : 1)), skin: k === 0 ? B.hips : [B.hips, sectorBone(a), Math.min(1, Math.min(k, 3.2) * 0.3)] });
    }
    return row;
  });
  sheet(m, rows, { closed: true, thick: 0.012, rim: { bottom: true }, rimCol: trim });
  inside(m, [rows[1]!, rows[3]!, rows[rows.length - 1]!], mul(col, 0.4));
  // the waistband, and a collar lying on the shoulders
  strap(m, body, 1.035, 1.075, 0.008, trim, [B.hips, B.spine, 0.5], 0, 0, 0);
  const cn = 10;
  const top: CV[] = [];
  const bot: CV[] = [];
  for (let i = 0; i < cn; i++) {
    const a = Math.PI / 2 + 0.16 + (i / (cn - 1)) * (TAU - 0.32);
    const c = Math.cos(a);
    const s = Math.sin(a);
    top.push({ p: [c * 0.064, 1.558, s * 0.066 - 0.004], col: trim, skin: B.chest });
    bot.push({ p: [c * 0.125 * body.sw, 1.512 - 0.02 * Math.max(0, s), s * 0.105 - 0.004 + (s > 0 ? 0.012 : 0)], col: mul(trim, 0.92), skin: B.chest });
  }
  sheet(m, [top, bot], { thick: 0.006, rim: { bottom: true, left: true, right: true }, axis: (p) => [0, p[1] - 0.03, 0] });
  // buttons down the bodice
  for (let y = 1.46; y > 1.1; y -= 0.07) {
    const p = body.at(y, Math.PI / 2, 0.0035);
    stud(m, [0, y, p[2]], [0, 0, 1], 0.0065, 0.0045, mul(trim, 0.8), 0.4, body.skinAt(y), 5);
  }
}
