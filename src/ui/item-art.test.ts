import { expect, it } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { mustDef, WEAPONS } from '../game/data';
import { artFor, painting, receipt, SHEET } from './item-art';

it('keeps each plate at its packed position, within the download allowance', () => {
  const originals = readdirSync('docs/v3/art/game');
  expect(originals).toEqual(expect.arrayContaining(SHEET.map(n => 'item-' + n + '.png')));
  expect(new Set(SHEET).size).toBe(SHEET.length);
  expect(statSync('public/items.webp').size).toBeLessThanOrEqual(220000);
  expect(painting('watch')).toContain('20% 100%');
  expect(painting('long-rifle')).toContain('100% 25%');
});

it('uses the item on the receipt, never guesses at unmatched loot', () => {
  expect(receipt('Healing Tonic ×4')).toEqual(mustDef('tonic'));
  expect(receipt('Strongbox opened')).toBeUndefined();
  for (const w of WEAPONS) expect(!!artFor(mustDef(w.id))).toBe(w.cls !== 'hatchet');
  expect(artFor(mustDef('lift_key'))).toBe('brass-key');
  expect(artFor(mustDef('lift_token'))).toBeUndefined();
  expect(artFor(mustDef('coat_brocade_vest'))).toBe('vest');
});
