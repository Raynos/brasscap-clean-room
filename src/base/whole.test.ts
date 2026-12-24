import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { atmo } from '../render/atmosphere';
import { byTheLens, lineMeets } from './whole';

const at = (x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 1));
  m.position.set(x, y, z);
  m.updateMatrixWorld();
  return m;
};
afterEach(() => {
  atmo.uLensAt.value.set(0, 0, 0, 0);
  atmo.uLensFade.value.set(0, 0, 0, 0);
});

describe('what the lens could leave out', () => {
  it('is only what stands by the line from the lens to the drifter', () => {
    atmo.uLensAt.value.set(0, 2, 0, 1);
    atmo.uLensTo.value.set(0, 1, 6);
    expect(byTheLens(at(0.5, 1.5, 3))).toBe(true); // a post on the line
    expect(byTheLens(at(1.5, 1.5, 3))).toBe(true); // within its soft edge
    expect(byTheLens(at(-1, 2, -1))).toBe(true); // hard up against the lens
    expect(byTheLens(at(6, 1.5, 3))).toBe(false); // across the way
    expect(byTheLens(at(0, 1.5, 12))).toBe(false); // behind him
  });
  it('is a wide thing that only a corner of reaches the line', () => {
    atmo.uLensAt.value.set(0, 2, 0, 1);
    atmo.uLensTo.value.set(0, 1, 6);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(40, 3, 0.2));
    wall.position.set(20.5, 1.5, 3);
    wall.updateMatrixWorld();
    expect(byTheLens(wall)).toBe(true);
    // (its sphere holds the lens and its box is well clear)
    wall.position.set(0, 1.5, 14);
    wall.updateMatrixWorld();
    expect(byTheLens(wall)).toBe(false);
  });
  it('is nothing when nothing is to fade', () => {
    atmo.uLensAt.value.set(0, 2, 0, 0);
    atmo.uLensTo.value.set(0, 1, 6);
    expect(byTheLens(at(0, 1.5, 3))).toBe(false);
    atmo.uLensFade.value.set(0, 1, 2, 0); // the director widens the line
    expect(byTheLens(at(3, 1.5, 3))).toBe(true);
  });
  it('meets a box the line runs through, ends in or misses', () => {
    const b = new THREE.Box3(new THREE.Vector3(-1, -1, 4), new THREE.Vector3(1, 1, 5));
    const o = new THREE.Vector3();
    expect(lineMeets(b, o, new THREE.Vector3(0, 0, 9), 0)).toBe(true);
    expect(lineMeets(b, o, new THREE.Vector3(0, 0, 3), 0)).toBe(false);
    expect(lineMeets(b, o, new THREE.Vector3(0, 0, 3), 1.1)).toBe(true);
    expect(lineMeets(b, o, new THREE.Vector3(9, 0, 9), 0)).toBe(false);
  });
});
