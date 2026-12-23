// How a wall of this country breaks: the faces the rock is carved into
// (density.ts). Sandstone does not wear into waves. It parts along upright
// joints into blocks, each a flat face of its own; whole blocks stand out as
// buttresses or have fallen away and left an alcove; soft beds wear back into
// ledges and leave the hard ones hanging; what fell lies in cones at the foot.
// So the wall is built of those things, not looked for in noise:
//
//  - the country is cut into big joint cells (a buttress, 10 to 27 m) and each
//    of those into small ones (a column, 4 to 9 m). A cell takes the wall's
//    line at its own middle, as a plane, turned a little and set forward or
//    back. Where two cells meet the face steps: that is the joint.
//  - each storey of a buttress is a prow: two broad flat faces that meet at an
//    upright edge (or, one in three, lean in to a notch), turned well to either
//    side. The low light comes along these walls, so one face of a prow takes it
//    and the other does not: that is what a wall is seen by from a mile off.
//  - the columns on one side of a prow mostly have not parted: they share one plane, one setback and
//    one tint, a slab a buttress wide, and what divides the wall is a few deep chutes between
//    buttresses. (Each column with a turn of its own cut every wall into bright upright strips a few
//    metres wide, all alike, and from the town they shouted louder than the town.)
//  - `profile` lays the beds (beds.ts) down the wall: each soft bed a ledge,
//    wide in one buttress and pinched out in the next, so none is a shelf
//    running all along the cliff.
//  - `proud` is what changes up the face: courses that broke off short, brows
//    and undercuts, the arch of an alcove, the chute between two buttresses.
//
// Distances here are `a`, metres out into the air from the wall's own line:
// negative in the rock.
import { hash1, hash3, clamp } from '../core/noise';
import { BEDS, COURSES, bedAt, bedTop, dip, isHard } from './beds';

/** One wall: a canyon, a basin or a butte. */
export interface Field {
  id: number;
  /** Metres out from the wall's line at a place (negative in the rock). */
  raw(x: number, z: number): number;
  /** Size of a buttress and of a column, metres. */
  j1: number;
  j2: number;
  /** How far buttresses stand forward and back: 1 on the great canyon's walls. */
  stand: number;
  /** How far a face may stand forward of the wall's line, 1 as far as back: less where it would narrow the ground below. */
  lead: number;
  /** A butte's height over its foot when it is a spire (its columns broke off at all heights), else 0. */
  spire: number;
  /** How deep the edge of the top is broken, metres (0: never). */
  broken: number;
  /** Does something stand on the top within `r` of a place? There the top is whole. */
  held(x: number, z: number, r: number): boolean;
}

/** A buttress: a big joint cell. */
interface Big {
  id: number;
  sx: number;
  sz: number;
  /** Its plane: `a` at its middle, and the way out into the air. */
  a: number;
  gx: number;
  gz: number;
  /** Set forward (+) or back, by storey. */
  off: Float32Array;
  /** Its prow, by storey: where along it the edge stands, how fast each side falls away from it, how it leans. */
  prow: Float32Array;
  /** Width of the ledge at each soft bed, 1 the table's own. */
  ledge: Float32Array;
  /** An alcove in each thick hard bed: depth (0: none), how far along, half width, height. */
  arch: Float32Array;
  drop: number;
}
/** A column: a small joint cell. */
interface Small {
  id: number;
  sx: number;
  sz: number;
  a: number;
  gx: number;
  gz: number;
  big: Big;
  /** Set forward or back, by course, and how that course leans. */
  off: Float32Array;
  lean: Float32Array;
  drop: number;
  /** The slab it is a part of, or 0 where it stands by itself. */
  slab: number;
}

