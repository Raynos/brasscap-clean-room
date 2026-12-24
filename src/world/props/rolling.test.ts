import { expect, it } from 'vitest';
import * as THREE from 'three';
import { buildBoxcar, buildCaboose, buildCoach, buildFlatcar, buildLoco, buildTender } from './rolling';
import { silhouette } from './rolling-view';
import { Suspension } from './rolling-motion';
import type { Game } from '../../game/game';
import type { Vehicle } from '../../game/train';

it('keeps the roof and both doors clear, with nine places inside the rear lens', () => {
  const model = buildCoach(), interior = model.coach!;
  expect(model.decks[0]).toMatchObject({ minX: -0.9, maxX: 0.9 });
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
  // The close roof and tender pass fits the previous geometry. Count
  // added vertex and index data even though these meshes ship as code.
  expect(near).toBeLessThanOrEqual(42_192);
  expect(far).toBeLessThanOrEqual(852);
  expect(bytes).toBeLessThanOrEqual(1_184_416 + 40_000);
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

it('puts the fighting surface under both pairs of boots across the tender', () => {
  const tender = buildTender();
  const deck = tender.decks[0]!;
  // Check across the water legs, the broken coal and the rear water lid
  // with the suspension at rest. No test relies on the collision box.
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 1);
  for (const x of [-1.2, -0.7, -0.36, 0, 0.36, 0.7, 1.2]) {
    for (const z of [-2.91, -2.6, -2.19, -1.65, -0.92, -0.25, 0.64, 1.2, 1.96]) {
      ray.ray.origin.set(x, deck.y + 0.5, z);
      const hit = ray.intersectObject(tender.mesh, false)[0];
      expect(hit, `no deck under ${x},${z}`).toBeDefined();
      const rise = hit!.point.y - deck.y;
      expect(rise, `gap under ${x},${z}`).toBeGreaterThanOrEqual(-0.07);
      expect(rise, `obstacle at ${x},${z}`).toBeLessThan(0.12);
    }
  }
});

it('opens both freight doors to the strip and the caboose door inwards, in the car draw', () => {
  for (const car of [buildBoxcar(), buildBoxcar(0x8a6a30, 2), buildCaboose()]) {
    const freight = car.kind === 'boxcar';
    const { geometry } = car.mesh;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    const rest = pos.array.slice();
    const solids = JSON.stringify([car.decks, car.boxes]);
    function hits(side = 1) {
      const ray = freight
        ? new THREE.Raycaster(new THREE.Vector3(side * 3, 2.4, 0.2), new THREE.Vector3(-side, 0, 0), 0, 2)
        : new THREE.Raycaster(new THREE.Vector3(0, 2.4, side * 4), new THREE.Vector3(0, 0, -side), 0, 1.5);
      return ray.intersectObject(mesh).length;
    }
    expect(hits()).toBeGreaterThan(0);
    car.running(0, 0, 0, 0, true);
    expect(hits()).toBe(0);
    expect(hits(-1)).toBeGreaterThan(0);
    const door = pos.updateRanges.at(-1)!;
    // Out of sight for one frame, the next gear update must still
    // upload the door. Then the train has only its usual moving parts.
    car.running(0, 1, 0, 0, true);
    expect(pos.updateRanges).toContainEqual(door);
    pos.clearUpdateRanges();
    car.running(0, 2, 0, 0, true);
    expect(pos.updateRanges).not.toContainEqual(door);
    expect(hits()).toBe(0);
    car.running(0, 0);
    expect(hits()).toBeGreaterThan(0);
    expect(pos.array.every((v, i) => Math.abs(v - rest[i]) < 1e-6)).toBe(true);
    expect(JSON.stringify([car.decks, car.boxes])).toBe(solids);
  }
});

it('takes up slack and turns the trucks without accumulating errors in the wheel webs', () => {
  const car = buildBoxcar();
  const pos = car.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const rest = pos.array.slice();
  const sample = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i);
  car.running(0.023, 0);
  const bar = pos.updateRanges[0].start / 3;
  expect(Math.abs(pos.getZ(bar) - rest[bar * 3 + 2])).toBeCloseTo(0.023);
  const web = pos.updateRanges[2].start / 3;
  const a = sample(web), r = 0.42, z = -car.length / 2 + 2 - 0.82;
  car.running(-0.023, r * Math.PI / 2);
  const b = sample(web);
  expect(b.y - r).toBeCloseTo(z - a.z);
  expect(b.z - z).toBeCloseTo(a.y - r);
  car.running(0, 0);
  expect(pos.array.every((value, i) => Math.abs(value - rest[i]) < 1e-6)).toBe(true);
});

