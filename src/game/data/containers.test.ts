import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { footingProblems } from '../../world/footing';
import { POIS } from '../../world/pois';
import { rollLoot } from '../rules/loot-roll';
import { CONTAINERS, containerTable, CONTAINER_KINDS } from './containers';
import { extraSiteProblems, WalkPatches } from './extras-sites';
import { getLootTable } from './index';
import { SPAWN_REGIONS } from './spawns';

const hf = loadHeightField();
const patches = hf ? new WalkPatches(hf) : null;
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
const seeded = (seed: number) => {
  let s = seed;
  return { next: () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646 };
};

describe('containers: data', () => {
  it('has unique ids, a known kind and region, and a table that exists', () => {
    expect(dupes(CONTAINERS.map((c) => c.id))).toEqual([]);
    const regions = new Set(POIS.map((p) => p.region));
    for (const c of CONTAINERS) {
      expect(CONTAINER_KINDS[c.kind], c.id).toBeDefined();
      expect(regions.has(c.region), `${c.id} region ${c.region}`).toBe(true);
      expect(getLootTable(containerTable(c)), `${c.id} table`).toBeDefined();
      expect(Number.isFinite(c.yaw), c.id).toBe(true);
    }
  });

  it('matches each container to its region band (Brasscap counts as 1-3)', () => {
    const band = new Map(SPAWN_REGIONS.map((r) => [r.id, r.band]));
    band.set('brasscap', '1-3');
    for (const c of CONTAINERS) {
      if (c.pending) continue;
      expect(c.band, c.id).toBe(band.get(c.region));
    }
  });

  it('has something to open in every outdoor band, and every kind in use', () => {
    const bands = new Set(CONTAINERS.filter((c) => !c.pending).map((c) => c.band));
    for (const b of ['1-3', '4-6', '7-9', '10-12']) expect(bands.has(b as never), b).toBe(true);
    for (const k of Object.keys(CONTAINER_KINDS)) expect(CONTAINERS.some((c) => c.kind === k), k).toBe(true);
    expect(CONTAINERS.length).toBeGreaterThanOrEqual(24);
  });

  it('steps saddlebags down a band and strongboxes up one', () => {
    expect(containerTable({ kind: 'chest', band: '4-6' })).toBe('chest_4-6');
    expect(containerTable({ kind: 'saddlebag', band: '4-6' })).toBe('chest_1-3');
    expect(containerTable({ kind: 'saddlebag', band: '1-3' })).toBe('chest_1-3');
    expect(containerTable({ kind: 'strongbox', band: '4-6' })).toBe('chest_7-9');
    expect(containerTable({ kind: 'strongbox', band: '7-9', table: 'chest_rich' })).toBe('chest_rich');
  });

  it('rolls real loot for every container', () => {
    for (const c of CONTAINERS) {
      const drops = rollLoot(containerTable(c), 10, seeded(c.id.length * 7919 + 13));
      expect(drops.length, c.id).toBeGreaterThan(0);
      // every chest table pays money for sure
      expect(drops.some((d) => d.id === '$'), c.id).toBe(true);
    }
  });

  it('puts the mine placeholders under a mine, with a height', () => {
    for (const c of CONTAINERS.filter((x) => x.pending)) {
      expect(c.y, c.id).toBeDefined();
      const d = Math.min(...POIS.filter((p) => p.region === c.region).map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
      expect(d, c.id).toBeLessThan(30);
    }
  });

  it('stands the mine placeholders on a mine floor, not in the rock (density field)', () => {
    const bad = CONTAINERS.filter((c) => c.pending || c.inside).flatMap((c) => footingProblems(c.x, c.y!, c.z).map((p) => `${c.id} (${c.x}, ${c.y}, ${c.z}): ${p}`));
    expect(bad).toEqual([]);
  });
});

describe('containers: placement', () => {
  it.skipIf(!hf)('stands on reachable, open, dry ground off the rails and out of buildings (baked heightmap)', () => {
    const bad: string[] = [];
    for (const c of CONTAINERS) {
      if (c.pending || c.inside) continue;
      for (const p of extraSiteProblems(hf!, patches, c)) bad.push(`${c.id} (${c.x}, ${c.z}): ${p}`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps containers apart (no two within 12 m)', () => {
    const bad: string[] = [];
    for (let i = 0; i < CONTAINERS.length; i++) {
      for (let j = i + 1; j < CONTAINERS.length; j++) {
        const a = CONTAINERS[i]!;
        const b = CONTAINERS[j]!;
        if (Math.abs((a.y ?? 250) - (b.y ?? 250)) < 10 && Math.hypot(a.x - b.x, a.z - b.z) < 12) bad.push(`${a.id} / ${b.id}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
