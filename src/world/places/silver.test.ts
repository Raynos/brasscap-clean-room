import { statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, it, expect } from 'vitest';
import { Dresser } from '../dress';
import { chamber } from '../mines';
import { PIECES, shapeOf } from '../props/packs';
import { loadPacksFromDisk, packFile } from '../props/packs.node';
import { bowlY } from './mines-south';
import { buildWorkings } from './workings';

describe('Mother Lode silver', () => {
  let d: Dresser;
  beforeAll(() => {
    loadPacksFromDisk();
    d = new Dresser({ addBox() {}, addCylinder() {}, addTrimesh() {}, addHull() {} }, { heightAt: () => 120 });
    buildWorkings(d, []);
  });

  it('fits one pack with no additional collision shapes', () => {
    const silver = d.packs.placed.filter((p) => PIECES.get(p.name)?.pack === 'silver');
    expect(silver.length).toBeGreaterThan(0);
    for (const p of silver) {
      expect(p.def.solids).toBeUndefined();
      expect(p.def.posts).toBeUndefined();
    }
    expect(statSync(packFile('silver')).size).toBeLessThan(130000);
  });

  it.each([0, 1, 2])('meets the drill in the metal of the seam at level %i', (lod) => {
    const seams = d.packs.placed.filter((p) => p.name === 'silver_seam');
    expect(seams).toHaveLength(1);
    const geometry = shapeOf('silver_seam', lod)!;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorld.copy(seams[0].m);
    const base = bowlY(chamber('mother_lode'), 402.4, 431.4);
    const axis = new THREE.Vector3(Math.sin(0.921), 0, Math.cos(0.921));
    const start = new THREE.Vector3(402.4, base + 1.99, 431.4).addScaledVector(axis, -0.27);
    const drill = axis.multiplyScalar(Math.cos(0.2)).setY(Math.sin(0.2));
    const ray = new THREE.Raycaster(start, drill, 0.95, 4.6);
    const [hit] = ray.intersectObject(mesh);
    expect(hit.point.y).toBeCloseTo(8.5, 0);
    expect(geometry.getAttribute('color').getW(hit.face!.a)).toBeGreaterThan(0.7);
  });
});
