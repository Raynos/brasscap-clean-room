// The warning is called, and the rustlers come: seen from the farm, on the ground as built. (They stayed in their
// camps: 34 seconds of nothing, and then six men strolling on a hill.)
import { beforeAll, describe, expect, it } from 'vitest';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { arena, stubBrowser, type Arena } from '../game/arena.node';
import { SPAWNS } from '../game/data/spawns';
import { FarmRaid, PACKS, THEN } from './raid';

describe.skipIf(!hasBake())('the rustlers at the Pruitt place', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    stubBrowser();
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  async function farm(): Promise<{ a: Arena; near: (camp: string) => number; walk: (secs: number, on: boolean, each?: () => void) => void }> {
    const heightAt = w.heightAt;
    const a = await arena({ level: 3, gear: ['rev_navy'], physics: w.physics, heightAt });
    const y = heightAt(150, 78);
    w.physics.ensureTerrain({ x: 150, y, z: 78 });
    a.player.teleport(150, y + 0.05, 78, 0);
    for (const { camp } of PACKS) for (const s of SPAWNS.filter((s) => s.id.startsWith(camp) || s.camp === camp)) {
      const at = heightAt(s.x, s.z);
      w.physics.ensureTerrain({ x: s.x, y: at, z: s.z });
      a.mobs.spawn(s.def, s.x, at + 0.05, s.z, 0, { camp, level: 2, rare: false });
    }
    const raid = new FarmRaid();
    return {
      a,
      near: (camp) => a.mobs.list.filter((m) => m.camp === camp && !m.dead && Math.hypot(m.wpos.x - a.player.pos.x, m.wpos.z - a.player.pos.z) < 17).length,
      walk: (secs, on, each) => a.run(secs, () => { a.state.revive(1); raid.update(a.g, on, 1 / 60); each?.(); }),
    };
  }

  it('come in on the warning, all of them, and nobody comes before it', async () => {
    const { a, near, walk } = await farm();
    expect(a.mobs.list.length).toBe(6);
    walk(12, false);
    expect([near(PACKS[0].camp), near(PACKS[1].camp)]).toEqual([0, 0]);
    walk(4, true);
    expect(near(PACKS[0].camp)).toBe(0);
    let first = 0, second = 0, t = 4;
    walk(56, true, () => { t += 1 / 60; if (!first && near(PACKS[0].camp) >= 2) first = t; if (!second && near(PACKS[1].camp) >= 2) second = t; });
    expect(first, 'the first of them in the yard').toBeGreaterThan(5);
    expect(first).toBeLessThan(18);
    expect(second, 'and the others').toBeGreaterThan(THEN);
    expect(second).toBeLessThan(THEN + 26);
  }, 900_000);

  it('the others come early when the first are nearly done', async () => {
    const { a, near, walk } = await farm();
    walk(9, true);
    for (const m of a.mobs.list.filter((m) => m.camp === PACKS[0].camp).slice(0, 2)) m.dead = true;
    let t = 0, second = 0;
    walk(24, true, () => { t += 1 / 60; if (!second && near(PACKS[1].camp) >= 2) second = t; });
    expect(second).toBeGreaterThan(0);
    expect(second).toBeLessThan(18);
  }, 900_000);
});
