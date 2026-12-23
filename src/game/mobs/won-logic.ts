// Ground a quest's fight has been won on. Four fresh Tin Hand came at the
// ranch house while the drifter was walking in to be thanked for clearing the
// yard. Whoever a quest has counted down at a place it names stays down until
// the quest is handed in, unless another quest is still after them. Pure.
import { POIS } from '../../world/pois';
import { getEnemy } from '../data/enemies';
import { LOOT } from '../data/loot';
import type { ObjectiveDef } from '../defs';
import { huntSpawns, ROPED } from '../quests/marks';

const PLACE = new Map(POIS.map((p) => [p.id, p]));

/** The spawns a step is about: who it says to kill, or who carries what it says to bring. */
export function quarry(o: ObjectiveDef): readonly { id: string }[] {
  const place = 'where' in o && o.where ? PLACE.get(o.where) : undefined;
  if (o.type === 'kill') return huntSpawns(o, Array.isArray(o.enemy) ? o.enemy : [o.enemy], place, o.region);
  if (o.type === 'event' && o.key === 'lariat:unhorse') return huntSpawns(o, ROPED, place);
  if (o.type !== 'collect') return [];
  const from = LOOT.filter((t) => [...t.rolls, ...(t.oneOf ?? [])].some((e) => e.id === o.item)).map((t) => t.id);
  return huntSpawns(o, from.filter((id) => getEnemy(id)), place);
}

/** A quest under way: its steps, and which it is on (as many as there are: only to be handed in). */
export interface UnderWay {
  objectives: readonly ObjectiveDef[];
  at: number;
}

/** The ids of the spawns that stay down for now. */
export function wonGround(quests: readonly UnderWay[]): Set<string> {
  const out = new Set<string>();
  for (const q of quests)
    for (const o of q.objectives.slice(0, q.at)) if (o.type === 'kill' && 'where' in o && o.where) for (const s of quarry(o)) out.add(s.id);
  if (out.size) for (const q of quests) if (q.objectives[q.at]) for (const s of quarry(q.objectives[q.at]!)) out.delete(s.id);
  return out;
}
