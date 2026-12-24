// How long Crowe lasts by a person's hands (person.node.ts), at each end of the levels he is met at. A drifter of
// 20 had him down in 50 s where one of 16 took three minutes.
import { describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena } from './arena.node';
import { BOSS_ON } from './boss-on';
import { BossStage } from './boss-stage';
import { HALL } from './crowe-logic';
import type { CroweBoil } from './crowe-boil';
import { CroweRoom } from './crowe-room';
import { kitIds, tonicOf, wellGeared } from './data/kit';
import { person } from './person.node';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';

interface Fight { secs: number; won: boolean; steps: number[]; least: number }

/** `boil`: with his big moment (boss-on.ts), and the shots that go with it. */
async function fights(level: number, seeds: readonly number[], boil = false, gear = level, bottles = 9): Promise<Fight[]> {
  const a = await arena({ level, floor: HALL.y, at: HALL });
  a.g.rpg.interact = new Interactions();
  a.g.rpg.quests = new QuestLog(a.state);
  a.g.rpg.props = { travelSpot: () => null };
  const stage = (a.g.bossStage = new BossStage(a.game));
  const was = BOSS_ON.crowe;
  BOSS_ON.crowe = boil;
  const room = new CroweRoom(a.g);
  BOSS_ON.crowe = was;
  const foes = a.mobs.update.bind(a.mobs);
  a.mobs.update = (dt: number) => {
    foes(dt);
    room.update(dt);
    stage.update(dt);
  };
  const posts = (room as unknown as { posts: { x: number; z: number; down: boolean }[]; boil: CroweBoil | null });
  for (const id of kitIds(wellGeared(gear))) {
    a.state.giveItem(id, 1);
    a.state.equip(id);
  }
  const at = a.player.pos;
  return seeds.map((seed) => {
    a.clear();
    a.state.save.level = level;
    a.state.revive(1);
    a.state.giveItem(tonicOf(gear), bottles);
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
      if (m.mem.heart === 1) {
        const s = posts.boil!.shelter.filter((x) => !x.down).sort((x, y) => Math.hypot(x.x - at.x, x.z - at.z) - Math.hypot(y.x - at.x, y.z - at.z))[0];
        const d = s ? Math.hypot(s.x - c.x, s.z - c.z) || 1 : 1;
        return s ? { x: s.x + ((s.x - c.x) / d) * 1.3, z: s.z + ((s.z - c.z) / d) * 1.3 } : null;
      }
      const last = (m.mem.phase ?? 0) >= 6 && !!posts.boil?.dark;
      if (!(m.mem.vent! > 0) && !last) return null;
      const q = (last ? posts.boil!.shelter : posts.posts).filter((x) => !x.down).sort((x, y) => Math.hypot(x.x - at.x, x.z - at.z) - Math.hypot(y.x - at.x, y.z - at.z))[0];
      if (!q) return null;
      const d = Math.hypot(q.x - c.x, q.z - c.z) || 1;
      return { x: q.x + ((q.x - c.x) / d) * 2, z: q.z + ((q.z - c.z) / d) * 2 };
    };
    const p = person(a, { seed, tonic: tonicOf(gear), room: { x: HALL.x, z: HALL.z, r: 13 }, boss: () => (m.dead ? undefined : m), others: () => m.mem.men === 1, goal });
    const t0 = a.g.time as number;
    const f: Fight = { secs: 0, won: false, steps: [], least: 1 };
    for (let t = 0; t < 420 && !m.dead; t++)
      a.run(1, () => {
        // (a second to see the button, and he presses it)
        if (stage.playing?.phase === 'hold' && stage.playing.t > 1) input.inject.tap('attack');
        if (!stage.active) p.tick();
        const s = m.mem.phase ?? 0;
        if (s !== f.steps[f.steps.length - 1] && s) f.steps.push(s);
      });
    f.secs = (a.g.time as number) - t0;
    if (process.env.LENGTHS && !m.dead) process.stderr.write(JSON.stringify({ mem: m.mem, hp: m.hp / m.maxHp, least: m.least / m.maxHp, stage: stage.playing, open: m.openT }) + '\n');
    f.won = m.dead;
    if (process.env.LENGTHS) process.stderr.write(`CROWE L${level} gear ${gear} ${f.secs.toFixed(0)} s, ${p.drunk} bottles, ${p.deaths} deaths\n`);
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

  it.each([16, 18, 20])('and with his boiler shut and the silver down, at level %i', async (level) => {
    const all = await fights(level, [1, 2, 3], true);
    for (const f of all) {
      expect(f.won).toBe(true);
      expect(f.steps).toEqual([1, 2, 3, 4, 5, 6]);
      expect(f.secs).toBeGreaterThan(130);
      expect(f.secs).toBeLessThan(270);
    }
  }, 240_000);

  it('can be won with the gear of four levels under, and five of its bottles', async () => {
    const all = await fights(16, [1, 2, 3], true, 12, 5);
    expect(all.filter((f) => f.won).length).toBeGreaterThanOrEqual(2);
  }, 240_000);
});
