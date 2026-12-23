// Into the Sorrow on foot, in the world as built: the way a bot ran along its
// bottom, and straight across it. Needs the bake (npm run bake); skipped
// without it, like the other world tests.
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { input } from '../input';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { RIVER_Y } from '../world/layout';
import { footRunner } from './footrunner.node';
import { Player } from './player';
import { WADE } from './wade-logic';

describe.skipIf(!hasBake())('the Sorrow, on foot', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);
  afterEach(() => input.inject.move(0, 0));

  it.each([
    ['from the Halt side down to Perdition', [[224, 305], [208, 316], [171, 320], [131, 320], [79, 339]]],
    ['and back up', [[79, 339], [131, 320], [171, 320], [208, 316], [224, 305]]],
  ] as const)('%s he wades at the chest, and comes out', (_, way) => {
    const pl = new Player(w.physics, new THREE.Scene());
    pl.bed = w.heightAt;
    const run = footRunner(w.physics, pl);
    const [x0, z0] = way[0];
    w.physics.ensureTerrain({ x: x0, y: w.heightAt(x0, z0), z: z0 });
    run.place(x0, Math.max(w.heightAt(x0, z0), RIVER_Y - WADE.deep), z0, 0);
    let lowest = Infinity, wet = 0;
    for (const [x, z] of way.slice(1)) {
      let t = 0;
      for (; t < 60 && Math.hypot(pl.pos.x - x, pl.pos.z - z) > 2; t += 1 / 60) {
        // (the land comes in round him, as the game has it)
        w.physics.ensureTerrain(pl.pos);
        run.frame(1 / 60, Math.atan2(x - pl.pos.x, z - pl.pos.z), true);
        lowest = Math.min(lowest, pl.pos.y);
        if (pl.pos.y < RIVER_Y - 1) wet += 1 / 60;
      }
      expect(t, `on the way to ${x}, ${z} he is at ${pl.pos.toArray().map((v) => v.toFixed(1))}`).toBeLessThan(60);
    }
    expect(lowest).toBeGreaterThan(RIVER_Y - WADE.deep - 0.01);
    expect(wet).toBeGreaterThan(5);
    expect(pl.pos.y).toBeGreaterThan(RIVER_Y - WADE.deep - 0.01);
    run.leave();
  }, 240_000);
});
