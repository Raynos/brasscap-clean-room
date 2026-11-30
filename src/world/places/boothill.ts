// Boot Hill: the vast graveyard ringing Mission Butte on the west mesa.
//
// Thousands of instanced markers stand in concentric, ragged arcs round the
// butte's foot (centre 92,236; the foot sits at r ≈ 45–48 all round), densest
// in the old east yard by the gate and thinning outward into the sage. Lanes
// are left clear so a horse can ride through: a ring lane that follows the
// gentle ground from the Graveyard Rim vista round the west and north, through
// the pass at the north-east foot and down to the Boot Hill yard, plus spokes
// out to the west trail head, the north-west mesa and the Preacher.
import type { MeshBuilder } from '../../chars/build';
import { shade, type Col } from '../../chars/build';
import { fbm2, hash2, noise2 } from '../../core/noise';
import type { Dresser } from '../dress';
import { roadEdge } from '../roads';
import type { KeepOut } from '../scatter';

/** The butte the graveyard rings. */
const CX = 92;
const CZ = 236;

/** Clear lanes through the graves (centrelines, [x, z]); 3.6 m wide. */
export const BOOT_HILL_PATHS: [number, number][][] = [
  // the ring lane: Graveyard Rim vista, round the west and north, through the pass, down to the yard
  [
    [64, 280],
    [50, 268],
    [41, 252],
    [37, 236],
    [40, 218],
    [50, 201],
    [64, 188],
    [80, 181],
    [96, 179],
    [110, 184],
    [118, 191],
    [123, 196.5],
    [127, 201],
    [133, 206],
    [139, 212],
    [143, 220],
    [146, 229],
  ],
  // west spoke to the trail head
  [
    [47, 244],
    [24, 247],
    [8, 250],
  ],
  // north-west spoke toward the mesa camps
  [
    [58, 206],
    [44, 192],
    [30, 180],
  ],
  // south-west spoke toward the Preacher
  [
    [58, 270],
    [44, 284],
    [36, 292],
  ],
  // north spoke from the foot to the draw rim
  [
    [90, 191],
    [89, 168],
  ],
  // the yard to the Mission Gate, and the yard to the undertaker's ground
  [
    [146, 232],
    [131, 238.5],
  ],
  [
    [146, 232],
    [158, 238],
  ],
];
const PATH_HALF = 1.8;

/**
 * Spots that must stay free of markers: spawn points (boot_hill region),
 * epitaph crosses and other collectibles, containers, happening sites, the
 * fast-travel yard and the quest posts / pickup round it, the Mission Gate.
 */
const CLEAR: [number, number, number][] = [
  // spawns
  [39, 235.9, 1.6], [34.1, 241, 1.6], [29, 236.1, 1.6], [33.9, 231, 1.6], [34, 236, 2.2],
  [94.1, 175.1, 1.6], [99.7, 181.7, 1.6], [91.2, 183.3, 1.6],
  [160.2, 250.4, 1.6], [157.1, 256.3, 1.6], [155.2, 247.2, 1.6],
  [30, 175, 1.6], [26.1, 174.2, 1.6], [33.9, 175.8, 1.6],
  [164.6, 228.9, 1.6], [163.4, 223.1, 1.6], [164, 226, 2],
  // epitaph crosses (the game draws its own cross and mound there)
  [150, 236, 2], [141, 204, 2], [109.5, 183, 2], [70, 180, 2], [40, 205, 2], [36, 250, 2], [60, 285, 2], [100, 174, 2],
  // other collectibles and containers
  [160, 250, 1.5], [50, 280, 1.5], [138, 220, 1.5], [67.5, 278.5, 2.5], [160, 217, 2.5], [30, 230, 2],
  // happening sites: open ground for a fight
  [42, 216, 5], [48, 276, 5], [144, 216, 5], [186, 240, 5], [6, 318, 5], [6, 150, 5],
  // the Boot Hill yard: hitching post, Ignacio, the ossuary post, the key pickup
  [146, 232, 8], [143, 235, 2], [148, 233.4, 2], [143, 228, 2], [142.3, 230.4, 2],
  // the Mission Gate and the start of the way up (reserved for the gatehouse)
  [126.5, 238, 9],
  // the cemetery arch in the pass (reserved)
  [125, 198.4, 4],
  // the undertaker's ground (reserved)
  [161, 238, 6],
];

function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

