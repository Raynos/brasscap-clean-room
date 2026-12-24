// Every fence and railing in the zone as built, against what is drawn of it: a
// shot goes over its top rail and between its rails, and is stopped by the wood;
// a body is stopped by all of it. (At the Pruitt place a gunman in plain view
// over a 1.07 m rail took none of seven shots: the box was solid to 1.4 m.)
// Needs the bake; skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { fence, fenceBays } from '../props/town';
import type { Fence } from '../../physics/fence';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';

/** One bay of each kind of fence, by where it stands. */
const KINDS: [name: string, x: number, z: number][] = [
  ['the Pruitt line, two poles', 139, 89.8],
  ["the Pruitt line, the bottles' rail", 151, 90],
  ['the Lazy K, the round corral', 468, 243],
  ["the Reed livery's corral", 195, 132],
  ['Boot Hill, pickets', 128.5, 198.45],
  ['the Halt, the rail of the platform', 256, 212],
];

describe.skipIf(!hasBake())('fences and railings', () => {
  let w: HeadlessWorld;
  let fences: { handle: number; f: Fence; box: RAPIER.Collider }[] = [];
  /** Drawn triangles near any fence, by the metre of the ground they stand over. */
  const wood = new Map<string, Float32Array[]>();
  const ray = new THREE.Ray();
  const [A, B, C, at] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    fences = [...w.physics.fences].map(([handle, f]) => ({ handle, f, box: w.physics.world.getCollider(handle)! }));
    const near = new Set<string>();
    for (const { f } of fences) {
      const len = Math.hypot(f.b[0] - f.a[0], f.b[2] - f.a[2]);
      for (let s = 0; s <= len + 0.5; s += 0.5) {
        const u = Math.min(1, s / len);
        const [x, z] = [f.a[0] + (f.b[0] - f.a[0]) * u, f.a[2] + (f.b[2] - f.a[2]) * u];
        for (const dx of [-0.5, 0, 0.5]) for (const dz of [-0.5, 0, 0.5]) near.add(`${Math.floor(x + dx)},${Math.floor(z + dz)}`);
      }
    }
    // (the bottles' stretch is drawn by the game with the bottles on it, extras/activities.ts: the same boards)
    const bottles = new MeshBuilder();
    fence(bottles, 146.3, 90, 156.2, 90, w.heightAt, 0);
    for (const m of [...w.meshes, new THREE.Mesh(bottles.geometry())]) {
      const p = m.geometry.getAttribute('position');
      const idx = m.geometry.index;
      if (!idx) continue;
      const { start, count } = m.geometry.drawRange;
      const end = Math.min(idx.count, start + count);
      for (let i = start; i < end; i += 3) {
        A.fromBufferAttribute(p, idx.getX(i)).applyMatrix4(m.matrixWorld);
        B.fromBufferAttribute(p, idx.getX(i + 1)).applyMatrix4(m.matrixWorld);
        C.fromBufferAttribute(p, idx.getX(i + 2)).applyMatrix4(m.matrixWorld);
        const [x0, x1, z0, z1] = [Math.min(A.x, B.x, C.x), Math.max(A.x, B.x, C.x), Math.min(A.z, B.z, C.z), Math.max(A.z, B.z, C.z)];
        if (x1 - x0 > 40 || z1 - z0 > 40) continue;
        for (let x = Math.floor(x0); x <= Math.floor(x1); x++)
          for (let z = Math.floor(z0); z <= Math.floor(z1); z++) {
            const key = `${x},${z}`;
            if (!near.has(key)) continue;
            const list = wood.get(key) ?? [];
            list.push(new Float32Array([A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z]));
            wood.set(key, list);
          }
      }
    }
  }, 900_000);

  /** Is anything drawn within `by` of a point, looked at along (dx, dz)? */
  const drawn = (x: number, y: number, z: number, dx: number, dz: number, by = 0.3): boolean => {
    ray.origin.set(x - dx * by, y, z - dz * by);
    ray.direction.set(dx, 0, dz);
    for (const key of new Set([-by, 0, by].map((k) => `${Math.floor(x + dx * k)},${Math.floor(z + dz * k)}`)))
      for (const t of wood.get(key) ?? []) {
        if (Math.min(t[1]!, t[4]!, t[7]!) > y || Math.max(t[1]!, t[4]!, t[7]!) < y) continue;
        if (ray.intersectTriangle(A.fromArray(t, 0), B.fromArray(t, 3), C.fromArray(t, 6), false, at) && at.distanceTo(ray.origin) < by * 2) return true;
      }
    return false;
  };

  /** What is wrong with a bay: shots stopped by nothing drawn, or let through the middle of a rail. */
  const wrong = ({ handle, f, box }: (typeof fences)[number]): { bad: string[]; shots: number } => {
    const [ex, ez] = [f.b[0] - f.a[0], f.b[2] - f.a[2]];
    const len = Math.hypot(ex, ez);
    const [nx, nz] = [-ez / len, ex / len];
    const top = box.translation().y + box.halfExtents()!.y;
    const bad: string[] = [];
    let shots = 0;
    const from = new THREE.Vector3();
    const dir = new THREE.Vector3(nx, 0, nz);
    for (const u of [0.21, 0.52, 0.83]) {
      const [x, z] = [f.a[0] + ex * u, f.a[2] + ez * u];
      const foot = f.a[1] + (f.b[1] - f.a[1]) * u;
      for (let y = foot + 0.08; y < top + 0.1; y += 0.02) {
        const hit = w.physics.shot(from.set(x - nx * 0.4, y, z - nz * 0.4), dir, 0.8);
        // (another thing standing against the fence is not the fence, nor is the rail of the next stair a foot away)
        if (hit && hit.collider.handle !== handle && (!w.physics.fences.has(hit.collider.handle) || Math.abs(hit.dist - 0.4) > 0.15)) continue;
        shots++;
        const stopped = !!hit;
        const near = [-0.05, -0.025, 0, 0.025, 0.05].some((k) => drawn(x, y + k, z, nx, nz));
        if (stopped && !near && !close(f)) bad.push(`stopped ${(y - foot).toFixed(2)} m up by nothing, ${(u * len).toFixed(1)} m along`);
      }
      for (const [ya, yb] of f.rails) {
        const y = foot + ya + (yb - ya) * u;
        if (y < top - 0.01 && !w.physics.shot(from.set(x - nx * 0.4, y, z - nz * 0.4), dir, 0.8)) bad.push(`through the rail at ${(y - foot).toFixed(2)} m`);
        if (![-0.05, -0.025, 0, 0.025, 0.05].some((k) => drawn(x, y + k, z, nx, nz))) bad.push(`no rail drawn at ${(y - foot).toFixed(2)} m, ${(u * len).toFixed(1)} m along`);
      }
    }
    return { bad, shots };
  };
  /** A wall of stakes set close (there are gaps of a hand between them, and no shot goes through). */
  const close = (f: Fence): boolean => !f.rails.length && f.stakes.reduce((n, [, half]) => n + 2 * half, 0) > Math.hypot(f.b[0] - f.a[0], f.b[2] - f.a[2]) * 0.4;
  const name = (f: Fence): string => `(${f.a[0].toFixed(1)}, ${f.a[1].toFixed(1)}, ${f.a[2].toFixed(1)}) to (${f.b[0].toFixed(1)}, ${f.b[2].toFixed(1)})`;

  it('one of each kind is there', () => {
    const seen = KINDS.map(([kind, x, z]) => {
      const d = Math.min(...fences.map(({ f }) => {
        const [ex, ez] = [f.b[0] - f.a[0], f.b[2] - f.a[2]];
        const u = Math.max(0, Math.min(1, ((x - f.a[0]) * ex + (z - f.a[2]) * ez) / (ex * ex + ez * ez)));
        return Math.hypot(f.a[0] + ex * u - x, f.a[2] + ez * u - z);
      }));
      return d < 2 ? '' : `${kind}: none within ${d.toFixed(1)} m`;
    });
    expect(seen.filter(Boolean)).toEqual([]);
    expect(fences.length).toBeGreaterThan(200);
  });

  it('stop a shot where wood is drawn, and only there', () => {
    const bad: string[] = [];
    let shots = 0;
    for (const e of fences) {
      const r = wrong(e);
      shots += r.shots;
      if (r.bad.length) bad.push(`${name(e.f)}: ${r.bad.slice(0, 3).join('; ')}`);
    }
    expect(shots).toBeGreaterThan(20_000);
    expect(bad.slice(0, 40)).toEqual([]);
  });

  it('let a man over the top rail be shot, and no higher than what is drawn', () => {
    // from the eye of someone 3 m off to a chest 3 m behind: 1.6 m to 1.2 m
    const [eye, chest] = [new THREE.Vector3(), new THREE.Vector3()];
    const pruitt = fences.filter(({ f }) => f.a[0] > 127 && f.a[0] < 157 && Math.abs(f.a[2] - 89.6) < 0.8);
    expect(pruitt.length).toBeGreaterThan(9);
    for (const { f } of pruitt) {
      const [x, y, z] = [0, 1, 2].map((k) => (f.a[k]! + f.b[k]!) / 2) as [number, number, number];
      expect(w.physics.clearShot(eye.set(x, y + 1.6, z + 3), chest.set(x, y + 1.2, z - 3)), name(f)).toBe(true);
    }
  });

  it('stop a body from the shin to the top rail', () => {
    const from = new THREE.Vector3();
    const dir = new THREE.Vector3();
    for (const { f, box } of fences) {
      const [ex, ez] = [f.b[0] - f.a[0], f.b[2] - f.a[2]];
      const len = Math.hypot(ex, ez);
      const c = box.translation();
      for (const y of [c.y - box.halfExtents()!.y + 0.25, c.y]) {
        const h = w.physics.raycast(from.set(c.x + (ez / len) * 0.6, y, c.z - (ex / len) * 0.6), dir.set(-ez / len, 0, ex / len), 1.2);
        expect(h, name(f)).not.toBeNull();
      }
    }
  });

  it("the boards' bays are the bays the wood is drawn in", () => {
    const bays = fenceBays(0, 0, 10, 0, () => 0);
    expect(bays.map((b) => [b.a[0], b.b[0]])).toEqual([[0, 2.5], [2.5, 5], [5, 7.5], [7.5, 10]]);
  });
});
