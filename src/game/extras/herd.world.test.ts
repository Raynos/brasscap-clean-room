// The forty of a stampede, each in his own place, along both of their runs over the Lazy K as it is built: none goes
// through a fence, a wall or the windmill, and none up or down a cliff before the rim. Needs the bake; skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { STAMPEDE_LANES, STAMPEDE_ROUTES } from '../data/happenings';
import { MeshBuilder } from '../../chars/build';
import { getActivity } from '../data/activities';
import { raceStart, RIDERS_LANE } from './stands';
import { partFor, placeOf, wayAt } from './herd';
import { routeLength } from './logic';

describe.skipIf(!hasBake())('the way of a stampede', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  it('is open for every one of them, from where they gather to the rim', () => {
    const bad = new Set<string>();
    // (the poles and ropes of June's race are not solid, and nobody should see a steer go through one)
    const race = getActivity('act_horse_race')!;
    const poles = raceStart(new MeshBuilder(), (x, z) => w.heightAt(x, z), race.start, race.checkpoints![0]!, 4.2, RIDERS_LANE);
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const way = { x: 0, z: 0, dx: 0, dz: 1 };
    const p = { lat: 0, back: 0 };
    STAMPEDE_ROUTES.forEach((route, r) => {
      const long = routeLength(route);
      for (let i = 0; i < 40; i++) {
        placeOf(i, STAMPEDE_LANES[r]!.middle, p);
        for (let d = 0; d < long; d += 1) {
          wayAt(route, long, d - p.back, way);
          const lat = p.lat + partFor(STAMPEDE_LANES[r]!.posts, way, p.lat);
          const [x, z] = [way.x + way.dz * lat, way.z - way.dx * lat];
          const y = w.heightAt(x, z);
          for (const q of poles) if (Math.hypot(q.x - x, q.z - z) < 0.8) bad.add(`run ${r}, steer ${i}: a pole of the race at (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`);
          // his breast, a pace on: half his own width to either side
          for (const k of [-0.35, 0.35]) {
            from.set(x + way.dz * k, y + 0.95, z - way.dx * k);
            const hit = w.physics.raycast(from, to.set(way.dx, 0, way.dz), 1);
            if (hit) bad.add(`run ${r}, steer ${i}: something at (${from.x.toFixed(0)}, ${from.z.toFixed(0)})`);
          }
          const step = Math.abs(w.heightAt(x + way.dx, z + way.dz) - y);
          if (step > 1.3) bad.add(`run ${r}, steer ${i}: a step of ${step.toFixed(1)} m at (${x.toFixed(0)}, ${z.toFixed(0)})`);
        }
      }
    });
    expect([...bad]).toEqual([]);
  });
});
