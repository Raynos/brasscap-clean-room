// The built world without a browser, for tests and tools: the baked rock (every
// chunk, for streaming and for rock.ts) and every static collider buildWorld
// places. Needs `npm run bake` (public/world); see hasBake().
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { Physics } from '../physics/physics';
import { BAKE_DIR, hasBake, loadHeightField } from './heightfield.node.ts';
import type { Board } from './props/prints';
import type { TerrainChunk } from './terrain';
import type { World } from './world';

export { hasBake };

/** A canvas that draws nothing: buildWorld paints the road mask and signs on one. */
function stubDocument(): void {
  const g = globalThis as { document?: unknown };
  if (g.document) return;
  const ctx: unknown = new Proxy(
    {},
    {
      get: (t: Record<string | symbol, unknown>, k) => {
        if (k in t) return t[k];
        if (k === 'getImageData' || k === 'createImageData')
          return (w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h });
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
        return () => {};
      },
      set: (t: Record<string | symbol, unknown>, k, v) => ((t[k] = v), true),
    },
  );
  g.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, toDataURL: () => '' }) };
}

/** Every baked chunk, as the terrain hands them to the physics. */
export function loadChunks(dir = BAKE_DIR): TerrainChunk[] {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
    chunks: { g: number; v: number; i: number; vo: number; io: number; min: number[]; max: number[] }[];
  };
  const read = (n: string) => {
    const b = readFileSync(join(dir, n));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  };
  const pos = new Float32Array(read('terrain.pos.bin'));
  const idx = new Uint16Array(read('terrain.idx.bin'));
  return m.chunks.map((c) => {
    const min = new THREE.Vector3().fromArray(c.min);
    const max = new THREE.Vector3().fromArray(c.max);
    return {
      mesh: null as unknown as THREE.Mesh,
      interior: c.g === 1,
      center: min.clone().add(max).multiplyScalar(0.5),
      radius: min.distanceTo(max) / 2,
      positions: pos.subarray(c.vo * 3, (c.vo + c.v) * 3),
      indices: idx.subarray(c.io, c.io + c.i),
    };
  });
}

export interface HeadlessWorld {
  physics: Physics;
  heightAt(x: number, z: number): number;
  /** Every distinct painted board (dress.ts `boards`). */
  boards: readonly Board[];
  /** Everything it draws, to measure furniture by; and the loose things of the packs, which are drawn round the camera only. */
  group: THREE.Group;
  packs: World['dresser']['packs']['placed'];
  /** What the builders complained of while they built. */
  warnings: string[];
}

/** Build the world as Game.boot does, up to the point the stamp is taken. */
export async function headlessWorld(dir = BAKE_DIR): Promise<HeadlessWorld> {
  stubDocument();
  const hf = loadHeightField(dir);
  if (!hf) throw new Error(`no bake in ${dir}: npm run bake`);
  const heightAt = (x: number, z: number) => hf.heightAt(x, z);
  const physics = await Physics.create();
  physics.setTerrain(loadChunks(dir));
  // (the models too: the camera's tests look at what is drawn)
  (await import('./props/packs.node.ts')).loadPacksFromDisk();
  const { buildWorld } = await import('./world');
  const quiet = console.warn;
  const warnings: string[] = [];
  console.warn = (...a: unknown[]) => void warnings.push(a.join(' '));
  let world: World;
  try {
    world = buildWorld({ heightAt, setRoadMask() {}, skyAt: () => 1 } as never, physics, () => {});
  } finally {
    console.warn = quiet;
  }
  physics.step();
  return { physics, heightAt, boards: world.dresser.boards, group: world.group, packs: world.dresser.packs.placed, warnings };
}