const NC = COURSES.length;
const NB = BEDS.length;
/** The storeys a buttress may change at: it seldom runs the whole height of a wall. */
const STOREY = BEDS.map((b) => (b.y < 109 ? 0 : b.y < 170 ? 1 : b.y < 249 ? 2 : b.y < 311 ? 3 : b.y < 372 ? 4 : b.y < 436 ? 5 : 6));
/** The middle of each storey. */
const STOREY_MID = [55, 140, 210, 280, 342, 404, 474, 500];

/** How many sides of buttresses are one slab. */
const SLABS = 0.72;

const bigs = new Map<number, Big>();
const smalls = new Map<number, Small>();

const key = (f: number, ix: number, iz: number): number => (f * 1024 + (ix + 512)) * 1024 + (iz + 512);
const h = (id: number, k: number): number => hash1(Math.imul(id, 7919) ^ Math.imul(k + 1, 0x3c6ef35f));

/** The cell a place falls in, its middle, and how far off the nearest edge is. */
const near = { ix: 0, iz: 0, sx: 0, sz: 0, edge: 0, ox: 0, oz: 0 };
function cellOf(f: number, J: number, jitter: number, x: number, z: number): void {
  const cx = Math.floor(x / J);
  const cz = Math.floor(z / J);
  let b1 = Infinity;
  let b2 = Infinity;
  let sx2 = 0;
  let sz2 = 0;
  for (let i = -1; i <= 1; i++)
    for (let k = -1; k <= 1; k++) {
      const ix = cx + i;
      const iz = cz + k;
      const sx = (ix + 0.5 + (hash3(ix, iz, f) - 0.5) * jitter) * J;
      const sz = (iz + 0.5 + (hash3(iz, ix, f + 77) - 0.5) * jitter) * J;
      const d = (sx - x) ** 2 + (sz - z) ** 2;
      if (d < b1) {
        b2 = b1;
        sx2 = near.sx;
        sz2 = near.sz;
        near.ox = near.ix;
        near.oz = near.iz;
        b1 = d;
        near.ix = ix;
        near.iz = iz;
        near.sx = sx;
        near.sz = sz;
      } else if (d < b2) {
        b2 = d;
        sx2 = sx;
        sz2 = sz;
        near.ox = ix;
        near.oz = iz;
      }
    }
  near.edge = (b2 - b1) / (2 * (Math.hypot(sx2 - near.sx, sz2 - near.sz) || 1));
}

const turned = { x: 0, z: 0 };
function turn(gx: number, gz: number, by: number): void {
  const c = Math.cos(by);
  const s = Math.sin(by);
  turned.x = gx * c - gz * s;
  turned.z = gx * s + gz * c;
}

