import { beforeAll, expect, it, vi } from 'vitest';
import { Physics } from '../physics/physics';
import * as THREE from 'three';
import { mareRunner } from './marerunner.node';

beforeAll(() => {
  vi.stubGlobal('location', { search: '' }); // (horse.ts reads its cheat switch there)
});

it('put down somewhere else, the mare is not held by a rear from where she was', async () => {
  const ph = await Physics.create();
  ph.addBox(new THREE.Vector3(0, 249.5, 0), new THREE.Vector3(60, 0.5, 60));
  ph.step();
  const mare = mareRunner(ph, () => 250); // (well over the river)
  const run = (): number => {
    expect(mare.place(0, 250, 0, 0)).toBe(true);
    for (let i = 0; i < 54; i++) mare.frame(1 / 60, 0, true);
    return mare.pos.z;
  };
  const fresh = run();
  expect(fresh).toBeGreaterThan(1);
  (mare.horse as unknown as { rear(): void }).rear();
  expect(run()).toBeCloseTo(fresh, 1);
});
