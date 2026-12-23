import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { POIS, poi } from '../../world/pois';
import { ROADS } from '../../world/roads';
import type { LevelBand } from '../defs';
import { guardFlag, siteByCamp } from '../extras/rail-sites';
import { ELITE_HOME, getEnemy } from './enemies';
import { groundProblems, placeProblems } from './spawn-sites';
import { OFF_BAND_CAMPS, REBAKE_CAMPS, SPAWN_REGIONS, SPAWNS } from './spawns';

const design = readFileSync(new URL('../../../docs/DESIGN.md', import.meta.url), 'utf8');
/** Region id -> band, from the table in DESIGN.md. */
const DESIGN_BANDS = new Map([...design.matchAll(/^\| `([a-z_]+)` \| [^|]+\| ([0-9-]+|safe) \|$/gm)].map((m) => [m[1]!, m[2]!]));
/** Dungeons, mines and the town: placed by others, or never. */
const NOT_OUTDOORS = ['brasscap', 'mission', 'hanging_houses', 'consolidated', 'hollow', 'underhalt', 'deep_workings', 'mother_lode'];
const BANDS: LevelBand[] = ['1-3', '4-6', '7-9', '10-12', '13-15', '16-18', '20'];

const hf = loadHeightField();
const def = (id: string) => getEnemy(id)!;
const regionOf = (campId: string) => campId.slice(0, campId.indexOf('.'));
const beast = (id: string) => def(id).rig !== 'humanoid';
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
const ground = (s: { x: number; z: number; y?: number }) => s.y ?? hf?.heightAt(s.x, s.z) ?? 250;

describe('spawn table: data', () => {
  it('retires only the assigned guards, leaving the opening gate and repeat hunts intact', () => {
    for (const s of SPAWNS) expect(s.unlessFlag).toBe(siteByCamp.has(s.camp!) ? guardFlag(s.id) : undefined);
    expect(SPAWNS.find(s => s.id === 'sorrow.rail_guards.0')?.ifFlag).toBe('lift_long_drop');
    for (const def of ['tin_lookout', 'tin_bruiser', 'tin_rider']) {
      expect(SPAWNS.some(s => s.camp?.startsWith('sorrow.') && !s.unlessFlag && s.def === def), def).toBe(true);
    }
  });

  it('has unique ids, a camp on every spawn, and a facing', () => {
    expect(dupes(SPAWNS.map((s) => s.id))).toEqual([]);
    for (const s of SPAWNS) {
      expect(s.camp, s.id).toBeTruthy();
      expect(s.id.startsWith(`${s.camp}.`), s.id).toBe(true);
      expect(Number.isFinite(s.yaw), s.id).toBe(true);
    }
  });

  it('places only real commons and named world elites (rares roll themselves, bosses come later)', () => {
    for (const s of SPAWNS) {
      const d = getEnemy(s.def);
      expect(d, `${s.id} → ${s.def}`).toBeDefined();
      expect(d!.boss, s.id).toBeFalsy();
      expect(d!.rareOf, `${s.id} hand-placed rare`).toBeUndefined();
      if (d!.elite) {
        expect(ELITE_HOME[d!.id], `${s.id} elite home`).toBe(regionOf(s.camp!));
        expect(s.respawn, `${s.id} elite respawn`).toBeGreaterThan(300);
      } else {
        expect(s.respawn, `${s.id} keeps the default respawn`).toBeUndefined();
      }
    }
  });

  it('covers every outdoor region of DESIGN.md, and nothing indoors', () => {
    expect(DESIGN_BANDS.size).toBeGreaterThanOrEqual(17);
    const outdoor = [...DESIGN_BANDS.keys()].filter((r) => !NOT_OUTDOORS.includes(r));
    expect(SPAWN_REGIONS.map((r) => r.id).sort()).toEqual(outdoor.sort());
  });

  it('matches each region band to DESIGN.md, and each enemy to its region band', () => {
    for (const r of SPAWN_REGIONS) {
      expect(r.band, r.id).toBe(DESIGN_BANDS.get(r.id));
      for (const s of r.spawns) {
        expect(regionOf(s.camp!), s.id).toBe(r.id);
        const gap = BANDS.indexOf(def(s.def).band) - BANDS.indexOf(r.band);
        if (s.camp! in OFF_BAND_CAMPS) expect(Math.abs(gap), `${s.id} (${OFF_BAND_CAMPS[s.camp!]})`).toBeLessThanOrEqual(1);
        else expect(gap, `${s.id} ${s.def} is ${def(s.def).band} in ${r.id} ${r.band}`).toBe(0);
      }
    }
    for (const c of [...Object.keys(OFF_BAND_CAMPS), ...REBAKE_CAMPS]) {
      expect(SPAWNS.some((s) => s.camp === c), `listed camp ${c} exists`).toBe(true);
    }
  });

  it('has 230-300 spawns in 70-90 camps of 1-5', () => {
    expect(SPAWNS.length).toBeGreaterThanOrEqual(230);
    expect(SPAWNS.length).toBeLessThanOrEqual(300);
    const sizes = new Map<string, number>();
    for (const s of SPAWNS) sizes.set(s.camp!, (sizes.get(s.camp!) ?? 0) + 1);
    expect(sizes.size).toBeGreaterThanOrEqual(70);
    expect(sizes.size).toBeLessThanOrEqual(90);
    for (const [c, n] of sizes) expect(n, c).toBeLessThanOrEqual(5);
  });

  it('paces the regions: none starved, none wildly heavier than the rest', () => {
    const counts = SPAWN_REGIONS.map((r) => r.spawns.length).sort((a, b) => a - b);
    const median = counts[Math.floor(counts.length / 2)]!;
    for (const r of SPAWN_REGIONS) {
      expect(r.spawns.length, r.id).toBeGreaterThanOrEqual(10);
      // the Sorrow is the whole canyon floor, so it may run to 3x the median
      expect(r.spawns.length, r.id).toBeLessThanOrEqual(median * 3);
    }
  });
});

