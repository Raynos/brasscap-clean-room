// Buying and selling. Stock unlocks by player level; selling pays a quarter
// of what equipment is worth and an item's listed value.

import type { AnyItemDef } from '../defs';
import { equipWorth, getDef, getShop } from '../data';
import type { PlayerState } from './player-state';

/** Share of an equipment piece's worth a shopkeeper pays. */
export const SELL_RATE = 0.25;

export interface StockLine {
  id: string;
  /** Player level the line unlocks at. */
  level: number;
  price: number;
  locked: boolean;
  def: AnyItemDef;
}

/** What a shop shows a player of `level`. Locked lines are included when asked (shown greyed). */
export function shopStock(shopId: string, level: number, includeLocked = false): StockLine[] {
  const shop = getShop(shopId);
  if (!shop) return [];
  const out: StockLine[] = [];
  for (const line of shop.stock) {
    const def = getDef(line.id);
    if (!def) continue;
    const locked = line.level > level;
    if (locked && !includeLocked) continue;
    out.push({ id: line.id, level: line.level, price: buyPrice(line.id), locked, def });
  }
  out.sort((a, b) => a.level - b.level || a.price - b.price);
  return out;
}

/** Shop price of one, 0 if it cannot be bought. */
export function buyPrice(id: string): number {
  return getDef(id)?.price ?? 0;
}

/** What a shopkeeper pays for one (0 = they will not take it). */
export function sellValue(id: string): number {
  const def = getDef(id);
  if (!def) return 0;
  if (def.type === 'item') {
    if (def.kind === 'quest' || def.kind === 'collectible') return 0;
    return Math.max(0, def.value);
  }
  const worth = def.price > 0 ? def.price : equipWorth(def.reqLevel, def.rarity);
  return Math.max(1, Math.floor(worth * SELL_RATE));
}

export function canSell(id: string): boolean {
  return sellValue(id) > 0;
}

export type TradeFail =
  | 'unknown-shop'
  | 'not-stocked'
  | 'locked'
  | 'not-for-sale'
  | 'money'
  | 'bags-full'
  | 'not-owned'
  | 'unsellable'
  | 'bad-count';
export type TradeResult = { ok: true; money: number } | { ok: false; reason: TradeFail };

export function buy(player: PlayerState, shopId: string, id: string, count = 1): TradeResult {
  const n = Math.floor(count);
  if (n < 1) return { ok: false, reason: 'bad-count' };
  const shop = getShop(shopId);
  if (!shop) return { ok: false, reason: 'unknown-shop' };
  const line = shop.stock.find((l) => l.id === id);
  if (!line) return { ok: false, reason: 'not-stocked' };
  if (line.level > player.level) return { ok: false, reason: 'locked' };
  const price = buyPrice(id);
  if (price <= 0) return { ok: false, reason: 'not-for-sale' };
  const total = price * n;
  if (!player.canAfford(total)) return { ok: false, reason: 'money' };
  if (player.inv.spaceFor(id) < n) return { ok: false, reason: 'bags-full' };
  player.addMoney(-total);
  player.giveItem(id, n);
  return { ok: true, money: -total };
}

/** Sell from the bags (equipped pieces must be taken off first). */
export function sell(player: PlayerState, id: string, count = 1): TradeResult {
  const n = Math.floor(count);
  if (n < 1) return { ok: false, reason: 'bad-count' };
  const each = sellValue(id);
  if (each <= 0) return { ok: false, reason: 'unsellable' };
  if (!player.inv.has(id, n)) return { ok: false, reason: 'not-owned' };
  player.takeItem(id, n);
  player.addMoney(each * n);
  return { ok: true, money: each * n };
}
