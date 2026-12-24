// How long Crowe lasts by a person's hands (person.node.ts), at each end of the levels he is met at. A drifter of
// 20 had him down in 50 s where one of 16 took three minutes.
import { describe, expect, it } from 'vitest';
import { arena } from './arena.node';
import { HALL } from './crowe-logic';
import { CroweRoom } from './crowe-room';
import { kitIds, tonicOf, wellGeared } from './data/kit';
import { person } from './person.node';

interface Fight { secs: number; won: boolean; steps: number[]; least: number }

async function fights(level: number, seeds: readonly number[]): Promise<Fight[]> {
  const a = await arena({ level, floor: HALL.y, at: HALL });
  const room = new CroweRoom(a.g);
  const posts = (room as unknown as { posts: { x: number; z: number; down: boolean }[] });
  for (const id of kitIds(wellGeared(level))) {
    a.state.giveItem(id, 1);
    a.state.equip(id);
  }
  const at = a.player.pos;
  return seeds.map((seed) => {
    a.clear();
    a.state.save.level = level;
    a.state.revive(1);
    a.state.giveItem(tonicOf(level), 9);
    a.player.teleport(HALL.x - 12, HALL.y, HALL.z, Math.PI / 2);
    const m = a.mobs.spawn('boss_crowe', HALL.x + 6, HALL.y, HALL.z, -Math.PI / 2, { camp: 'arena' })!;
    m.setAggro(true);
    m.alerted = true;
    for (const dz of [-3.5, 3.5]) a.foe('tinplate_guard', HALL.x + 4, HALL.z + dz, { level: 17 });
    const goal = (): { x: number; z: number } | null => {
      if (m.openT > 0) return null;
      const c = m.pos;
      if (m.mem.pipes! > 0) {
        // round him, a step at a time
        const to = Math.atan2(at.x - c.x, at.z - c.z);
        const off = Math.atan2(Math.sin(m.yaw + Math.PI - to), Math.cos(m.yaw + Math.PI - to));
        const next = to + Math.max(-0.8, Math.min(0.8, off));
        return { x: c.x + Math.sin(next) * 5.5, z: c.z + Math.cos(next) * 5.5 };
      }
      if (!(m.mem.vent! > 0)) return null;
      const q = posts.posts.filter((x) => !x.down).sort((x, y) => Math.hypot(x.x - at.x, x.z - at.z) - Math.hypot(y.x - at.x, y.z - at.z))[0];
      if (!q) return null;
      const d = Math.hypot(q.x - c.x, q.z - c.z) || 1;
      return { x: q.x + ((q.x - c.x) / d) * 2, z: q.z + ((q.z - c.z) / d) * 2 };
    };
    const p = person(a, { seed, tonic: tonicOf(level), room: { x: HALL.x, z: HALL.z, r: 13 }, boss: () => (m.dead ? undefined : m), others: () => m.mem.men === 1, goal });
    const t0 = a.g.time as number;
    const f: Fight = { secs: 0, won: false, steps: [], least: 1 };
    for (let t = 0; t < 420 && !m.dead; t++)
      a.run(1, () => {
        room.update(1 / 60);
        p.tick();
        const s = m.mem.phase ?? 0;
        if (s !== f.steps[f.steps.length - 1] && s) f.steps.push(s);
      });
    f.secs = (a.g.time as number) - t0;
    f.won = m.dead;
    if (process.env.LENGTHS) process.stderr.write(`CROWE L${level} ${f.secs.toFixed(0)} s, ${p.drunk} bottles, ${p.deaths} deaths\n`);
    return f;
  });
}

describe("Crowe by a person's hands", () => {
  it.each([16, 18, 20])('is three to four minutes at level %i, with every step of it played', async (level) => {
    const all = await fights(level, [1, 2, 3]);
    for (const f of all) {
      expect(f.won).toBe(true);
      expect(f.steps).toEqual([1, 2, 3, 4, 5, 6]);
      expect(f.secs).toBeGreaterThan(145);
      expect(f.secs).toBeLessThan(270);
    }
    const mean = all.reduce((n, f) => n + f.secs, 0) / all.length;
    expect(mean).toBeGreaterThan(165);
    expect(mean).toBeLessThan(245);
  }, 240_000);
});
