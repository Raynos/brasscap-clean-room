// @ts-nocheck
// The fine surface of skin and cloth, made here when the first person is: small tiling pictures in one stack, shared
// by everybody. red, green: slopes; blue: height (0.5 is level); alpha, in the plain one: painted scrollwork, in the linen one: printed sprigs.
import * as THREE from 'three/webgpu';
import { int, texture, vec2 } from 'three/tsl';

/** `braid` and `brocade` have no picture of their own: they are the plain one with its scrollwork, in gold and tone on tone (mats.ts);
 *  `calico` is the linen one with the sprigs printed on it */
export const WEAVE = { pores: 0, linen: 1, wool: 2, leather: 3, felt: 4, canvas: 5, strands: 6, plain: 7, braid: 8, brocade: 9, calico: 10 } as const;
import { surface } from '../../base/surfaces';
import { grainPixels, S } from './grain-pixels';

let stack: THREE.DataArrayTexture | null = null;
let pending: Promise<void> | undefined;

/** Start while the person is still on the wire. One stack for the whole cast. */
export function prepareGrain(): Promise<void> {
  if (stack || typeof Worker === 'undefined') return Promise.resolve();
  return pending ??= new Promise<void>((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./grain.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve();
      return;
    }
    const finish = () => {
      clearTimeout(timeout);
      worker.terminate();
      resolve(); // made() can always compute it here if the worker was unavailable.
    };
    const timeout = setTimeout(finish, 5000);
    worker.onerror = worker.onmessageerror = finish;
    worker.onmessage = ({ data }) => {
      if (data instanceof Uint8Array && data.length === S * S * 4 * 8) made(data);
      finish();
    };
  });
}

function made(pixels?: Uint8Array): THREE.DataArrayTexture {
  if (stack) return stack;
  const n = 8;
  const px = pixels ?? surface.grain ?? grainPixels();
  stack = new THREE.DataArrayTexture(px, S, S, n);
  stack.format = THREE.RGBAFormat;
  stack.wrapS = stack.wrapT = THREE.RepeatWrapping;
  stack.minFilter = THREE.LinearMipmapLinearFilter;
  stack.magFilter = THREE.LinearFilter;
  stack.generateMipmaps = true;
  stack.anisotropy = 4;
  stack.needsUpdate = true;
  return stack;
}

/** bytes of texture memory the stack takes, mipmaps and all */
export const GRAIN_BYTES = Math.round((S * S * 4 * 8 * 4) / 3);

export const fabric = (at: any, layer: any) => texture(made(), at).depth(typeof layer === 'number' ? int(layer) : int(layer.add(0.5)));
