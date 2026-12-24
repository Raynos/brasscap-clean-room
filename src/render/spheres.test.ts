import { expect, it } from 'vitest';
import * as THREE from 'three';
import { quickSpheres } from './spheres';

it('is the ball three finds, to the last figure', () => {
  const shapes = [new THREE.TorusKnotGeometry(3, 0.4, 90, 12).translate(200, -7, 31), new THREE.BoxGeometry(1, 2, 3), new THREE.BufferGeometry()];
  const three = shapes.map((g) => (g.computeBoundingSphere(), g.boundingSphere!.clone()));
  const { computeBoundingSphere } = THREE.BufferGeometry.prototype;
  quickSpheres();
  try {
    shapes.forEach((g, i) => {
      g.boundingSphere = null;
      g.computeBoundingSphere();
      expect(g.boundingSphere!.center.toArray()).toEqual(three[i]!.center.toArray());
      expect(g.boundingSphere!.radius).toBe(three[i]!.radius);
    });
  } finally {
    THREE.BufferGeometry.prototype.computeBoundingSphere = computeBoundingSphere;
  }
});
