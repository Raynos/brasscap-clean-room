import { describe, expect, it } from 'vitest';
import { FLOOR_BELOW, floorUnder, footingProblems } from '../../world/footing';
import { loadHeightField } from '../../world/heightfield.node';
import { RAIL_Y } from '../../world/layout';
import { builtFloorAt } from '../../world/houses';
import { SHAFTS, chamberAt, galleryPath, GALLERIES } from '../../world/mines';
import { POIS, poi } from '../../world/pois';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { EXTRA_ANCHORS, REGION_BANDS, RegionMap, TOWN_SPOTS } from '../rpg/logic';
import type { SpawnDef } from '../mobs/mobs';
import { DUNGEON_SPAWNS, MINE_SPAWNS } from './dungeon-spawns';
import { ELITE_HOME, getEnemy } from './enemies';
import { QUESTS_BY_ID } from './quests';
import { SPAWNS } from './spawns';
import { TRAVEL_CLEAR, railDist } from './spawn-sites';

const hf = loadHeightField();
const regions = hf ? RegionMap.fromPois(POIS, EXTRA_ANCHORS, (x, z) => hf.heightAt(x, z)) : null;
const regionOf = (camp: string) => camp.slice(0, camp.indexOf('.'));
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
const where = (s: SpawnDef) => `${s.id} (${s.x}, ${s.y}, ${s.z})`;

/**
 * Spawns that stand over their floor and drop onto it when they appear (a
 * mob finds the ground from 1.3 m over its feet and falls to it). Each one
 * must still be over a floor no further down than that, and must still need
 * the allowance: lower the y to the floor, then take it off this list.
 */
const SETTLE_ONTO_FLOOR: Readonly<Record<string, string>> = {};
const SETTLE_MAX = 1.3;

/** Where a ride lets the player off: every cage stop, both ends of the ore line, the Underhalt platform. */
const RIDE_ENDS: { id: string; x: number; y: number; z: number }[] = (() => {
  const out = SHAFTS.flatMap((s) => s.stops.map((y) => ({ id: `${s.id}@${y}`, x: s.x, y, z: s.z })));
  const ore = galleryPath('ore_line');
  const p: [number, number, number] = [0, 0, 0];
  for (const s of [0, ore.length]) {
    ore.at(s, p);
    out.push({ id: `ore_line@${s.toFixed(0)}`, x: p[0], y: p[1], z: p[2] });
  }
  const u = poi('underhalt');
  const f = trackFrame(nearestTrackS(u.x, u.z));
  out.push({ id: 'underhalt_platform', x: f.x, y: f.y, z: f.z });
  return out;
})();
const RIDE_CLEAR = 12;
/** Candlewick and its people are left in peace. */
const CANDLEWICK = [poi('candlewick'), ...['agnes', 'wen', 'pim'].map((id) => ({ id, ...TOWN_SPOTS[id]!, y: TOWN_SPOTS[id]!.y ?? 120 }))];
const CANDLEWICK_CLEAR = 20;
/** Off the line in Underhalt: the train runs through. */
const TRAIN_CLEAR = 6;
/** Packs on one route stand this far apart (along the gallery when both are in the same one). */
const PACK_GAP = 14;
const SAME_LEVEL = 8;

