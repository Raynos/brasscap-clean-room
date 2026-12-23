import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { QUESTS } from '../../game/data/quests';
import { PORTRAITS } from './portraits';
import { PRINTS } from './bills';

it('gives all twelve jobs a likeness, the twins two, and keeps the old paper budget', () => {
  const bounties = QUESTS.filter(q => q.id.startsWith('bounty_'));
  expect(Object.keys(PORTRAITS).sort()).toEqual(bounties.map(q => q.id).sort());
  expect(Object.values(PORTRAITS).flat().sort((a,b) => a-b)).toEqual(Array.from({ length: 13 }, (_, i) => i));
  const sheets = Object.entries(PRINTS).filter(([key]) => key.startsWith('wanted-'));
  expect(sheets).toHaveLength(8);
  expect(sheets.reduce((area, [,p]) => area + p.w ** 2 / p.shape, 0)).toBeLessThanOrEqual(5 * 0.5 ** 2 / 0.76);
  const png = readFileSync('public/wanted.png');
  expect(png.length).toBeLessThan(120000);
  expect([png.readUInt32BE(16),png.readUInt32BE(20),png[24]]).toEqual([800,800,1]);
});
