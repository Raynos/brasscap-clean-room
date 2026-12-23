// A blade reaches as far up as it does down, and a foe on a car's roof jumps down to fight.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';
import { bladeReaches } from './fair-logic';
import type { Mob, MobFrame } from './mob';

describe('a blade and the height between', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 5 });
  });
  /** A foe on a roof `y` up, its middle `z` ahead of the drifter. */
  const onRoof = (y: number, z: number): { m: Mob; car: THREE.Object3D } => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    const car = new THREE.Object3D();
    car.position.set(0, 0, z);
    car.updateMatrixWorld(true);
    const frame: MobFrame = { node: car, y, minX: -1, maxX: 1, minZ: -0.4, maxZ: 6 };
    const m = a.g.mobs.spawn('tin_cutthroat', 0, y, 0, Math.PI, { frame, level: 5, rare: false })!;
    m.setAggro(true);
    m.alerted = true;
    return { m, car };
  };

  it('is the same both ways, and grows with a giant', () => {
    for (const dy of [0, 1, 1.6]) expect(bladeReaches(dy, 1.8) && bladeReaches(-dy, 1.8)).toBe(true);
    for (const dy of [1.7, 2, 3]) expect(bladeReaches(dy, 1.8) || bladeReaches(-dy, 1.8)).toBe(false);
    expect(bladeReaches(4, 8)).toBe(true);
  });

  it('does nothing from two metres up, where the drifter cannot answer', () => {
    a.g.mobs.deckUnder = undefined;
    const { m } = onRoof(2, 1.4);
    let hurt = 0;
    let hp = a.state.save.hp;
    a.run(20, () => {
      if (a.state.save.hp < hp) hurt++;
      hp = a.state.save.hp = a.state.maxHp;
    });
    expect(m.pos.y).toBeCloseTo(2);
    expect(hurt).toBe(0);
    expect(a.g.mobs.inArc(a.player.pos, 0, 6, 360, [])).not.toContain(m);
  });

  it('so it jumps down on to their deck, and there it can fight and be fought', () => {
    const { m, car } = onRoof(2, 1.4);
    const deck: MobFrame = { node: new THREE.Object3D(), y: 0, minX: -1.3, maxX: 1.3, minZ: -4, maxZ: 4 };
    a.g.mobs.deckUnder = () => deck;
    let down = -1;
    let hurt = 0;
    let hp = a.state.save.hp;
    const t0 = a.real;
    a.run(14, () => {
      car.updateMatrixWorld(true);
      if (down < 0 && m.frame === deck && m.pos.y < 0.05) down = a.real - t0;
      if (a.state.save.hp < hp) hurt++;
      hp = a.state.save.hp = a.state.maxHp;
    });
    a.g.mobs.deckUnder = undefined;
    expect(down).toBeGreaterThan(1);
    expect(down).toBeLessThan(5);
    expect(hurt).toBeGreaterThan(0);
    expect(a.g.mobs.inArc(a.player.pos, 0, 6, 360, [])).toContain(m);
  });
});
