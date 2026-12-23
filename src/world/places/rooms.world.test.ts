// A body can walk in off the street, to the back of every room and out again,
// in the world as built: the doors are open, the way to the counter is clear,
// and the walls either side of the door still stop it. Needs the bake (npm run
// bake); skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { QUERY_WORLD_ONLY, RAPIER, type Physics } from '../../physics/physics';
import { hasBake, headlessWorld } from '../headless.node';

const WEST = 217.4;
const EAST = 238.6;

/** Each room: its door on the street, which way in is, and places a body must get to (along the way in, and across to the right of it as one walks in). */
const ROOMS: { name: string; x: number; z: number; into: 1 | -1; to: [number, number][] }[] = [
  { name: 'the Brass Bell', x: EAST, z: 75.2, into: 1, to: [[2.5, 0], [4.0, 0.55], [9.9, 0.55]] },
  // up the stair on the left wall, round the gallery over the bar, and out over the street
  { name: 'the Brass Bell, upstairs', x: EAST, z: 75.2, into: 1, to: [[2.35, 0], [2.35, -6.2], [8.8, -6.2], [11.5, -6.2], [11.5, 5.9], [1.0, 5.9], [1.0, 0], [-1.6, 0]] },
  { name: 'the sheriff', x: WEST, z: 58, into: -1, to: [[1.6, 0.1], [2.6, 0.62], [5.2, 0.62]] },
  { name: "Fitch's Guns", x: WEST, z: 89.5, into: -1, to: [[2.4, 0]] },
  { name: 'Quint Mercantile', x: EAST, z: 98, into: 1, to: [[2.4, 0], [4.8, 0]] },
  { name: 'the telegraph', x: EAST, z: 52, into: 1, to: [[2.0, 0]] },
];

describe.skipIf(!hasBake())('rooms off Main Street', () => {
  let ph: Physics;
  beforeAll(async () => {
    ph = (await headlessWorld()).physics;
  }, 300_000);

  /** Slide a body the drifter's size from a to b at walking height, stepping up as it does. How far short of b it stops. */
  const walk = (a: THREE.Vector3, b: THREE.Vector3): { short: number; at: THREE.Vector3 } => {
    // (its foot is held off the floor by what the drifter can step up)
    const shape = new RAPIER.Capsule(0.45, 0.3);
    const at = a.clone();
    const dir = b.clone().sub(a).setY(0);
    const len = dir.length();
    dir.normalize();
    const n = Math.ceil(len / 0.05);
    for (let i = 0; i < n; i++) {
      const next = at.clone().addScaledVector(dir, len / n);
      // the floor under the next step, from knee height over this one
      const hit = ph.world.castRay(new RAPIER.Ray({ x: next.x, y: at.y + 0.5, z: next.z }, { x: 0, y: -1, z: 0 }), 2, true, undefined, QUERY_WORLD_ONLY);
      if (!hit) return { short: at.distanceTo(b), at };
      next.y = at.y + 0.5 - hit.timeOfImpact;
      const free = ph.world.intersectionWithShape({ x: next.x, y: next.y + 1.08, z: next.z }, { x: 0, y: 0, z: 0, w: 1 }, shape, undefined, QUERY_WORLD_ONLY) === null;
      if (!free) return { short: Math.hypot(b.x - at.x, b.z - at.z), at };
      at.copy(next);
    }
    return { short: 0, at };
  };

  for (const r of ROOMS) {
    const spot = (deep: number, across: number) => new THREE.Vector3(r.x + r.into * deep, 0, r.z + r.into * across);
    it(`${r.name}: in at the door and on to each place, and out again`, () => {
      // (from the middle of the boardwalk, where the door's own mat would be)
      const start = spot(-1.2, 0);
      const down = ph.world.castRay(new RAPIER.Ray({ x: start.x, y: 252.4, z: start.z }, { x: 0, y: -1, z: 0 }), 5, true, undefined, QUERY_WORLD_ONLY);
      expect(down).not.toBeNull();
      start.y = 252.4 - down!.timeOfImpact;
      let at = start;
      for (const [deep, across] of [...r.to, ...r.to.slice(0, -1).reverse(), [-1.2, 0] as [number, number]]) {
        const s = walk(at, spot(deep, across));
        expect(s.short, `${r.name}: stopped ${s.short.toFixed(2)} m short of ${deep}, ${across}`).toBe(0);
        at = s.at;
      }
    });
    it(`${r.name}: its front wall still stops a body beside the door`, () => {
      const a = spot(-1.0, 2.6);
      const down = ph.world.castRay(new RAPIER.Ray({ x: a.x, y: 252.4, z: a.z }, { x: 0, y: -1, z: 0 }), 5, true, undefined, QUERY_WORLD_ONLY);
      a.y = 252.4 - down!.timeOfImpact;
      expect(walk(a, spot(1.5, 2.6)).short).toBeGreaterThan(1);
    });
  }
});
