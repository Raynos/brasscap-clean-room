import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GROUPS_PLATFORM, Physics } from '../physics/physics';
import { buildCaboose, buildFlatcar, type VehicleModel } from '../world/props/rolling';
import { CameraRig, craneArm } from './camera';
import { DrawnNear } from './drawn';
import { Player } from './player';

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

// The Judge's first round, the first fight in the game: off the caboose's roof to the flat car with a cutthroat on
// the next roof, the lens followed him down through the caboose, and for half a second there was nothing else to see.
describe('off a roof to the car in front', () => {
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('the lens never goes through the car behind him %s', async (_, aspect) => {
    const ph = await Physics.create();
    const drawn = new DrawnNear();
    const cars: [VehicleModel, number][] = [[buildCaboose(), 0], [buildFlatcar(1), 0]];
    cars[1]![1] = cars[0]![0].length / 2 + cars[1]![0].length / 2 + 0.5;
    const boxes: THREE.Box3[] = [];
    for (const [m, z] of cars) {
      m.mesh.position.z = z;
      m.mesh.updateMatrixWorld(true);
      drawn.add(m.mesh, () => true, true);
      for (const b of m.boxes) {
        const c = new THREE.Vector3(b.c[0], b.c[1], b.c[2] + z);
        const h = new THREE.Vector3(...b.h);
        ph.addBox(c, h, undefined, GROUPS_PLATFORM);
        boxes.push(new THREE.Box3().setFromCenterAndSize(c, h.clone().multiplyScalar(2)));
      }
    }
    ph.step();
    const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
    const cam = new CameraRig(lens, ph);
    cam.director.drawn = drawn;
    const pl = new Player(ph, new THREE.Scene());
    const roof = cars[0]![0].decks[0]!;
    let y = roof.y;
    let vy = 0;
    let z = 2; // (before the cupola; then on to the end of the flat car, short of the crates)
    let hidden = 0;
    let longest = 0;
    const bad: string[] = [];
    const rest = new THREE.Box3();
    const v = new THREE.Vector3();
    cam.pitch = -0.12;
    cam.director.ask('fight', { rank: 'fight', arm: 4.3, lift: 0, second: { x: 0.3, y: 3.6, z: cars[1]![1] + 9 }, tall: 1.8 });
    for (let i = 0; i < 300; i++) {
      const dt = 1 / 60;
      if (i > 90 && z < cars[1]![1] - 4.2) z += 4.6 * dt;
      vy -= 22 * dt;
      y += vy * dt;
      const floor = z < roof.maxZ ? roof.y : 1.2;
      if (y < floor) (y = floor), (vy = 0);
      pl.teleport(0, y, z, 0, false);
      cam.update(dt, pl);
      lens.updateMatrixWorld(true);
      const eye = lens.position;
      // (he has stood still for a second)
      if (i >= 200) rest.expandByPoint(eye);
      const in_ = boxes.some((b) => b.distanceToPoint(eye) < 0.05);
      const to = v.set(0, y + 1.3, z).sub(eye);
      const far = to.length();
      const ray = new THREE.Ray(eye.clone(), to.normalize());
      const cut = boxes.some((b) => { const h = ray.intersectBox(b, new THREE.Vector3()); return !!h && h.distanceTo(eye) < far - 0.4; });
      const p = new THREE.Vector3(0, y + 1.3, z).project(lens);
      const out = cut || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      hidden = out ? hidden + dt : 0;
      longest = Math.max(longest, hidden);
      if (in_) bad.push(`${i}: he ${z.toFixed(1)}, ${y.toFixed(1)}, lens ${eye.toArray().map((a) => a.toFixed(1))}`);
    }
    expect(bad).toEqual([]);
    expect(longest).toBeLessThan(0.15);
    // and it comes to rest over the edge of the roof (it pumped in and out by 1.3 m, twice a second)
    expect(rest.getSize(v).length()).toBeLessThan(0.25);
  }, 120_000);
});
