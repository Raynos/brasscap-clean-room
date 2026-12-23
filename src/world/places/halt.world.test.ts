// Brasscap Halt's platform as built: wherever boards are drawn there is a floor
// to stand on, what stands out along it has boards under it, and nothing has
// come up through it beside Sato. (There were wedges with no floor between the
// strip's boxes, two lamps and a name board's leg on air past its curve, and
// one of the line's poles a step from Sato.) Needs the bake; skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { TOWN_SPOTS } from '../../game/rpg/logic';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';
import { nearestTrackS, trackFrame } from '../rail';
import { PLATFORM } from './halt';

describe.skipIf(!hasBake())("the Halt's platform", () => {
  let w: HeadlessWorld;
  const f = trackFrame(nearestTrackS(264, 206));
  const Y = f.y + PLATFORM.floor;
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  const at = (x: number, z: number): [number, number] => [f.x + x * c + z * s, f.z - x * s + z * c];
  /** The boards' triangles, seen from above, by the metre of the ground they lie over. */
  const floor = new Map<string, number[][]>();
  /** What is drawn between the knee and the hat round Sato. */
  const beside: THREE.Triangle[] = [];
  const sato = TOWN_SPOTS.sato!;

  /** Are boards (or the dark a finger under the gap between two) drawn at a point of the platform's frame? */
  const boards = (x: number, z: number): boolean => {
    const [px, pz] = at(x, z);
    for (const [ax, az, bx, bz, cx, cz] of (floor.get(`${Math.floor(px)},${Math.floor(pz)}`) ?? []) as [number, number, number, number, number, number][]) {
      const u = (bx - ax) * (pz - az) - (bz - az) * (px - ax);
      const v = (cx - bx) * (pz - bz) - (cz - bz) * (px - bx);
      const t = (ax - cx) * (pz - cz) - (az - cz) * (px - cx);
      if ((u >= -1e-6 && v >= -1e-6 && t >= -1e-6) || (u <= 1e-6 && v <= 1e-6 && t <= 1e-6)) return true;
    }
    return false;
  };

  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const reach = new THREE.Box3(new THREE.Vector3(f.x - 24, Y - 0.1, f.z - 24), new THREE.Vector3(f.x + 24, Y + 2, f.z + 24));
    for (const m of w.meshes) {
      if (!new THREE.Box3().setFromObject(m).intersectsBox(reach)) continue;
      const p = m.geometry.getAttribute('position');
      const idx = m.geometry.index!;
      const { start, count } = m.geometry.drawRange;
      const end = Math.min(idx.count, start + count);
      for (let i = start; i < end; i += 3) {
        for (let k = 0; k < 3; k++) v[k]!.fromBufferAttribute(p, idx.getX(i + k)).applyMatrix4(m.matrixWorld);
        const [a, b, e] = v;
        const lo = Math.min(a.y, b.y, e.y);
        const hi = Math.max(a.y, b.y, e.y);
        if (lo > Y - 0.03 && hi < Y + 0.006) {
          const t = [a.x, a.z, b.x, b.z, e.x, e.z];
          for (let x = Math.floor(Math.min(a.x, b.x, e.x)); x <= Math.floor(Math.max(a.x, b.x, e.x)); x++)
            for (let z = Math.floor(Math.min(a.z, b.z, e.z)); z <= Math.floor(Math.max(a.z, b.z, e.z)); z++) {
              const key = `${x},${z}`;
              const list = floor.get(key);
              if (list) list.push(t);
              else floor.set(key, [t]);
            }
        }
        if (hi > Y + 0.3 && lo < Y + 2 && Math.min(a.x, b.x, e.x) < sato.x + 1 && Math.max(a.x, b.x, e.x) > sato.x - 1 && Math.min(a.z, b.z, e.z) < sato.z + 1 && Math.max(a.z, b.z, e.z) > sato.z - 1)
          beside.push(new THREE.Triangle(a.clone(), b.clone(), e.clone()));
      }
    }
  }, 900_000);

  it('has a floor under every board, from the edge back over the seam with the yard', () => {
    const holes: string[] = [];
    let seen = 0;
    for (let x = -6.7; x < 0.7; x += 0.1)
      for (let z = -15.9; z < 15.9; z += 0.1) {
        if (!boards(x, z)) continue;
        seen++;
        const [wx, wz] = at(x, z);
        const y = w.physics.groundY(wx, Y + 0.5, wz, 1);
        if (y >= Y - 0.02) continue;
        // (the trim along the edge is a few centimetres nobody stands on)
        const q = trackFrame(nearestTrackS(wx, wz));
        if ((wx - q.x) * Math.cos(q.yaw) - (wz - q.z) * Math.sin(q.yaw) > PLATFORM.edge - 0.08) continue;
        holes.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    expect(seen).toBeGreaterThan(13000);
    expect(holes, `${holes.length} of ${seen}`).toEqual([]);
  }, 300_000);

  it('has boards with no gap where the strip meets the yard', () => {
    const gaps: string[] = [];
    for (let z = -10.3; z <= 10.3; z += 0.1) for (let x = -6.6; x <= -5.2; x += 0.1) if (!boards(x, z)) gaps.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
    expect(gaps).toEqual([]);
  });

  it('carries its lamps and its name boards', () => {
    const air: string[] = [];
    for (const z of [-13, -4.2, 6.6, 14.5]) for (const dx of [-0.25, 0.25]) if (!boards(-6.1 + dx, z + 0.25)) air.push(`lamp ${z}`);
    for (const z of [-15.2, 15.2]) for (const x of [-5.7, -2.7]) if (!boards(x + 0.15, z + 0.15)) air.push(`name board ${x}, ${z}`);
    expect(air).toEqual([]);
  });

  it('has nothing standing within a metre of Sato', () => {
    const o = new THREE.Vector3();
    const n = new THREE.Vector3();
    let least = Infinity;
    for (let h = 0.35; h < 2; h += 0.15) {
      o.set(sato.x, Y + h, sato.z);
      for (const t of beside) least = Math.min(least, t.closestPointToPoint(o, n).distanceTo(o));
    }
    expect(least).toBeGreaterThan(1);
  });
});