function bigAt(f: Field, x: number, z: number): Big {
  cellOf(f.id * 2, f.j1, 0.86, x, z);
  const k = key(f.id * 2, near.ix, near.iz);
  let c = bigs.get(k);
  if (c) return c;
  const { sx, sz } = near;
  const id = k | 0;
  const e = 3;
  let gx = f.raw(sx + e, sz) - f.raw(sx - e, sz);
  let gz = f.raw(sx, sz + e) - f.raw(sx, sz - e);
  const l = Math.hypot(gx, gz) || 1;
  // (turned a little: the prow below is what turns its faces to the light and from it)
  const way = h(id, 1) < 0.5 ? -1 : 1;
  turn(gx / l, gz / l, way * 0.2 * h(id, 2));
  gx = turned.x;
  gz = turned.z;
  const off = new Float32Array(8);
  const stand = (r: number, q: number): number => (r < 0.32 ? -(3.8 + 5.2 * q) : r > 0.68 ? 2.8 + 4 * q : (q - 0.5) * 3);
  const own = stand(h(id, 3), h(id, 4));
  for (let s = 0; s < 8; s++) {
    const o = f.stand * (0.62 * own + 0.38 * stand(h(id, 10 + s), h(id, 20 + s)));
    off[s] = o > 0 ? o * f.lead : o;
  }
  // The storeys of one buttress keep its habit (which side is the broad one), and each its own measure of it.
  const prow = new Float32Array(8 * 4);
  const notch = h(id, 330) < 0.3 ? -1 : 1;
  const skew = (h(id, 331) - 0.5) * 0.44;
  for (let s = 0; s < 8; s++) {
    prow[s * 4] = f.j1 * (skew + (h(id, 340 + s) - 0.5) * 0.2);
    prow[s * 4 + 1] = notch * (0.34 + 0.5 * h(id, 350 + s));
    prow[s * 4 + 2] = notch * (0.34 + 0.5 * h(id, 360 + s));
    prow[s * 4 + 3] = (h(id, 370 + s) - 0.6) * 0.12;
  }
  const ledge = new Float32Array(NB);
  const arch = new Float32Array(NB * 4);
  for (let b = 0; b < NB; b++) {
    const r = h(id, 40 + b);
    ledge[b] = r < 0.28 ? 0.15 + r : 0.55 + 1.35 * h(id, 90 + b);
    const T = bedTop(b) - BEDS[b]!.y;
    if (isHard(b) && T > 17 && f.j1 > 13 && h(id, 140 + b) < 0.34) {
      arch[b * 4] = f.stand * (4 + 5 * h(id, 180 + b));
      arch[b * 4 + 1] = (h(id, 220 + b) - 0.5) * f.j1 * 0.3;
      arch[b * 4 + 2] = f.j1 * (0.26 + 0.16 * h(id, 260 + b));
      arch[b * 4 + 3] = T * (0.5 + 0.36 * h(id, 300 + b));
    }
  }
  const a = f.raw(sx, sz);
  // a spire is a sheaf of columns, and all but the stoutest have lost their tops
  const drop = f.spire && a > -f.j1 * 0.62 && h(id, 5) < 0.86 && !f.held(sx, sz, f.j1) ? f.spire * (0.07 + 0.42 * h(id, 6) ** 1.4) : 0;
  c = { id, sx, sz, a, gx, gz, off, prow, ledge, arch, drop };
  bigs.set(k, c);
  return c;
}

function smallAt(f: Field, x: number, z: number): Small {
  cellOf(f.id * 2 + 1, f.j2, 0.9, x, z);
  const k = key(f.id * 2 + 1, near.ix, near.iz);
  let c = smalls.get(k);
  if (c) return c;
  // bigAt calls cellOf again, overwriting the same scratch record. The
  // joint hash must see the small cell on a cache miss just as on a hit.
  const { ix, iz, sx, sz, edge, ox, oz } = near;
  const id = k | 0;
  const big = bigAt(f, sx, sz);
  // which side of the buttress's edge it is on, and whether that side is whole
  let edgeAt = 0;
  for (let st = 0; st < 8; st++) edgeAt += big.prow[st * 4]! / 8;
  const side = -big.gz * (sx - big.sx) + big.gx * (sz - big.sz) < edgeAt ? 0 : 1;
  const whole = f.j1 > 13 && h(big.id, 400 + side) < SLABS;
  const slab = whole ? (Math.imul(big.id, 2) + side) | 0 || 1 : 0;
  const own1 = whole ? 0.16 : 1;
  turn(big.gx, big.gz, (h(id, 1) - 0.5) * 0.3 * own1 + (whole ? (h(slab, 1) - 0.5) * 0.24 : 0));
  const off = new Float32Array(NC);
  const lean = new Float32Array(NC);
  const s = clamp(f.j2 / 9, 0.5, 1);
  for (let i = 0; i < NC; i++) {
    const r = h(id, 20 + i);
    const hard = isHard(COURSES[i]!.bed);
    // most blocks stand within a metre of their neighbours, some have dropped out and left their socket
    off[i] = hard ? s * (r < (whole ? 0.05 : 0.1) ? -2.2 - 1.4 * h(id, 90 + i) : (r - 0.5) * 1.7 * own1) : (r - 0.5) * s * own1;
    lean[i] = hard ? (h(whole ? slab : id, 160 + i) - 0.6) * 0.1 : 0;
    // (a slab parts from the one above it at a bed, as one piece)
    if (whole && hard) off[i]! += s * (h(slab, 20 + i) - 0.5) * 1.5;
  }
  // (a face is flat, and the wall's line is not: at a bend it may not run on more than a few metres past it)
  const own = f.raw(sx, sz);
  const reach = 3 + f.j1 * 0.2;
  const a = clamp(big.a + big.gx * (sx - big.sx) + big.gz * (sz - big.sz), own - reach * f.lead, own + reach);
  let drop = 0;
  if (f.broken > 0 && a > -11 && !f.held(sx, sz, f.j2 + 3)) {
    const r = h(id, 2);
    drop = r < 0.42 ? 0.7 + 0.8 * h(id, 3) : r < 0.62 ? f.broken * (0.35 + 0.65 * h(id, 3)) : 0;
  }
  c = { id, sx, sz, a, gx: turned.x, gz: turned.z, big, off, lean, drop, slab };
  smalls.set(k, c);
  near.ix = ix;
  near.iz = iz;
  near.sx = sx;
  near.sz = sz;
  near.edge = edge;
  near.ox = ox;
  near.oz = oz;
  return c;
}

