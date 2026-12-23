// Lariat Lou: his rope can be slipped, it drags whoever it finds, and he can be put out of the saddle and gets back into it.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';
import type { Mob } from './mob';

const ROPE = { kind: 'rope', windup: 1.1, fly: 0.45, drag: 1.8, pull: 6, recover: 0.8, mult: 0.35 } as const;

describe('Lariat Lou', () => {
  let a: Arena;
  let m: Mob;
  const heal = (): void => void (a.state.save.hp = a.state.maxHp);
  beforeAll(async () => {
    a = await arena({ level: 13 });
  });
  beforeEach(() => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    a.player.impulse.set(0, 0, 0);
    m = a.foe('elite_lariat_lou', 0, 12);
    m.setAggro(true);
    m.alerted = true;
  });
  /** Nothing of his own accord: only what the test asks for. */
  const still = (): void => {
    a.clear();
    m = a.foe('elite_lariat_lou', 0, 12, { idle: true });
    m.setAggro(true);
  };

  it('gives a full second of rope over his head, then hauls whoever stands still', () => {
    still();
    a.run(0.5, heal);
    expect(m.attack({ ...ROPE })).toBe(true);
    const tip = new THREE.Vector3();
    let whirl = 0;
    let held = 0;
    const z0 = a.player.pos.z;
    a.run(4.5, () => {
      heal();
      const dt = 1 / 60;
      const r = m.roping(tip);
      if (r === 'whirl') whirl += dt;
      if (r === 'held') held += dt;
    });
    expect(whirl).toBeGreaterThan(0.95);
    expect(held).toBeGreaterThan(1.4);
    expect(a.player.pos.z - z0).toBeGreaterThan(3);
    expect(m.busy).toBe(false);
  });

  it('misses whoever has walked out from under it', () => {
    still();
    a.run(0.5, heal);
    m.attack({ ...ROPE });
    const tip = new THREE.Vector3();
    let held = 0;
    let moved = false;
    a.run(4, () => {
      heal();
      const r = m.roping(tip);
      if (r === 'fly' && !moved) {
        moved = true;
        a.player.teleport(3, 0, 0, 0);
      }
      if (r === 'held') held++;
    });
    expect(moved).toBe(true);
    expect(held).toBe(0);
  });

  it('comes out of the saddle, stands up beside no horse, and is up again after he whistles', () => {
    a.run(1, heal);
    expect(m.afoot).toBe(false);
    const tall = m.body.height;
    m.unseat();
    expect(m.afoot).toBe(true);
    expect(m.staggered).toBe(true);
    let up = -1;
    let sink = 0;
    const t0 = a.real;
    a.run(26, () => {
      heal();
      m.hp = m.maxHp;
      sink = Math.min(sink, m.pos.y);
      if (up < 0 && !m.afoot) up = a.real - t0;
    });
    expect(m.body.height).toBeCloseTo(tall);
    expect(up).toBeGreaterThan(7);
    expect(up).toBeLessThan(20);
    expect(sink).toBeGreaterThan(-0.3);
  });

  it('is thrown twice by what he has taken, once at each third', () => {
    let falls = 0;
    let was = false;
    const watch = (): void => {
      heal();
      if (m.afoot && !was) falls++;
      was = m.afoot;
    };
    a.run(1, watch);
    m.hp = Math.floor(m.maxHp * 0.6);
    a.run(22, watch);
    expect(falls).toBe(1);
    m.hp = Math.floor(m.maxHp * 0.3);
    a.run(22, watch);
    expect(falls).toBe(2);
  });

  it('dies on foot without taking the horse with him', () => {
    a.run(1, heal);
    m.unseat();
    a.run(3, heal);
    a.g.mobs.damage(m, m.maxHp * 4, { kind: 'shot', dir: new THREE.Vector3(0, 0, 1) });
    expect(m.dead).toBe(true);
    a.run(2, heal);
    expect((m.body as unknown as { horse: { dead: boolean } }).horse.dead).toBe(false);
  });
});
