import { Vector3 } from 'three';
import { expect, it } from 'vitest';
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
