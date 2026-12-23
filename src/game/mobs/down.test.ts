// A foe that finds itself on a roof gets down off it, and one that has let go does not come and go.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';
import type { Mob } from './mob';

describe('up on a roof', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 5 });
    // a house 10 m square and 4.6 m high, 14 m off
    a.physics.addBox(new THREE.Vector3(0, 2.3, 14), new THREE.Vector3(5, 2.3, 5));
    a.physics.step();
  });
  const up = (id: string): Mob => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    const m = a.foe(id, 0, 14);
    m.home.set(12, 0, 14);
    m.place(0, 4.6, 14, Math.PI);
    m.home.set(12, 0, 14);
    m.setAggro(true);
    m.alerted = true;
    return m;
  };
  it('comes down within some six seconds, by the eave, and not into the house', () => {
    for (const id of ['tin_sergeant', 'tin_gunhand', 'coyote']) {
      const m = up(id);
      expect(m.pos.y).toBeGreaterThan(4);
      let down = -1;
      const t0 = a.real;
      a.run(7, () => {
        a.state.save.hp = a.state.maxHp;
        if (down < 0 && m.pos.y < 0.4) down = a.real - t0;
      });
      expect(down, id).toBeGreaterThan(0);
      expect(down, id).toBeLessThan(6.2);
      expect(Math.abs(m.pos.x) > 5 || Math.abs(m.pos.z - 14) > 5, id).toBe(true);
    }
  });
  it('does not go hopping down a hillside', () => {
    const land = a.g.terrain as { heightAt: (x: number, z: number) => number };
    const was = land.heightAt;
    land.heightAt = () => 4.6;
    const m = up('tin_gunhand');
    let high = 0;
    a.run(6, () => {
      a.state.save.hp = a.state.maxHp;
      if ((m as unknown as { hop: unknown }).hop) high++;
    });
    land.heightAt = was;
    expect(high).toBe(0);
  });
  it('stays at its post if that is where it lives', () => {
    a.clear();
    a.player.teleport(0, 0, -8, 0);
    const m = a.foe('tin_lookout', 0, 14);
    m.place(0, 4.6, 14, Math.PI);
    m.setAggro(true);
    a.run(8, () => (a.state.save.hp = a.state.maxHp));
    expect(m.pos.y).toBeGreaterThan(4);
  });
});
