// Every place to work in the town as built (spots.ts): there is a floor under
// the boots, the clearance it claims is free, and what is worked at is really
// there, at that height, under the hand. Needs the bake (npm run bake); skipped
// without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { QUERY_WORLD_ONLY, RAPIER, type Physics } from '../../physics/physics';
import { hasBake, headlessWorld } from '../headless.node';
import { levelOf } from '../props/packs';
import { WORK_SPOTS, type JobName, type WorkSpot } from './spots';

/** Where each job's hand (or seat) meets its surface, from the boots: aside (left is plus) and ahead, as chars/townWork.ts poses it. */
const TOUCH: Partial<Record<JobName, [aside: number, ahead: number]>> = {
  wipe: [-0.13, 0.46], smoke: [0.27, 0.416], hammer: [-0.18, 0.56], saw: [0.21, 0.49], pump: [0, 0.67], cards: [-0.25, 0.57], paper: [0, -0.56],
};
const WANT: Record<keyof typeof WORK_SPOTS, JobName[]> = {
  saloon: ['wipe', 'cards', 'crate', 'sweep'],
  sheriff: ['paper', 'sweep'],
  guns: ['wipe', 'sweep', 'hammer'],
  store: ['wipe', 'sweep', 'crate'],
  telegraph: ['paper', 'sweep'],
  street: ['smoke', 'smoke', 'smoke', 'sweep', 'sweep', 'pump', 'hammer', 'saw', 'crate', 'crate', 'horse', 'paper'],
};

describe.skipIf(!hasBake())('places to work', () => {
  let ph: Physics;
  const meshes: THREE.Mesh[] = [];
  beforeAll(async () => {
    const w = await headlessWorld();
    ph = w.physics;
    // (the dirt's own colliders, which the game brings in round the player)
    ph.streamTerrain(new THREE.Vector3(222, w.heightAt(222, 88), 88), true, 90);
    ph.step();
    w.group.updateMatrixWorld(true);
    w.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) meshes.push(o as THREE.Mesh);
    });
    // (and the loose things of the packs near a spot, which are drawn round the camera only)
    for (const p of w.packs) {
      const l = all().some(([, s]) => Math.hypot(p.c.x - s.position.x, p.c.z - s.position.z) < 3) ? levelOf(p.name, 0) : null;
      if (!l) continue;
      const { lo, hi } = p.def;
      const pos = new Float32Array(l.n * 3);
      for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = lo[k]! + ((hi[k]! - lo[k]!) * l.u16[i * 8 + k]!) / 65535;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(new THREE.BufferAttribute(l.idx, 1));
      const mesh = new THREE.Mesh(g);
      mesh.matrixWorld.copy(p.m);
      meshes.push(mesh);
    }
  }, 300_000);

  const all = (): [string, WorkSpot][] => Object.entries(WORK_SPOTS).flatMap(([place, list]) => list.map((s): [string, WorkSpot] => [place, s]));
  /** Every spot that is wrong, and how: one line each. */
  const wrong = (check: (s: WorkSpot) => string | null): string[] => all().flatMap(([place, s]) => {
    const why = check(s);
    return why ? [`${place} ${s.id}: ${why}`] : [];
  });
  /** A point beside the boots: `aside` to the left, `ahead` in front, `up` over the floor. */
  const by = (s: WorkSpot, aside: number, ahead: number, up: number) => ({
    x: s.position.x + Math.sin(s.facing) * ahead + Math.cos(s.facing) * aside,
    y: s.position.y + up,
    z: s.position.z + Math.cos(s.facing) * ahead - Math.sin(s.facing) * aside,
  });

  it('every room has its jobs, and the street the rest, each under its own name', () => {
    for (const [place, jobs] of Object.entries(WANT)) expect(WORK_SPOTS[place as keyof typeof WORK_SPOTS].map((s) => s.job).sort(), place).toEqual([...jobs].sort());
    const ids = all().map(([, s]) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('there is a floor under the boots, at their height', () => {
    expect(wrong((s) => {
      // (from the knee: a chair one sits on is not the floor)
      const at = by(s, s.job === 'cards' ? 0.42 : 0, 0, 0.5);
      const hit = ph.world.castRay(new RAPIER.Ray(at, { x: 0, y: -1, z: 0 }), 3, true, undefined, QUERY_WORLD_ONLY);
      if (!hit) return 'no floor';
      const off = at.y - hit.timeOfImpact - s.position.y;
      return Math.abs(off) > 0.05 ? `the floor is ${off.toFixed(3)} from the boots` : null;
    })).toEqual([]);
  });

  it('the clearance it claims is free, and enough for a body', () => {
    expect(wrong((s) => {
      if (s.clearance < 0.3) return `only ${s.clearance} m`;
      const seat = by(s, 0, 0, 0.6);
      let met: string | null = null;
      ph.world.intersectionsWithShape(
        by(s, 0, 0, 1.12), { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Cylinder(0.65, s.clearance - 0.005),
        (c) => {
          const t = c.translation();
          met = `something stands at ${t.x.toFixed(2)}, ${t.y.toFixed(2)}, ${t.z.toFixed(2)}`;
          return false;
        },
        undefined, QUERY_WORLD_ONLY, undefined, undefined,
        (c) => !(s.job === 'cards' && c.containsPoint(seat)),
      );
      return met;
    })).toEqual([]);
  });

  it('what is worked at is there, at its height, under the hand', () => {
    const ray = new THREE.Raycaster();
    ray.far = 1.2;
    expect(wrong((s) => {
      const touch = TOUCH[s.job];
      if (!s.surfaceHeight) return touch && s.job !== 'paper' ? 'no height given' : null;
      const from = by(s, touch![0], touch![1], s.surfaceHeight + 0.16);
      ray.set(new THREE.Vector3(from.x, from.y, from.z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) return 'nothing under the hand';
      const off = 0.16 - hit.distance;
      return Math.abs(off) > 0.035 ? `the surface is ${off.toFixed(3)} from the height given` : null;
    })).toEqual([]);
  });

  it('the horse has room to stand', () => {
    expect(wrong((s) => {
      if (s.job !== 'horse') return null;
      const half = s.facing / 2;
      const box = new RAPIER.Cuboid(1.25, 0.6, 0.32);
      const c = ph.world.intersectionWithShape(by(s, 0, 0.805, 1.0), { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }, box, undefined, QUERY_WORLD_ONLY);
      if (!c) return null;
      const t = c.translation();
      return `something stands in its place, at ${t.x.toFixed(2)}, ${t.y.toFixed(2)}, ${t.z.toFixed(2)}`;
    })).toEqual([]);
  });
});
