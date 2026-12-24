// The country that comes while the train is already rolling: put together a little at a time, sent to the card a little at
// a time, and let in where nobody sees it come.
import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { LateWorld, readying } from './late-world';
import { plain, sending } from '../render/send';
import { Blocks, piece } from '../world/blocks';
import { atOnce, inSlices, type Slices } from '../world/slices';

afterEach(() => { vi.unstubAllGlobals(); });

const mat = new THREE.MeshBasicMaterial();
function box(x: number): THREE.Mesh {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(x, 0, 0);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return new THREE.Mesh(g, mat);
}

it('does the same work in slices as at once, and lets a frame through between them', async () => {
  function* work(out: number[]): Slices<string> {
    for (let i = 0; i < 20; i++) {
      out.push(i);
      const until = performance.now() + 2;
      while (performance.now() < until);
      yield;
    }
    return 'done';
  }
  const a: number[] = [], b: number[] = [];
  expect(atOnce(work(a))).toBe('done');
  let turns = 0, going = true;
  const others = (async () => { while (going) { await new Promise((r) => setTimeout(r)); turns++; } })();
  expect(await inSlices(work(b), () => 4, 'test')).toBe('done');
  going = false;
  await others;
  expect(b).toEqual(a);
  expect(turns).toBeGreaterThan(4);
});

it('says so when the work fails, and does not go on', async () => {
  function* work(): Slices<void> {
    yield;
    throw new Error('no such pack');
  }
  await expect(inSlices(work(), () => 4, 'test')).rejects.toThrow('no such pack');
});

it('shows nothing that is held until it is where nobody looks, and then for good', () => {
  const blocks = new Blocks();
  const near = piece(box(2), box(2).geometry.boundingBox!), far = piece(box(90), box(90).geometry.boundingBox!);
  blocks.add('a', near);
  blocks.add('a', far);
  blocks.build(() => ({ type: 'mesh' }));
  blocks.hold();
  expect([near.want, far.want]).toEqual([false, false]);
  const eye = new THREE.Vector3();
  const past = (m: number) => (b: THREE.Box3) => b.distanceToPoint(eye) > m;
  expect(blocks.admit(past(46))).toBe(1);
  expect([near.want, far.want]).toEqual([false, true]);
  // (come up to it: it is not taken back)
  eye.set(88, 0, 0);
  expect(blocks.admit(past(46))).toBe(0);
  expect([near.want, far.want, near.held, far.held]).toEqual([true, true, false, false]);
  blocks.leave();
});

it('fills the buffers of the card in stretches, byte for byte, and leaves alone what three has sent itself', () => {
  vi.stubGlobal('GPUBufferUsage', { INDEX: 1, VERTEX: 2, COPY_SRC: 4, COPY_DST: 8 });
  type Buf = { bytes: Uint8Array; gone: boolean; destroy(): void };
  const largest: number[] = [];
  const device = {
    createBuffer({ size }: { size: number }): Buf { return { bytes: new Uint8Array(size), gone: false, destroy() { this.gone = true; } }; },
    queue: { writeBuffer(b: Buf, at: number, from: ArrayBuffer | Uint8Array, o = 0, n?: number) {
      const src = from instanceof Uint8Array ? from : new Uint8Array(from, o, n);
      largest.push(src.length);
      b.bytes.set(src, at);
    } },
  };
  const kept = new Map<unknown, { buffer?: Buf }>(), known = new Map<unknown, { version?: number }>();
  const get = <T extends object>(m: Map<unknown, T>) => (k: unknown): T => { if (!m.has(k)) m.set(k, {} as T); return m.get(k)!; };
  const renderer = { backend: { isWebGPUBackend: true, device, get: get(kept) }, _attributes: { get: get(known) } };
  const g = new THREE.BufferGeometry();
  const n = 60000;
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => i * 0.5), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setIndex(new THREE.BufferAttribute(Uint16Array.from({ length: n + 1 }, (_, i) => i), 1));
  known.set(g.attributes.normal, { version: 0 });
  const root = new THREE.Group().add(new THREE.Mesh(g, mat));
  const work = sending(root, renderer);
  let steps = 0, r = work.next();
  for (; !r.done; r = work.next()) steps++;
  expect(steps).toBeGreaterThan(2);
  expect(Math.max(...largest)).toBeLessThanOrEqual(1 << 18);
  for (const a of [g.attributes.position as THREE.BufferAttribute, g.index!]) {
    const bytes = new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength);
    expect(Buffer.from(kept.get(a)!.buffer!.bytes.subarray(0, bytes.length)).equals(Buffer.from(bytes))).toBe(true);
  }
  expect(kept.get(g.attributes.normal)?.buffer).toBeUndefined();
});

it('knows which lists three would send otherwise than as they stand', () => {
  const at = (a: THREE.TypedArray, size: number, norm = false) => new THREE.BufferAttribute(a, size, norm);
  expect(plain(at(new Float32Array(6), 3), false)).toBe(true);
  expect(plain(at(new Uint8Array(8), 4, true), false)).toBe(true);
  expect(plain(at(new Int8Array(6), 3, true), false)).toBe(false); // (three bytes to a point: three pads them)
  expect(plain(at(new Uint8Array(8), 4), false)).toBe(false); // (whole numbers: three makes them wider)
  expect(plain(at(new Uint16Array(3), 1), true)).toBe(true);
});

it('is ready to be drawn before it is let in: what is seen from where the lens has got to by then, and the wait has an end', () => {
  const near = new THREE.Group().add(box(0)), far = new THREE.Group().add(box(90));
  const group = new THREE.Group().add(near, far);
  let at = 0, clock = 0;
  const board = box(3);
  const dresser = { packs: { prints: { mesh: board } }, hold: () => void (near.visible = far.visible = false), admit: () => 0, cull: () => void (at < 50 ? (near.visible = true) : (far.visible = true)) };
  const asked = new Set<THREE.Object3D>();
  // (slow at it: the train is somewhere else before the first are done)
  let turns = 0;
  const made = { prime: (some: readonly THREE.Object3D[]) => { for (const o of some) asked.add(o); return ++turns > 45; } };
  const work = readying({ group, dresser } as never, made, () => () => true, () => new THREE.Vector3(at), () => clock);
  let steps = 0;
  for (; !work.next().done; steps++) (clock += 60), (at += 3);
  expect([...asked]).toEqual([near.children[0], board, far.children[0]]);
  expect(steps).toBeLessThan(60);
  // (one that will not be ready keeps nobody waiting for the country)
  clock = 0;
  const never = readying({ group, dresser } as never, { prime: () => false }, () => () => true, () => new THREE.Vector3(), () => clock);
  while (!never.next().done) clock += 60;
  expect(clock).toBeLessThan(8500);
});

it('is marked as near by the time whoever waits for it goes on', async () => {
  const late = new LateWorld({ uiSystems: [], terrain: {}, physics: {} } as never, {} as never);
  let give!: (p: never) => void;
  void late.arrive(new Promise<never>((r) => (give = r)));
  let near: boolean | undefined;
  const waits = late.known.then(() => (near = late.near));
  await Promise.resolve();
  expect(near).toBeUndefined();
  give({} as never);
  await waits;
  expect(near).toBe(true);
});
