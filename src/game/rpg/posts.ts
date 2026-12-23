// The hitching posts: where each stands, where a ride to it (or a waking, or
// an unstuck back to it) sets the drifter down, and which one a drifter wakes
// at. Pure: the POIs and a height function, so tests check every post's spot
// is open ground in the world as built (docs/SAVES.md).
import { POIS, type Poi } from '../../world/pois';import type { SaveData } from '../defs';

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

/** Quest interact ids → where their stand-in post goes (POI + offset, metres). */
export const QUEST_POSTS: Record<string, { dx: number; dz: number; label: string }> = {
  // at the door of the cage on Ma Hobb's wharf (world/places/houses.ts)
  wen_cage: { dx: 5.2, dz: -2.5, label: 'Cut Wen Li loose' },
  // at the Pump House driver's stand, the bare valve spindle (world/places/mines-north.ts): (304.9, 57.95) off pump_house (300, 60)
  main_pump: { dx: 4.9, dz: -2.05, label: 'Fit the valve wheel' },
  // on the platform side of the points lever, a metre clear of its collider at (335, 474) and 3.6 m from the middle of the rails
  deep_line_points: { dx: 4.8, dz: 2.9, label: 'Throw the points' },
  wire_splice_hill: { dx: 2, dz: -2.5, label: 'Splice the wire' },
  boot_hill_ossuary: { dx: -3, dz: -4, label: 'Lay the lockets to rest' },
  // at the foot of the spire, on the level: up on it nobody can stand
  wire_splice_needles: { dx: -4, dz: 8, label: 'Splice the wire' },
  hollis_cellar_door: { dx: 4, dz: -2, label: 'Open the storm cellar' },
  gate_rock_powder: { dx: -4.4, dz: 4.6, label: 'Light the powder store' },
  // in the Singing Cave itself (world/mines.ts singing_cave, floor 13), facing the hole that sings, not by the Sump
  singing_cave: { dx: -55.5, dz: 34.6, label: 'Listen at the cave' },
  section_crew_tags: { dx: 3, dz: -2, label: 'Search for the tags' },
};
/** Where a quest post without a line above goes. */
export const POST_OFFSET = { dx: 2, dz: 2 };

interface At {
  x: number;
  z: number;
  y?: number;
}
const off = (p: Poi, dx: number, dz: number): At => ({ x: p.x + dx, z: p.z + dz, ...(p.y !== undefined ? { y: p.y } : {}) });

/** Where a quest's post stands. */
export function questPostAt(id: string, p: Poi): At {
  const o = QUEST_POSTS[id] ?? POST_OFFSET;
  return off(p, o.dx, o.dz);
}

/** Where a quest's thing to pick up lies: a little off the place, so it is not inside whatever marks it. */
export function pickupAt(item: string, p: Poi): At {
  const a = pickupTurn(item);
  return off(p, Math.cos(a) * 4, Math.sin(a) * 4);
}
export function pickupTurn(item: string): number {
  let h = 0;
  for (let i = 0; i < item.length; i++) h = (h * 31 + item.charCodeAt(i)) | 0;
  return ((h >>> 0) % 360) * (Math.PI / 180);
}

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

type HomeSave = Pick<SaveData, 'discovered' | 'quests'>;

/**
 * The post that counts as found from the start. Brasscap's, but for the first
 * steps of quest 1 (the train, Sato, the lift) it is the Halt: Sato is down
 * there, the lift is not to be sent down until quest 6, and anybody put up in
 * town before then could never get back to them.
 */
export function homePost(save: Pick<SaveData, 'quests'>): 'brasscap' | 'brasscap_halt' {
  const q = save.quests.mq01;
  return q?.state === 'active' && q.objective <= 2 ? 'brasscap_halt' : 'brasscap';
}

/**
 * The post a drifter wakes at (a death, an unstuck that found nothing near):
 * the nearest found one to `from`, home's always counting (homePost). `from`
 * null or not finite: home. While home is the river bank, always home.
 */
export function wakePost(from: { x: number; y: number; z: number } | null, save: HomeSave): Poi {
  const { discovered } = save;
  let best = poiById.get(homePost(save))!;
  if (best.id !== 'brasscap' || !from || ![from.x, from.y, from.z].every(Number.isFinite)) return best;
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
