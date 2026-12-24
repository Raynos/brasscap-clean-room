import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { inSight, isAsleep, lookFrom, Pace } from './pace';
import { keepPlaces } from '../render/places';

const camera = (x = 0, z = 0, yaw = 0) => {
  const c = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500);
  c.position.set(x, 1.7, z);
  c.rotation.y = yaw;
  c.updateMatrixWorld();
  return c;
};

describe('how often somebody is posed', () => {
  it('poses everybody in the picture and near by in every frame, for the time gone by', () => {
    lookFrom(camera());
    const p = new Pace(1);
    const root = new THREE.Object3D();
    const at = new THREE.Vector3(0, 0, -10);
    for (let i = 0; i < 10; i++) expect(p.step(1 / 60, 10, at, root)).toBeCloseTo(1 / 60);
    expect(isAsleep(root)).toBe(false);
  });

  it('poses somebody behind the camera about eight times a second, loses no time, and lets them sleep between', () => {
    lookFrom(camera());
    const p = new Pace(0);
    const root = new THREE.Object3D();
    const at = new THREE.Vector3(0, 0, 30);
    let poses = 0;
    let time = 0;
    let slept = 0;
    for (let i = 0; i < 120; i++) {
      const t = p.step(1 / 60, 30, at, root);
      if (t >= 0) {
        poses++;
        time += t;
      }
      if (isAsleep(root)) slept++;
      expect(isAsleep(root)).toBe(t < 0);
    }
    expect(poses).toBeGreaterThan(12);
    expect(poses).toBeLessThan(20);
    expect(slept).toBe(120 - poses);
    expect(time).toBeGreaterThan(1.85);
  });

  it('wakes them in the frame the camera turns to them, and always for a talk', () => {
    lookFrom(camera());
    const p = new Pace(0);
    const root = new THREE.Object3D();
    const at = new THREE.Vector3(0, 0, 12);
    p.step(1 / 60, 12, at, root);
    expect(p.step(1 / 60, 12, at, root)).toBe(-1);
    expect(p.step(1 / 60, 12, at, root, true)).toBeGreaterThan(0);
    expect(p.step(1 / 60, 12, at, root)).toBe(-1);
    lookFrom(camera(0, 0, Math.PI));
    expect(p.step(1 / 60, 12, at, root)).toBeGreaterThan(0);
    expect(isAsleep(root)).toBe(false);
  });

  it('counts somebody whose shadow reaches into the picture as seen', () => {
    // (the sun stands low in the south-west: the shadow runs to +x and -z)
    lookFrom(camera(0, 0, 0));
    expect(inSight(new THREE.Vector3(0, 0, 3.4))).toBe(true);
    expect(inSight(new THREE.Vector3(0, 0, 14))).toBe(false);
  });

  it('is not walked while asleep, and is where it was put as soon as nobody says so again', () => {
    const scene = new THREE.Scene();
    keepPlaces(scene);
    const root = new THREE.Object3D();
    const bone = new THREE.Object3D();
    root.add(bone);
    scene.add(root);
    scene.updateMatrixWorld();
    bone.position.x = 1;
    (root as any).asleep = 1;
    scene.updateMatrixWorld();
    expect(bone.matrixWorld.elements[12]).toBe(0);
    scene.updateMatrixWorld();
    expect(bone.matrixWorld.elements[12]).toBe(1);
  });
});
