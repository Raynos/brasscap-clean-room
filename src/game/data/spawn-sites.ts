// Where an enemy may stand: the placement rules for src/game/data/spawns.ts,
// shared by its test and by any tool that wants to vet a spot. Pure: the
// heightmap is passed in (load it in Node with world/heightfield.node.ts).
import type { HeightField } from '../../world/heightfield';
import { RAIL_Y, trackPath } from '../../world/layout';
import { POIS } from '../../world/pois';
import { ROADS } from '../../world/roads';

export const TOWN = { x: 228, z: 84, r: 70 };
/** Clear radius round hitching posts and NPC camps (travel: true). */
export const TRAVEL_CLEAR = 14;
/** Clear radius round trailheads, where the player arrives. */
export const TRAILHEAD_CLEAR = 16;
/** Clear radius round NPCs who stand outside town at a non-travel place. */
export const NPC_CLEAR = 20;
const NPC_PLACES = ['pruitt_homestead', 'race_start'];
/**
 * Brasscap Halt is the canyon's safe hub: nothing spawns within sight of the
 * platform (centre ~(260, 205)) or the Long Drop foot (258, 187).
 */
export const HALT_HUB = { x: 262, z: 200 };
export const HALT_CLEAR = 60;
/** The rule is for the canyon floor round the Halt; ledges far above it are another level. */
const HALT_LEVEL = 60;

export const MAX_SLOPE = 35;
export const RIVER_DRY = 9.2;
export const RAIL_CLEAR = 3;
export const ROAD_CLEAR_BEAST = 4;
/**
 * A spawn with an explicit y must sit on the open-sky surface there: never
 * more than Y_BELOW under it (mobs find the ground from 1.3 m above their
 * feet) and at most Y_ABOVE over it (they settle onto it). Anything else is
 * an overhang, a wall, or the wrong level.
 */
export const Y_BELOW = 0.5;
export const Y_ABOVE = 3;
/** Ground lower than this is canyon, bench or side canyon: y must be given. */
export const NEEDS_Y_BELOW = 240;

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Horizontal distance to the rails (open and tunnel alike). */
export function railDist(x: number, z: number): number {
  const p = trackPath().pts;
  let best = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    best = Math.min(best, segDist(x, z, a[0], a[2], b[0], b[2]));
  }
  return best;
}

/** Horizontal distance to the nearest road centre line. */
export function roadCentreDist(x: number, z: number): number {
  let best = Infinity;
  for (const r of ROADS) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i]!;
      const b = r.pts[i + 1]!;
      best = Math.min(best, segDist(x, z, a[0], a[1], b[0], b[1]));
    }
  }
  return best;
}

/** Distance to the edge of main street (negative on it). */
export function mainStreetEdge(x: number, z: number): number {
  const ms = ROADS.find((r) => r.id === 'main_street')!;
  return segDist(x, z, ms.pts[0]![0], ms.pts[0]![1], ms.pts[1]![0], ms.pts[1]![1]) - ms.width / 2;
}

export interface Site {
  x: number;
  z: number;
  y?: number;
}

/** Rules that need no heightmap: the zone, town, posts, trailheads, NPCs. */
export function placeProblems(s: Site): string[] {
  const out: string[] = [];
  if (s.x < 2 || s.x > 498 || s.z < 2 || s.z > 498) out.push('outside the zone');
  const dTown = Math.hypot(s.x - TOWN.x, s.z - TOWN.z);
  if (dTown < TOWN.r) out.push(`in Brasscap (${dTown.toFixed(0)} m from the centre)`);
  if (mainStreetEdge(s.x, s.z) < 10) out.push('on Main Street');
  const dHalt = Math.hypot(s.x - HALT_HUB.x, s.z - HALT_HUB.z);
  if (s.y !== undefined && s.y < HALT_LEVEL && dHalt < HALT_CLEAR) out.push(`${dHalt.toFixed(1)} m from Brasscap Halt (safe hub)`);
  for (const p of POIS) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (p.travel && d < TRAVEL_CLEAR) out.push(`${d.toFixed(1)} m from hitching post ${p.id}`);
    if (p.kind === 'trailhead' && d < TRAILHEAD_CLEAR) out.push(`${d.toFixed(1)} m from ${p.id}`);
    if (NPC_PLACES.includes(p.id) && d < NPC_CLEAR) out.push(`${d.toFixed(1)} m from NPC at ${p.id}`);
  }
  return out;
}

/** Rules that read the baked ground: height, slope, river, rail, roads. */
export function groundProblems(hf: HeightField, s: Site, beast: boolean): string[] {
  const out: string[] = [];
  const top = hf.heightAt(s.x, s.z);
  if (s.y === undefined) {
    if (top < NEEDS_Y_BELOW) out.push(`no y given but the ground is low (${top.toFixed(1)})`);
  } else if (s.y < top - Y_BELOW || s.y > top + Y_ABOVE) {
    out.push(`y ${s.y} but the open-sky surface is ${top.toFixed(1)} (overhang, wall or wrong level)`);
  }
  const g = s.y ?? top;
  const slope = hf.slopeAt(s.x, s.z, 1.5);
  if (slope > MAX_SLOPE) out.push(`slope ${slope.toFixed(0)}°`);
  if (top < RIVER_DRY) out.push(`in the river (ground ${top.toFixed(1)})`);
  if (Math.abs(g - RAIL_Y) < 10 && railDist(s.x, s.z) < RAIL_CLEAR) out.push(`${railDist(s.x, s.z).toFixed(1)} m from the rails`);
  if (beast && g > 200 && roadCentreDist(s.x, s.z) < ROAD_CLEAR_BEAST) out.push(`beast ${roadCentreDist(s.x, s.z).toFixed(1)} m from a road`);
  return out;
}
