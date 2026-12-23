// The foot of the bench trail at the Halt, as built, with the two bruisers the
// Judge found inside its steps in quest 6 and the drifter where he stood. Needs the bake.
import { describe, expect, it } from 'vitest';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena } from '../arena.node';
import { headroom } from './way-round';

describe.skipIf(!hasBake())('under the bench trail', () => {
  it('two bruisers come out from under the steps and up them', async () => {
    // (the bench stubs the page, and has to be first to)
    await arena({ level: 10 });
    const w = await headlessWorld();
    const a = await arena({ level: 10, physics: w.physics, heightAt: w.heightAt });
    a.state.damage = () => 0;
    const at = { x: 232.0, y: 21.0, z: 271.9 };
    w.physics.ensureTerrain(at);
    a.player.teleport(at.x, at.y, at.z, 0);
    const two = ([[232.4, 17.8, 274.5], [230.3, 17.6, 271.1]] as const).map(([x, y, z]) => {
      const m = a.foe('tin_bruiser', x, z);
      m.pos.set(x, y, z);
      return m;
    });
    const up = two.map(() => Infinity);
    const low = two.map(() => 0);
    const t0 = a.real;
    a.run(30, () => {
      a.state.save.hp = a.state.maxHp;
      a.player.teleport(at.x, at.y, at.z, 0);
      two.forEach((m, i) => {
        if (up[i] === Infinity && m.dist < 3 && Math.abs(m.pos.y - a.player.pos.y) < 1.6) up[i] = a.real - t0;
        if (a.real - t0 > 8 && headroom(a.physics, m.pos.x, m.pos.y, m.pos.z, m.body.height) < 1.8) low[i]! += 1 / 60;
      });
    });
    // (the second may have to wait its turn behind the first: the flight is a man wide)
    expect(Math.min(...up), `up after ${up.map((t) => t.toFixed(0))} s`).toBeLessThan(20);
    expect(Math.max(...low)).toBeLessThan(1);
  }, 900_000);
});
