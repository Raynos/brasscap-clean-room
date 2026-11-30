// Rolling loot tables, deterministic for a given random source.

import type { EnemyDef, GearDef, Rarity, WeaponDef } from '../defs';
import { GEAR, getLootTable, NO_RANDOM_DROP, parseToken, RARITIES, RARITY_RANK, WEAPONS } from '../data';
import type { RandomSource } from './combat';

export interface Drop {
  /** Item / weapon / gear id, or '$' for silver dollars. */
  id: string;
  count: number;
}

/** How far below the roll level equipment may come from. */
export const DROP_LEVEL_WINDOW = 5;

export type EquipKind = 'weapon' | 'gear' | 'equip';

/**
 * Pick a weapon and/or piece of gear for `level` with rarity in
 * [minRarity, maxRarity]. Prefers pieces close to the level and lower tiers
 * within the range; steps down a tier if nothing fits. Null if nothing at all.
 */
export function pickEquipment(
  kind: EquipKind,
  minRarity: Rarity,
  maxRarity: Rarity,
  level: number,
  rng: RandomSource,
): string | null {
  const pool: (WeaponDef | GearDef)[] = [];
  if (kind !== 'gear') pool.push(...WEAPONS);
  if (kind !== 'weapon') pool.push(...GEAR);
  const usable = pool.filter((d) => !NO_RANDOM_DROP.has(d.id));

  for (let lo = RARITY_RANK[minRarity]; lo >= 0; lo--) {
    const hi = Math.max(lo, RARITY_RANK[maxRarity]);
    const tier = usable.filter((d) => RARITY_RANK[d.rarity] >= lo && RARITY_RANK[d.rarity] <= hi && d.reqLevel <= level);
    if (tier.length === 0) continue;
    let near = tier.filter((d) => d.reqLevel >= level - DROP_LEVEL_WINDOW);
    if (near.length === 0) {
      // Nothing recent of this tier: fall back to the newest pieces we have.
      const top = Math.max(...tier.map((d) => d.reqLevel));
      near = tier.filter((d) => d.reqLevel >= top - DROP_LEVEL_WINDOW);
    }
    const weights = near.map((d) => {
      const rarityW = Math.pow(0.3, RARITY_RANK[d.rarity] - lo);
      const closeW = 1 + Math.max(0, DROP_LEVEL_WINDOW - (level - d.reqLevel)) / DROP_LEVEL_WINDOW;
      return rarityW * closeW;
    });
    return weightedPick(near, weights, rng).id;
  }
  return null;
}

function weightedPick<T>(items: T[], weights: number[], rng: RandomSource): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r < 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

/** Resolve a loot entry id (equipment tokens become a concrete id). */
export function resolveLootId(id: string, level: number, rng: RandomSource): string | null {
  const tok = parseToken(id);
  if (!tok) return id;
  const r = tok.rarity as Rarity;
  // "x+" climbs to epic; legendary only drops when named.
  const max: Rarity = tok.orBetter ? (r === 'legendary' ? 'legendary' : 'epic') : r;
  return pickEquipment(tok.kind, r, RARITIES[Math.max(RARITY_RANK[r], RARITY_RANK[max])]!, level, rng);
}

function rollCount(min: number, max: number, rng: RandomSource): number {
  if (max <= min) return min;
  return min + Math.min(max - min, Math.floor(rng.next() * (max - min + 1)));
}

/** Roll a loot table at a level. Same table, level and seed: same drops. */
export function rollLoot(tableId: string, level: number, rng: RandomSource): Drop[] {
  const table = getLootTable(tableId);
  if (!table) throw new Error(`rollLoot: unknown table "${tableId}"`);
  const out: Drop[] = [];
  const push = (rawId: string, count: number) => {
    if (count <= 0) return;
    const id = resolveLootId(rawId, level, rng);
    if (!id) return;
    const have = out.find((d) => d.id === id);
    if (have) have.count += count;
    else out.push({ id, count });
  };

  for (const e of table.rolls) {
    if (e.chance <= 0) continue;
    if (e.chance >= 1 || rng.next() < e.chance) push(e.id, rollCount(e.min, e.max, rng));
  }

  if (table.oneOf && table.oneOf.length > 0) {
    const total = table.oneOf.reduce((a, e) => a + Math.max(0, e.chance), 0);
    let r = rng.next() * Math.max(1, total);
    for (const e of table.oneOf) {
      r -= Math.max(0, e.chance);
      if (r < 0) {
        push(e.id, rollCount(e.min, e.max, rng));
        break;
      }
    }
  }
  return out;
}

/** Loot for a killed enemy of the given level. */
export function rollEnemyLoot(def: EnemyDef, level: number, rng: RandomSource): Drop[] {
  return rollLoot(def.loot, level, rng);
}
