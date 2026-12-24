import { describe, expect, it } from 'vitest';
import { POIS } from '../../world/pois';
import { DUNGEON_SPAWNS } from './dungeon-spawns';
import { raresOf } from './enemies';
import { QUESTS } from './quests';
import { SPAWNS } from './spawns';

// A hunt is where its waypoint says it is: every "kill N of these" with a
// place named has at least N of them standing within a short ride of that
// place (or, when the hunt is over a whole country, in that country with some
// of them by the waypoint), so nobody finishes a quest by waiting on a respawn.

const ALL = [...SPAWNS, ...DUNGEON_SPAWNS];
const NEAR = 130;

/** Quests the train's crew supplies (nothing placed to count). */
const SUPPLIED = new Set<string>(['mq08']);
/** Foes a duel or the train stands up when the time comes. */
const STAGED = new Set<string>(['elite_dandy_jim', 'boss_hanged_judge', 'boss_gentleman_ash', 'boss_bess']);

function placed(enemies: string[], x: number, z: number, region?: string): { near: number; all: number } {
  // a rare stands in for its common kind at the same spot, so it counts as one
  const kinds = new Set(enemies);
  for (const e of enemies) for (const r of raresOf(e)) kinds.add(r.id);
  const of = ALL.filter((s) => kinds.has(s.def));
  const near = of.filter((s) => Math.hypot(s.x - x, s.z - z) <= NEAR).length;
  return { near, all: region ? of.filter((s) => s.id.startsWith(region + '.')).length : near };
}

describe('hunts', () => {
  it('stand enough of the hunted near the waypoint that names the place', () => {
    const short: string[] = [];
    for (const q of QUESTS) {
      if (SUPPLIED.has(q.id)) continue;
      for (const o of q.objectives) {
        if (o.type !== 'kill' || !o.where) continue;
        const p = POIS.find((x) => x.id === o.where);
        if (!p) { short.push(q.id + ' "' + o.text + '": there is no place ' + o.where); continue; }
        const enemies = Array.isArray(o.enemy) ? o.enemy : [o.enemy];
        if (enemies.every((e) => STAGED.has(e))) continue;
        const n = placed(enemies, p.x, p.z, o.region);
        const where = o.region ? 'in ' + o.region : 'within ' + NEAR + ' m of ' + o.where;
        if (n.all < o.count) short.push(q.id + ' "' + o.text + '": ' + n.all + ' of ' + o.count + ' ' + where);
        else if (n.near < 1) short.push(q.id + ' "' + o.text + '": none within ' + NEAR + ' m of ' + o.where);
      }
    }
    expect(short).toEqual([]);
  });
});
