// What built things are made of, as cheaply as it can be drawn: faces that
// carry their own tone (so a board, a strap or a course of stone costs two
// triangles, not a box), sawn timber, plank decks, ironwork. Everything here
// goes into whatever MeshBuilder it is handed: no meshes, no materials.
import { type MeshBuilder, mixCol, shade, type Col } from '../../chars/build';
import { hash1 } from '../../core/noise';

export type V3 = [number, number, number];

export const IRON_DARK = 0x2e2a28;
export const IRON_RUST = 0x5a3a2a;

/**
 * One quad a-b-c-d, counter-clockwise seen from its face, a colour to each
 * corner (b takes a's, c takes b's, d takes a's when left out: so `lo, lo, hi`
 * shades a face from its a-b edge to its c-d edge).
 */
export function quad(m: MeshBuilder, a: V3, b: V3, c: V3, d: V3, ca: Col, cb: Col = ca, cc: Col = cb, cd: Col = ca, gloss = 0): void {
  const i0 = m.vert(a[0], a[1], a[2], ca, gloss);
  const i1 = m.vert(b[0], b[1], b[2], cb, gloss);
  const i2 = m.vert(c[0], c[1], c[2], cc, gloss);
  const i3 = m.vert(d[0], d[1], d[2], cd, gloss);
  m.tri(i0, i1, i2);
  m.tri(i0, i2, i3);
}

/** A rectangle on the plane z, facing +z, shaded from its foot (`lo`) to its head (`hi`). */
export function pane(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z: number, lo: Col, hi: Col = lo, gloss = 0): void {
  quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], lo, lo, hi, hi, gloss);
}

/** How a face of a `slab` takes the sky: the top a little light, the underside in its own shade. */
const TONE: Record<string, number> = { Y: 1.1, y: 0.6, x: 0.86, X: 0.9, z: 0.94, Z: 1 };

/**
 * A box centred on (x, y, z) of which only the faces named are drawn
 * (`x X y Y z Z`, lower case the negative side), each with its own vertices and
 * its own tone: a sill needs no back, a plank on a deck no underside.
 */
export function slab(m: MeshBuilder, x: number, y: number, z: number, w: number, h: number, d: number, col: Col, faces = 'xXyYzZ', gloss = 0, flat = false): void {
  const a = x - w / 2;
  const b = x + w / 2;
  const c = y - h / 2;
  const e = y + h / 2;
  const f = z - d / 2;
  const g = z + d / 2;
  for (const k of faces) {
    const t = flat ? col : shade(col, TONE[k] ?? 1);
    if (k === 'Z') quad(m, [a, c, g], [b, c, g], [b, e, g], [a, e, g], t, t, t, t, gloss);
    else if (k === 'z') quad(m, [a, c, f], [a, e, f], [b, e, f], [b, c, f], t, t, t, t, gloss);
    else if (k === 'X') quad(m, [b, c, f], [b, e, f], [b, e, g], [b, c, g], t, t, t, t, gloss);
    else if (k === 'x') quad(m, [a, c, f], [a, c, g], [a, e, g], [a, e, f], t, t, t, t, gloss);
    else if (k === 'Y') quad(m, [a, e, f], [a, e, g], [b, e, g], [b, e, f], t, t, t, t, gloss);
    else if (k === 'y') quad(m, [a, c, f], [b, c, f], [b, c, g], [a, c, g], t, t, t, t, gloss);
  }
}

/** A thin three-sided wire or rod from a to b, with no ends: bails, hooks, chains, guy ropes. */
export function wire(m: MeshBuilder, a: V3, b: V3, r: number, col: Col, gloss = 0, colB: Col = col): void {
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  let dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  dx /= len;
  dy /= len;
  dz /= len;
  // any vector off the axis, then two perpendiculars
  let ux = Math.abs(dy) < 0.9 ? 0 : 1;
  let uy = Math.abs(dy) < 0.9 ? 1 : 0;
  let uz = 0;
  let vx = dy * uz - dz * uy;
  let vy = dz * ux - dx * uz;
  let vz = dx * uy - dy * ux;
  const vl = Math.hypot(vx, vy, vz);
  vx /= vl;
  vy /= vl;
  vz /= vl;
  ux = vy * dz - vz * dy;
  uy = vz * dx - vx * dz;
  uz = vx * dy - vy * dx;
  const i: number[] = [];
  for (const [p, c] of [
    [a, col],
    [b, colB],
  ] as const) {
    for (let k = 0; k < 3; k++) {
      const an = (k / 3) * Math.PI * 2;
      const cs = Math.cos(an) * r;
      const sn = Math.sin(an) * r;
      i.push(m.vert(p[0] + ux * cs + vx * sn, p[1] + uy * cs + vy * sn, p[2] + uz * cs + vz * sn, c, gloss));
    }
  }
  for (let k = 0; k < 3; k++) {
    const n = (k + 1) % 3;
    m.tri(i[k]!, i[k + 3]!, i[n]!);
    m.tri(i[n]!, i[k + 3]!, i[n + 3]!);
  }
}

/** A steady pick in 0..1 from a place in a builder: the same thing built in the same spot always comes out the same. */
export function pickAt(x: number, y: number, z: number, salt = 0): number {
  return hash1(Math.round((x * 12.9898 + y * 78.233 + z * 37.719 + salt * 4.1414) * 1000));
}

export { mixCol, shade };
