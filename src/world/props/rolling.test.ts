import { expect, it } from 'vitest';
import * as THREE from 'three';
import { buildBoxcar, buildCaboose, buildCoach, buildFlatcar, buildLoco, buildTender } from './rolling';
import { silhouette } from './rolling-view';

it('keeps the roof and both doors clear, with nine places inside the rear lens', () => {
  const model = buildCoach(), interior = model.coach!;
  expect(model.decks[0]).toMatchObject({ minX: -0.8, maxX: 0.8 });
  expect(model.decks[0].y).toBeCloseTo(4.01);
  expect(model.mesh.geometry.boundingBox!.max.y).toBeLessThanOrEqual(4.011);
  expect(interior.seats).toHaveLength(9);
  expect(interior.cuffs).toHaveLength(9);
  const camera = new THREE.PerspectiveCamera(79, 402 / 874, 0.12, 15);
  camera.position.set(0, 2.59, -5.55);
  camera.lookAt(0, 2.05, 0);
  camera.updateMatrixWorld();
  for (const seat of interior.seats) {
    const head = new THREE.Vector3(seat.x, seat.y + 0.8, seat.z);
    const ray = new THREE.Raycaster(camera.position, head.clone().sub(camera.position).normalize(), 0, head.distanceTo(camera.position));
    expect(ray.intersectObject(model.mesh, false)).toHaveLength(0);
    const ndc = head.project(camera);
    expect(Math.max(Math.abs(ndc.x), Math.abs(ndc.y))).toBeLessThan(1);
  }
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 2.59, -6), new THREE.Vector3(0, 0, 1), 0, 12);
  expect(ray.intersectObject(model.mesh, false)).toHaveLength(0);
  for (let i = 0; i < 8; i++) {
    ray.set(new THREE.Vector3(-2, 2.4, (i - 3.5) * 1.24), new THREE.Vector3(1, 0, 0));
    expect(ray.intersectObject(model.mesh, false)).toHaveLength(0);
  }
  for (const state of ['bound', 'empty', 'free'] as const) {
    interior.setState(state);
    expect(interior.chain.visible).toBe(state !== 'free');
    expect(interior.chain.children[1].visible).toBe(state === 'empty');
  }
  interior.swing(1, 12.8);
  expect(interior.lamps.every(lamp => lamp.name && lamp.rotation.z !== 0)).toBe(true);
});

it('fits the simulated phone including a moving shadow pass and both cuff sets in memory', () => {
  const cars = [buildLoco(), buildTender(), buildBoxcar(), buildFlatcar(), buildCoach(), buildBoxcar(0x8a6a30, 2), buildFlatcar(2), buildCaboose()];
  let near = 18, draws = 1, far = 0, bytes = 1324; // headlamp beam
  function measure(g: THREE.BufferGeometry) {
    bytes += g.index!.array.byteLength;
    for (const attr of Object.values(g.attributes)) bytes += attr.array.byteLength;
  }
  cars.forEach((car, i) => {
    car.mesh.traverse(o => { if (o instanceof THREE.Mesh) measure(o.geometry); });
    car.mesh.traverseVisible(o => {
      if (o instanceof THREE.Mesh) {
        near += o.geometry.index!.count / 3;
        draws++;
      }
    });
    const proxy = silhouette(car.kind, car.length, i).geometry();
    far += proxy.index!.count / 3;
    measure(proxy);
  });
  expect(near + far).toBeLessThanOrEqual(45000);
  expect(draws + 1).toBeLessThanOrEqual(14);
  expect(far * 2 + 18).toBeLessThanOrEqual(8000);
  expect(bytes).toBeLessThan(5000000);
});

it('keeps the quartered rods on their crank pins and the crossheads on their guides', () => {
  const loco = buildLoco(), gear = loco.mesh.getObjectByName('Running gear')!;
  const r = loco.drivers[0].r;
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, y = Math.cos(a) * loco.crank, z = Math.sin(a) * loco.crank;
    for (const d of loco.drivers) d.mesh.rotation.x = a;
    loco.rods[0].position.set(0.93, r + y, 0.25 + z);
    loco.rods[1].position.set(-0.93, r - z, 0.25 + y);
    loco.gear!();
    for (let side = 0; side < 2; side++) {
      const pin = loco.rods[side].position;
      const arm = gear.children[2 * side], piston = gear.children[2 * side + 1];
      expect(arm.position.y).toBeCloseTo(pin.y);
      expect(arm.position.z).toBeCloseTo(pin.z + 1.9);
      expect(piston.position.y).toBeCloseTo(0.86);
      const end = new THREE.Vector3(0, 0, 0.967).applyMatrix4(arm.matrix);
      expect(end.y).toBeCloseTo(piston.position.y);
      expect(end.z).toBeCloseTo(piston.position.z);
    }
  }
});
