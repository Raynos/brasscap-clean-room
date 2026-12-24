import '../props/prints';
import { statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Physics } from '../../physics/physics';
import { Dresser } from '../dress';
import { loadPacksFromDisk, packFile } from '../props/packs.node';
import { shapeOf } from '../props/packs';
import { buildPerdition, GALLOWS } from './perdition';

describe('Perdition', () => {
  beforeAll(loadPacksFromDisk);
  it('keeps five broken places in the keyboard', () => {
    const piano = new THREE.Mesh(shapeOf('broken_upright', 0)!, new THREE.MeshBasicMaterial());
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    const broken: number[] = [];
    for (let i = 0; i < 52; i++) {
      ray.ray.origin.set((i - 25.5) * 0.0246, 1, 0.395);
      const [top] = ray.intersectObject(piano);
      if (top.point.y < 0.75) broken.push(i);
    }
    expect(broken).toEqual([7, 12, 13, 39, 45]);
  });
  it.each([0, 1, 2])('keeps the well open and its street face solid at level %i', (i) => {
    const well = new THREE.Mesh(shapeOf('dry_well', i)!, new THREE.MeshBasicMaterial());
    const down = new THREE.Raycaster(new THREE.Vector3(0.4, 1.2, 0.13), new THREE.Vector3(0, -1, 0));
    expect(down.intersectObject(well)[0].point.y).toBeCloseTo(0.035, 2);
    for (let k = 0; k < 16; k++) {
      const a = (k + 0.24) * Math.PI / 8;
      const inward = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a));
      const ray = new THREE.Raycaster(inward.clone().multiplyScalar(-2).setY(0.48), inward);
      expect(ray.intersectObject(well)[0].distance).toBeLessThan(1.21);
    }
  });
  it('puts the frame on the two posts, with thirteen rises from the street', () => {
    const steps: number[] = [];
    const d = new Dresser(
      {
        addBox(centre: THREE.Vector3, half: THREE.Vector3) {
          if (Math.abs(centre.x - GALLOWS.x) < 0.01 && half.x === 0.9 && centre.z < GALLOWS.z0 && centre.z > GALLOWS.z0 - 4.5)
            steps.push(centre.y + half.y);
        },
        addCylinder() {},
        addHull() {},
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
