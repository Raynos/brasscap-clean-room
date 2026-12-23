import * as THREE from 'three';
import { expect, it } from 'vitest';
import { buildRailwayCar } from './railway-car';
import { sidingFrame } from './railway-siding';
import { trackFrame } from '../rail';

it('changes five finishes on a single C10 frame within both simulated phone budgets', () => {
  const car = buildRailwayCar(0), frame = car.frame.geometry;
  for (let i = 0; i <= 4; i++) {
    car.setStage(i);
    expect(car.frame.geometry).toBe(frame);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 2.5, -7), new THREE.Vector3(0, 0, 1), 0, 14);
    expect(ray.intersectObjects([car.frame, car.decor])).toHaveLength(0);
    const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
    const near = tris(frame) + tris(car.decor.geometry), far = tris(car.far.geometry);
    let bytes = 0;
    car.mesh.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const g: THREE.BufferGeometry = o.geometry;
      bytes += g.index!.array.byteLength;
      for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
    });
    car.setFar(false);
    let draws = 0;
    car.mesh.traverseVisible(o => { if (o instanceof THREE.Mesh) draws++; });
    console.log({ stage: i, near, far, bytes, draws });
    expect(near).toBeLessThanOrEqual(14000);
    expect(far).toBeLessThanOrEqual(600);
    expect(bytes).toBeLessThan(1000000);
    expect(draws).toBeLessThanOrEqual(6);
    car.setFar(true);
    expect(car.frame.visible || car.decor.visible).toBe(false);
    expect(car.far.visible).toBe(true);
  }
});

it('leaves a walking strip between the widest steps and a passing train', () => {
  const f = sidingFrame();
  for (let i = -16; i < 16; i += 0.25) {
    const a = trackFrame(f.halt + i);
    const x = (a.x - f.x) * f.tz - (a.z - f.z) * f.tx;
    const z = (a.x - f.x) * f.tx + (a.z - f.z) * f.tz;
    expect(Math.hypot(Math.max(0, Math.abs(x) - 1.83), Math.max(0, Math.abs(z) - 6.4))).toBeGreaterThan(1.83 + 1.2);
  }
});
