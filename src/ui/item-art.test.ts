import { expect, it } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { allItemIds, mustDef, RARITY_COLOR } from '../game/data';
import { artFor, painting, receipt, SHEET } from './item-art';

it('keeps each plate at its packed position, within the download allowance', () => {
  const originals = readdirSync('docs/v3/art/game');
  expect(originals).toEqual(expect.arrayContaining(SHEET.map(n => 'item-' + n + '.png')));
  expect(new Set(SHEET).size).toBe(SHEET.length);
  expect(statSync('public/items.webp').size).toBeLessThanOrEqual(220000);
  expect(painting('watch')).toContain('20% ');
  expect(painting('long-rifle')).toContain('100% ');
  expect(painting(SHEET.at(-1))).toContain(' 100%');
});

it('uses the item on the receipt, never guesses at unmatched loot', () => {
  expect(receipt('Healing Tonic ×4')).toEqual(mustDef('tonic'));
  expect(receipt('Wyrm Tooth', RARITY_COLOR.rare)?.id).toBe('charm_wyrm_tooth');
  expect(receipt('Wyrm Tooth ×3', RARITY_COLOR.fine)?.id).toBe('wyrm_tooth');
  expect(receipt('Strongbox opened')).toBeUndefined();
  for (const id of allItemIds()) expect(artFor(mustDef(id)), id).toBeDefined();
  expect(artFor(mustDef('oil_hawkeye'))).toBe('dropper');
  expect(artFor(mustDef('crank_organ'))).toBe('crank-gun');
  expect(artFor(mustDef('coffee_strong'))).toBe('mug');
  expect(artFor(mustDef('lift_key'))).toBe('brass-key');
  expect(artFor(mustDef('lift_token'))).toBe('brass-disc');
  expect(artFor(mustDef('coat_brocade_vest'))).toBe('vest');
  expect(artFor(mustDef('hat_vaquero'))).toBe('sombrero');
  expect(artFor(mustDef('hat_trail_stetson'))).toBe('hat');
});
