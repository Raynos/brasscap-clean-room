// The real camera behind the real drifter, run through crowded places while
// the thumb looks slowly about: how much of the picture stands within a metre
// of the lens? Measured by 144 rays at the triangles the world draws, not by
// colliders. For camera.world.test.ts and tools.
import * as THREE from 'three';
import { input } from '../input';
import type { Physics } from '../physics/physics';
import { QUERY_SOLID } from '../physics/physics';
import { atmo } from '../render/atmosphere';
import { CameraRig } from './camera';
import { clear, DrawnNear } from './drawn';
import type { Player } from './player';

const DT = 1 / 60;
const GRID = 12;
const NEAR = 1;
/** Places with canvas, posts and walls close together: name, x, z, half the length of a run. */
export const TIGHT: readonly (readonly [string, number, number, number])[] = [
  ['basin camp', 354, 276, 9],
  ["Rosa's camp", 330, 292, 9],
  ['the Halt camps', 262, 272, 14],
  ['the camp at 397, 190', 397, 193, 10],
  ['the camp at 126, 372', 126, 372, 10],
  ['Main Street', 228, 84, 14],
];
/** Where else the story's stages build: looked at with them only. */
export const STAGED: typeof TIGHT = [
  ['the Halt', 258, 212, 9],
  ['Boot Hill', 151, 230, 14],
];

export interface LensReport {
  frames: number;
  /** Frames with over 15% of the picture nearer than a metre: what is left after fading. */
  filled: number;
  /** Those where it is mostly rock, which cannot fade. */
  rock: number;
  worst: number;
  /** Frames (of all, ten times `frames`) where the drifter's chest and head are both hidden by something drawn, */
  hidden: number;
  /** the longest he is hidden at a stretch, seconds, */
  longest: number;
  /** The worst few, for a picture. */
  bad: string[];
  /** and where that was. */
  lost: string;
}

export interface LensWorld {
  physics: Physics;
  heightAt(x: number, z: number): number;
  group: THREE.Object3D;
  drawn: DrawnNear;
}

export function lensRuns(w: LensWorld, pl: Player, aspect: number, places = TIGHT): LensReport {
  const ph = w.physics;
  const cam3 = new THREE.PerspectiveCamera(60, aspect, 0.05, 500);
  const cam = new CameraRig(cam3, ph);
  const director = (cam as { director?: { drawn: DrawnNear } }).director;
  if (director) director.drawn = w.drawn;
  const out: LensReport = { frames: 0, filled: 0, rock: 0, worst: 0, hidden: 0, longest: 0, bad: [], lost: '' };
  const n = GRID * GRID;
  const dirs = new Float32Array(n * 3);
  const hits = new Float32Array(n);
  const v = new THREE.Vector3();
  const step = (yaw: number) => {
    input.beginFrame(DT);
    pl.update(DT, yaw);
    ph.step();
    cam.update(DT, pl);
    input.endFrame();
  };
  for (const [name, cx, cz, half] of places)
    for (let leg = 0; leg < 16; leg++) {
      const a = (leg * Math.PI) / 8 + 0.2;
      const off = (((leg * 7) % 5) - 2) * half * 0.22;
      const sx = cx - Math.sin(a) * half + Math.cos(a) * off;
      const sz = cz - Math.cos(a) * half - Math.sin(a) * off;
      const g = w.heightAt(sx, sz);
      ph.ensureTerrain({ x: sx, y: g, z: sz });
      ph.ensureTerrain({ x: sx, y: 20, z: sz });
      const top = ph.groundY(sx, 26, sz, 20);
      const y = name === 'Main Street' || top < -1e6 ? g : Math.min(top, 40);
      if (!(y > -1e6)) continue;
      pl.mode = 'move';
      pl.teleport(sx, y + 0.1, sz, a, false);
      cam.yaw = a;
      cam.pitch = -0.12;
      input.inject.move(0, 0);
      for (let i = 0; i < 30; i++) step(a);
      input.inject.move(0, 1);
      let lost = 0;
      for (let f = 0; f < Math.ceil(((2 * half) / 5.4) * 60); f++) {
        cam.yaw = a + Math.sin(f / 50) * 0.9;
        step(cam.yaw);
        cam3.updateMatrixWorld(true);
        const eye = cam3.position;
        const fade = (atmo as { uLensFade?: { value: THREE.Vector4 } }).uLensFade?.value;
        // every frame: is he hidden, and for how long at a stretch? (over half faded, he shows through)
        let seen = 0;
        for (const h of [1.1, 1.6]) {
          v.set(pl.pos.x, pl.pos.y + h, pl.pos.z).sub(eye);
          const far = v.length() - 0.35;
          v.normalize().toArray(dirs, 0);
          w.drawn.cast(eye, dirs, 1, far, hits);
          if (clear(hits[0]!, far) || (fade && fade.y > 0.5)) seen++;
        }
        lost = seen ? 0 : lost + DT;
        if (!seen) out.hidden++;
        if (lost > out.longest) {
          out.longest = lost;
          out.lost = `${name}, run ${leg}, frame ${f}: lens (${eye.x.toFixed(1)}, ${eye.y.toFixed(1)}, ${eye.z.toFixed(1)}), he at (${pl.pos.x.toFixed(1)}, ${pl.pos.y.toFixed(1)}, ${pl.pos.z.toFixed(1)}) yaw ${cam.yaw.toFixed(2)}`;
        }
        if (f % 10) continue;
        for (let i = 0; i < n; i++) {
          v.set((((i % GRID) + 0.5) / GRID) * 2 - 1, ((((i / GRID) | 0) + 0.5) / GRID) * 2 - 1, 0.5).unproject(cam3).sub(eye).normalize().toArray(dirs, i * 3);
        }
        w.drawn.cast(eye, dirs, n, NEAR, hits);
        let near = 0;
        let rocks = 0;
        for (let i = 0; i < n; i++) {
          const rock = ph.raycast(eye, v.fromArray(dirs, i * 3), NEAR, QUERY_SOLID);
          const isRock = rock && ph.terrainHandles.has(rock.collider.handle);
          // (what is built and faded is not in the picture)
          if (isRock) rocks++;
          if (isRock || (hits[i]! < NEAR && !(fade && fade.x > 0.9))) near++;
        }
        out.frames++;
        const share = near / n;
        out.worst = Math.max(out.worst, share);
        if (share > 0.15) {
          out.filled++;
          if (rocks > near / 2) out.rock++;
          if (out.bad.length < 40) out.bad.push(`${name}, run ${leg}, ${(share * 100).toFixed(0)}% (${((rocks / n) * 100).toFixed(0)}% rock, fade ${fade ? fade.x.toFixed(1) : '-'}) at lens (${eye.x.toFixed(1)}, ${eye.y.toFixed(1)}, ${eye.z.toFixed(1)}), he at (${pl.pos.x.toFixed(1)}, ${pl.pos.y.toFixed(1)}, ${pl.pos.z.toFixed(1)}) yaw ${cam.yaw.toFixed(2)}`);
        }
      }
      input.inject.move(0, 0);
    }
  return out;
}
