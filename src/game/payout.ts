import type { Vector3 } from 'three';
import { bus } from '../core/events';
import { getDef, itemName, RARITY_COLOR } from './data';
import { DUNGEON_SPAWNS, HOUSES_SPAWNS } from './data/dungeon-spawns';
import { SPAWNS } from './data/spawns';
import { DUELS } from './duel-logic';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import type { Drop } from './rules/loot-roll';

/** Only replaceable loot may go on the ground. One-time finds must survive a save right here. */
export function grantLoot(g: Game, at: Vector3, drops: readonly Drop[]): void {
  let money = 0;
  let goods = false;
  for (const { id, count } of drops) {
    if (id === '$') {
      money += count;
      continue;
    }
    goods = true;
    g.state.grant(id, count);
    bus.emit('toast', { text: itemName(id) + (count > 1 ? ` ×${count}` : ''), kind: 'loot', color: RARITY_COLOR[getDef(id)?.rarity ?? 'common'] });
  }
  if (money > 0) {
    g.state.addMoney(money);
    g.hud.number(at, `+$${money}`, 'xp');
    g.vfx.glitter(at, 3);
    bus.emit('sfx', { name: 'coin' });
  }
  if (goods) {
    g.vfx.glitter(at, 16);
    bus.emit('sfx', { name: 'pickup' });
  }
}

// (the Tin Hand in the Houses do come back, while the story runs and for a day's run after: what they carry lies where they fell)
const once = new Set([...SPAWNS, ...DUNGEON_SPAWNS].filter(s => (s.respawn === 0 || s.unlessFlag) && !HOUSES_SPAWNS.includes(s)).map(s => s.id));

export function payEnemyLoot(g: Game, m: Mob, drops: Drop[]): void {
  const oneShot = !m.rule && (m.def.boss || once.has(m.spawnId) || DUELS.some(d => d.enemy === m.def.id));
  // Even repeatable crew loot would fall off a moving train.
  if (oneShot || g.trainFight?.isCrew(m)) grantLoot(g, m.wpos, drops);
  else g.pickups.drop(m.wpos, drops);
}
