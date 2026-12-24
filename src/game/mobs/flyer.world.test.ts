// The bats of the drift under Brasscap (quest 10) went up through its roof, four metres over the floor, within seconds and
// lived in the rock: eight of the ten foes there are wanted, six are bats, and a bot stood there for a quarter of an hour.
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena, stubBrowser } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';

it.skipIf(!hasBake())('the bats of the drift stay in it, where they can be seen and shot', async () => {
  // (before the world, which has a narrower page of its own)
  stubBrowser();
  const w = await headlessWorld();
  const a = await arena({ level: 15, physics: w.physics, heightAt: w.heightAt });
  const bats = DUNGEON_SPAWNS.filter((s) => s.camp?.startsWith('hollow.drift') && s.def === 'cave_bat');
  expect(bats.length).toBe(6);
  a.player.teleport(168, 120.2, 86, 0);
  w.physics.ensureTerrain({ x: 168, y: 120, z: 86 });
  w.physics.step();
  a.run(0.5);
  const list = bats.map((s) => {
    const m = a.foe('cave_bat', s.x, s.z, { hp: 1e6 });
    m.pos.set(s.x, s.y!, s.z);
    m.home.copy(m.pos);
    return m;
  });
  a.run(1);
  const eye = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const lost = list.map(() => 0);
  let n = 0;
  a.run(60, () => {
    a.state.save.hp = a.state.maxHp;
    n++;
    list.forEach((m, i) => {
      // (seen from the floor right under it, or it is in the rock)
      const p = m.wpos;
      const f = w.physics.groundY(p.x, 122.3, p.z, 9);
      if (f === -Infinity || !w.physics.lineOfSight(eye.set(p.x, f + 0.6, p.z), m.center(mid))) lost[i]!++;
    });
  });
  for (const [i, l] of lost.entries()) expect(l / n, `bat ${i}`).toBeLessThan(0.2);
}, 300000);
