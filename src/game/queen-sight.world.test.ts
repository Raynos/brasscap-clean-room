// The Queen's name stood on a bare wall: the lens of her poster goes back before
// the train, and went into the stone of the tunnel's mouth. In the built world,
// at every place the shot can begin.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { RAIL_Y, trackPath } from '../world/layout';
import { arena } from './arena.node';
import { headAt, posterAt, road, SIGHT } from './queen-sight';

describe.skipIf(!hasBake())("the Queen's name", () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await arena({ level: 12 }); // (the browser's stand-ins, before the world asks for them)
    w = await headlessWorld();
  }, 900_000);

  it('is written over her, with nothing before the lens', () => {
    const path = trackPath();
    const p: [number, number, number] = [0, 0, 0];
    const q: [number, number, number] = [0, 0, 0];
    const by = (s: number, lat: number, y: number): THREE.Vector3 => {
      path.at(s, p);
      path.tangent(s, q);
      const l = Math.hypot(q[0], q[2]) || 1;
      return new THREE.Vector3(p[0] + (q[2] / l) * lat, y, p[2] - (q[0] / l) * lat);
    };
    const ray = new THREE.Raycaster();
    const bad: string[] = [];
    const see = (from: THREE.Vector3, to: THREE.Vector3, far: number, meshes: THREE.Mesh[], what: string): void => {
      const d = to.clone().sub(from).normalize();
      const solid = w.physics.raycast(from, d, far)?.dist;
      ray.set(from, d);
      ray.far = far;
      const drawn = ray.intersectObjects(meshes, false)[0]?.distance;
      if (solid !== undefined || drawn !== undefined) bad.push(`${what}: solid ${solid?.toFixed(1)} drawn ${drawn?.toFixed(1)}`);
    };
    for (let t = SIGHT.hit; t <= SIGHT.long; t += 0.2) {
      const l = posterAt(t);
      const from = by(l.s, l.lat, l.y);
      const meshes = [...w.meshes, ...w.loose(from.x, from.z, 60)];
      const h = headAt(t);
      const r = road(h);
      see(from, by(h, r.lat, r.y + 6), from.distanceTo(by(h, r.lat, r.y + 6)) - 6, meshes, `t ${t.toFixed(1)} to her head`);
      // (a post beside the lens fills the picture as well as a wall does)
      for (let k = 0; k < 8; k++) see(from, from.clone().add(new THREE.Vector3(Math.sin(k * 0.785), 0, Math.cos(k * 0.785))), 0.9, meshes, `t ${t.toFixed(1)} beside, ${k}`);
      for (const begin of [SIGHT.from, SIGHT.latest]) {
        const s = begin + SIGHT.speed * t;
        const to = by(s - 4, -6, RAIL_Y + 9);
        see(from, to, 10, meshes, `t ${t.toFixed(1)} begun at ${begin}`);
        // (and the engine does not run the lens over)
        expect(l.s - s, `the engine at ${t.toFixed(1)}`).toBeGreaterThan(6);
      }
    }
    expect(bad).toEqual([]);
  }, 600_000);
});
