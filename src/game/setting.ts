// On a slow line the page waits for whoever rides, with nothing to do, and the ground, the sky and the line they will ride
// on are there already. Their programs are made in that wait instead of after it.
//
// What must be so for the first picture (`firstRender`, base/gfx.ts) to find these programs and not make its own: every light
// it has is in the scene, and it is drawn to the same target at the same size. `made` says how many there were, and the
// check compares: docs/v3/build/opening-load.md.
import * as THREE from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { BaseGfx } from '../base/gfx';
import type { Game } from './game';
import { buildCars } from './train';

/** What of the renderer is used here. */
interface Inside {
  prepare(dt: number, time: number): number;
  draw(t0: number): void;
  scenePass: { compileAsync?: (r: WebGPURenderer) => Promise<void> };
}

/** How many programs there are, for the checks. */
export const programs = (gfx: BaseGfx): number => (gfx.renderer as unknown as { _pipelines?: { caches?: Map<unknown, unknown> } })._pipelines?.caches?.size ?? 0;

/** Make ready what is seen from `eye` towards `to`. Nothing is drawn, and nothing is lost if it fails: the first picture makes what it lacks. */
export async function readySetting(gfx: BaseGfx, eye: THREE.Vector3, to: THREE.Vector3, what: string): Promise<void> {
  const r = gfx.renderer;
  const inside = gfx as unknown as Inside;
  if (!(r.backend as { device?: unknown }).device || !inside.scenePass.compileAsync) return;
  const start = performance.now();
  const { camera } = gfx;
  camera.position.copy(eye);
  camera.lookAt(to);
  camera.updateMatrixWorld();
  inside.prepare(1 / 60, 0);
  const output = r.outputColorSpace;
  try {
    r.outputColorSpace = THREE.ColorManagement.workingColorSpace;
    await inside.scenePass.compileAsync(r);
  } catch (error) {
    console.warn('The setting is compiled with the first picture instead', error);
  } finally {
    r.outputColorSpace = output;
    gfx.shadows.farDirty = true;
  }
  performance.measure('startup:setting ' + what, { start, detail: programs(gfx) });
}

/**
 * The train by itself under an empty sky, before there is any ground: its programs, the sky's, and by drawing it once those of
 * the shadows and of everything that is done to a picture after. (The title's picture lies over the canvas.)
 */
export async function readyTrain(g: Game): Promise<void> {
  g.cars = buildCars();
  if (!(g.gfx.renderer.backend as { device?: unknown }).device) return;
  const cars = new THREE.Group();
  g.cars.forEach(({ m }, i) => {
    // (one behind another ahead of the lens; the train puts them where they belong)
    const at = new THREE.Group().add(m.mesh);
    at.position.set(0, 0, -12 - i * 14);
    cars.add(at);
  });
  g.gfx.scene.add(cars);
  try {
    g.gfx.resize();
    await readySetting(g.gfx, new THREE.Vector3(0, 7, 0), new THREE.Vector3(0, 3, -40), 'train');
    const start = performance.now();
    (g.gfx as unknown as Inside).draw(start);
    // (this was no frame of the game's: what is done on its very first is still to do)
    g.gfx.stat.frames = 0;
    performance.measure('startup:setting picture', { start, detail: programs(g.gfx) });
  } finally {
    g.gfx.scene.remove(cars);
    for (const { m } of g.cars) m.mesh.removeFromParent();
  }
}