it('passes brake load down the train and throws sparks at the rails only while slowing', () => {
  const cars = [buildLoco(), buildTender(), buildCoach()].map((model, i) => ({
    model, off: i * 10, rear: -5, front: 5, node: new THREE.Group(), pos: new THREE.Vector3(), yaw: 0.002, pyaw: 0,
  })) as unknown as Vehicle[];
  const hits: THREE.Vector3[] = [];
  const g = {
    train: { speed: 12, toWorld: (_v: Vehicle, p: THREE.Vector3) => p },
    vfx: { sparks: (at: THREE.Vector3) => hits.push(at.clone()), star() {} },
  } as unknown as Game;
  const springs = new Suspension(cars);
  const step = () => springs.update(g, 1 / 60, false);
  step();
  expect(hits).toHaveLength(0);
  g.train.speed -= 2.6 / 60;
  step();
  expect(hits.map(p => p.x)).toEqual([-0.746, 0.746]);
  expect(hits[0].y).toBeLessThan(0.1);
  expect(Math.abs(cars[0].model.mesh.position.z)).toBeGreaterThan(Math.abs(cars[2].model.mesh.position.z));
  for (let i = 0; i < 60; i++) step();
  expect(hits).toHaveLength(2);
  // Bend lean must dominate the periodic sway in either direction.
  expect(cars[2].model.mesh.rotation.z).toBeGreaterThan(0);
  for (const car of cars) car.yaw *= -1;
  for (let i = 0; i < 60; i++) step();
  expect(cars[2].model.mesh.rotation.z).toBeLessThan(0);
  expect(cars[2].node.rotation.z).toBe(0);
  expect(cars[2].node.position.length()).toBe(0);
  g.train.speed = 0;
  for (let i = 0; i < 180; i++) step();
  expect(hits).toHaveLength(2);
  expect(cars[2].model.mesh.rotation.z).toBeCloseTo(0, 5);
  expect(cars[2].model.mesh.position.length()).toBeCloseTo(0, 5);
});

it('turns the red rim with grip_r even at rest, in the car draw', () => {
  for (const model of [buildBoxcar(), buildFlatcar()]) {
    const wheel = model.brakeWheel!, grip = wheel.grip_r;
    expect(grip.parent).toBe(wheel);
    expect(model.mesh.getObjectByName('grip_r')).toBe(grip);
    if (model.kind === 'boxcar') expect(wheel.position.z - 0.261).toBeGreaterThan(model.decks[0].maxZ + 0.035);
    const pos = model.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const initial = pos.array.slice();
    const p = new THREE.Vector3(), tangent = new THREE.Vector3();
    for (const angle of [0.23, Math.PI / 2, Math.PI, Math.PI * 2]) {
      wheel.rotation.y = angle;
      model.running(0, 0);
      grip.getWorldPosition(p);
      expect(p.distanceTo(wheel.position)).toBeCloseTo(0.24);
      tangent.set(0, 1, 0).transformDirection(grip.matrixWorld);
      expect(tangent.distanceTo(new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle)))).toBeLessThan(1e-5);
      const rim = p.clone().sub(wheel.position).multiplyScalar(0.261 / 0.24).add(wheel.position);
      let best = Infinity;
      for (let i = 0; i < pos.count; i++) best = Math.min(best, rim.distanceTo(p.fromBufferAttribute(pos, i)));
      expect(best).toBeLessThan(1e-5);
    }
    expect(pos.array.every((value, i) => Math.abs(value - initial[i]) < 1e-6)).toBe(true);
    let draws = 0;
    model.mesh.traverseVisible(o => { if (o instanceof THREE.Mesh) draws++; });
    expect(draws).toBe(1);
  }
});

it('knows whether any car of the far train is in the picture', async () => {
  const { anyInView } = await import('./rolling-view');
  const camera = new THREE.PerspectiveCamera(50, 0.5, 0.1, 2000);
  camera.updateMatrixWorld();
  const at = (x: number, z: number) => ({ pos: new THREE.Vector3(x, 0, z) });
  expect(anyInView([at(0, 100), at(0, 200)], camera)).toBe(false);
  expect(anyInView([at(0, 100), at(0, -200)], camera)).toBe(true);
  // just past the edge: he may turn before the next frame
  const edge = Math.tan(Math.atan(Math.tan(25 * Math.PI / 180) * 0.5)) * 200;
  expect(anyInView([at(edge + 10, -200)], camera)).toBe(true);
  expect(anyInView([at(edge + 40, -200)], camera)).toBe(false);
});