function pathDist(x: number, z: number): number {
  let best = 1e9;
  for (const p of BOOT_HILL_PATHS) for (let i = 0; i < p.length - 1; i++) best = Math.min(best, segDist(x, z, p[i]![0], p[i]![1], p[i + 1]![0], p[i + 1]![1]));
  return best;
}

function cleared(x: number, z: number): boolean {
  for (const [cx, cz, r] of CLEAR) if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return true;
  return false;
}

// ---------------------------------------------------------------- the markers

const BLEACHED: Col = 0xb6ab97;
const GREYWOOD: Col = 0x8f8576;
const STONE: Col = 0xa29c92;
const EARTH: Col = 0x7a5a44;
const LEATHER: Col = 0x4a3222;
const HAT: Col = 0x3b2e25;

/** A low faceted grave mound running along local +z from z0 to z1 (6 tris). */
function mound(m: MeshBuilder, z0: number, z1: number, w: number, h: number, col: Col): void {
  const a = m.vert(-w, -0.05, z0, shade(col, 0.85), 0);
  const b = m.vert(w, -0.05, z0, shade(col, 0.85), 0);
  const c = m.vert(w, -0.05, z1, shade(col, 0.8), 0);
  const d = m.vert(-w, -0.05, z1, shade(col, 0.8), 0);
  const r0 = m.vert(0, h, z0 + 0.35, shade(col, 1.08), 0);
  const r1 = m.vert(0, h * 0.9, z1 - 0.35, col, 0);
  m.tri(a, r0, b); // head
  m.tri(c, r1, d); // foot
  m.quadI(b, r0, r1, c); // +x slope
  m.quadI(d, r1, r0, a); // -x slope
}

/** A timber cross, base at the origin, facing +z (24 tris). */
function cross(m: MeshBuilder, h: number, arm: number, t: number, col: Col, armTilt = 0): void {
  m.box(0, (h - 0.15) / 2, 0, t, h + 0.15, t * 0.85, col, 0);
  m.push().translate(0, h * 0.72, 0.005).rotate(0, 0, armTilt);
  m.box(0, 0, 0, arm, t * 0.9, t * 0.8, shade(col, 1.06), 0);
  m.pop();
}

/** A board or stone with a rounded top, as a 7-sided prism (22 tris). */
function roundTop(m: MeshBuilder, w: number, h: number, t: number, col: Col): void {
  const hw = w / 2;
  const prof: [number, number][] = [
    [-hw, -0.12],
    [hw, -0.12],
    [hw, h * 0.8],
    [hw * 0.7, h * 0.94],
    [0, h],
    [-hw * 0.7, h * 0.94],
    [-hw, h * 0.8],
  ];
  const f = prof.map(([x, y]) => m.vert(x, y, t / 2, col, 0));
  const b = prof.map(([x, y]) => m.vert(x, y, -t / 2, shade(col, 0.9), 0));
  for (let i = 1; i < 6; i++) {
    m.tri(f[0]!, f[i]!, f[i + 1]!);
    m.tri(b[0]!, b[i + 1]!, b[i]!);
  }
  for (let i = 1; i < 7; i++) {
    const j = (i + 1) % 7;
    m.quadI(f[i]!, b[i]!, b[j]!, f[j]!);
  }
}

/** A frustum without a bottom (10 tris): hat crowns. */
function crown(m: MeshBuilder, y0: number, y1: number, r0: number, r1: number, col: Col): void {
  const lo = [m.vert(-r0, y0, -r0, col, 0), m.vert(r0, y0, -r0, col, 0), m.vert(r0, y0, r0, col, 0), m.vert(-r0, y0, r0, col, 0)];
  const hi = [m.vert(-r1, y1, -r1, col, 0), m.vert(r1, y1, -r1, col, 0), m.vert(r1, y1, r1, col, 0), m.vert(-r1, y1, r1, col, 0)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quadI(lo[i]!, lo[j]!, hi[j]!, hi[i]!);
  }
  m.quadI(hi[0]!, hi[3]!, hi[2]!, hi[1]!);
}

const KINDS = ['bh_cross', 'bh_lean', 'bh_hat', 'bh_board', 'bh_stone', 'bh_boot'] as const;
type Kind = (typeof KINDS)[number];

