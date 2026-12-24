// On a slow line the page waits for whoever rides, with nothing to do, and the ground, the sky and the line they will ride
// on are there already. Their programs are made in that wait instead of after it.
//
// What must be so for the first picture (`firstRender`, base/gfx.ts) to find these programs and not make its own: every light
// it has is in the scene, and it is drawn to the same target at the same size. `made` says how many there were, and the
// check compares: docs/v3/build/opening-load.md.
import * as THREE from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { BaseGfx } from '../base/gfx';

/** What of the renderer is used here. */
interface Inside {
  prepare(dt: number, time: number): number;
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
