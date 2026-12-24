// What a level gave, in one line under "Level 9". Levels give health and stamina and open doors: a thing in
// the saddlebags that was too much for them can be worn, or somebody has work they were too green for. There
// are no points to spend; skills come with the weapon.
import { getDef } from '../game/data';
import { QUESTS } from '../game/data/quests';
import type { SaveData } from '../game/defs';
import { playerBaseHp, playerBaseStamina } from '../game/rules/leveling';

/** The best thing in the bags that `from` could not use and `to` can. */
function newlyFit(save: SaveData, from: number, to: number): string | undefined {
  let best: { name: string; level: number } | undefined;
  for (const { id } of save.bags) {
    const d = getDef(id);
    if (!d || d.type === 'item' || d.reqLevel <= from || d.reqLevel > to) continue;
    if (!best || d.reqLevel > best.level) best = { name: d.name, level: d.reqLevel };
  }
  return best?.name;
}

/** `short` rides on a quest's own card. `offered`: does the journal have this quest to take? `keys`: at a
 * keyboard, where a sheet has a key to name. */
export function levelGave(save: SaveData, from: number, to: number, offered: (quest: string) => boolean, keys: boolean): { sub: string; short: string } {
  const short = `+${playerBaseHp(to) - playerBaseHp(from)} health`;
  const stamina = playerBaseStamina(to) - playerBaseStamina(from);
  const thing = newlyFit(save, from, to);
  const more = thing ? `${thing} fits you now${keys ? ': B' : ''}`
    : QUESTS.some((q) => q.level > from && q.level <= to && offered(q.id)) ? `new work offered${keys ? ': J' : ''}`
      : stamina > 0 ? `+${stamina} stamina` : '';
  return { sub: more ? `${short} · ${more}` : short, short };
}
