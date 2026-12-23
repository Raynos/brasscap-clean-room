import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { POIS, poi } from '../../world/pois';
import { ROADS } from '../../world/roads';
import { rollEnemyLevel } from '../rules';
import { DUNGEON_SPAWNS } from './dungeon-spawns';
import { getEnemy, raresOf } from './enemies';
import { NPCS } from './npcs';
import { QUESTS } from './quests';
import { BAND_CLEAR, EARLY_QUEST_LEVEL, bandIndex, bandLeaks, eliteLeaks, type FoeSite, type StepSite } from './spawn-sites';
import { SPAWNS } from './spawns';

// Bands stay apart round the early quests: nothing two bands above a quest
// stands within 120 m of one of its steps (on the same level), no elite
// stands on the first quest road, and none round the first hunt's waypoint
// unless it is the quarry. (A level 1 to 3 drifter met level 7 to 9 riflemen
// at Pruitt's and Old Scratch's pack hunting coyotes off the stage.)

const hf = loadHeightField();
const groundY = (x: number, z: number, y?: number) => y ?? hf?.heightAt(x, z) ?? 250;
const top = { next: () => 0.9999 };

const FOES: (FoeSite & { gated: boolean })[] = [...SPAWNS, ...DUNGEON_SPAWNS].map((s) => {
  const d = getEnemy(s.def)!;
  // a common may roll up as one of its rares
  const lv = Math.max(rollEnemyLevel(d, top), ...raresOf(d.id).map((r) => rollEnemyLevel(r, top)));
  return { id: s.id, def: s.def, gated: s.ifFlag === 'lift_long_drop' || s.ifFlag === 'script:queen:wakes', top: lv, elite: !!d.elite, x: s.x, z: s.z, y: groundY(s.x, s.z, s.y) };
});

function at(poiId: string): { x: number; z: number; y: number } | null {
  const p = POIS.find((x) => x.id === poiId);
  return p ? { x: p.x, z: p.z, y: groundY(p.x, p.z, p.y) } : null;
}
const npcAt = (npc: string) => {
  const n = NPCS.find((x) => x.id === npc);
  return n ? at(n.poi) : null;
};

/** Every place an early quest sends the drifter: giver, each step, hand-in. */
const STEPS: StepSite[] = [];
for (const q of QUESTS) {
  if (q.level > EARLY_QUEST_LEVEL) continue;
  const add = (what: string, p: { x: number; z: number; y: number } | null) => p && STEPS.push({ what: `${q.id} ${what}`, level: q.level, ...p });
  add(`giver ${q.giver}`, q.giver === 'board' ? at('bounty_board') : npcAt(q.giver));
  add(`hand-in ${q.turnIn}`, q.turnIn === 'board' ? at('bounty_board') : npcAt(q.turnIn));
  for (const o of q.objectives) {
    if (o.type === 'talk') add(`talk ${o.npc}`, npcAt(o.npc));
    else if (o.type === 'reach') add(`reach ${o.poi}`, at(o.poi));
    else if (o.where) add(`${o.type} ${o.where}`, at(o.where));
  }
}

/** The first quest road: off the stage at the north trailhead, into Brasscap, out the cross street to Pruitt's gun lesson. */
const road = (id: string) => ROADS.find((r) => r.id === id)!.pts;
const FIRST_ROAD: [number, number][] = [
  ...road('stage_north').filter(([, z]) => z >= 8 && z <= 50),
  ...road('cross_west'),
  road('draw_road')[1]!,
  ...road('pruitt_lane'),
  [poi('pruitt_homestead').x, poi('pruitt_homestead').z],
];

/** All of it on the mesa top. */
const ROAD_Y = groundY(poi('pruitt_homestead').x, poi('pruitt_homestead').z);

/** The first hunt: mq02's coyotes north of town. */
const FIRST_HUNTS = QUESTS.filter((q) => q.id === 'mq02').flatMap((q) =>
  q.objectives.flatMap((o) => {
    if (o.type !== 'kill' || o.where !== 'north_trailhead') return [];
    const p = poi(o.where);
    const quarry = Array.isArray(o.enemy) ? o.enemy : [o.enemy];
    return [{ x: p.x, z: p.z, y: groundY(p.x, p.z, p.y), what: `${q.id} hunt at ${o.where}`, quarry }];
  }),
);

describe('bands round the early quests', () => {
  it('reads every step and foe', () => {
    expect(STEPS.length).toBeGreaterThan(40);
    expect(FOES.length).toBeGreaterThan(250);
    expect(FIRST_HUNTS.length).toBe(1);
    expect(bandIndex(3)).toBe(0);
    expect(bandIndex(4)).toBe(1);
    expect(bandIndex(9)).toBe(2);
    expect(bandIndex(20)).toBe(6);
  });

  it(`keeps foes two bands up ${BAND_CLEAR} m from every early quest step`, () => {
    // (what waits for the Long Drop job, or for the Queen to wake, is not there for anything before it)
    const early = STEPS.filter((s) => s.level < 8);
    expect(early.length).toBe(STEPS.length);
    expect(bandLeaks(STEPS, FOES.filter((f) => !f.gated))).toEqual([]);
    expect(FOES.filter((f) => f.gated).length).toBeGreaterThan(10);
  });

  it('keeps elites off the first quest road and away from its hunts', () => {
    expect(eliteLeaks(FIRST_ROAD, ROAD_Y, FIRST_HUNTS, FOES)).toEqual([]);
  });

  it('would catch the leaks it was written for', () => {
    // the Coach Bridge riflemen where they stood (66 m from Pruitt's), Old Scratch on the coyote flats
    const old: FoeSite[] = [
      { id: 'draw.bridge_riflemen.0', def: 'tin_rifleman', top: 9, elite: false, x: 146, z: 138, y: 252 },
      { id: 'stage_road.old_scratch.0', def: 'elite_old_scratch', top: 5, elite: true, x: 346, z: 34, y: 251 },
      { id: 'telegraph_hill.grandfather.0', def: 'elite_grandfather_rattler', top: 5, elite: true, x: 162, z: 40, y: 251 },
    ];
    expect(bandLeaks(STEPS, old).some((s) => s.startsWith('draw.bridge_riflemen.0') && s.includes('pruitt'))).toBe(true);
    const el = eliteLeaks(FIRST_ROAD, ROAD_Y, FIRST_HUNTS, old);
    expect(el.some((s) => s.startsWith('stage_road.old_scratch.0') && s.includes('mq02'))).toBe(true);
    expect(el.some((s) => s.startsWith('telegraph_hill.grandfather.0') && s.includes('road'))).toBe(true);
  });
});
