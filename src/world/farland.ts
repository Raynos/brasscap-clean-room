// Draws the country beyond the zone, as the bake made it (tools/bake/far.ts
// from far.ts), in slices by bearing, so what the lens is turned from costs nothing.
import * as THREE from 'three';
import { MAP_N } from './far';
import { lidOf } from './far-lid';
import { farFile, farSizes } from './world-files';
import { cornersOf, standFor } from './unseen';
import { Bunch, type Bunched } from '../render/bunch';

export interface FarManifest {
  verts: number;
  indices: number;
  pieces: { name: string; v: number; i: number; vo: number; io: number }[];
  plain: { v: number; sectors: { io: number; i: number }[] };
}

/** Every slice, and points out at its edges. (A slice runs from the zone to the horizon: the ball round one holds the lens, so the renderer's own test never let one go.) */
const slices: { mesh: THREE.Mesh; pts: Float32Array }[] = [];

function slice(mesh: THREE.Mesh, cost: string): THREE.Mesh {
  const p = mesh.geometry.attributes.position!;
  const idx = mesh.geometry.index!;
  const at = (v: number, out: Float64Array) => {
    out[0] = p.getX(v);
    out[1] = p.getY(v);
    out[2] = p.getZ(v);
  };
  const spread = standFor(idx.count, (i, out) => at(idx.getX(i), out), 32);
  // (the plain's slices share one list of points, so there it is asked by the index)
  const corners = idx.count < p.count ? cornersOf(idx.count, (i, out) => at(idx.getX(i), out)) : cornersOf(p.count, at);
  const pts = new Float32Array([...corners, ...spread]);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.userData.cost = cost;
  slices.push({ mesh, pts });
  return mesh;
}

/** Draw the slices in this view (called with each frame's, base/gfx.ts). */
export function seeFarland(fr: THREE.Frustum): void {
  for (const { mesh, pts } of slices)
    mesh.visible = fr.planes.every((pl) => {
      // (the points are not quite the slice's corners: let a tenth more in)
      for (let i = 0; i < pts.length; i += 3) {
        const d = pl.normal.x * pts[i]! + pl.normal.y * pts[i + 1]! + pl.normal.z * pts[i + 2]! + pl.constant;
        if (d > -12 - 0.06 * Math.hypot(pts[i]! - 250, pts[i + 2]! - 250)) return true;
      }
      return false;
    });
}

/** Start behind the haze. Keep the skyline unchanged throughout the train sequence. */
export async function streamFarland(scene: THREE.Scene, far: FarManifest | undefined, opening: () => boolean): Promise<void> {
  let group = await createFarland(far);
  // (it did not come: the haze stands for it until it does)
  for (; far && !group.children.length; group = await createFarland(far)) await new Promise((r) => setTimeout(r, 30_000));
  if (!group.children.length) return;
  const { horizonFade } = await import('../base/farmat');
  horizonFade.value = 0;
  let start = 0;
  const arrive = (now: number) => {
    if (!start && !opening()) {
      scene.add(group);
      start = now;
    }
    if (start) horizonFade.value = THREE.MathUtils.smoothstep(now - start, 0, 3500);
    if (horizonFade.value < 1) requestAnimationFrame(arrive);
  };
  requestAnimationFrame(arrive);
}

export async function createFarland(far?: FarManifest): Promise<THREE.Group> {
  const group = new THREE.Group();
  group.name = 'farland';
  if (!far) return group;
  const start = slices.length;
  try {
    await fill(group, far);
  } catch (error) {
    slices.length = start;
    group.clear();
    console.warn('Distant scenery unavailable.', error);
  }
  return group;
}

/** Slices whose points and triangles lie in one geometry's: each from `from` in its triangles, `base` in its points. */
function together(meshes: THREE.Mesh[], whole: THREE.BufferGeometry, at: { from: number; base: number }[]): void {
  const bunch = Bunch.over(whole, meshes.map((m, i) => ({ index: m.geometry.index!, ...at[i]! })));
  for (const m of meshes) (m as unknown as Bunched).bunch = bunch;
}

async function fill(group: THREE.Group, far: FarManifest): Promise<void> {
  const sizes = farSizes(far);
  const bin = (name: keyof typeof sizes) => farFile(name, sizes[name]);
  const [posB, attB, idxB, mapB, mat] = await Promise.all([
    bin('far.pos.bin'),
    bin('far.att.bin'),
    bin('far.idx.bin'),
    bin('far.map.bin'),
    import('../base/farmat'),
  ]);

  const map = new THREE.DataTexture(new Uint8Array(mapB), MAP_N, MAP_N, THREE.RGBAFormat);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const rockMat = mat.farRockNode(map);
  const rock = (vo: number, v: number, io: number, i: number): THREE.BufferGeometry => {
    // x, y, z and the height in the rock, side by side
    const four = new THREE.InterleavedBuffer(new Float32Array(posB, vo * 16, v * 4), 4);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(four, 3, 0));
    geo.setAttribute('bed', new THREE.InterleavedBufferAttribute(four, 1, 3));
    geo.setAttribute('att', new THREE.BufferAttribute(new Uint8Array(attB, vo * 4, v * 4), 4, true));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idxB, io * 2, i), 1));
    return geo;
  };
  const rocks = far.pieces.map((p) => slice(new THREE.Mesh(rock(p.vo, p.v, p.io, p.i), rockMat), 'far mesas'));
  if (rocks.length) group.add(...rocks);
  // (the slices in view are drawn as one: render/bunch.ts)
  together(rocks, rock(0, far.verts, 0, far.indices), far.pieces.map((p) => ({ from: p.io, base: p.vo })));

  const plainMat = mat.farPlainNode(map);
  const pos = new THREE.BufferAttribute(new Float32Array(posB, far.verts * 16, far.plain.v * 3), 3);
  const idx = new Uint16Array(idxB, far.indices * 2);
  const plains: THREE.Mesh[] = [];
  for (const s of far.plain.sectors) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', pos);
    geo.setIndex(new THREE.BufferAttribute(idx.subarray(s.io, s.io + s.i), 1));
    const mesh = slice(new THREE.Mesh(geo, plainMat), 'far plain');
    mesh.renderOrder = -900;
    group.add(mesh);
    plains.push(mesh);
  }
  const plain = new THREE.BufferGeometry();
  plain.setAttribute('position', pos);
  plain.setIndex(new THREE.BufferAttribute(idx, 1));
  together(plains, plain, far.plain.sectors.map((s) => ({ from: s.io, base: 0 })));
  // (the plain has no depth, and beside the canyon it must hide what lies below it)
  const lidMat = mat.farLidNode();
  for (const side of [0, 1]) {
    await new Promise((r) => setTimeout(r)); // (15 to 25 ms each on a desktop: not both in one frame of the ride)
    const lid = lidOf(pos.array, idx, side);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(lid, 3));
    geo.setIndex(Array.from({ length: lid.length / 3 }, (_, i) => i));
    const mesh = slice(new THREE.Mesh(geo, lidMat), 'far plain');
    mesh.renderOrder = -800;
    group.add(mesh);
  }
}
