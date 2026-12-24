import { beforeAll, expect, it, vi } from 'vitest';
import { Physics } from '../physics/physics';
import * as THREE from 'three';
import { mareRunner } from './marerunner.node';

beforeAll(() => {
  vi.stubGlobal('location', { search: '' }); // (horse.ts reads its cheat switch there)
});

it('put down somewhere else, the mare starts afresh: no rear holds her, no wall from before turns her', async () => {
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
  const her = mare.horse as unknown as { rear(): void; veerT: number; veerBy: number; lean: number };
  her.rear();
  her.veerT = 5;
  her.veerBy = 120;
  her.lean = 5;
  expect(run()).toBeCloseTo(fresh, 1);
});

it('loose beside them, she is not drawn while a boss has a shot of his own, and is there again after it', async () => {
  const ph = await Physics.create();
  ph.addBox(new THREE.Vector3(0, 249.5, 0), new THREE.Vector3(60, 0.5, 60));
  ph.step();
  const mare = mareRunner(ph, () => 250);
  expect(mare.place(0, 250, 0, 0)).toBe(true);
  const stage = { active: false };
  (mare.game as unknown as { bossStage: typeof stage }).bossStage = stage;
  const seen = (): boolean => {
    for (let i = 0; i < 30; i++) mare.frame(1 / 60, 0, false);
    return mare.horse.body.root.visible;
  };
  // (in the saddle she belongs to the picture)
  stage.active = true;
  expect(seen()).toBe(true);
  mare.horse.leapFrom();
  expect(seen()).toBe(false);
  stage.active = false;
  expect(seen()).toBe(true);
});
