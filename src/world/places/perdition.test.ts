import { statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Physics } from '../../physics/physics';
import { Dresser } from '../dress';
import { loadPacksFromDisk, packFile } from '../props/packs.node';
import { shapeOf } from '../props/packs';
import { buildPerdition, GALLOWS } from './perdition';

describe('Perdition pier', () => {
  beforeAll(loadPacksFromDisk);
  it('puts the frame on the two posts, with thirteen rises from the street', () => {
    const steps: number[] = [];
    const d = new Dresser(
      {
        addBox(centre: THREE.Vector3, half: THREE.Vector3) {
          if (Math.abs(centre.x - GALLOWS.x) < 0.01 && half.x === 0.9 && centre.z < GALLOWS.z0 && centre.z > GALLOWS.z0 - 4.5)
            steps.push(centre.y + half.y);
        },
        addCylinder() {},
        addTrimesh() {},
      } as unknown as Physics,
      { heightAt: () => 122 },
    );
    buildPerdition(d, []);
    expect(steps).toHaveLength(12); // The last step up is onto the deck itself.
    expect(GALLOWS.deck - steps[11]).toBeCloseTo(12 * 0.24, 4);
    const frames = d.packs.placed.filter((p) => p.name === 'gallows_frame');
    expect(frames).toHaveLength(1);
    for (const x of [-4.2, 4.2]) {
      const foot = new THREE.Vector3(x, 0, 0).applyMatrix4(frames[0].m);
      expect(foot.x).toBeCloseTo(GALLOWS.x, 4);
      expect(foot.y).toBeCloseTo(GALLOWS.deck, 4);
      expect(foot.z).toBeCloseTo(GALLOWS.z0 + 7.4 + x, 4);
    }
    expect(statSync(packFile('perdition')).size).toBeLessThan(130000);
  });
  for (const [i, max] of [4500, 900, 300].entries()) {
    it('keeps three open loops below a 4.7 m beam at level ' + i, () => {
      const shape = shapeOf('gallows_frame', i)!;
      expect(shape.index!.count / 3).toBeLessThanOrEqual(max);
      const frame = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      const beam = new THREE.Raycaster(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));
      expect(beam.intersectObject(frame)[0].distance).toBeCloseTo(4.7, 1);
      for (const [x, len, angle] of [
        [-2.6, 1.75, -0.026],
        [0, 1.95, 0.098],
        [2.6, 1.6, -0.044],
      ]) {
        // A line through the centre of each loop stays clear between the two sides.
        const h = len + 0.32;
        const eye = new THREE.Vector3(x + h * Math.sin(angle), 4.7 - h * Math.cos(angle), 2);
        const ray = new THREE.Raycaster(eye.clone(), new THREE.Vector3(0, 0, -1));
        expect(ray.intersectObject(frame)).toHaveLength(0);
        for (const side of [-1, 1]) {
          const crosses = [0.14, 0.16, 0.18, 0.2, 0.22, 0.24].some((dx) => {
            ray.ray.origin.x = eye.x + side * dx;
            return ray.intersectObject(frame).length > 0;
          });
          expect(crosses).toBe(true);
        }
      }
    });
  }
});