function registerMarkers(d: Dresser): void {
  const FAR = 320; // whole rings still read from across the mesa
  // plain cross: 30 tris
  d.kind('bh_cross', (m) => {
    cross(m, 1.22, 0.6, 0.09, BLEACHED);
    mound(m, 0.15, 1.95, 0.42, 0.17, EARTH);
  }, 'none', true, FAR);
  // the old leaning cross, arm knocked askew, mound sunk: 30 tris
  d.kind('bh_lean', (m) => {
    m.push().rotate(0.09, 0, 0.2);
    cross(m, 1.15, 0.56, 0.085, GREYWOOD, -0.16);
    m.pop();
    mound(m, 0.2, 1.9, 0.4, 0.09, shade(EARTH, 0.92));
  }, 'none', true, FAR);
  // a gunman's cross: hat on the post, gun belt hung off the arm: 60 tris
  d.kind('bh_hat', (m) => {
    cross(m, 1.2, 0.6, 0.09, BLEACHED);
    m.push().translate(0, 1.2, 0).rotate(0.12, 0.4, -0.1);
    m.poly([[-0.3, 0.02, -0.26], [0.3, 0.02, -0.26], [0.36, 0, 0.0], [0.3, 0.02, 0.26], [-0.3, 0.02, 0.26], [-0.36, 0, 0]], HAT, 0, 0, true);
    crown(m, 0.0, 0.16, 0.13, 0.1, shade(HAT, 1.15));
    m.pop();
    m.push().translate(0.24, 0.62, 0.06).rotate(0, 0, 0.18);
    m.box(0, 0, 0, 0.06, 0.5, 0.025, LEATHER, 0.15);
    m.pop();
    mound(m, 0.15, 1.95, 0.42, 0.17, EARTH);
  }, 'none', true, FAR);
  // rounded headboard with a smudge of lettering: 40 tris
  d.kind('bh_board', (m) => {
    roundTop(m, 0.5, 0.86, 0.06, GREYWOOD);
    m.box(0, 0.52, 0.034, 0.3, 0.16, 0.01, shade(GREYWOOD, 0.55), 0);
    mound(m, 0.15, 1.95, 0.42, 0.15, EARTH);
  }, 'none', true, FAR);
  // stone slab on a plinth: 40 tris
  d.kind('bh_stone', (m) => {
    m.box(0, 0.02, 0, 0.62, 0.18, 0.24, shade(STONE, 0.85), 0);
    m.push().translate(0, 0.1, 0);
    roundTop(m, 0.5, 0.72, 0.13, STONE);
    m.pop();
    mound(m, 0.18, 1.95, 0.42, 0.12, shade(EARTH, 0.95));
  }, 'none', true, FAR);
  // a boot sticking up out of a shallow grave, a stick cross at its head: 54 tris
  d.kind('bh_boot', (m) => {
    mound(m, 0.15, 1.85, 0.4, 0.2, shade(EARTH, 1.05));
    m.push().translate(0.08, 0.1, 1.45).rotate(-0.35, 0.3, 0.1);
    m.box(0, 0.17, 0, 0.12, 0.34, 0.14, LEATHER, 0.1);
    m.box(0, 0.36, 0.08, 0.11, 0.1, 0.3, shade(LEATHER, 0.85), 0.1);
    m.pop();
    m.push().rotate(0.05, 0, 0.1);
    cross(m, 0.8, 0.38, 0.05, GREYWOOD, 0.1);
    m.pop();
  }, 'none', true, FAR);
}

/** Sector density round the butte: densest in the east yard by the gate, thinner west. */
function sectorDensity(theta: number): number {
  // theta: 0 = east, +PI/2 = south (z), -PI/2 = north
  const east = Math.max(0, Math.cos(theta));
  return 0.85 + 0.15 * east;
}

/** Ground fit for a grave: gentle (2 m neighbours < 0.8 m apart), on the mesa top, not over a rim. */
function gentle(d: Dresser, x: number, z: number): number | null {
  const g = d.ground;
  const y = g.heightAt(x, z);
  if (y < 248.5 || y > 258) return null;
  const ex = g.heightAt(x + 1, z) - g.heightAt(x - 1, z);
  const ez = g.heightAt(x, z + 1) - g.heightAt(x, z - 1);
  if (Math.abs(ex) > 0.8 || Math.abs(ez) > 0.8) return null;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (g.heightAt(x + Math.cos(a) * 2, z + Math.sin(a) * 2) < y - 1.2) return null;
  }
  return y;
}

