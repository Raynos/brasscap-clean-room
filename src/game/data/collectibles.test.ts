import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { footingProblems } from '../../world/footing';
import { POIS } from '../../world/pois';
import { getDef, getLootTable } from './index';
import { COLLECT_SETS, COLLECTIBLES, collectiblesOf, getCollectSet } from './collectibles';
import { extraSiteProblems, WalkPatches } from './extras-sites';

const hf = loadHeightField();
const patches = hf ? new WalkPatches(hf) : null;
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe('collectible sets: data', () => {
  it('has unique ids, known sets, and a count per set', () => {
    expect(dupes(COLLECTIBLES.map((c) => c.id))).toEqual([]);
    expect(dupes(COLLECT_SETS.map((s) => s.id))).toEqual([]);
    for (const c of COLLECTIBLES) {
      expect(getCollectSet(c.set), c.id).toBeDefined();
      expect(c.id).toMatch(new RegExp(`^${c.set}_\\d\\d$`));
      expect(c.text.length, c.id).toBeGreaterThan(2);
    }
    for (const s of COLLECT_SETS) expect(collectiblesOf(s.id).length, s.id).toBeGreaterThanOrEqual(8);
  });

  it('has the twenty brass survey caps of DESIGN.md, from the high rim to the deepest mine', () => {
    const caps = collectiblesOf('brass_cap');
    expect(caps.length).toBe(20);
    expect(caps.map((c) => c.id)).toContain('brass_cap_03');
    // (under the rim's crown, not on it at 372 m: there is no way up, and the set could not be finished)
    expect(caps.some((c) => c.text === 'The High Rim' && (c.y ?? hf?.heightAt(c.x, c.z) ?? 250) >= 250)).toBe(true);
    expect(caps.some((c) => c.under === 'mines' && c.y! < 20)).toBe(true);
  });

  it('pays in things that exist', () => {
    for (const s of COLLECT_SETS) {
      if (s.item) expect(getDef(s.item), `${s.id} item`).toBeDefined();
      for (const it of s.reward.items ?? []) expect(getDef(it.id), `${s.id} reward ${it.id}`).toBeDefined();
      if (s.reward.table) expect(getLootTable(s.reward.table), `${s.id} table`).toBeDefined();
      expect(s.xpEach).toBeGreaterThan(0);
      expect(s.radius).toBeGreaterThan(1);
    }
  });

  it('keeps finds apart (no two within 4 m)', () => {
    const bad: string[] = [];
    for (let i = 0; i < COLLECTIBLES.length; i++) {
      for (let j = i + 1; j < COLLECTIBLES.length; j++) {
        const a = COLLECTIBLES[i]!;
        const b = COLLECTIBLES[j]!;
        const ya = a.y ?? 250;
        const yb = b.y ?? 250;
        if (Math.abs(ya - yb) < 10 && Math.hypot(a.x - b.x, a.z - b.z) < 4) bad.push(`${a.id} / ${b.id}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('puts the finds of the mines at a mine, with a height', () => {
    for (const c of COLLECTIBLES.filter((x) => x.under)) {
      expect(c.y, c.id).toBeDefined();
      const near = POIS.filter((p) => (p.kind === 'mine' || p.kind === 'dungeon' || p.kind === 'camp') && p.y !== undefined && p.y < 200);
      const d = Math.min(...near.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
      expect(d, c.id).toBeLessThan(30);
    }
  });

  it('stands the finds of the mines on a mine floor, not in the rock (density field)', () => {
    const bad = COLLECTIBLES.filter((c) => c.under).flatMap((c) => footingProblems(c.x, c.y!, c.z).map((p) => `${c.id} (${c.x}, ${c.y}, ${c.z}): ${p}`));
    expect(bad).toEqual([]);
  });
});

describe('collectibles: placement', () => {
  it.skipIf(!hf)('stands on reachable, open, dry ground off the rails and out of buildings (baked heightmap)', () => {
    const bad: string[] = [];
    for (const c of COLLECTIBLES) {
      if (c.under) continue;
      for (const p of extraSiteProblems(hf!, patches, c)) bad.push(`${c.id} (${c.x}, ${c.z}): ${p}`);
    }
    expect(bad).toEqual([]);
  });
});
