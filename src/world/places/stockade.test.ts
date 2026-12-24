import '../props/prints';
import { createHash } from 'node:crypto';
import { Mesh, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { built, DrawnNear } from '../../game/drawn';
import { Physics, RAPIER, QUERY_WORLD_ONLY } from '../../physics/physics';
import { Dresser } from '../dress';
import type { KeepOut } from '../scatter';
import { registerCampKinds, tinCamps } from './camps';

// Survey at a constant grade, independent of changes to the terrain bake.
// Hash the pre-dressing boxes, cylinders, keep-outs and full transforms
// of every log and outer spike. The gaps matter to both shots and sight.
const survey = [
  ['Narrows', 47, 159, 4, '4d9833bdaa1efaeb'],
  // Only the loot stack moved, to (269.60, 261.28) beside the gate.
  ['Widow’s Bend', 40, 116, 1, '4a1a1e4865672ebc'],
  ['Gate Rock', 49, 154, 2, '90c94dd65ccfe538'],
] as const;

describe('Tin Hand camps', () => {
  it('keeps the Bend lintel clear of the phone lens looking back up the bank', () => {
    const noop = () => {};
    const d = new Dresser({ addBox: noop, addCylinder: noop, addTrimesh: noop, addHull: noop }, { heightAt: () => 16.75 });
    registerCampKinds(d);
    tinCamps[1](d, []);
    const drawn = new DrawnNear();
    for (const cell of d['cells'].values()) drawn.add(new Mesh(cell.geometry()), built);
    expect(drawn.meshes).toBeGreaterThan(0);

    // The gate approach from the shelf, run 3 of the Bend camera probe.
    // As in lensRuns, count the 12 by 12 rays hitting wood within a metre.
    const cam = new PerspectiveCamera(60, 402 / 874, 0.05, 500);
    cam.position.set(274.6, 21.3, 264);
    cam.lookAt(277.4, 18.6 + 1.4, 262.8);
    cam.updateMatrixWorld(true);
    const dirs = new Float32Array(144 * 3);
    const hit = new Float32Array(144);
    const ray = new Vector3();
    for (let i = 0; i < hit.length; i++) {
      ray.set(((i % 12) + 0.5) / 6 - 1, (Math.floor(i / 12) + 0.5) / 6 - 1, 0.5)
        .unproject(cam).sub(cam.position).normalize().toArray(dirs, i * 3);
    }
    drawn.cast(cam.position, dirs, hit.length, 1, hit);
    expect(hit.filter(t => t < 1).length / hit.length).toBeLessThanOrEqual(0.15);
  });

  it('leaves all twenty walking lines clear through the Bend gate', async () => {
    const ph = await Physics.create();
    try {
      const d = new Dresser(ph, { heightAt: () => 16.8 });
      registerCampKinds(d);
      tinCamps[1](d, []);
      ph.world.step();
      const u = Math.cos(-0.72),
        v = Math.sin(-0.72);
      const player = new RAPIER.Capsule(0.56, 0.3);
      const upright = { x: 0, y: 0, z: 0, w: 1 };
      // The leaves swing to different angles. The clear band runs
      // from 70 cm left to 120 cm right, starting 2.1 m outside.
      for (let i = -7; i <= 12; i++) {
        const side = i / 10;
        const start = { x: 264 + 14.7 * u + side * v, y: 17.71, z: 270 + 14.7 * v - side * u };
        const hit = ph.world.castShape(start, upright, { x: -u, y: 0, z: -v }, player, 0, 5, true, undefined, QUERY_WORLD_ONLY);
        expect(hit?.collider.translation(), 'blocked at ' + side + ' m').toBeUndefined();
      }
    } finally {
      ph.world.free();
    }
  });
  for (const [i, camp] of tinCamps.entries()) {
    const [name, solids, stakes, draws, signature] = survey[i];
    it(name + ' keeps its lines and fits the original cells', () => {
      const shapes: unknown[] = [],
        keep: KeepOut[] = [];
      // Dresser reuses the argument vectors. Copy them before they move.
      const record = (...args: unknown[]) => shapes.push(JSON.parse(JSON.stringify(args.slice(0, 4))));
      const d = new Dresser({ addBox: record, addCylinder: record, addTrimesh: record, addHull: record }, { heightAt: () => 18 });
      registerCampKinds(d);
      camp(d, keep);
      const points: (number | string)[][] = [];
      for (const [kind, k] of d['kinds']) {
        expect(k.geo.getAttribute('grain').getW(0)).toBeGreaterThan(0);
        for (const c of k.cells.values()) {
          for (let j = 0; j < c.m.length; j += 16) points.push([kind, ...c.m.slice(j, j + 16)]);
        }
      }
      expect(shapes).toHaveLength(solids);
      expect(points).toHaveLength(stakes);
      const data = JSON.stringify([shapes, keep, points], (_, v) => (typeof v === 'number' ? Math.round(v * 1e5) : v));
      expect(createHash('sha256').update(data).digest('hex').slice(0, 16)).toBe(signature);
      d['bakeStill']();
      expect(d['cells'].size).toBe(draws);
      let tris = 0;
      for (const m of d['cells'].values()) {
        expect(m.pos.every(Number.isFinite)).toBe(true);
        tris += m.idx.length / 3;
      }
      expect(tris).toBeLessThanOrEqual(40_000);
    });
  }
});
