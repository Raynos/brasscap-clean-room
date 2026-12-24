// There is room for Lou's ring where he is met (under the cliffs by the Sorrow): whichever side they come at him from, it finds a
// place within a few steps that the drifter can be stood in the middle of, and that he can ride round.
import { describe, expect, it } from 'vitest';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { arena } from './arena.node';
import { LouRing } from './lou-ring';
import { RING } from './lou-logic';

describe.skipIf(!hasBake())('his ground as built', () => {
  it('has a ring in it from every side', async () => {
    await RAPIER.init();
    const w = await headlessWorld();
    w.physics.ensureTerrain({ x: 319, y: 17, z: 233 });
    const a = await arena({ level: 13, physics: w.physics, heightAt: (x, z) => w.terrain.heightAt(x, z) });
    a.g.bossStage = { intro() {}, finish() {} };
    const ring = new LouRing(a.game);
    const bad: string[] = [];
    for (let k = 0; k < 13; k++) {
      const r = k ? (k % 2 ? 9 : 16) : 0;
      const [x, z] = [319 + Math.sin(k * 0.55) * r, 233 + Math.cos(k * 0.55) * r];
      const y = w.physics.groundY(x, 24, z, 14);
      if (!Number.isFinite(y) || Math.abs(y - 17.4) > 2) continue;
      a.player.teleport(x, y, z, 0);
      const ok = (ring as unknown as { level(): boolean }).level();
      let steep = 0;
      for (let i = 0; i < 48; i++) {
        const u = (i / 48) * Math.PI * 2;
        const h = w.physics.groundY(ring.c.x + Math.sin(u) * RING.r, ring.c.y + 3.5, ring.c.z + Math.cos(u) * RING.r, 9);
        if (!Number.isFinite(h) || Math.abs(h - ring.c.y) > 2.2) steep++;
      }
      const roof = w.physics.raycast({ x: ring.c.x, y: ring.c.y + 0.3, z: ring.c.z } as never, { x: 0, y: 1, z: 0 } as never, 3);
      if (process.env.DBG) process.stderr.write(`${x.toFixed(0)},${z.toFixed(0)} y ${y.toFixed(1)} -> ${ok} ${ring.c.x.toFixed(0)},${ring.c.y.toFixed(1)},${ring.c.z.toFixed(0)} steep ${steep}/48 roof ${!!roof}\n`);
      if (!ok || steep > 10 || roof) bad.push(`${x.toFixed(0)},${z.toFixed(0)}: ${steep}`);
    }
    expect(bad).toEqual([]);
  }, 900_000);
});