describe('dungeon spawns: data', () => {
  it('has unique ids (with the outdoor table too), a known def, a camp, a facing and a feet height on every spawn', () => {
    expect(dupes([...SPAWNS, ...DUNGEON_SPAWNS].map((s) => s.id))).toEqual([]);
    for (const s of DUNGEON_SPAWNS) {
      expect(getEnemy(s.def), `${s.id} → ${s.def}`).toBeDefined();
      expect(s.camp, s.id).toBeTruthy();
      expect(Number.isFinite(s.yaw), s.id).toBe(true);
      expect(Number.isFinite(s.y), `${s.id} needs its y`).toBe(true);
    }
    for (const s of MINE_SPAWNS) expect(s.id.startsWith(`${s.camp}.`), s.id).toBe(true);
  });

  it('places only commons, the region elites and the boss in the mines, each in its band', () => {
    for (const s of MINE_SPAWNS) {
      const d = getEnemy(s.def)!;
      const region = regionOf(s.camp!);
      expect(d.rareOf, `${s.id} hand-placed rare`).toBeUndefined();
      expect(REGION_BANDS[region]?.replace('Lv ', '').replace('–', '-'), `${s.id} ${s.def} ${d.band} in ${region}`).toBe(d.band);
      if (d.elite) {
        expect(ELITE_HOME[d.id], `${s.id} elite home`).toBe(region);
        expect(s.respawn, `${s.id} elite respawn`).toBeGreaterThan(300);
      } else if (d.boss) {
        expect(s.respawn, `${s.id} boss never comes back`).toBe(0);
      }
    }
    // each mine elite once, and Crowe once, with his guards gone with him
    const named = MINE_SPAWNS.filter((s) => getEnemy(s.def)!.elite || getEnemy(s.def)!.boss).map((s) => s.def);
    expect(dupes(named)).toEqual([]);
    for (const s of MINE_SPAWNS.filter((m) => m.camp === MINE_SPAWNS.find((c) => c.def === 'boss_crowe')!.camp)) {
      expect(s.respawn, s.id).toBe(0);
      expect(s.unlessFlag, s.id).toBe('script:queen:wakes');
    }
  });

  it('puts enough of each kill list where mq10-mq12 count them', () => {
    for (const qid of ['mq10', 'mq11', 'mq12']) {
      for (const o of QUESTS_BY_ID.get(qid)!.objectives) {
        if (o.type !== 'kill') continue;
        const list = Array.isArray(o.enemy) ? o.enemy : [o.enemy];
        const placed = MINE_SPAWNS.filter((s) => list.includes(s.def) && (!o.region || regionOf(s.camp!) === o.region));
        expect(placed.length, `${qid} ${o.text}`).toBeGreaterThanOrEqual(o.count);
        if (o.where && !o.region) {
          const p = poi(o.where);
          for (const s of placed) expect(Math.hypot(s.x - p.x, s.z - p.z), `${s.id} near ${o.where}`).toBeLessThan(25);
        }
      }
    }
    expect(chamberAt(...xyz(MINE_SPAWNS.find((s) => s.def === 'boss_crowe')!))?.id).toBe('mother_lode');
  });
});

function xyz(s: SpawnDef): [number, number, number] {
  return [s.x, s.y!, s.z];
}

describe('dungeon spawns: footing (density field, the same rock the bake meshes)', () => {
  it('stands every dungeon spawn on a floor: rock within 0.6 m under the feet, 2.2 m of air over it', () => {
    const bad: string[] = [];
    for (const s of DUNGEON_SPAWNS) {
      if (s.id in SETTLE_ONTO_FLOOR) continue;
      // roofs, the decks of the Walk and the wharf are built, not baked: the plan says where they are
      if (builtFloorAt(s.x, s.y!, s.z) !== null) continue;
      for (const p of footingProblems(s.x, s.y!, s.z)) bad.push(`${where(s)}: ${p}`);
    }
    expect(bad).toEqual([]);
  });

  it('lets the listed few drop onto a floor close under them, and only while they need to', () => {
    // (nobody is on the list today; whoever is has to be a spawn there is)
    expect(Object.keys(SETTLE_ONTO_FLOOR).filter((id) => !DUNGEON_SPAWNS.some((d) => d.id === id))).toEqual([]);
    for (const id of Object.keys(SETTLE_ONTO_FLOOR)) {
      const s = DUNGEON_SPAWNS.find((d) => d.id === id);
      expect(s, `${id} still exists`).toBeDefined();
      expect(footingProblems(s!.x, s!.y!, s!.z), `${id} stands now: take it off SETTLE_ONTO_FLOOR`).not.toEqual([]);
      const f = floorUnder(s!.x, s!.z, s!.y!, SETTLE_MAX);
      expect(f, `${id}: no floor within ${SETTLE_MAX} m`).not.toBeNull();
      expect(s!.y! - f!, id).toBeGreaterThan(FLOOR_BELOW);
      expect(footingProblems(s!.x, f!, s!.z), `${id} at its floor`).toEqual([]);
    }
  });
});

