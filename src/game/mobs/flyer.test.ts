// A bird goes round rock, not through it, and fights at the drifter's height, not the butte's.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';
import { flyHeight } from './fair-logic';

describe('a flyer and the rock', () => {
  let a: Arena;
  // a butte 12 m high, 10 m by 40 m, its face 5 m from the drifter
  const HALF = new THREE.Vector3(5, 6, 20);
  const AT = new THREE.Vector3(10, 6, 0);
  beforeAll(async () => {
    a = await arena({ level: 5 });
    a.physics.addBox(AT, HALF);
    a.physics.step();
  });
  const inRock = (p: THREE.Vector3): boolean => Math.abs(p.x - AT.x) < HALF.x && Math.abs(p.z - AT.z) < HALF.z && p.y < AT.y + HALF.y;

  it('stays out of it, and near the drifter, and still attacks', () => {
    for (const id of ['vulture', 'cave_bat']) {
      a.clear();
      a.player.teleport(0, 0, 0, 0);
      const m = a.foe(id, -5, 6);
      m.setAggro(true);
      m.alerted = true;
      let n = 0;
      let rock = 0;
      let high = 0;
      a.run(40, () => {
        a.state.save.hp = a.state.maxHp;
        n++;
        if (inRock(m.pos)) rock++;
        high = Math.max(high, n > 180 ? m.pos.y : 0);
      });
      expect(rock / n, id).toBeLessThan(0.005);
      expect(high, id).toBeLessThan(6);
      // (in the open it is 4 or 5 for a vulture, 5 to 7 for a bat)
      expect(m.attacks, id).toBeGreaterThanOrEqual(3);
    }
  });
  it('holds its height from the drifter, and clears what is under it', () => {
    expect(flyHeight(0, 0, 3.4)).toBeCloseTo(3.4);
    expect(flyHeight(-30, 0, 9)).toBe(5);
    expect(flyHeight(12, 0, 3.4)).toBeCloseTo(13.2);
  });
});
