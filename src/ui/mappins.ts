// Map pins: the marks the full map adds on top of the named places. Who has
// work for you (or pay waiting), where the pastimes are, what you have found
// and where the named enemies you have put down come back. Pure: a SaveData
// and the quest log in, plain rows out (mappins.test.ts).

import { sheeted } from '../game/data/doors';
import { crossing, traveller } from '../game/boarding-logic';
import { ACTIVITIES } from '../game/data/activities';
import { getCollectible, getCollectSet, type CollectKind } from '../game/data/collectibles';
import { DUNGEON_SPAWNS } from '../game/data/dungeon-spawns';
import { getEnemy } from '../game/data/enemies';
import { NPCS } from '../game/data/npcs';
import { SPAWNS } from '../game/data/spawns';
import type { SaveData } from '../game/defs';
import { medalFor, type Medal } from '../game/extras/logic';
import type { IQuestLog, QuestMarker } from '../game/quests/types';
import { boardMarker, npcFlag, npcPlace, npcSpot } from '../game/rpg/logic';
import { POIS, type Poi } from '../world/pois';
import { namedKills } from './records';

export type PinKind =
  /** Gold "!": a quest to take. */
  | 'offer'
  /** Gold "?": a quest to hand in. */
  | 'handin'
  /** Grey "!": work you are too green for yet. */
  | 'low'
  | 'activity'
  /** A collectible already found. */
  | 'find'
  /** Where a named enemy you have beaten rides again. */
  | 'foe';

export interface MapPin {
  /** `npc:larkin`, `board`, `act:act_gallery`, `find:brass_cap_01`, `foe:elite_old_scratch`. */
  id: string;
  kind: PinKind;
  x: number;
  z: number;
  y?: number;
  name: string;
  /** One line for the detail card. */
  note: string;
  /** Icon drawn in the disc (activity, find, foe); quest pins draw their mark. */
  glyph: string;
  /** Activities: the medal of the best run. */
  medal: Medal;
}

/** The legend, in the order the map draws them (bottom first). */
export const PIN_KINDS: readonly PinKind[] = ['find', 'foe', 'activity', 'low', 'offer', 'handin'];

export const FIND_GLYPH: Record<CollectKind, string> = {
  cap: 'coin',
  novel: 'book',
  bone: 'tooth',
  vista: 'eye',
  epitaph: 'cross',
};

/** Glyph names a pin can carry (the map parses them once). */
export const PIN_GLYPHS: readonly string[] = ['aim', 'poster', ...Object.values(FIND_GLYPH)];

const poiById = new Map(POIS.map((p) => [p.id, p]));
const findPoi = (id: string): Poi | undefined => poiById.get(id);
const ACTIVITY_POIS = POIS.filter((p) => p.kind === 'activity');

/** An activity is on the map once you have run it or found a place nearby. */
const ACTIVITY_NEAR = 70;
/** An activity this close to an activity place is that place: no second mark. */
const SAME_SPOT = 16;

const PIN_OF: Partial<Record<QuestMarker, PinKind>> = { available: 'offer', ready: 'handin', low: 'low' };

type Quests = Pick<IQuestLog, 'marker' | 'board' | 'view'>;

/** Activities that start at (within SAME_SPOT of) a place. */
export function activitiesAt(x: number, z: number) {
  return ACTIVITIES.filter((a) => Math.hypot(a.start.x - x, a.start.z - z) <= SAME_SPOT);
}

/** Every pin for this save. Reuses `out`. */
export function buildPins(save: SaveData, quests: Quests, out: MapPin[] = []): MapPin[] {
  out.length = 0;
  const seen = new Set(save.discovered);

  // ---- finds
  for (const id of save.collected) {
    const c = getCollectible(id);
    const set = c && getCollectSet(c.set);
    if (!c || !set) continue;
    out.push({ id: `find:${id}`, kind: 'find', x: c.x, z: c.z, y: c.y, name: set.noun, note: c.text, glyph: FIND_GLYPH[set.kind], medal: '' });
  }

  // ---- and what the survey's sheets show that has not been found (bought at the Assay office)
  for (const c of sheeted(save)) {
    const set = getCollectSet(c.set)!;
    out.push({ id: `sheet:${c.id}`, kind: 'find', x: c.x, z: c.z, y: c.y, name: set.noun, note: 'Pencilled on the survey’s sheet. Nobody has been to look.', glyph: FIND_GLYPH[set.kind], medal: '' });
  }

  // ---- named enemies beaten (they come back: the pin is where)
  const kills = namedKills(save);
  const placed = new Set<string>();
  for (const s of [...SPAWNS, ...DUNGEON_SPAWNS]) {
    const e = getEnemy(s.def);
    if (!e?.elite || e.boss || placed.has(e.id)) continue;
    const n = kills(e.id);
    if (!n) continue;
    placed.add(e.id);
    out.push({ id: `foe:${e.id}`, kind: 'foe', x: s.x, z: s.z, y: s.y, name: e.name, note: `${e.title ? `${e.title} · ` : ''}brought down ${n === 1 ? 'once' : `${n} times`}`, glyph: 'poster', medal: '' });
  }

  // ---- pastimes
  for (const a of ACTIVITIES) {
    if (ACTIVITY_POIS.some((p) => Math.hypot(p.x - a.start.x, p.z - a.start.z) <= SAME_SPOT)) continue;
    const best = save.bests[a.id];
    const near = POIS.some((p) => (seen.has(p.id) || p.known) && Math.hypot(p.x - a.start.x, p.z - a.start.z) <= ACTIVITY_NEAR);
    if (best === undefined && !near) continue;
    out.push({ id: `act:${a.id}`, kind: 'activity', x: a.start.x, z: a.start.z, name: a.name, note: a.desc, glyph: 'aim', medal: best === undefined ? '' : medalFor(a, best) });
  }

  // ---- people with work or pay, and the bounty board: grey first, pay last
  // (the map draws in order, and folds a crowd into its last pin)
  const first = out.length;
  const state = (id: string) => quests.view(id)?.state ?? 'locked';
  const trip = crossing(save.quests);
  const places = new Map(NPCS.map((n) => [n.id, traveller(n.id, trip) ?? npcPlace(n, save.flags[npcFlag(n.id)], state)]));
  for (const n of NPCS) {
    const kind = PIN_OF[quests.marker(n.id)];
    if (!kind) continue;
    const place = places.get(n.id)!;
    const sharing = NPCS.filter((o) => places.get(o.id) === place).map((o) => o.id);
    const spot = npcSpot(n, place, findPoi, sharing);
    if (!spot) continue;
    out.push({ id: `npc:${n.id}`, kind, x: spot.x, z: spot.z, y: spot.y ?? findPoi(place)?.y, name: n.name, note: n.role, glyph: '', medal: '' });
  }
  const board = PIN_OF[boardMarker(quests.board(), save.level)];
  const at = findPoi('bounty_board');
  if (board && at) out.push({ id: 'board', kind: board, x: at.x, z: at.z, name: 'Bounty Board', note: 'Wanted posters', glyph: '', medal: '' });
  const quest = out.splice(first).sort((a, b) => PIN_KINDS.indexOf(a.kind) - PIN_KINDS.indexOf(b.kind));
  for (const q of quest) out.push(q);

  return out;
}
