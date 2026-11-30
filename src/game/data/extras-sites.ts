// Where the optional content may stand: collectibles, chests, happening sites,
// activity props. Shared by the data tests and any tool that vets a spot.
// Pure: the heightmap is passed in (load it in Node with
// world/heightfield.node.ts).
//
// A good spot is on reachable, open, dry ground: inside the cube, a slope
// under 30°, above the river, clear of the rails, out of Brasscap's
// buildings, and part of a walkable stretch of ground big enough to arrive
// at on foot (not a spire top or a one-cell ledge).
import type { HeightField } from '../../world/heightfield';
import { RAIL_Y, RIVER_Y } from '../../world/layout';
import { railDist } from './spawn-sites';

export interface ExtraSite {
  x: number;
  z: number;
  /** Feet height where the ground is low (canyon, bench); omit on the mesa tops. */
  y?: number;
}

/** Steepest ground anything may stand on. */
export const SITE_MAX_SLOPE = 30;
/** Ground must be this far above the water surface. */
export const SITE_DRY = RIVER_Y + 1;
/** Clear of the rails (centre line, metres). */
export const SITE_RAIL_CLEAR = 3.5;
/** Ground lower than this needs an explicit y (same rule as spawns). */
export const SITE_NEEDS_Y_BELOW = 240;
/** A given y may sit at most this far under / over the open-sky surface. */
export const SITE_Y_BELOW = 0.5;
export const SITE_Y_ABOVE = 3;
/** A walkable patch must be at least this many 2 m cells to count as reachable. */
export const SITE_MIN_PATCH = 300;

/**
 * Brasscap's buildings and yards as keep-out shapes, mirrored from
 * world/places/brasscap.ts (a front at x/z facing `yaw`, `w` wide, `d` deep,
 * with a `deck` boardwalk in front). Circles are the town's own keep-outs.
 */
export interface Footprint {
  name: string;
  x: number;
  z: number;
  yaw: number;
  w: number;
  d: number;
  deck: number;
}
const E = Math.PI / 2;
const W = -Math.PI / 2;
const S = 0;
const N = Math.PI;

export const TOWN_FOOTPRINTS: Footprint[] = [
  { name: 'sheriff', x: 217.4, z: 58, yaw: E, w: 9, d: 9, deck: 2.6 },
  { name: 'mesa house', x: 217.4, z: 78, yaw: E, w: 11, d: 11, deck: 2.6 },
  { name: 'gunsmith', x: 217.4, z: 89.5, yaw: E, w: 8, d: 9, deck: 2.6 },
  { name: 'doc', x: 217.4, z: 107, yaw: E, w: 8, d: 8, deck: 2.6 },
  { name: 'undertaker', x: 217.4, z: 118.5, yaw: E, w: 8.5, d: 9, deck: 2.6 },
  { name: 'telegraph', x: 238.6, z: 52, yaw: W, w: 8, d: 8, deck: 2.6 },
  { name: 'bank', x: 238.6, z: 61.8, yaw: W, w: 9, d: 10, deck: 2.6 },
  { name: 'saloon', x: 238.6, z: 75.2, yaw: W, w: 14, d: 13, deck: 2.6 },
  { name: 'mercantile', x: 238.6, z: 98, yaw: W, w: 11, d: 11, deck: 2.6 },
  { name: 'assay', x: 238.6, z: 109.6, yaw: W, w: 8, d: 8, deck: 2.6 },
  { name: 'depot', x: 238.6, z: 121.6, yaw: W, w: 12, d: 10, deck: 2.6 },
  { name: 'livery', x: 203, z: 110, yaw: E, w: 12, d: 14, deck: 0 },
  { name: 'shack 13', x: 200, z: 56, yaw: S, w: 7, d: 6, deck: 1.6 },
  { name: 'shack 14', x: 198, z: 80, yaw: E, w: 8, d: 6, deck: 1.6 },
  { name: 'shack 15', x: 262, z: 62, yaw: W, w: 6, d: 6, deck: 1.6 },
  { name: 'shack 16', x: 264, z: 104, yaw: N, w: 7, d: 6, deck: 1.6 },
  { name: 'shack 17', x: 256, z: 124, yaw: W, w: 8, d: 6, deck: 1.6 },
  { name: 'shack 18', x: 208, z: 132, yaw: S, w: 6, d: 6, deck: 1.6 },
  { name: 'shack 19', x: 246, z: 36, yaw: S, w: 7, d: 6, deck: 1.6 },
];

