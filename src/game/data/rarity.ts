// Rarity tiers: names, colours and the multipliers the catalogues build on.

import type { Rarity } from '../defs';

export const RARITIES: readonly Rarity[] = ['common', 'fine', 'rare', 'epic', 'legendary'];

export const RARITY_RANK: Record<Rarity, number> = { common: 0, fine: 1, rare: 2, epic: 3, legendary: 4 };

export const RARITY_NAME: Record<Rarity, string> = {
  common: 'Common',
  fine: 'Fine',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

/** Name / border colours for the HUD (sun-bleached, readable on dark leather). */
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#d9cfbf',
  fine: '#86c46a',
  rare: '#4f9fe0',
  epic: '#b57be0',
  legendary: '#f0a63a',
};

/** Weapon damage multiplier per tier. */
export const RARITY_DMG: Record<Rarity, number> = { common: 1, fine: 1.1, rare: 1.2, epic: 1.32, legendary: 1.45 };

/** Gear stat multiplier per tier. */
export const RARITY_STAT: Record<Rarity, number> = { common: 1, fine: 1.1, rare: 1.22, epic: 1.36, legendary: 1.5 };

export const RARITY_PRICE: Record<Rarity, number> = { common: 1, fine: 1.7, rare: 2.8, epic: 4.5, legendary: 7 };

/** Shop markup on the dear late pieces sold in Brasscap (the last money a drifter makes goes here). */
export const DEAR = 2;

/** What a weapon or piece of gear of this level and tier is worth in dollars. */
export function equipWorth(level: number, rarity: Rarity, mult = 1): number {
  const raw = 12 + 9 * Math.pow(Math.max(1, level), 1.5) * RARITY_PRICE[rarity] * mult;
  return Math.max(5, Math.round(raw / 5) * 5);
}
