// Where the mark for a quest step goes: on the thing its words ask for, not on
// the middle of the place it is in. The cage, not the platform it stands by;
// the pack, not the trail that leads to it (marks.test.ts holds every step to
// it). A step's `where` still says which of several: the end of the line, the
// pack nearest to it.
//
// Pure tables, so tests can ask without a world. The running game adds what
// only it knows through `MarkWorld`: who is still standing, and what is lying
// on the ground.
import type { V3 } from '../../core/events';
import { trackPath } from '../../world/layout';
import { galleryPath } from '../../world/mines';
import { POIS, type Poi } from '../../world/pois';
import { LONGROPE, PRUITT_LINE } from '../../world/place-data';
import { LARIAT_ANCHORS, LARIAT_POSTS } from '../../world/lariat';
import { CART } from '../carts-logic';
import { ACTIVITIES } from '../data/activities';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { getEnemy, raresOf } from '../data/enemies';
import { LOOT } from '../data/loot';
import { SPAWNS } from '../data/spawns';
import type { ObjectiveDef } from '../defs';
import { DUELS } from '../duel-logic';
import type { SpawnDef } from '../mobs/mobs';
import { LIFTS, MISSION_DOOR } from '../ride-solids';
import { SCRIPT_SPOTS } from '../rpg/logic';
import { pickupAt, questPostAt } from '../rpg/posts';

export interface Mark {
  x: number;
  z: number;
  y?: number;
}

/** What the running game knows and the tables do not. */
export interface MarkWorld {
  /** Where the one from this spawn stands; null if it is down or not to be met now; undefined if it is only not up yet. */
  foe?: (spawnId: string) => V3 | null | undefined;
  /** A quest item lying in a bag on the ground. */
  drop?: (item: string) => V3 | undefined;
  /** Something a set piece or a happening has running, by its key. */
  running?: (key: string) => V3 | undefined;
  /** The drifter stands on the ground, not on the train. */
  ashore?: () => boolean;
}

/** Steps done on the train, and where it can be boarded again by whoever came off it: it eases through the Halt on every lap, and waits at Underhalt. */
const ON_TRAIN: Record<string, string> = {
  'train:engine': 'brasscap_halt', boss_bess: 'brasscap_halt', throttle_key: 'brasscap_halt', 'train:captured': 'brasscap_halt', 'scene:cord': 'brasscap_halt',
  'queen:driven_off': 'underhalt', boss_silver_queen: 'underhalt',
};
export function boardsAt(o: ObjectiveDef): string | undefined {
  if (o.type === 'kill') return typeof o.enemy === 'string' ? ON_TRAIN[o.enemy] : undefined;
  if (o.type === 'collect') return ON_TRAIN[o.item];
  return o.type === 'event' ? ON_TRAIN[o.key ?? o.event] : undefined;
}

const POI_BY_ID = new Map(POIS.map((p) => [p.id, p]));
const ALL: readonly SpawnDef[] = [...SPAWNS, ...DUNGEON_SPAWNS];
/** A hunt's mark goes to a pack this near the place it names, or stays on the place. */
const HUNT = 130;

const spot = (s: { x: number; z: number; y?: number }): Mark => ({ x: s.x, z: s.z, ...(s.y !== undefined ? { y: s.y } : {}) });

/** Everyone a hunt could mean, nearest to the place it names first. */
const hunted = new WeakMap<ObjectiveDef, readonly SpawnDef[]>();
export function huntSpawns(o: ObjectiveDef, enemies: readonly string[], place: Poi | undefined, region?: string): readonly SpawnDef[] {
  let list = hunted.get(o);
  if (!list) {
    const kinds = new Set(enemies);
    for (const e of enemies) for (const r of raresOf(e)) kinds.add(r.id);
    const far = (s: SpawnDef): number => (place ? Math.hypot(s.x - place.x, s.z - place.z, s.y !== undefined && place.y !== undefined ? s.y - place.y : 0) : 0);
    list = ALL.filter((s) => kinds.has(s.def) && (!region || s.id.startsWith(region + '.')) && far(s) <= HUNT).sort((a, b) => far(a) - far(b));
    hunted.set(o, list);
  }
  return list;
}

function hunt(o: ObjectiveDef, enemies: readonly string[], place: Poi | undefined, w: MarkWorld, region?: string): Mark | undefined {
  // one who only fights on the clock: where they stand to be called out
  const duel = DUELS.find((d) => enemies.includes(d.enemy));
  if (duel) return spot(duel.foe);
  const list = huntSpawns(o, enemies, place, region);
  for (const s of list) {
    const at = w.foe?.(s.id);
    if (at === null) continue;
    return spot(at ?? s);
  }
  return list[0] ? spot(list[0]) : undefined;
}

/** Who can be roped out of the saddle for quest 7's step (an event, not a kill). */
export const ROPED: readonly string[] = ['tin_rider', 'roughrider_captain'];

