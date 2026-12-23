// Quest items only a boss carries (Wen Li's spectacles on Ma Hobb, Crowe's
// switch key). A placed boss never comes back once the quest that kills it
// is handed in, so a bag left lying (a reload before it was picked up, bags
// too full to take it) would lose the item for good and lock the quest that
// asks for it later. The world puts these straight into the bags at the kill
// (pickups.ts); the quest log hands back any still missing (questlog.ts).
import { getEnemy, getItem, LOOT } from '../data';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { SPAWNS } from '../data/spawns';

export interface BossItem {
  item: string;
  boss: string;
  /** The flag that keeps the boss away for good (its spawn's unlessFlag). */
  gate: string;
}

/** Every placed boss that never comes back, by the flag that says so. */
export const BOSS_GATES: ReadonlyMap<string, string> = new Map(
  [...SPAWNS, ...DUNGEON_SPAWNS].filter((s) => getEnemy(s.def)?.boss && s.respawn === 0 && s.unlessFlag).map((s) => [s.def, s.unlessFlag!]),
);

/** Every quest item in the loot of a placed boss that never comes back. */
export const BOSS_QUEST_ITEMS: readonly BossItem[] = (() => {
  const out: BossItem[] = [];
  for (const s of [...SPAWNS, ...DUNGEON_SPAWNS]) {
    if (!getEnemy(s.def)?.boss || s.respawn !== 0 || !s.unlessFlag) continue;
    const table = LOOT.find((t) => t.id === s.def);
    for (const e of [...(table?.rolls ?? []), ...(table?.oneOf ?? [])]) {
      if (getItem(e.id)?.kind === 'quest' && !out.some((b) => b.item === e.id)) out.push({ item: e.id, boss: s.def, gate: s.unlessFlag });
    }
  }
  return out;
})();

/** Is this one of them? */
export function isBossQuestItem(id: string): boolean {
  return BOSS_QUEST_ITEMS.some((b) => b.item === id);
}
