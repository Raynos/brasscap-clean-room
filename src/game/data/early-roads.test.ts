// The roads of quests 1 to 4. Eight foes came at once at a drifter riding to the
// Lazy K by (309, 98): ten stood within forty metres. Nowhere on those roads,
// nor on the straight ride between one step and the next, may more than MOST
// come at once: whoever would see them there, and whoever those would call.
import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { POIS } from '../../world/pois';
import { ROADS } from '../../world/roads';
import { getEnemy } from './enemies';
import { SPAWNS } from './spawns';

const MOST = 4;
/** How far a foe that has seen somebody is heard by the others (brains.ts: 12 to 16 m). */
const CALLS = 14;

type P = readonly [number, number];
const poi = (id: string): P => {
  const p = POIS.find((x) => x.id === id)!;
  return [p.x, p.z];
};
const road = (id: string): readonly P[] => ROADS.find((r) => r.id === id)!.pts;

const LEGS: Record<string, readonly P[]> = {
  'the stage road': road('stage_north').filter(([, z]) => z >= 8),
  "to Pruitt's": [...road('cross_west'), ...road('draw_road').slice(0, 2), ...road('pruitt_lane'), poi('pruitt_homestead')],
  'the rim road to the Longrope': [...road('east_lane'), ...road('rim_east').slice(0, 3), ...road('longrope_path')],
  'straight from town to the Longrope': [[258, 88], poi('longrope_north')],
  'straight from the lift to the Longrope': [poi('cliff_lift_top'), poi('longrope_north')],
  'straight from the trailhead to the Longrope': [poi('north_trailhead'), poi('longrope_north')],
  "from Pruitt's to town": [poi('pruitt_homestead'), poi('saloon')],
  'the ranch track to the house': [...road('ranch_track').slice(0, 3), poi('lazy_k')],
};

// (on the mesa top, and not the siege: a quest's fight is as big as the quest makes it)
const FOES = SPAWNS.filter((s) => (s.y === undefined || s.y > 240) && !s.ifFlag && !s.id.startsWith('lazy_k.siege')).map((s) => ({ ...s, sight: getEnemy(s.def)!.sight }));

export function comeAt(x: number, z: number): string[] {
  const up = FOES.filter((f) => Math.hypot(f.x - x, f.z - z) <= f.sight);
  for (let i = 0; i < up.length; i++) for (const f of FOES) if (!up.includes(f) && Math.hypot(f.x - up[i]!.x, f.z - up[i]!.z) <= CALLS) up.push(f);
  return up.map((f) => f.id);
}

describe('the roads of the first four quests', () => {
  for (const [name, pts] of Object.entries(LEGS))
    it(`${name}: never more than ${MOST} at once`, () => {
      let worst: { n: number; at: string; who: string[] } = { n: 0, at: '', who: [] };
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1]!, pts[i]!];
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
        for (let k = 0; k <= n; k++) {
          const x = a[0] + ((b[0] - a[0]) * k) / n;
          const z = a[1] + ((b[1] - a[1]) * k) / n;
          const who = comeAt(x, z);
          if (who.length > worst.n) worst = { n: who.length, at: `${x.toFixed(0)}, ${z.toFixed(0)}`, who };
        }
      }
      expect(worst.n, `${worst.at}: ${worst.who.join(' ')}`).toBeLessThanOrEqual(MOST);
    });

  // (level ground over 240 m is a spire's top as well: the wyrmlings stood on one, 384 m up)
  const hf = loadHeightField();
  it.skipIf(!hf)('stands the camps that were moved on the flat of the mesa', () => {
    for (const s of SPAWNS) if (/old_scratch|flats_coyotes|grandfather|rim_camp|flat_wyrmlings/.test(s.id)) expect(Math.abs(hf!.heightAt(s.x, s.z) - 251), s.id).toBeLessThan(5);
  });

  it('keeps Old Scratch and his pack sixty metres off all of them', () => {
    for (const s of SPAWNS.filter((x) => x.id.startsWith('stage_road.old_scratch')))
      for (const [name, pts] of Object.entries(LEGS))
        for (let i = 1; i < pts.length; i++) {
          const [a, b] = [pts[i - 1]!, pts[i]!];
          const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
          const t = Math.max(0, Math.min(1, ((s.x - a[0]) * dx + (s.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
          expect(Math.hypot(s.x - a[0] - dx * t, s.z - a[1] - dz * t), `${s.id} and ${name}`).toBeGreaterThanOrEqual(60);
        }
  });
});
