// Bess's barrels: a second's notice, and jumped, stepped round or shot.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from './arena.node';
import { BARREL, Barrels, JUMP_IT, barrelHits, toJump } from './bess-barrels';
import type { Mob, MobFrame } from './mobs/mob';

describe("Bess's barrels", () => {
  let a: Arena;
  let bess: Mob;
  let f: MobFrame;
  let barrels: Barrels;
  beforeAll(async () => {
    a = await arena({ level: 11 });
  });
  beforeEach(() => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    a.state.save.hp = a.state.maxHp;
    const node = new THREE.Object3D();
    node.updateMatrixWorld(true);
    f = { node, y: 0, minX: -1.2, maxX: 1.2, minZ: -8, maxZ: 5 };
    bess = a.foe('boss_bess', 0, -7, { idle: true, level: 11 });
    barrels = new Barrels(a.g);
  });
  /** Seconds until it hurt, or -1. */
  const hurtAt = (each?: (t: number) => void): number => {
    const t0 = a.real;
    let at = -1;
    let was = a.real;
    a.run(5, (t) => {
      barrels.update(t - was);
      was = t;
      each?.(t - t0);
      if (at < 0 && a.state.save.hp < a.state.maxHp) at = t - t0;
    });
    return at;
  };

  it('hits one who stands there, with more than a second to see it from four metres off', () => {
    expect(barrels.roll(bess, f, 0, -4, 1)).toBe(true);
    expect(hurtAt()).toBeGreaterThan(1);
    expect(barrels.rolling).toBe(0);
  });
  it('misses one who steps aside, and goes over the end of the car', () => {
    barrels.roll(bess, f, 0, -4, 1);
    expect(hurtAt((t) => t > 0.6 && a.player.teleport(1.1, 0, 0, 0))).toBe(-1);
    expect(barrels.rolling).toBe(0);
  });
  it('is clear under a jump', () => {
    expect(barrelHits(0, 0, 0, 0, 0)).toBe(true);
    expect(barrelHits(0, 0, 0, 0, 0.7)).toBe(false);
    expect(barrelHits(0, 0, 0, 1.2, 0)).toBe(false);
  });
  it('is broken by a ball, and none is left behind to be shot at when she dies', () => {
    barrels.roll(bess, f, 0, -4, 1);
    expect(a.combat.gongs.size).toBe(1);
    [...a.combat.gongs.values()][0]!.struck();
    expect(hurtAt()).toBe(-1);
    expect(a.combat.gongs.size).toBe(0);
    for (let i = 0; i < BARREL.most + 3; i++) barrels.roll(bess, f, 0, -4, 1);
    expect(barrels.rolling).toBe(BARREL.most);
    a.mobs.damage(bess, bess.maxHp * 9, { kind: 'bullet', dir: new THREE.Vector3(0, 0, 1) });
    barrels.update(1 / 60);
    barrels.update(1 / 60);
    expect(a.combat.gongs.size).toBe(0);
  });
});

it('the button is a jump while a barrel is close, coming, and in line with them; a second and more before it is there', () => {
  expect(toJump({ x: 0, z: 0, way: 1 }, 0, 5)).toBe(true);
  expect(toJump({ x: 0, z: 0, way: -1 }, 0, 5)).toBe(false);
  expect(toJump({ x: 0, z: 0, way: 1 }, 0, 8)).toBe(false);
  expect(toJump({ x: -1, z: 0, way: 1 }, 1, 3)).toBe(false);
  expect(JUMP_IT / BARREL.speed).toBeGreaterThan(1);
});
