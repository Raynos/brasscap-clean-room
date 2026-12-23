// A wyrm that cannot come up under the drifter does not stay down for ever.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';

describe('a wyrm and a drifter in a cleft', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 20 });
    // walls every three metres either side of the drifter, 30 m of them: nowhere among them is there room for a wyrm
    for (let i = -5; i <= 5; i++) a.physics.addBox(new THREE.Vector3(i * 3 + 1.5, 3, 0), new THREE.Vector3(0.3, 3, 15));
    a.physics.step();
  });
  it('comes up again within half a minute, on open ground', () => {
    for (const id of ['dust_wyrm', 'boss_old_thunder']) {
      a.clear();
      a.player.teleport(0, 0, 0, 0);
      const m = a.foe(id, 0, 21);
      let under = 0;
      let longest = 0;
      a.run(75, () => {
        a.state.save.hp = a.state.maxHp;
        under = m.burrowed ? under + 1 / 60 : 0;
        longest = Math.max(longest, under);
      });
      expect(m.dead).toBe(false);
      expect(longest, id).toBeGreaterThan(8);
      expect(longest, id).toBeLessThan(30);
    }
  });
});

describe('a wyrm asleep with rock before its eyes', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 20 });
    a.physics.addBox(new THREE.Vector3(0, 0, 0), new THREE.Vector3(12, 8, 0.2));
    a.physics.step();
  });
  it('wakes when somebody stands beside it, and sleeps on when they are only near', () => {
    a.clear();
    a.player.teleport(0, 0, 8, 0);
    const m = a.foe('silverback_wyrm', 0, -1);
    // (the arena rouses whoever it puts down)
    m.setAggro(false);
    m.alerted = false;
    a.run(4);
    expect(m.burrowed).toBe(true);
    expect(m.state).toBe('idle');
    a.player.teleport(0, 0, 0.9, 0);
    let woke = false;
    a.run(4, () => {
      a.state.save.hp = a.state.maxHp;
      woke ||= m.state !== 'idle';
    });
    expect(woke).toBe(true);
  });
});
