// Fire close to the eye does not hide who is behind it: Lou's ring thins out.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fireLens, Fires } from './fires';

describe('fire near the eye', () => {
  it('is as much as it is asked to be, and none at all in the lens', () => {
    const F = new Fires(new THREE.Scene(), 8, 'x');
    fireLens.set(0, 1.6, 0);
    const own = (at: number, much?: number): number => {
      F.begin(1 / 60);
      F.tongue(new THREE.Vector3(0, 0, at), 2.9, 0, 0, much);
      F.end();
      return F.mesh.count ? (F.mesh.geometry.getAttribute('own') as THREE.BufferAttribute).getZ(0) : 0;
    };
    expect(own(8)).toBe(1);
    expect(own(8, 0.25)).toBeCloseTo(0.25);
    expect(own(4, 0.01)).toBe(0);
    expect(own(1)).toBe(0);
  });

  it('one that goes out near the eye does not change the looks of the rest', () => {
    const F = new Fires(new THREE.Scene(), 8, 'x');
    fireLens.set(0, 1.6, 0);
    F.begin(1 / 60);
    F.tongue(new THREE.Vector3(0, 0, 0), 2);
    F.tongue(new THREE.Vector3(0, 0, 9), 2);
    F.end();
    expect(F.mesh.count).toBe(1);
    expect((F.mesh.geometry.getAttribute('own') as THREE.BufferAttribute).getX(0)).toBeCloseTo(1.7);
  });
});
