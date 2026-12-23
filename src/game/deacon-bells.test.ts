// The Deacon's bells call his flock until they are shot silent, and the last leaves him open.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from './arena.node';
import { ANSWERS, DeaconBells, LISTENS } from './deacon-bells';
import type { Mob } from './mobs/mob';

const FLOOR = 336.1;

describe("the Deacon's bells", () => {
  let a: Arena;
  let m: Mob;
  let bells: DeaconBells;
  beforeAll(async () => {
    a = await arena({ level: 8, floor: FLOOR, at: { x: 94, z: 219 } });
  });
  beforeEach(() => {
    a.clear();
    a.combat.gongs.clear();
    a.player.teleport(92, FLOOR, 219, 0);
    m = a.foe('boss_deacon', 97, 219, { idle: true });
    m.setAggro(true);
    bells = new DeaconBells(a.g);
  });
  const run = (secs: number): void => {
    let was = a.real;
    a.run(secs, (t) => {
      a.state.save.hp = a.state.maxHp;
      bells.update(t - was);
      was = t;
    });
  };
  const flock = (): number => a.mobs.list.filter((o) => o.def.id === 'acolyte' && !o.dead).length;
  const shootAll = (): void => {
    for (const q of [...a.combat.gongs.values()]) q.struck();
  };

  it('hang quiet until he is hurt, then call one after another, and never a crowd', () => {
    m.mem.phase = 1;
    run(6);
    expect(bells.tolling).toBe(0);
    expect(flock()).toBe(0);
    m.mem.phase = 2;
    run(ANSWERS.first + 1);
    expect(bells.tolling).toBe(3);
    expect(flock()).toBe(1);
    run(ANSWERS.every * 5);
    expect(flock()).toBe(ANSWERS.most);
  });
  it('are shot silent, and the last leaves him open', () => {
    m.mem.phase = 2;
    run(1);
    const [one] = a.combat.gongs.values();
    one!.struck();
    expect(bells.tolling).toBe(2);
    expect(m.openT).toBe(0);
    shootAll();
    expect(bells.tolling).toBe(0);
    expect(m.openT).toBeGreaterThan(LISTENS - 0.5);
    run(20);
    expect(flock()).toBe(0);
  });
  it('toll again at his last third, and stop with him', () => {
    m.mem.phase = 2;
    run(1);
    shootAll();
    m.mem.phase = 3;
    run(1);
    expect(bells.tolling).toBe(3);
    a.mobs.damage(m, m.maxHp * 9, { kind: 'bullet', dir: new THREE.Vector3(0, 0, 1) });
    run(0.5);
    expect(bells.tolling).toBe(0);
    expect(a.combat.gongs.size).toBe(0);
  });
});