/** Round keep-outs: yards, the water tower, camps, the well, wagons. */
export const TOWN_KEEP_CIRCLES: { name: string; x: number; z: number; r: number }[] = [
  { name: 'water tower', x: 240, z: 41, r: 5 },
  { name: 'well', x: 228, z: 88, r: 2 },
  { name: 'drover camp', x: 264, z: 28, r: 8 },
  { name: 'miners camp', x: 192, z: 92, r: 8 },
  { name: 'windmill', x: 188, z: 122, r: 4 },
  { name: 'wagon', x: 224.2, z: 100.5, r: 2.5 },
  { name: 'wagon', x: 232.6, z: 117, r: 2.5 },
  { name: 'wagon', x: 243, z: 132, r: 2.5 },
  { name: 'bounty board', x: 221.2, z: 64.2, r: 1.8 },
];

/** The livery corral (fenced rectangle west of town). */
export const CORRAL = { x0: 183, x1: 207, z0: 118, z1: 133 };

/**
 * Canyon works (world/places/canyon.ts): Brasscap Halt's platform, stairs and
 * water tower, the Long Drop's landing on the floor, and its pier on the rim.
 */
export const CANYON_KEEP_CIRCLES: { name: string; x: number; z: number; r: number }[] = [
  { name: 'Brasscap Halt', x: 260, z: 205, r: 22 },
  { name: 'Long Drop landing', x: 258, z: 187, r: 9 },
];
export const LONG_DROP_PIER = { x0: 254, x1: 262, z0: 156, z1: 190 };

/** Name of the building whose footprint (plus `pad` metres) holds the point, or ''. */
export function inBuilding(x: number, z: number, pad = 0.8): string {
  for (const k of CANYON_KEEP_CIRCLES) if (Math.hypot(x - k.x, z - k.z) < k.r) return k.name;
  const p = LONG_DROP_PIER;
  if (x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad) return 'the Long Drop pier';
  for (const f of TOWN_FOOTPRINTS) {
    // into the footprint's frame: local +z points out of the front
    const dx = x - f.x;
    const dz = z - f.z;
    const c = Math.cos(f.yaw);
    const s = Math.sin(f.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= f.w / 2 + 0.5 + pad && lz >= -f.d - pad && lz <= f.deck + pad) return f.name;
  }
  for (const k of TOWN_KEEP_CIRCLES) if (Math.hypot(x - k.x, z - k.z) < k.r) return k.name;
  if (x > CORRAL.x0 && x < CORRAL.x1 && z > CORRAL.z0 && z < CORRAL.z1) return 'corral';
  return '';
}

/** Connected walkable ground on the bake grid, for the "reachable" rule. */
export class WalkPatches {
  /** Patch id per cell (-1 = too steep to stand). */
  readonly id: Int32Array;
  /** Cells per patch id. */
  readonly size: number[] = [];

  constructor(readonly hf: HeightField) {
    const { nx, nz, cell } = hf.grid;
    const H = hf.heights;
    // a step to a neighbour cell is walkable up to ~48° (the controller climbs 54°)
    const maxStep = Math.tan((48 * Math.PI) / 180) * cell;
    this.id = new Int32Array(nx * nz).fill(-2);
    const queue = new Int32Array(nx * nz);
    for (let start = 0; start < nx * nz; start++) {
      if (this.id[start] !== -2) continue;
      const pid = this.size.length;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      this.id[start] = pid;
      while (head < tail) {
        const i = queue[head++]!;
        const ix = i % nx;
        const iz = (i - ix) / nx;
        const h = H[i]!;
        for (let k = 0; k < 4; k++) {
          const jx = ix + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const jz = iz + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
          const j = jz * nx + jx;
          if (this.id[j] !== -2 || Math.abs(H[j]! - h) > maxStep) continue;
          this.id[j] = pid;
          queue[tail++] = j;
        }
      }
      this.size.push(tail);
    }
  }