/** The point of the line nearest a place: where the train is boarded there. */
const track = new Map<string, Mark>();
function onTrack(p: Poi): Mark {
  let m = track.get(p.id);
  if (!m) {
    const path = trackPath();
    const q: [number, number, number] = [0, 0, 0];
    let bd = Infinity;
    m = spot(p);
    for (let s = 0; s < path.length; s++) {
      path.at(s, q);
      const d = Math.hypot(q[0] - p.x, q[2] - p.z);
      if (d < bd) {
        bd = d;
        m = { x: q[0], y: q[1], z: q[2] };
      }
    }
    track.set(p.id, m);
  }
  return m;
}

/** The mark for a step, or undefined where the place itself is the mark (or there is none). */
export function markFor(o: ObjectiveDef, w: MarkWorld = {}, from?: V3 | null): Mark | undefined {
  const place = 'where' in o && o.where ? POI_BY_ID.get(o.where) : undefined;
  const back = boardsAt(o);
  if (back && w.ashore?.()) return onTrack(POI_BY_ID.get(back)!);
  switch (o.type) {
    case 'kill':
      if (from && w.foe && o.region === 'lazy_k' && o.where === 'lazy_k') {
        // The two lines close separately. Point at the nearest standing man,
        // even if he is still shooting at the house on the other side.
        let nearest: V3 | undefined, best = Infinity;
        for (const s of huntSpawns(o, Array.isArray(o.enemy) ? o.enemy : [o.enemy], place, o.region)) {
          if (!s.id.startsWith('lazy_k.siege_')) continue;
          const p = w.foe(s.id);
          if (!p) continue;
          const d = Math.hypot(p.x - from.x, p.z - from.z);
          if (d < best) { best = d; nearest = p; }
        }
        if (nearest) return spot(nearest);
      }
      return hunt(o, Array.isArray(o.enemy) ? o.enemy : [o.enemy], place, w, o.region);
    case 'interact':
      if (o.id === 'mission_gate') return { x: MISSION_DOOR.x + 0.9, y: MISSION_DOOR.y, z: MISSION_DOOR.z };
      return place && questPostAt(o.id, place);
    case 'collect': {
      const lying = o.item === 'lazy_k_deed' ? w.running?.('foreman:caught') : w.drop?.(o.item);
      if (lying) return spot(lying);
      const from = LOOT.filter((t) => [...t.rolls, ...(t.oneOf ?? [])].some((e) => e.id === o.item)).map((t) => t.id);
      if (!from.length) return place && pickupAt(o.item, place);
      return hunt(o, from.filter((id) => getEnemy(id)), place, w);
    }
    case 'event': {
      if (o.event === 'activity:finished') {
        const a = ACTIVITIES.find((x) => x.id === o.key);
        return a && spot(a.start);
      }
      if (o.event === 'duel:finished') {
        const d = DUELS.find((x) => x.id === o.key);
        return d && spot(d.foe);
      }
      if (o.event === 'train:boarded' && place) return onTrack(place);
      if (o.event === 'happening:ended' && o.key) {
        const now = w.running?.(o.key);
        return now && spot(now);
      }
      if (o.event === 'ride:ended') {
        if (o.key === 'zipline' && place) {
          // under the top end of whichever wire is nearer
          const far = (t: readonly number[]): number => Math.hypot(t[0]! - place.x, t[2]! - place.z);
          const [x, , z] = far(LONGROPE.top) < far(PRUITT_LINE.top) ? LONGROPE.top : PRUITT_LINE.top;
          return { x, z };
        }
        const l = LIFTS.find((x) => x.id === o.key);
        if (l) {
          // the cage itself, at the landing the step is about
          const y = place?.y ?? l.stops.at(-1)!;
          return { x: l.x, z: l.z, y: l.stops.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)) };
        }
        if (o.key === 'ore_cart') {
          const p: [number, number, number] = [0, 0, 0];
          galleryPath('ore_line').at(CART.top, p);
          return { x: p[0], y: p[1], z: p[2] };
        }
      }
      if (o.event === 'script' && o.key) {
        const now = w.running?.(o.key);
        if (now) return spot(now);
        if (o.key === 'lariat:post') return spot(LARIAT_POSTS[0]!);
        if (o.key === 'lariat:anchor') {
          const [x, y, z] = LARIAT_ANCHORS[0]!.foot;
          return { x, y, z };
        }
        if (o.key === 'lariat:unhorse') return hunt(o, ROPED, place, w);
        const with_ = SCENE_AT[o.key];
        if (with_) {
          const s = SCRIPT_SPOTS[with_]!;
          const p = POI_BY_ID.get(s.poi)!;
          return { x: p.x + s.dx, z: p.z + s.dz, ...(p.y !== undefined ? { y: p.y } : {}) };
        }
        // (the knock comes in the cage)
        if (o.key === 'scene:knock') return spot(LIFTS.find((l) => l.id === 'consolidated_cage')!);
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

/** Scenes that begin beside somebody: where they are for it. */
const SCENE_AT: Record<string, string> = { 'scene:rim': 'amos_rim', 'scene:dollar': 'amos_porch' };
