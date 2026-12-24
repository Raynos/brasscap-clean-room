// Coarser bodies for the far blocks of the rock, worked out beside the game (coarse.worker.ts): half a second of work on
// a desktop and well over two on a phone, in the middle of the ride. Until a block's is here it is drawn as it was baked.
import * as THREE from 'three';

/** The blocks that lie in one list of corners: for each its triangles, and how far off (in metres) they may come to lie. */
export interface Lot {
  pos: Float32Array;
  blocks: { idx: Uint32Array; err: number }[];
}

interface Simplifier {
  ready: Promise<void>;
  simplify(idx: Uint32Array, pos: Float32Array, stride: number, target: number, err: number, flags: string[]): [Uint32Array, number];
}

/**
 * Each block's triangles simplified (meshoptimizer) to within `err` metres of the full ones, with the block's edge held
 * where it is, so it meets its neighbours, whole or in pieces, without a crack. The baked chunks repeat a vertex where two
 * meet; welded first, so a seam inside a block is free to go.
 */
export async function coarser({ pos, blocks }: Lot): Promise<Uint32Array[]> {
  // @ts-expect-error three ships the simplifier without types
  const { MeshoptSimplifier: S } = (await import('three/addons/libs/meshopt_simplifier.module.js')) as { MeshoptSimplifier: Simplifier };
  await S.ready;
  const weld = new Uint32Array(pos.length / 3);
  const seen = new Map<string, number>();
  for (let i = 0; i < weld.length; i++) {
    const k = `${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}`;
    const j = seen.get(k);
    if (j === undefined) seen.set(k, (weld[i] = i));
    else weld[i] = j;
  }
  return blocks.map(({ idx, err }) => S.simplify(idx.map((i) => weld[i]!), pos, 3, 0, err, ['LockBorder', 'ErrorAbsolute'])[0]);
}

/** In a worker, one lot at a time; here, if there is none to be had. */
async function beside(lots: (() => Lot)[], each: (n: number, out: Uint32Array[]) => void): Promise<void> {
  let done = 0;
  try {
    const worker = new Worker(new URL('./coarse.worker.ts', import.meta.url), { type: 'module' });
    try {
      await new Promise<void>((resolve, reject) => {
        const next = () => {
          if (done === lots.length) return resolve();
          const lot = lots[done]!();
          worker.postMessage(lot, [lot.pos.buffer, ...lot.blocks.map((b) => b.idx.buffer)]);
        };
        worker.onerror = worker.onmessageerror = reject;
        worker.onmessage = ({ data }: MessageEvent<Uint32Array[] | null>) => {
          if (!data) return reject(new Error('the worker could not'));
          each(done++, data);
          next();
        };
        next();
      });
    } finally {
      worker.terminate();
    }
  } catch {
    while (done < lots.length) {
      const out = await coarser(lots[done]!());
      each(done++, out);
      await new Promise((r) => setTimeout(r));
    }
  }
}

/** `far`: the metres allowed, by how near a block may be drawn whole. Gives the triangles saved. */
export async function coarsen(wholes: THREE.Object3D[], far: Record<number, number>): Promise<number> {
  const byPos = new Map<ArrayLike<number>, { geo: THREE.BufferGeometry; err: number }[]>();
  for (const o of wholes) {
    const err = far[o.userData.block as number];
    if (!err) continue;
    const geo = (o as THREE.Mesh).geometry;
    const pos = geo.attributes.position!.array;
    byPos.set(pos, [...(byPos.get(pos) ?? []), { geo, err }]);
  }
  const all = [...byPos.values()];
  let saved = 0;
  if (all.length) await beside(all.map((blocks) => () => ({
    // (copies: these are windows on lists that all the blocks share, and a window is sent with the whole of its list)
    pos: (blocks[0]!.geo.attributes.position!.array as Float32Array).slice(),
    blocks: blocks.map(({ geo, err }) => {
      const { start, count } = geo.drawRange;
      return { idx: Uint32Array.from(geo.index!.array.subarray(start, start + count)), err };
    }),
  })), (n, out) => out.forEach((idx, i) => {
    const { geo } = all[n]![i]!;
    saved += (geo.drawRange.count - idx.length) / 3;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, Infinity);
  }));
  return saved;
}