/** A wall as one column of the zone feels it. */
export class Scarp {
  field!: Field;
  small!: Small;
  /** `a` here, on the plane of the column this place is in. */
  a = 0;
  /** How far the joint beside this place is opened, metres into the rock. */
  crack = 0;
  /** Metres along the buttress from its middle. */
  u = 0;
  dip = 0;
  readonly pt = new Float64Array(96);
  readonly py = new Float64Array(96);
  n = 0;

  set(f: Field, x: number, z: number): void {
    this.field = f;
    const c = smallAt(f, x, z);
    this.small = c;
    this.a = c.a + c.gx * (x - c.sx) + c.gz * (z - c.sz);
    // the joint between two columns: some shut, some opened a hand, a few a chimney
    const pair = hash1(Math.imul(near.ix + near.ox, 5557) ^ Math.imul(near.iz + near.oz, 9311) ^ f.id);
    const s = clamp(f.j2 / 9, 0.5, 1);
    this.crack = pair < 0.34 && !c.slab ? Math.max(0, 1 - near.edge / 0.9) * 1.5 * s : 0;
    if (f.j1 > 13) {
      cellOf(f.id * 2, f.j1, 0.86, x, z);
      const q = hash1(Math.imul(near.ix + near.ox, 3571) ^ Math.imul(near.iz + near.oz, 7307) ^ (f.id + 99));
      // the chute between two buttresses, down which the scree came
      if (q < 0.5) this.crack = Math.max(this.crack, Math.max(0, 1 - near.edge / 3.1) * 6.5 * f.stand);
    }
    const b = c.big;
    this.u = -b.gz * (x - b.sx) + b.gx * (z - b.sz);
    this.dip = dip(x, z);
    this.n = 0;
  }

  push(a: number, y: number): void {
    this.pt[this.n] = a;
    this.py[this.n++] = y;
  }

  /** Lay the beds down the wall from (a, y) to `foot`, ledges and all; returns `a` at the foot. `k` scales every run. */
  lay(a: number, y: number, foot: number, k: number): number {
    let b = bedAt(y - this.dip - 1e-3);
    const ledge = this.small.big.ledge;
    while (y > foot + 1e-3) {
      const lo = b > 0 ? Math.max(foot, BEDS[b]!.y + this.dip) : foot;
      a += BEDS[b]!.run * (y - lo) * k * (isHard(b) ? 1 : ledge[b]!);
      y = lo;
      this.push(a, y);
      b = Math.max(0, b - 1);
    }
    return a;
  }

