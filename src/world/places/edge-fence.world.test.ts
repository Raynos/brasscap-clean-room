// The fences at the end of the country: the drifter went over them by walking on, and hung against nothing behind.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../../game/footrunner.node';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';

describe.skipIf(!hasBake())('the fence at the end of the country', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  it.each([
    ['north, east of the gate', 262, 8, Math.PI, (x: number, z: number) => z - 2],
    ['north, west of the gate', 236, 8, Math.PI, (x: number, z: number) => z - 2.4],
    ['north, the pole', 250.4, 8, Math.PI, (x: number, z: number) => z - 2.4],
    ['east', 491, 240, Math.PI / 2, (x: number) => 497.2 - x],
  ] as const)('%s: nobody goes over it by walking on', (_name, x, z, yaw, inside) => {
    const body = footRunner(w.physics);
    w.physics.ensureTerrain({ x, y: w.heightAt(x, z), z });
    body.place(x, w.heightAt(x, z) + 0.05, z, yaw);
    for (let t = 0; t < 180; t++) body.frame(1 / 60, yaw, true);
    expect(inside(body.pos.x, body.pos.z)).toBeGreaterThan(0);
    // (and it was the fence that stopped them, not something before it)
    expect(inside(body.pos.x, body.pos.z)).toBeLessThan(1.6);
  }, 300_000);
});
