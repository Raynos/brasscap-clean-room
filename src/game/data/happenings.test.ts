import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { RAIL_Y } from '../../world/layout';
import { POIS } from '../../world/pois';
import { EXTRA_ANCHORS, RegionMap } from '../rpg/logic';
import { getEnemy, getDef, getLootTable } from './index';
import { extraSiteProblems, WalkPatches } from './extras-sites';
import { getHappening, HAPPENING_SITES, HAPPENINGS, STAMPEDE_ROUTES, TRACKSIDE } from './happenings';
import { QUESTS, questScripts } from './quests';
import { railDist } from './spawn-sites';
import { SPAWN_REGIONS } from './spawns';

const hf = loadHeightField();
const patches = hf ? new WalkPatches(hf) : null;
const regions = hf ? RegionMap.fromPois(POIS, EXTRA_ANCHORS, (x, z) => hf.heightAt(x, z)) : null;
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe('happenings: data', () => {
  it('has at least six, with unique ids, including every one DESIGN.md names', () => {
    expect(HAPPENINGS.length).toBeGreaterThanOrEqual(6);
    expect(dupes(HAPPENINGS.map((h) => h.id))).toEqual([]);
    for (const id of ['hap_dust_storm', 'hap_raid', 'hap_stampede', 'hap_wyrm_sign']) expect(getHappening(id), id).toBeDefined();
    expect(new Set(HAPPENINGS.map((h) => h.kind)).size).toBeGreaterThanOrEqual(6);
  });

  it('answers every happening key the quests use', () => {
    const keys = new Set<string>();
    for (const q of QUESTS) {
      for (const k of questScripts(q)) if (k.startsWith('happening:')) keys.add(k.slice('happening:'.length));
      for (const o of q.objectives) if (o.type === 'event' && o.event.startsWith('happening:') && o.key) keys.add(o.key);
    }
    expect(keys.size).toBeGreaterThanOrEqual(4);
    for (const k of keys) expect(getHappening(k), k).toBeDefined();
  });

  it('brings real, non-boss enemies and pays in things that exist', () => {
    for (const h of HAPPENINGS) {
      for (const id of [...h.enemies, ...(h.waves ?? []).flatMap((w) => w.foes)]) {
        expect(getEnemy(id), `${h.id} ${id}`).toBeDefined();
        expect(getEnemy(id)!.boss, `${h.id} ${id}`).toBeFalsy();
      }
      for (const it of h.reward.items ?? []) expect(getDef(it.id), `${h.id} ${it.id}`).toBeDefined();
      if (h.reward.table && h.reward.table !== 'band') expect(getLootTable(h.reward.table), h.id).toBeDefined();
      expect(h.level[0]).toBeLessThanOrEqual(h.level[1]);
      expect(h.duration).toBeGreaterThan(20);
      expect(h.cooldown).toBeGreaterThan(h.duration);
    }
  });

  it('has sites for every region it may start in', () => {
    const known = new Set(POIS.map((p) => p.region));
    for (const h of HAPPENINGS) {
      for (const r of h.regions) expect(known.has(r), `${h.id} region ${r}`).toBe(true);
      if (h.sites === 'region') for (const r of h.regions) expect(HAPPENING_SITES[r]?.length ?? 0, `${h.id} sites in ${r}`).toBeGreaterThan(0);
      else if (h.sites !== 'track' && h.sites !== 'stampede') expect(HAPPENING_SITES[h.sites]?.length ?? 0, h.id).toBeGreaterThan(0);
    }
    // the region's own enemies are there to call on
    for (const h of HAPPENINGS.filter((x) => x.enemies.length === 0 && !x.waves && x.kind !== 'mail')) {
      for (const r of h.regions) expect(SPAWN_REGIONS.some((s) => s.id === r), `${h.id}: spawns for ${r}`).toBe(true);
    }
  });
});

describe('happenings: placement', () => {
  it.skipIf(!hf)('puts every site on reachable, open, dry ground in its own region (baked heightmap)', () => {
    const bad: string[] = [];
    for (const [key, list] of Object.entries(HAPPENING_SITES)) {
      for (const s of list) {
        for (const p of extraSiteProblems(hf!, patches, s)) bad.push(`${key} (${s.x}, ${s.z}): ${p}`);
        if (key !== 'raid') {
          const r = regions!.at({ x: s.x, y: s.y ?? hf!.heightAt(s.x, s.z), z: s.z });
          if (r !== key) bad.push(`${key} (${s.x}, ${s.z}): in region ${r}`);
        }
      }
    }
    for (const route of STAMPEDE_ROUTES) {
      for (const s of route) for (const p of extraSiteProblems(hf!, patches, s)) bad.push(`stampede (${s.x}, ${s.z}): ${p}`);
    }
    expect(bad).toEqual([]);
  });

  it.skipIf(!hf)('runs the stampede over the Lazy K to the rim', () => {
    for (const route of STAMPEDE_ROUTES) {
      for (const s of route) expect(regions!.at({ x: s.x, y: hf!.heightAt(s.x, s.z), z: s.z })).toBe('lazy_k');
      const a = route[route.length - 2]!;
      const b = route[route.length - 1]!;
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      // the ground falls away not far past the end
      let drop = 0;
      for (let d = 4; d <= 40; d += 2) drop = Math.max(drop, hf!.heightAt(b.x, b.z) - hf!.heightAt(b.x + ((b.x - a.x) / l) * d, b.z + ((b.z - a.z) / l) * d));
      expect(drop, `route ending (${b.x}, ${b.z})`).toBeGreaterThan(20);
    }
  });

  it.skipIf(!hf)('lays the trackside spots beside the open line, in order', () => {
    const bad: string[] = [];
    let last = -1;
    for (const [s, x, z, y] of TRACKSIDE) {
      if (s < last) bad.push(`${s} out of order`);
      last = s;
      for (const p of extraSiteProblems(hf!, patches, { x, z, y }, { trackside: true })) bad.push(`track ${s} (${x}, ${z}): ${p}`);
      const d = railDist(x, z);
      if (d < 3.5 || d > 9) bad.push(`track ${s} (${x}, ${z}): ${d.toFixed(1)} m from the rails`);
      if (Math.abs(y - RAIL_Y) > 3.5) bad.push(`track ${s} (${x}, ${z}): y ${y} far below the rail`);
    }
    expect(bad).toEqual([]);
  });
});

it.skipIf(!hf)("counts whoever falls round Hester's farm as Telegraph Hill's, to the edge of the mesa", () => {
  const off: string[] = [];
  for (const [x, z] of [[142, 72], [150, 90], [137, 89], [122, 98], [108, 68], [134, 75], [150, 104], [152, 114], [150, 122], [160, 110]] as const) {
    const r = regions!.at({ x, y: hf!.heightAt(x, z), z });
    if (r !== 'telegraph_hill') off.push(`(${x}, ${z}): ${r}`);
  }
  expect(off).toEqual([]);
});
