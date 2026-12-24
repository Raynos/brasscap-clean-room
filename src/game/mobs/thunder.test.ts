import './wild-all';
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { arena } from '../arena.node';
import { getEnemy } from '../data/enemies';
import { buildBody } from './body';

it('lays Old Thunder’s rope on rising ground with at most six probes nearby and none far away', () => {
  const height = (z: number) => 251 + (z - 412) * 0.032;
  for (const distance of [8, 45]) {
    let queries = 0,
      peak = 0,
      clearance = Infinity;
    const body = buildBody(getEnemy('boss_old_thunder')!, 2, {
      raycast() {
        throw new Error('The rope should only sample ground height');
      },
      groundY(_x, _y, z) {
        queries++;
        return height(z);
      },
    });
    body.root.position.set(350, 251, 412);
    body.setSunk(0);
    const tip = body.root.getObjectByName('rope8')!;
    const point = new Vector3();
    for (let i = 0; i < 210; i++) {
      if (i === 70) body.attack({ kind: 'aoe', anim: 'slam', windup: 1.4, recover: 1, radius: 6, mult: 1.45, at: 'self' });
      queries = 0;
      body.update(1 / 60, distance);
      peak = Math.max(peak, queries);
      if (i >= 150 && distance < 36) {
        tip.getWorldPosition(point);
        clearance = Math.min(clearance, point.y - height(point.z));
      }
    }
    if (distance < 36) {
      expect(peak).toBeGreaterThan(0);
      expect(peak).toBeLessThanOrEqual(6);
      expect(clearance).toBeGreaterThan(0.075);
      expect(clearance).toBeLessThan(0.17);
    } else expect(peak).toBe(0);
    body.dispose();
  }
});

it('stops the surfaced elder at a low shelf and lets him tunnel past it', async () => {
  const a = await arena({ level: 20 });
  // Enough room under the lip for the knee probe and the downward floor
  // query, but less than the 1.85 m needed to walk under it.
  a.physics.addBox(new Vector3(0, 1.8, -5), new Vector3(9, 0.2, 1));
  a.physics.step();
  a.player.teleport(0, 0, -15, 0);
  const m = a.foe('boss_old_thunder', 0, 0);
  m.burrow(false);
  m.setState('surface');
  // Hold the volley so Old Thunder has to move up to the lip.
  m.mem.cd = 20;
  a.run(1.5);
  expect(m.burrowed).toBe(false);
  expect(m.pos.z).toBeGreaterThanOrEqual(-4);
  expect(m.pos.z).toBeLessThan(-3.6);
  expect(m.blocked).toBe(true);
  m.burrow(true);
  m.setState('under');
  a.run(0.7);
  expect(m.burrowed).toBe(true);
  expect(m.pos.z).toBeLessThan(-6);
  expect(m.pos.y).toBeCloseTo(0, 2);
});
