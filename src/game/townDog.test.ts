import * as T from 'three';
import { expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { B, buildHumanoid } from '../chars/humanoid';
import { HumanAnim } from '../chars/humanAnim';
import { lookFor } from '../chars/looks';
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
    player: { pos, speed: 0, anim: { pet: vi.fn((dog: TownDog) => dog.petting) } },
    combat: { putAway: vi.fn() },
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
    children = 100,
    crossing = false,
    eastTrough = 100,
    west = false,
    east = false,
    closest = 100,
    trough = 100;
  // (one whole round; the first thing he does, in the town as it is first seen, is go to the children at the well)
  for (let j = 0; j < 30 * 72; j++) {
    dog.update(1 / 30);
    const { x, z } = dog.pos;
    if (j < 30 * 6 && dog.body.sniff > 0.85) children = Math.min(children, Math.hypot(x - 229.9, z - 90.5));
    crossing ||= x > 229 && x < 231 && z < 60 && dog.body.sniff > 0.85;
    eastTrough = Math.min(eastTrough, Math.hypot(x - 234.2, Math.max(0, Math.abs(z - 68.5) - 1.15)));
    closest = Math.min(closest, Math.hypot(x - 228, z - 88));
    trough = Math.min(trough, Math.hypot(x - 221.8, Math.max(0, Math.abs(z - 84.5) - 1.15)));
    if (dog.body.sniff > 0.85) sniff++;
    if (dog.body.sit > 0.97) {
      west ||= x < 221.1;
      east ||= x > 235;
    }
  }
  expect(children).toBeLessThan(1.8);
  expect(closest).toBeGreaterThan(2);
  expect(trough).toBeGreaterThan(0.65);
  expect(eastTrough).toBeGreaterThan(0.65);
  expect(crossing).toBe(true);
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
  expect(g.combat.putAway).toHaveBeenCalledOnce();
  run(14);
  expect(dog.body.wag).toBeGreaterThan(0.97);
  expect(g.player.anim.pet).toHaveLastReturnedWith(true);
  bus.emit('sfx', { name: 'shot_rifle', pos: { x: 90, y: 0, z: 99 } });
  run(5);
  expect(dog.body.wag).toBeGreaterThan(0.97);
  bus.emit('sfx', { name: 'enemy_shot', pos });
  run(1);
  expect(offer!.enabled!()).toBe(false);
  expect(g.player.anim.pet).toHaveLastReturnedWith(false);
  run(114);
  expect(dog.body.hide).toBeGreaterThan(0.95);
  // (behind the trough on his own side of the street, where he starts: the west)
  expect(dog.pos.x).toBeLessThan(221);
  expect(dog.body.wag).toBeLessThan(0.01);
  g.mobs.inCombat = 1;
  run(300);
  expect(dog.body.hide).toBeGreaterThan(0.95);
  g.mobs.inCombat = 0;
  pos.set(228, 0, 65);
  run(420);
  expect(dog.body.hide).toBeLessThan(0.01);
  expect(dog.pos.x).toBeGreaterThan(222);
  expect(dog.pos.x).toBeLessThan(234);
  expect(offer!.enabled!()).toBe(true);
  expect(dog.body.dead).toBe(false);
});

it('cocks an ear at a stopped player and sits within reach facing either way', () => {
  for (const offset of [1.89, -0.38]) {
    const { g, pos, dog, run, interact } = street();
    pos.copy(dog.pos);
    pos.x += 1.2;
    g.player.speed = 2;
    run(15);
    expect(dog.body.tilt).toBe(0);
    g.player.speed = 0;
    run(18);
    expect(dog.body.rig.rot[8]).toBeGreaterThan(0.24);
    pos.x = dog.pos.x + offset;
    interact.pick(pos.x, pos.y, pos.z, -Math.sign(offset), 0)!.use();
    run(18);
    expect(dog.petting).toBe(true);
    expect(dog.pos.distanceTo(pos)).toBeCloseTo(1.05, 1);
    run(15);
    const crown = dog.headAt(new T.Vector3());
    expect(crown.y).toBeCloseTo(0.62, 1);
    expect((crown.x - dog.pos.x) * Math.sign(offset)).toBeCloseTo(0.127, 2);
    expect(dog.body.tilt).toBeLessThan(0.01);
    run(68);
    expect(dog.petting).toBe(false);
  }
});
it('ends the stroke if the player walks away', () => {
  const { pos, dog, run, interact } = street();
  pos.copy(dog.pos);
  pos.z -= 1.3;
  run(2);
  interact.pick(pos.x, pos.y, pos.z, 0, 1)!.use();
  pos.z -= 1;
  run(1);
  expect(dog.petting).toBe(false);
});

it('keeps the hand on the live crown through the step in, sit and wag', () => {
  const hand = new T.Vector3(),
    crown = new T.Vector3();
  let gap = 0;
  for (const hz of [30, 60]) {
    const { dog, pos, interact, g } = street();
    const human = buildHumanoid(lookFor('drifter'), 17);
    const anim = new HumanAnim(human);
    g.player.anim.pet.mockImplementation((d) => {
      anim.pet(d);
      return d.petting;
    });
    // Face the back of the trotting dog from just inside the prompt.
    pos.copy(dog.pos);
    pos.x += 1.85;
    human.root.position.copy(pos);
    human.root.rotation.y = -Math.PI / 2;
    dog.update(1 / hz);
    interact.pick(pos.x, pos.y, pos.z, -1, 0)!.use();
    for (let i = 0; i < 3.5 * hz; i++) {
      anim.update(1 / hz);
      dog.update(1 / hz);
      if (i / hz < 0.7 || i / hz >= 2.65) continue;
      human.rig.bones[B.handR]!.localToWorld(hand.set(0.034, -0.065, 0));
      gap = Math.max(gap, hand.distanceTo(dog.headAt(crown)));
    }
    expect(dog.petting).toBe(false);
  }
  if (process.env.MOTION) console.log('peak dog crown gap (m)', gap);
  expect(gap).toBeLessThan(0.04);
});
