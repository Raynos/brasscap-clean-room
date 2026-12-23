import * as T from 'three';
import { expect, it } from 'vitest';
import { bus } from '../core/events';
import type { Game } from './game';
import { Interactions } from './rpg/logic';
import { TownDog } from './townDog';

function street() {
  const interact = new Interactions(),
    scene = new T.Scene(),
    pos = new T.Vector3(229, 0, 68);
  const g = {
    rpg: { interact },
    gfx: { scene },
    terrain: { heightAt: () => 0 },
    horse: { mounted: false },
    player: { pos },
    mobs: { inCombat: 0 },
  };
  const dog = new TownDog(g as unknown as Game);
  const run = (n: number) => {
    for (let j = 0; j < n; j++) dog.update(1 / 30);
  };
  return { g, interact, dog, run, pos };
}
it('trots clear of the well and the trough, sniffs the road and sits on both sides', () => {
  const { dog } = street();
  let sniff = 0,
    west = false,
    east = false,
    closest = 100,
    trough = 100;
  for (let j = 0; j < 30 * 56; j++) {
    dog.update(1 / 30);
    const { x, z } = dog.pos;
    closest = Math.min(closest, Math.hypot(x - 228, z - 88));
    trough = Math.min(trough, Math.hypot(x - 221.8, Math.max(0, Math.abs(z - 84.5) - 1.15)));
    if (dog.body.sniff > 0.85) sniff++;
    if (dog.body.sit > 0.97) {
      west ||= x < 221.1;
      east ||= x > 235;
    }
  }
  expect(closest).toBeGreaterThan(2);
  expect(trough).toBeGreaterThan(0.65);
  expect(west && east).toBe(true);
  expect(sniff).toBeGreaterThan(150);
  const c = dog.body;
  expect(c.mesh.geometry.index!.count / 3).toBeLessThan(1500);
  let meshes = 0;
  c.root.traverse((o) => {
    if (o instanceof T.Mesh) meshes++;
  });
  expect(meshes).toBe(1);
  const a = c.mesh.geometry.attributes,
    p = new T.Vector3();
  let shoulder = 0;
  for (let j = 0; j < a.position!.count; j++) {
    p.fromBufferAttribute(a.position!, j);
    if (Math.abs(p.z - 0.216) < 0.001) shoulder = Math.max(shoulder, p.y * c.root.scale.y);
  }
  expect(shoulder).toBeCloseTo(0.5, 2);
});
it('offers a pet through the ordinary interaction, gives way to gunfire and comes back', () => {
  const { dog, run, interact, pos, g } = street();
  pos.copy(dog.pos);
  pos.z -= 1.3;
  run(5);
  const offer = interact.pick(pos.x, pos.y, pos.z, 0, 1);
  expect(offer?.label).toBe('Pet the dog');
  offer!.use();
  run(14);
  expect(dog.body.wag).toBeGreaterThan(0.97);
  bus.emit('sfx', { name: 'shot_rifle', pos: { x: 90, y: 0, z: 99 } });
  run(5);
  expect(dog.body.wag).toBeGreaterThan(0.97);
  bus.emit('sfx', { name: 'enemy_shot', pos });
  run(1);
  expect(offer!.enabled!()).toBe(false);
  run(114);
  expect(dog.body.hide).toBeGreaterThan(0.95);
  expect(dog.pos.x).toBeGreaterThan(235);
  expect(dog.body.wag).toBeLessThan(0.01);
  g.mobs.inCombat = 1;
  run(300);
  expect(dog.body.hide).toBeGreaterThan(0.95);
  g.mobs.inCombat = 0;
  pos.set(228, 0, 65);
  run(420);
  expect(dog.body.hide).toBeLessThan(0.01);
  expect(dog.pos.x).toBeLessThan(234);
  expect(offer!.enabled!()).toBe(true);
  expect(dog.body.dead).toBe(false);
});
