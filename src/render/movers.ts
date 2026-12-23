import * as THREE from 'three';
import { keyTo, type KeyHandles } from './key';

/**
 * Bounds for the skinned bodies (people, horses, creatures). They are made with frustum culling
 * off, since a body's bind-pose bound does not follow its bones, so every one in the world was
 * drawn in every pass, off screen or not, and cast into the near shadow map from hundreds of
 * metres away. Here each is given a sphere about its bones as they stand (one frame old, so it is
 * padded), and culled again: the view and the shadow maps leave out the bodies they cannot see.
 * What a body wears or holds (a hat, a gun on a bone), also made unculled, takes the body's
 * sphere, so long as it stays small (a tracer or a rope that reaches far keeps its own setting).
 * Anything taken out of the scene gets its old setting back.
 */
const bodies = new Map<THREE.SkinnedMesh, number>();
const worn = new Map<THREE.Mesh, THREE.SkinnedMesh>();
let lastScan = -1e9;
const _p = new THREE.Vector3();
const _box = new THREE.Box3();
const _inv = new THREE.Matrix4();
const _s = new THREE.Sphere();
/** The most a worn thing may reach from its own centre and still go with the body (m). */
const WORN_MAX = 1.5;

type Bounded = THREE.Mesh & { boundingSphere?: THREE.Sphere | null };

/**
 * Where each body in the scene stands, as it is this frame: x, lowest bone's y, z, and half its
 * breadth, and the body's own number: five to a body. The frame lays a soft shade on the ground under each
 * (base/gfx.ts), which is what seats a figure where only lamps light it and nothing casts.
 */
export const footprints: number[] = [];

function shown(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function inScene(o: THREE.Object3D, scene: THREE.Scene): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === scene) return true;
  return false;
}

function reach(m: THREE.Mesh): number {
  const g = m.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  return g.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis();
}

function release(m: Bounded): void {
  m.frustumCulled = false;
  // a plain mesh reads its geometry's bound again
  if (!(m as THREE.SkinnedMesh).isSkinnedMesh) delete m.boundingSphere;
}

/** Call once a frame before the scene is drawn. */
export function boundMovers(scene: THREE.Scene, frame: number, dt = 1 / 60): void {
  if (frame - lastScan >= 30) {
    lastScan = frame;
    scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || m.frustumCulled || bodies.has(m) || !m.skeleton) return;
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      // a limb's flesh about its bone: a share of the body's size, at least a metre
      bodies.set(m, Math.max(1, g.boundingSphere!.radius * 0.35));
      m.boundingSphere = new THREE.Sphere();
      m.frustumCulled = true;
    });
    // what each body wears or holds (things come and go: a drawn gun)
    for (const b of bodies.keys())
      b.parent?.traverse((o) => {
        const m = o as Bounded;
        if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || m.frustumCulled || worn.has(m) || reach(m) > WORN_MAX) return;
        worn.set(m, b);
        m.boundingSphere = new THREE.Sphere();
        m.frustumCulled = true;
      });
  }
  // (written over, not emptied and filled: an emptied list gives its room back)
  let at = 0;
  // (`forEach` and counted loops: this is every body, every bone, every frame)
  bodies.forEach((pad, m) => {
    if (!inScene(m, scene)) {
      release(m);
      bodies.delete(m);
      return;
    }
    _box.makeEmpty();
    const bones = m.skeleton.bones;
    for (let i = 0; i < bones.length; i++) _box.expandByPoint(_p.setFromMatrixPosition(bones[i]!.matrixWorld));
    if (shown(m)) {
      footprints[at++] = (_box.min.x + _box.max.x) / 2;
      footprints[at++] = _box.min.y;
      footprints[at++] = (_box.min.z + _box.max.z) / 2;
      footprints[at++] = Math.max(_box.max.x - _box.min.x, _box.max.z - _box.min.z) / 2;
      footprints[at++] = m.id;
      const h = (m.material as THREE.ShaderMaterial).uniforms as unknown as KeyHandles | undefined;
      if (h?.uKeyDir) keyTo(h, (_box.min.x + _box.max.x) / 2, (_box.min.y + _box.max.y) / 2, (_box.min.z + _box.max.z) / 2, frame, dt);
    }
    // into the mesh's own space (the sphere is read with its matrixWorld)
    const s = m.boundingSphere!;
    _box.getBoundingSphere(s);
    s.radius += pad + 0.5;
    s.applyMatrix4(_inv.copy(m.matrixWorld).invert());
  });
  footprints.length = at;
  worn.forEach((b, m) => {
    if (!bodies.has(b) || !inScene(m, scene) || reach(m) > WORN_MAX) {
      release(m);
      worn.delete(m);
      return;
    }
    // the body's sphere in the world, padded by what this thing reaches, in this thing's space
    _s.copy(b.boundingSphere!).applyMatrix4(b.matrixWorld);
    _s.radius += reach(m);
    (m as Bounded).boundingSphere!.copy(_s).applyMatrix4(_inv.copy(m.matrixWorld).invert());
  });
}