  /** The two faces of the buttress's storey `st`, about its line: metres out, at a height in the rock. */
  private prow(st: number, hh: number): number {
    const { prow } = this.small.big;
    const f = this.field;
    const d = this.u - prow[st * 4]!;
    const k = prow[st * 4 + (d < 0 ? 1 : 2)]!;
    // (as much out as in, over the width of it; and no deeper than the ground before it will take)
    const most = 2.2 + f.j1 * 0.17;
    const p = clamp(k * (f.j1 * 0.24 - Math.abs(d)), -most, most) * Math.min(1, f.stand) + prow[st * 4 + 3]! * (hh - STOREY_MID[st]!);
    return p > 0 ? p * f.lead : p;
  }

  /** How far the face stands proud of the profile at world height y, in course `ci`. */
  proud(y: number, ci: number): number {
    const c = this.small;
    const hh = y - this.dip;
    const co = COURSES[ci]!;
    const b = co.bed;
    const bed = BEDS[b]!;
    const top = bedTop(b);
    const st = STOREY[b]!;
    let p = c.big.off[st]! + c.off[ci]! - this.crack + this.prow(st, hh);
    p += c.lean[ci]! * (hh - co.y);
    const s = Math.min(1, 0.35 + 0.65 * this.field.stand);
    if (isHard(b)) {
      // a cap stands out whole; a thick bed has a brow
      if (top - bed.y < 10) p += bed.lip * s;
      else if (hh > top - 2.6) p += bed.lip * s;
      // and its foot is worn where the soft bed under it went first
      if (b > 0 && !isHard(b - 1) && hh < bed.y + 2.2) p += BEDS[b - 1]!.lip * 0.6 * s;
      const arch = c.big.arch;
      const D = arch[b * 4]!;
      if (D > 0) {
        const q = ((this.u - arch[b * 4 + 1]!) / arch[b * 4 + 2]!) ** 2 + ((hh - bed.y) / arch[b * 4 + 3]!) ** 2;
        if (q < 1) p -= D * Math.sqrt(1 - q);
      }
    } else if (hh > top - Math.min(2.4, (top - bed.y) * 0.5)) p += bed.lip * s;
    // (a spire has no room for a ledge: there the soft bed is a neck)
    else if (this.field.spire) p += bed.lip * 0.55;
    return p;
  }

  /** Height the top is broken off here. */
  get drop(): number {
    return this.small.drop + this.small.big.drop;
  }
}

/** A number of the block's own, 0 to 1: the column a place is in on this wall, and the course. */
export function blockTone(f: Field, x: number, z: number, y: number): number {
  const c = smallAt(f, x, z);
  return hash1(Math.imul(c.slab || c.id, 2749) ^ Math.imul(courseAt(y - dip(x, z)) + 3, 0x51ed270b));
}

/** The course a height in the rock falls in: a table, four to the metre. */
const RES = 8;
const courseTable = new Uint8Array(560 * RES);
{
  let c = 0;
  for (let i = 0; i < courseTable.length; i++) {
    const y = i / RES;
    while (c + 1 < NC && COURSES[c + 1]!.y <= y) c++;
    courseTable[i] = c;
  }
}
export function courseAt(hh: number): number {
  return courseTable[clamp(Math.floor(hh * RES), 0, courseTable.length - 1)]!;
}

/** The run of the table's beds from `top` down to `foot`, metres: what `lay` adds to `a` with every ledge its own width. */
export function runOf(top: number, foot: number): number {
  let r = 0;
  for (let b = 0; b < NB; b++) r += BEDS[b]!.run * Math.max(0, Math.min(top, bedTop(b)) - Math.max(foot, b ? BEDS[b]!.y : -1e9));
  return r;
}

// ------------------------------------------------------------------- scree

/** A cone of fallen rock against the foot of a wall. */
export interface Cone {
  x: number;
  z: number;
  /** Height of its point and how fast it falls away. */
  y: number;
  slope: number;
  /** Its foot. */
  y0: number;
}
