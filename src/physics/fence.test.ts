// A bullet and a fence: over the top rail, between the rails, into the wood,
// and on to what stands behind. A body meets the whole box as it always did.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { strikesFence, type Fence } from './fence';
import { Physics } from './physics';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Along x from 0 to 4 on ground that rises 0.4 m: two rails, a post at each end. */
const fence: Fence = { a: [0, 0, 0], b: [4, 0.4, 0], rails: [[0.5, 0.5, 0.05], [1, 1, 0.05]], stakes: [[0, 0.08, 1.2], [4, 0.08, 1.2]] };

describe('a fence', () => {
  let ph: Physics;
  beforeAll(async () => {
    ph = await Physics.create();
    ph.addBox(V(2, 0.7, 0), V(2, 0.8, 0.07), undefined, undefined, fence);
    ph.addBox(V(2, 2, 5), V(4, 2, 0.1));
    ph.step();
  });

  it('is struck where wood is drawn, and nowhere else', () => {
    const at = (x: number, y: number): number => strikesFence(fence, V(x, y, -3), V(0, 0, 1));
    expect(at(2, 1.2)).toBeCloseTo(3); // the top rail, on the slope
    expect(at(2, 1.27)).toBe(-1); // over it
    expect(at(2, 0.95)).toBe(-1); // between
    expect(at(2, 0.7)).toBeCloseTo(3);
    expect(at(2, 0.4)).toBe(-1); // under
    expect(at(0.05, 1.15)).toBeCloseTo(3); // a post
    expect(at(0.05, 1.25)).toBe(-1);
    expect(at(6, 1.2)).toBe(-1); // past the end
    expect(strikesFence(fence, V(2, 1.2, 3), V(0, 0, 1))).toBe(-1); // behind the muzzle
    expect(strikesFence(fence, V(2, 1.2, 3), V(1, 0, 0))).toBe(-1); // along it
  });

  it('lets a shot by to what stands behind, and stops one that hits a rail', () => {
    expect(ph.shot(V(2, 0.95, -3), V(0, 0, 1), 60)?.dist).toBeCloseTo(7.9);
    expect(ph.shot(V(2, 1.4, -3), V(0, 0, 1), 60)?.dist).toBeCloseTo(7.9);
    const hit = ph.shot(V(2, 1.2, -3), V(0, 0, 1), 60)!;
    expect(hit.dist).toBeCloseTo(3);
    expect(hit.normal.z).toBeCloseTo(-1);
    expect(hit.point.y).toBeCloseTo(1.2);
    expect(ph.shot(V(2, 0.95, -3), V(0, 0, 1), 5)).toBeNull();
    expect(ph.clearShot(V(2, 0.95, -3), V(2, 0.95, 3))).toBe(true);
    expect(ph.clearShot(V(2, 1.2, -3), V(2, 1.2, 3))).toBe(false);
  });

  it('stops a body as it always did', () => {
    for (const y of [0.3, 0.95, 1.4]) expect(ph.raycast(V(2, y, -3), V(0, 0, 1), 60)?.dist).toBeCloseTo(2.93);
    expect(ph.lineOfSight(V(2, 0.95, -3), V(2, 0.95, 3))).toBe(false);
  });
});
