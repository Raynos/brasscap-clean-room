// What a boss has in the air or lit goes out when it goes down.
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';

let a: Arena;
beforeAll(async () => {
  a = await arena({ level: 12 });
});

const lit = (id: string, kill: boolean): number => {
  a.clear();
  a.player.teleport(0, 0, 0, 0);
  const g = a.g as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  g.mobs.blows.free = -Infinity;
  a.run(1);
  a.state.save.hp = a.state.maxHp;
  const m = a.foe(id, 0, 12, { idle: true, hp: 10 });
  // a stick at their feet, a keg under them, and a gob on its way
  g.mobs.bomb(m, new THREE.Vector3(0, 1, 6), new THREE.Vector3(0, 0, 0), 1.2, 4, 1);
  m.hazard({ kind: 'blast', x: 0, z: 0, radius: 2.6, delay: 1.8, mult: 1, knockback: 0 });
  g.mobs.spit(m, new THREE.Vector3(0, 1, 11), new THREE.Vector3(0, 0, -6), 0.4, 1, 0);
  if (kill) g.mobs.damage(m, 9999, { dir: new THREE.Vector3(0, 0, 1), point: m.wpos.clone() });
  if (kill) expect(m.dead).toBe(true);
  a.run(4);
  return a.state.maxHp - a.state.hp;
};

it('a live one hurts with them, and a dead one does not', () => {
  expect(lit('boss_ma_hobb', false)).toBeGreaterThan(0);
  expect(lit('boss_ma_hobb', true)).toBeLessThanOrEqual(0);
});
