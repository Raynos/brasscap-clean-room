import '../props/prints';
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
    const names = new Set(silver.map((p) => p.name));
    expect(names).toEqual(new Set([...PIECES].filter(([, def]) => def.pack === 'silver').map(([name]) => name)));
    for (const p of silver) {
      expect(p.def.solids).toBeUndefined();
      expect(p.def.posts).toBeUndefined();
    }
    expect(statSync(packFile('silver')).size).toBeLessThan(130000);
  });

  it('keeps the cast bars on fourteen stands, at the same rise in every view', () => {
    expect(d.packs.placed.filter((p) => p.name === 'cast_silver')).toHaveLength(14);
    for (const lod of [0, 1, 2]) {
      const g = shapeOf('cast_silver', lod)!;
      expect(g.boundingBox!.min.y).toBeCloseTo(0, 3);
      expect(g.boundingBox!.max.y).toBeCloseTo(0.345, 3);
    }
  });

  it('closes every edge of the bank needles for the same six triangles each', () => {
    const g = d['kinds'].get('ml_spray')!.geo;
    const index = g.getIndex()!;
    expect(index.count / 3).toBe(7 * 6);
    const edges = new Set<string>();
    for (let i = 0; i < index.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = index.getX(i + j);
        const b = index.getX(i + ((j + 1) % 3));
        edges.add(a + '/' + b);
      }
    }
    expect(edges.size).toBe(index.count);
    for (const edge of edges) expect(edges.has(edge.split('/').reverse().join('/'))).toBe(true);
  });

  it.each(['quartz_sprout', 'quartz_fan', 'quartz_spear'])('keeps the blue root and icy tip of %s', (name) => {
    for (const lod of [0, 1, 2]) {
      const g = shapeOf(name, lod)!;
      const positions = g.getAttribute('position'),
        colors = g.getAttribute('color');
      let roots = 0,
        points = 0;
      for (let i = 0; i < positions.count; i++) {
        if (positions.getY(i) < 0.01 && colors.getZ(i) > 3 * colors.getX(i)) roots++;
        if (positions.getY(i) > g.boundingBox!.max.y - 0.001 && colors.getZ(i) > colors.getY(i) && colors.getY(i) > 1) points++;
      }
      expect(roots).toBeGreaterThan(0);
      expect(points).toBeGreaterThan(0);
    }
  });

  it('leaves the steel in sight through the derrick from both approaches', () => {
    const c = chamber('mother_lode');
    const y = bowlY(c, 402.4, 431.4);
    const target = new THREE.Vector3(402.4 + Math.sin(0.921) * 0.63, y + 2.17, 431.4 + Math.cos(0.921) * 0.63);
    d.place(
      402.4,
      431.4,
      0,
      (m) => {
        const cell = new THREE.Mesh(m.geometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
        for (const eye of [new THREE.Vector3(399, 10.1, 426), new THREE.Vector3(402.03, 10.4, 427.6), new THREE.Vector3(400.7, 9.9, 432)]) {
          const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target) + 0.1);
          const [first] = ray.intersectObject(cell);
          expect(first?.point.distanceTo(target), eye.toArray().join(', ')).toBeLessThan(0.19);
        }
      },
      c.floorY,
    );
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
    const drill = axis.clone().multiplyScalar(Math.cos(0.2)).setY(Math.sin(0.2));
    const start = new THREE.Vector3(402.4, base + 1.99, 431.4).addScaledVector(axis, -0.27).addScaledVector(drill, -0.68);
    const ray = new THREE.Raycaster(start, drill, 0.95, 4.6);
    const [hit] = ray.intersectObject(mesh);
    expect(hit.point.y).toBeCloseTo(8.5, 0);
    expect(1 - 0.72 * geometry.getAttribute('color').getW(hit.face!.a)).toBeCloseTo(0.35, 1);
  });
});
