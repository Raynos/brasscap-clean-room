// The ladders out of the Sorrow, on the land as baked: somebody can stand at
// the foot and at the head of each, nothing is in the climber's way, and from
// the head there is a way on. Needs the bake (npm run bake); skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Player } from '../game/player';
import { footRunner } from '../game/footrunner.node';
import { QUERY_WORLD_ONLY, RAPIER } from '../physics/physics';
import { ON_FOOT, wayOn } from '../physics/way-on';
import { along, BANK_LADDERS } from './bank-ladders';
import { hasBake, headlessWorld, type HeadlessWorld } from './headless.node';

describe.skipIf(!hasBake())('the ladders on the banks of the Sorrow', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  it.each(BANK_LADDERS.map((l) => [l.id, l] as const))('%s', (_, l) => {
    const pl = new Player(w.physics, new THREE.Scene());
    pl.bed = w.heightAt;
    const run = footRunner(w.physics, pl);
    for (const [end, p] of [['foot', l.bottom], ['head', l.top]] as const) {
      w.physics.ensureTerrain({ x: p[0], y: p[1], z: p[2] });
      expect(run.place(p[0], p[1], p[2], l.yaw), `stands at the ${end}`).toBe(true);
      expect(Math.abs(run.pos.y - p[1]), `height at the ${end}`).toBeLessThan(1);
      // (and goes on standing there: off the bank itself he slid back in before he had hold of a rung)
      for (let i = 0; i < 180; i++) run.frame(1 / 60, l.yaw, false);
      expect(Math.hypot(run.pos.x - p[0], run.pos.z - p[2]), `still at the ${end}`).toBeLessThan(0.8);
    }
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let y = l.y0; y < l.y1 - 0.3; y += 0.3) {
      const [x0, z0] = along(l, y), [x1, z1] = along(l, y + 0.3);
      a.set(x0, y + 1.2, z0);
      b.set(x1, y + 1.5, z1).sub(a);
      const L = b.length();
      expect(w.physics.sphereCast(a, b.normalize(), 0.25, L, QUERY_WORLD_ONLY), `clear at ${y.toFixed(1)}`).toBeGreaterThan(L - 0.02);
    }
    expect(wayOn(w, { x: run.pos.x, y: run.pos.y, z: run.pos.z }, ON_FOOT), 'a way on from the head').toBe(true);
    run.leave();
  });
});
