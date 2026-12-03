import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { craneArm } from './camera';

describe('craneArm', () => {
  const dir = new THREE.Vector3(Math.sin(0.7) * Math.cos(-0.2), Math.sin(-0.2), Math.cos(0.7) * Math.cos(-0.2));

  it('is straight back from the look when not craned', () => {
    const v = craneArm(new THREE.Vector3(), dir, 0);
    expect(v.x).toBeCloseTo(-dir.x, 6);
    expect(v.y).toBeCloseTo(-dir.y, 6);
    expect(v.z).toBeCloseTo(-dir.z, 6);
  });

  it('craning raises the arm on the same heading, a unit vector, never past straight up', () => {
    let lastY = -dir.y;
    for (const a of [0.45, 0.8, 1.15]) {
      const v = craneArm(new THREE.Vector3(), dir, a);
      expect(v.length()).toBeCloseTo(1, 6);
      expect(v.y).toBeGreaterThan(lastY);
      lastY = v.y;
      expect(Math.atan2(v.x, v.z)).toBeCloseTo(Math.atan2(-dir.x, -dir.z), 6);
    }
    expect(craneArm(new THREE.Vector3(), dir, 3).y).toBeCloseTo(Math.sin(1.35), 6);
  });
});