  /** Cells in the walkable patch under (x, z). */
  patchSize(x: number, z: number): number {
    const g = this.hf.grid;
    const ix = Math.round((x - g.x0) / g.cell);
    const iz = Math.round((z - g.z0) / g.cell);
    if (ix < 0 || iz < 0 || ix >= g.nx || iz >= g.nz) return 0;
    const pid = this.id[iz * g.nx + ix]!;
    return pid >= 0 ? this.size[pid]! : 0;
  }
}

export interface SiteOpts {
  /** Beside the track on purpose (trackside bottles): only keep off the rails. */
  trackside?: boolean;
  /** Steeper ground allowed (a cairn on a talus slope). */
  maxSlope?: number;
  /** Allowed inside Brasscap's buildings (never, so far). */
  indoors?: boolean;
}

/** Everything wrong with a spot, read from the baked ground ([] = fine). */
export function extraSiteProblems(hf: HeightField, patches: WalkPatches | null, s: ExtraSite, o: SiteOpts = {}): string[] {
  const out: string[] = [];
  if (s.x < 2 || s.x > 498 || s.z < 2 || s.z > 498) out.push('outside the zone');
  const top = hf.heightAt(s.x, s.z);
  if (s.y === undefined) {
    if (top < SITE_NEEDS_Y_BELOW) out.push(`no y given but the ground is low (${top.toFixed(1)})`);
  } else if (s.y < top - SITE_Y_BELOW || s.y > top + SITE_Y_ABOVE) {
    out.push(`y ${s.y} but the open-sky surface is ${top.toFixed(1)}`);
  }
  const g = s.y ?? top;
  const slope = hf.slopeAt(s.x, s.z, 1.5);
  if (slope > (o.maxSlope ?? SITE_MAX_SLOPE)) out.push(`slope ${slope.toFixed(0)}°`);
  if (top < SITE_DRY) out.push(`in the river (ground ${top.toFixed(1)})`);
  if (Math.abs(g - RAIL_Y) < 10) {
    const rd = railDist(s.x, s.z);
    if (rd < SITE_RAIL_CLEAR) out.push(`${rd.toFixed(1)} m from the rails`);
  }
  if (!o.indoors) {
    const b = inBuilding(s.x, s.z);
    if (b) out.push(`inside ${b}`);
  }
  if (patches) {
    const n = patches.patchSize(s.x, s.z);
    if (n < SITE_MIN_PATCH) out.push(`unreachable (walkable patch of ${n} cells)`);
  }
  return out;
}

/** Nearest good spot within `r` metres of (x, z) (a probe for authoring), or null. */
export function nearestGoodSite(hf: HeightField, patches: WalkPatches | null, x: number, z: number, r = 12, o: SiteOpts = {}, low = false): ExtraSite | null {
  for (let rr = 0; rr <= r; rr += 1) {
    const n = rr === 0 ? 1 : Math.ceil(rr * 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = Math.round((x + Math.cos(a) * rr) * 2) / 2;
      const pz = Math.round((z + Math.sin(a) * rr) * 2) / 2;
      const top = hf.heightAt(px, pz);
      const s: ExtraSite = low || top < SITE_NEEDS_Y_BELOW ? { x: px, z: pz, y: Math.round(top * 10) / 10 + 0.1 } : { x: px, z: pz };
      if (extraSiteProblems(hf, patches, s, o).length === 0) return s;
    }
  }
  return null;
}
