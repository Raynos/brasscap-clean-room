// The phone's loop over lamps is only as long as the lamps that are lit.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { packLamps } from './lamploop';

const lamp = (x: number, intensity: number, distance = 8): THREE.PointLight => {
  const l = new THREE.PointLight(0xffffff, intensity, distance, 1.6);
  l.position.set(x, 0, 0);
  l.updateMatrixWorld();
  return l;
};
const room = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());

describe('packLamps', () => {
  it('leaves out lamps that are not lit, and keeps the rest in order from the front', () => {
    const at = room(4), col = room(4);
    const n = packLamps([lamp(1, 0), lamp(2, 3), lamp(3, 0), lamp(4, 5)], new THREE.Matrix4(), at, col);
    expect(n).toBe(2);
    expect(at.slice(0, 2).map((v) => v.x)).toEqual([2, 4]);
    expect(at[0]!.w).toBe(8);
    expect(col[1]!.x).toBeCloseTo(5);
    expect(col[1]!.w).toBeCloseTo(1.6);
  });
  it('gives places as the camera sees them', () => {
    const at = room(1);
    packLamps([lamp(2, 1)], new THREE.Matrix4().makeTranslation(10, 0, -5), at, room(1));
    expect(at[0]!.toArray()).toEqual([12, 0, -5, 8]);
  });
  it('never runs past its room', () => {
    expect(packLamps([lamp(1, 1), lamp(2, 1), lamp(3, 1)], new THREE.Matrix4(), room(2), room(2))).toBe(2);
  });
});
