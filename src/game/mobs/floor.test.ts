// A boss keeps to the floor it fights on. On the real butte: crowded toward the
// rim, the Deacon used to back off down the side of it a step at a time, to a
// ledge nobody could get to, and quest 5 could not be finished.
import { describe, expect, it } from 'vitest';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena } from '../arena.node';

const NAVE = { x: 96.8, y: 336.1, z: 219.2 };
/** Open ground of the top near its rim, where the bot fought him. */
const RIM: readonly [number, number][] = [[80, 217], [80, 228], [85, 231], [84, 212]];

describe.skipIf(!hasBake())('the Deacon on Mission Butte', () => {
  it('will not be led off the top of it', async () => {
    // (the bench stubs the page, and has to be first to)
    await arena({ level: 9 });
    const w = await headlessWorld();
    const a = await arena({ level: 9, physics: w.physics, heightAt: w.heightAt });
    a.state.damage = () => 0;
    for (const [x, z] of RIM) {
      a.clear();
      w.physics.ensureTerrain({ x, y: NAVE.y, z });
      a.player.teleport(x + 4, NAVE.y + 0.3, z, 0);
      const m = a.g.mobs.spawn('boss_deacon', x, NAVE.y, z, 0, { camp: 'arena', level: 8, rare: false })!;
      let low = Infinity;
      a.run(60, () => {
        // always three paces from him, on the nave's side
        const [dx, dz] = [NAVE.x - m.pos.x, NAVE.z - m.pos.z];
        const d = Math.hypot(dx, dz) || 1;
        a.player.teleport(m.pos.x + (dx / d) * 3, Math.max(m.pos.y, NAVE.y) + 0.1, m.pos.z + (dz / d) * 3, 0);
        low = Math.min(low, m.pos.y);
      });
      expect(low, `backed off from ${x}, ${z}`).toBeGreaterThan(NAVE.y - 2.6);
    }
  }, 900_000);
});