describe('spawn table: placement', () => {
  it('keeps out of Brasscap, off Main Street, and clear of posts, trailheads and NPCs', () => {
    const bad = SPAWNS.flatMap((s) => placeProblems(s).map((p) => `${s.id} (${s.x}, ${s.z}): ${p}`));
    expect(bad).toEqual([]);
  });

  it('never stacks two spawns within 1.2 m', () => {
    const bad: string[] = [];
    for (let i = 0; i < SPAWNS.length; i++) {
      for (let j = i + 1; j < SPAWNS.length; j++) {
        const a = SPAWNS[i]!;
        const b = SPAWNS[j]!;
        if (Math.abs(ground(a) - ground(b)) < 4 && Math.hypot(a.x - b.x, a.z - b.z) < 1.2) bad.push(`${a.id} / ${b.id}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('greets the drifter off the stage with band 1-3 only, the first 25-40 m out', () => {
    const th = poi('north_trailhead');
    const near = SPAWNS.map((s) => ({ s, d: Math.hypot(s.x - th.x, s.z - th.z) })).sort((a, b) => a.d - b.d);
    expect(near[0]!.d).toBeGreaterThanOrEqual(25);
    expect(near[0]!.d).toBeLessThanOrEqual(40);
    // everything within 60 m of the stage road into town
    const road = ROADS.find((r) => r.id === 'stage_north')!.pts.filter(([, z]) => z >= 0 && z <= 130);
    for (const s of SPAWNS) {
      const d = Math.min(...road.map(([x, z]) => Math.hypot(s.x - x, s.z - z)));
      if (d < 60) expect(def(s.def).band, `${s.id} by the stage road`).toBe('1-3');
    }
  });

  it('keeps the trailheads and hitching posts themselves listed', () => {
    expect(POIS.filter((p) => p.kind === 'trailhead').length).toBe(4);
    expect(POIS.some((p) => p.id === 'rosa_camp' && p.travel)).toBe(true);
  });

  it.skipIf(!hf)('stands on open, dry, level ground, off the rails, beasts off the roads (baked heightmap)', () => {
    const bad: string[] = [];
    for (const s of SPAWNS) {
      if (REBAKE_CAMPS.includes(s.camp!)) continue;
      for (const p of groundProblems(hf!, s, beast(s.def))) bad.push(`${s.id} (${s.x}, ${s.z}): ${p}`);
    }
    expect(bad).toEqual([]);
  });

  it.skipIf(!hf)('gives a y to everything below the mesa tops, and to every re-bake camp', () => {
    for (const s of SPAWNS) {
      if (REBAKE_CAMPS.includes(s.camp!)) expect(s.y, s.id).toBeDefined();
      else if (hf!.heightAt(s.x, s.z) < 240) expect(s.y, s.id).toBeDefined();
    }
  });
});
