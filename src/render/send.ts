// Big lists to the card a piece at a time. Three sends a list whole, in the frame that first draws it: the built
// world's are tens of megabytes, and sent under a train that is already rolling they held a frame up. Here the
// card's buffer is made first and filled in stretches; three, when it comes to draw, finds it there and full.
//
// It reaches into three's inside (as bunch.ts), and wants WebGPU. Anywhere else it does nothing, and three sends
// everything itself as ever.
import type * as THREE from 'three';
import type { Slices } from '../world/slices';
import type { Bunched, Shared } from './bunch';

/** The most bytes in one stretch. */
const STRETCH = 1 << 18;
/** Lists smaller than this three may send itself. */
const SMALL = 1 << 14;

/* eslint-disable @typescript-eslint/no-explicit-any */

/** The lists everything under `root` is drawn from, and which of them are lists of triangles. */
function listsOf(root: THREE.Object3D): Map<THREE.BufferAttribute, boolean> {
  const out = new Map<THREE.BufferAttribute, boolean>();
  const of = (g: THREE.BufferGeometry) => {
    for (const k in g.attributes) out.set(((g.attributes[k] as Shared).shared ?? g.attributes[k]) as THREE.BufferAttribute, false);
    if (g.index) out.set(g.index, true);
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh & Bunched;
    if (!m.isMesh) return;
    const w = m.geometry.index && m.bunch?.windows.get(m.geometry.index);
    of(w ? w.geo : m.geometry);
  });
  return out;
}

/** Whether three sends a list as it stands (WebGPUAttributeUtils `createAttribute`): no numbers made wider, no padding. */
export const plain = (a: THREE.BufferAttribute, index: boolean): boolean => {
  const { BYTES_PER_ELEMENT: b } = a.array;
  if (index) return a.array instanceof Uint16Array || a.array instanceof Uint32Array;
  return (a.normalized || a.array instanceof Float32Array) && (a.itemSize * b) % 4 === 0;
};

export function* sending(root: THREE.Object3D, renderer: unknown): Slices<number> {
  const r = renderer as any;
  const device = r.backend?.isWebGPUBackend && r.backend.device;
  if (!device || !r._attributes) return 0;
  // (as three makes them: WebGPUBackend `createAttribute`, `createIndexAttribute`)
  const use = (globalThis as any).GPUBufferUsage;
  let sent = 0;
  for (const [a, index] of listsOf(root)) {
    const { array } = a;
    if ((a as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute || array.byteLength < SMALL || !plain(a, index)) continue;
    // (on the card already, or half way there)
    if (r._attributes.get(a).version !== undefined || r.backend.get(a).buffer) continue;
    const buffer: GPUBuffer = device.createBuffer({
      label: a.name, size: Math.ceil(array.byteLength / 4) * 4,
      usage: (index ? use.INDEX : use.VERTEX) | use.COPY_SRC | use.COPY_DST,
    });
    const { version } = a;
    const whole = array.byteLength & ~3;
    for (let at = 0; at < whole; at += STRETCH) {
      device.queue.writeBuffer(buffer, at, array.buffer, array.byteOffset + at, Math.min(STRETCH, whole - at));
      yield;
    }
    if (whole < array.byteLength) {
      const last = new Uint8Array(4);
      last.set(new Uint8Array(array.buffer, array.byteOffset + whole, array.byteLength - whole));
      device.queue.writeBuffer(buffer, whole, last);
    }
    // (drawn meanwhile, and so sent whole after all; or changed under our hands: three's own is the right one)
    if (r.backend.get(a).buffer || a.version !== version) buffer.destroy();
    else {
      r.backend.get(a).buffer = buffer;
      sent += array.byteLength;
    }
  }
  return sent;
}
