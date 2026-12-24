// Room nine in the Mesa House as it is built and walked: up the stair, in at the door, to the bed, the trunk and the wall;
// and nothing of the house that was there before is shut off by it.

import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { hasBake, headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { ROOM_MARKS } from '../../world/places/spots';
import { QUERY_WORLD_ONLY, RAPIER } from '../../physics/physics';
import { placeLoaded } from '../../physics/open-ground';
import { PILLOW, roomSolids, TRUNK, UP } from './room-nine';

const HOUSE = { x: 217.4, z: 78 };
const STEP = 0.2;

describe.skipIf(!hasBake())('room nine', () => {
  let w: HeadlessWorld;
  let base = 0;
  const world = (x: number, z: number) => ({ x: HOUSE.x + z, z: HOUSE.z - x });
  const free = (x: number, y: number, z: number): boolean => w.physics.world.intersectionWithShape({ x, y: y + 1.08, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.45, 0.3), undefined, QUERY_WORLD_ONLY) === null;
  const flood = (): THREE.Vector3[] => {
    const seen = new Map<string, THREE.Vector3>();
    const at = (i: number, j: number, y: number): THREE.Vector3 | null => {
      const p = world(i * STEP, j * STEP);
      const hit = w.physics.world.castRay(new RAPIER.Ray({ x: p.x, y: y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }), 1, true, undefined, QUERY_WORLD_ONLY);
      if (!hit) return null;
      const fy = y + 0.5 - hit.timeOfImpact;
      return free(p.x, fy, p.z) ? new THREE.Vector3(p.x, fy, p.z) : null;
    };
    const first = at(2, -62, base + 0.1)!;
    expect(first, 'the yard behind').not.toBeNull();
    const queue: [number, number, THREE.Vector3][] = [[2, -62, first]];
    for (let n = 0; n < queue.length; n++) {
      const [i, j, p] = queue[n]!;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const [x, z] = [(i + a) * STEP, (j + b) * STEP];
        if (Math.abs(x) > 6.7 || z > 1.8 || z < -13.2) continue;
        const q = at(i + a, j + b, p.y);
        const k = q && `${i + a},${j + b},${Math.round(q.y / 0.7)}`;
        if (!q || !k || seen.has(k)) continue;
        seen.set(k, q);
        queue.push([i + a, j + b, q]);
      }
    }
    return [...seen.values()];
  };
  const near = (seen: THREE.Vector3[], x: number, z: number, r: number): boolean => {
    const p = world(x, z);
    return seen.some((q) => Math.hypot(q.x - p.x, q.z - p.z) <= r && Math.abs(q.y - base - UP) < 0.5);
  };

  beforeAll(async () => {
    w = await headlessWorld();
    base = w.heightAt(HOUSE.x, HOUSE.z);
    w.physics.streamTerrain(new THREE.Vector3(HOUSE.x, base, HOUSE.z), true, 60);
  }, 600_000);

  for (const stage of [3, 4] as const) it(`stage ${stage}: walked into, and the rest of the landing as before`, () => {
    w.stage(stage);
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    const put = roomSolids(true).map(([x, y, z, hx, hy, hz]) => {
      const p = world(x, z);
      return w.physics.addBox(new THREE.Vector3(p.x, base + y, p.z), new THREE.Vector3(hx, hy, hz), turn);
    });
    w.physics.step();
    const seen = flood();
    expect(near(seen, 3.4, -1.0, 0.3), 'the middle of the room').toBe(true);
    expect(near(seen, TRUNK.x, TRUNK.z, 1.1), 'the trunk').toBe(true);
    expect(near(seen, PILLOW.x, PILLOW.z, 1.1), 'the bed').toBe(true);
    expect(near(seen, 2.9, -2.75, 0.8), 'the wall').toBe(true);
    expect(near(seen, 0, 0.8, 0.4), 'the balcony').toBe(true);
    const bed = ROOM_MARKS.find((m) => m.id === 'hotel:bed')!;
    expect(seen.some((q) => Math.hypot(q.x - bed.at.x, q.z - bed.at.z) < 1.7 && q.y > base + 3), 'the bed that is let by the night').toBe(true);
    // a save made anywhere in it wakes where one can walk, or on the bed or the trunk, a step over where one can
    const lost: string[] = [];
    for (let x = 2.0; x <= 5.3; x += 0.3) for (let z = -3.1; z <= -0.3; z += 0.35) {
      const p = world(x, z);
      const got = placeLoaded({ physics: w.physics, heightAt: w.heightAt }, [p.x, base + UP + 0.02, p.z]);
      if (!got.at || !seen.some((q) => Math.hypot(q.x - got.at!.x, q.z - got.at!.z) < 1.3 && got.at!.y - q.y < 1 && got.at!.y - q.y > -0.1 && q.y > base + 3)) lost.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
    for (const c of put) w.physics.drop(c);
  });
});