describe('dungeon spawns: placement', () => {
  it.skipIf(!regions)('resolves every spawn to the region its camp is named for (where kills are credited)', () => {
    const bad = DUNGEON_SPAWNS.filter((s) => regions!.at({ x: s.x, y: s.y!, z: s.z }) !== regionOf(s.camp!)).map(
      (s) => `${where(s)}: ${regions!.at({ x: s.x, y: s.y!, z: s.z })}, not ${regionOf(s.camp!)}`,
    );
    expect(bad).toEqual([]);
  });

  it('keeps clear of ride ends, hitching posts, Candlewick and the line through Underhalt', () => {
    const bad: string[] = [];
    for (const s of MINE_SPAWNS) {
      for (const r of RIDE_ENDS) {
        const d = Math.hypot(s.x - r.x, s.z - r.z);
        if (Math.abs(s.y! - r.y) < SAME_LEVEL && d < RIDE_CLEAR) bad.push(`${where(s)}: ${d.toFixed(1)} m from ${r.id}`);
      }
      for (const p of POIS.filter((q) => q.travel && q.y !== undefined)) {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (Math.abs(s.y! - p.y!) < SAME_LEVEL && d < TRAVEL_CLEAR) bad.push(`${where(s)}: ${d.toFixed(1)} m from hitching post ${p.id}`);
      }
      for (const n of CANDLEWICK) {
        const d = Math.hypot(s.x - n.x, s.z - n.z);
        if (Math.abs(s.y! - n.y!) < SAME_LEVEL && d < CANDLEWICK_CLEAR) bad.push(`${where(s)}: ${d.toFixed(1)} m from ${n.id} in Candlewick`);
      }
      if (Math.abs(s.y! - RAIL_Y) < SAME_LEVEL && railDist(s.x, s.z) < TRAIN_CLEAR) bad.push(`${where(s)}: ${railDist(s.x, s.z).toFixed(1)} m from the rails`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps packs tight and apart: 14 m between camps (along the gallery when they share one)', () => {
    const camps = new Map<string, SpawnDef[]>();
    for (const s of MINE_SPAWNS) camps.set(s.camp!, [...(camps.get(s.camp!) ?? []), s]);
    const centre = [...camps].map(([camp, list]) => {
      const c = { camp, x: 0, y: 0, z: 0 };
      for (const s of list) {
        c.x += s.x / list.length;
        c.y += s.y! / list.length;
        c.z += s.z / list.length;
      }
      for (const s of list) expect(Math.hypot(s.x - c.x, s.z - c.z), `${s.id} strays from its pack`).toBeLessThan(6);
      return { ...c, on: onGallery(c.x, c.y, c.z) };
    });
    const bad: string[] = [];
    for (let i = 0; i < centre.length; i++) {
      for (let j = i + 1; j < centre.length; j++) {
        const a = centre[i]!;
        const b = centre[j]!;
        const d = a.on && b.on && a.on.id === b.on.id ? Math.abs(a.on.s - b.on.s) : Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        if (d < PACK_GAP) bad.push(`${a.camp} / ${b.camp}: ${d.toFixed(1)} m`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('never stacks two dungeon spawns within 1.2 m', () => {
    const bad: string[] = [];
    for (let i = 0; i < DUNGEON_SPAWNS.length; i++) {
      for (let j = i + 1; j < DUNGEON_SPAWNS.length; j++) {
        const a = DUNGEON_SPAWNS[i]!;
        const b = DUNGEON_SPAWNS[j]!;
        if (Math.abs(a.y! - b.y!) < 2 && Math.hypot(a.x - b.x, a.z - b.z) < 1.2) bad.push(`${a.id} / ${b.id}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

/** The gallery a point stands in (within 3 m of its centre line, about level with it), and how far along. */
function onGallery(x: number, y: number, z: number): { id: string; s: number } | null {
  const p: [number, number, number] = [0, 0, 0];
  let best: { id: string; s: number; d: number } | null = null;
  for (const g of GALLERIES) {
    const path = galleryPath(g.id);
    for (let s = 0; s <= path.length; s += 0.5) {
      path.at(s, p);
      const d = Math.hypot(p[0] - x, p[2] - z);
      if (d < 3 && Math.abs(p[1] - y) < 3 && (!best || d < best.d)) best = { id: g.id, s, d };
    }
  }
  return best && { id: best.id, s: best.s };
}
