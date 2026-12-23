import { expect, it } from 'vitest';
import * as THREE from 'three';
import { footRunner } from '../../game/footrunner.node';
import { Physics } from '../../physics/physics';
import { roomSolids } from './railway-room';
import { sidingFrame } from './railway-siding';

it('walks up, turns and walks out both ways at every stage, with no phantom floor when away', async () => {
  const f = sidingFrame(), ph = await Physics.create();
  ph.addBox(new THREE.Vector3(f.x, f.y - 0.96, f.z), new THREE.Vector3(18, 0.5, 18));
  const set = roomSolids(ph, f);
  const runner = footRunner(ph);
  const z = () => (runner.pos.x - f.x) * f.tx + (runner.pos.z - f.z) * f.tz;
  for (let stage = 0; stage <= 4; stage++) {
    set(stage);
    ph.step();
    for (const s of [-1, 1]) {
      const yaw = f.yaw + (s > 0 ? Math.PI : 0);
      expect(runner.place(f.x + s * 9.7 * f.tx, f.y - 0.46, f.z + s * 9.7 * f.tz, yaw)).toBe(true);
      for (let i = 0; i < 220 && s * z() > -2.7; i++) runner.frame(1 / 60, yaw, true);
      expect(s * z()).toBeLessThan(-2.6);
      expect(runner.pos.y - f.y).toBeCloseTo(1.2, 1);
      for (let i = 0; i < 230 && s * z() < 9.6; i++) runner.frame(1 / 60, yaw + Math.PI, true);
      runner.frame(1 / 60, yaw, false);
      expect(s * z()).toBeGreaterThan(9.5);
    }
  }
  set(-1);
  ph.step();
  expect(runner.place(f.x, f.y - 0.46, f.z, f.yaw)).toBe(true);
  expect(runner.pos.y - f.y).toBeCloseTo(-0.45, 1);
  ph.world.free();
});
