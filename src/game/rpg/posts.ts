// The hitching posts: where each stands, where a ride to it (or a waking, or
// an unstuck back to it) sets the drifter down, and which one a drifter wakes
// at. Pure: the POIs and a height function, so tests check every post's spot
// is open ground in the world as built (docs/SAVES.md).
import { POIS, type Poi } from '../../world/pois';

/** Hitching posts stand here relative to their POI (Brasscap uses its own rail on Main Street). */
export const TRAVEL_OFFSET = { dx: -3, dz: 3 };
/**
 * ...except where that is a spire's talus: the Needles' post stands out on the
 * level, looking at them; and at the Halt, whose post stands on the platform
 * (its point is at the ground under the deck, and a ride there ended in the boards).
 */
export const TRAVEL_AT: Record<string, { dx: number; dz: number; y?: number }> = { needles: { dx: -8, dz: 10 }, brasscap_halt: { dx: -3, dz: 3, y: 21.75 } };
/** Brasscap's hitching rail on Main Street. */
export const BRASSCAP_RAIL = { x: 221.7, z: 79 };

const poiById = new Map(POIS.map((p) => [p.id, p]));

/** Every POI with a hitching post. */
export const POSTS: readonly Poi[] = POIS.filter((p) => p.travel);

/** Where the post for `poiId` stands (x, z), or null for a place without one. */
export function postAt(poiId: string): { x: number; z: number } | null {
  const p = poiById.get(poiId);
  if (!p || !p.travel) return null;
  if (p.id === 'brasscap') return { ...BRASSCAP_RAIL };
  const at = TRAVEL_AT[p.id] ?? TRAVEL_OFFSET;
  return { x: p.x + at.dx, z: p.z + at.dz };
}

export interface TravelSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  post: { x: number; z: number };
}

/** Where the drifter stands after riding to the post at `poiId`: beside it, toward the place. */
export function travelSpotAt(poiId: string, heightAt: (x: number, z: number) => number, post = postAt(poiId)): TravelSpot | null {
  const p = poiById.get(poiId);
  if (!p) return null;
  const px = post?.x ?? p.x;
  const pz = post?.z ?? p.z;
  // beside the post, on the side toward the place itself
  const dx = p.x - px;
  const dz = p.z - pz;
  const d = Math.hypot(dx, dz) || 1;
  let x = px + (dx / d) * 2.2;
  let z = pz + (dz / d) * 2.2;
  if (p.y === undefined) {
    // under open sky the place may be a spire and that side of the post its
    // talus: stand on whichever side of the post is the level ground
    const toward = heightAt(x, z);
    let low = toward;
    let lx = x;
    let lz = z;
    for (let k = 1; k < 8; k++) {
      const a = Math.atan2(dx, dz) + (k * Math.PI) / 4;
      const cx = px + Math.sin(a) * 2.2;
      const cz = pz + Math.cos(a) * 2.2;
      const h = heightAt(cx, cz);
      if (h < low) {
        low = h;
        lx = cx;
        lz = cz;
      }
    }
    if (toward - low > 0.6) {
      x = lx;
      z = lz;
    }
  }
  const y = TRAVEL_AT[p.id]?.y ?? p.y ?? heightAt(x, z);
  return { x, y, z, yaw: Math.atan2(p.x - x, p.z - z), post: { x: px, z: pz } };
}

/**
 * The post a drifter wakes at (a death, an unstuck that found nothing near):
 * the nearest found one to `from`, Brasscap's always counting. `from` null or
 * not finite: Brasscap.
 */
export function wakePost(from: { x: number; y: number; z: number } | null, discovered: readonly string[]): Poi {
  let best = poiById.get('brasscap')!;
  if (!from || ![from.x, from.y, from.z].every(Number.isFinite)) return best;
  let bd = Infinity;
  for (const p of POSTS) {
    if (p.id !== 'brasscap' && !discovered.includes(p.id)) continue;
    const d = Math.hypot(p.x - from.x, p.z - from.z) + Math.abs((p.y ?? 250) - from.y) * 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}