/** What the last build placed (for review tooling). */
export const BOOT_HILL_STATS = { markers: 0, byKind: {} as Record<string, number> };

function sowGraves(d: Dresser): void {
  const ROW = 2.2;
  const STEP = 1.2;
  const R0 = 47.2;
  const ROWS = 24; // out to r ≈ 98
  let n = 0;
  const byKind: Record<string, number> = {};
  for (let k = 0; k < ROWS; k++) {
    const rBase = R0 + k * ROW;
    const dTheta = STEP / rBase;
    const steps = Math.floor((Math.PI * 2) / dTheta);
    for (let i = 0; i < steps; i++) {
      const h = hash2(k * 7919 + 13, i * 104729 + 7);
      const h2 = hash2(i * 31 + 5, k * 17 + 3);
      const theta = -Math.PI + (i + (h - 0.5) * 0.18) * dTheta;
      // ragged rows: the arc wanders in and out, and each grave sits a little off it
      const r = rBase + 0.55 * noise2(theta * rBase * 0.09, k * 1.7) + (h2 - 0.5) * 0.3;
      const ux = Math.cos(theta);
      const uz = Math.sin(theta);
      const x = CX + ux * r;
      const z = CZ + uz * r;
      if (x < 2 || x > 498 || z < 2 || z > 498) continue;
      // density: rows near the foot full, thinning out into the sage; patchy
      const fall = r < 66 ? 1 : Math.max(0.12, 1 - (r - 66) / 34);
      const patch = 0.9 + 0.45 * fbm2(x / 14 + 3.1, z / 14 - 7.7, 2);
      const p = sectorDensity(theta) * fall * patch;
      if (hash2(i * 13 + k * 101, 991) > p) continue;
      if (pathDist(x, z) < PATH_HALF + 0.5) continue;
      if (roadEdge(x, z) < 1) continue;
      if (cleared(x, z)) continue;
      const y = gentle(d, x, z);
      if (y === null) continue;
      // which marker: the old east yard has boards and stones, the outer rows are crosses and boots
      const u = hash2(i * 3 + 1, k * 5 + 2);
      const east = Math.cos(theta) > 0.5 && r < 70;
      let kind: Kind;
      if (east) kind = u < 0.32 ? 'bh_cross' : u < 0.5 ? 'bh_lean' : u < 0.7 ? 'bh_board' : u < 0.9 ? 'bh_stone' : u < 0.96 ? 'bh_hat' : 'bh_boot';
      else if (r > 72) kind = u < 0.42 ? 'bh_cross' : u < 0.74 ? 'bh_lean' : u < 0.8 ? 'bh_board' : u < 0.86 ? 'bh_hat' : 'bh_boot';
      else kind = u < 0.46 ? 'bh_cross' : u < 0.7 ? 'bh_lean' : u < 0.82 ? 'bh_board' : u < 0.88 ? 'bh_stone' : u < 0.95 ? 'bh_hat' : 'bh_boot';
      // markers face out from the butte, mound behind them; a little yaw and lean each
      const yaw = Math.atan2(ux, uz) + (hash2(i, k * 3 + 11) - 0.5) * 0.3;
      const tilt = (hash2(i * 5 + 3, k + 77) - 0.5) * 0.14;
      const tint = 0.75 + 0.35 * hash2(i * 11 + 2, k * 13 + 5);
      const s = 0.9 + 0.2 * hash2(i + 41, k + 19);
      const sy = s * (0.92 + 0.22 * hash2(i + 7, k + 61));
      d.put(kind, x, y - 0.03, z, yaw, s, tint, sy, tilt);
      byKind[kind] = (byKind[kind] ?? 0) + 1;
      n++;
    }
  }
  BOOT_HILL_STATS.markers = n;
  BOOT_HILL_STATS.byKind = byKind;
}

/** Keep the scrub off the lanes only, as rectangles along each leg; it thins among the graves on its own. */
function keepLanes(keep: KeepOut[]): void {
  for (const p of BOOT_HILL_PATHS) {
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i]!;
      const [bx, bz] = p[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      keep.push({ x: (ax + bx) / 2, z: (az + bz) / 2, r: 0, hx: len / 2 + 0.5, hz: PATH_HALF * 0.75, yaw: Math.atan2(-uz, ux) });
    }
  }
}

export function buildBootHill(d: Dresser, keep: KeepOut[]): void {
  registerMarkers(d);
  sowGraves(d);
  keepLanes(keep);
}
