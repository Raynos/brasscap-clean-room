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

/** 0 out of the scene, 1 in it and hidden, 2 in it and to be seen, 3 the same but asleep: as it was last time (chars/pace.ts). */
function standing(o: THREE.Object3D, scene: THREE.Scene): 0 | 1 | 2 | 3 {
  let on: 1 | 2 | 3 = 2;
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (p === scene) return on;
    if (!p.visible) on = 1;
    else if (on === 2 && (p as { asleep?: number }).asleep === 1) on = 3;
  }
  return 0;
}

/** The box about each set of bones, this frame: a body is several meshes on one set. */
const boxes = new WeakMap<THREE.Skeleton, { at: number; box: THREE.Box3; slept?: boolean }>();
function boneBox(s: THREE.Skeleton, frame: number, asleep: boolean): THREE.Box3 {
  let b = boxes.get(s);
  if (!b) boxes.set(s, (b = { at: -1, box: new THREE.Box3() }));
  if (b.at === frame) return b.box;
  // (once more after it lies down: the bones read here are the last frame's)
  if (asleep && b.slept) return b.box;
  b.slept = asleep;
  b.at = frame;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  const { bones } = s;
  for (let i = 0; i < bones.length; i++) {
    const e = bones[i]!.matrixWorld.elements;
    const x = e[12]!, y = e[13]!, z = e[14]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  b.box.min.set(x0, y0, z0);
  b.box.max.set(x1, y1, z1);
  return b.box;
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

/** The way back from `m`, worked out once for what follows one another with the same: a body's skin, hair, coat and boots. */
const _of = new THREE.Matrix4().set(NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
function back(m: THREE.Matrix4): THREE.Matrix4 {
  if (_of.equals(m)) return _inv;
  _of.copy(m);
  return _inv.copy(m).invert();
}

/** Call once a frame before the scene is drawn. */
export function boundMovers(scene: THREE.Scene, frame: number, dt = 1 / 60): void {
  if (frame - lastScan >= 30) {
    lastScan = frame;
    scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      // (the crowd has no bones of its own, stands nowhere and hangs straight on the scene: taken for a body, it wore every
      // small thing in the country, and on a phone fires and ropes went whenever 0, 0, 0 was out of the picture)
      if (!m.isSkinnedMesh || m.frustumCulled || bodies.has(m) || !m.skeleton?.bones.length) return;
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
    const is = standing(m, scene);
    if (is === 0) {
      release(m);
      bodies.delete(m);
      return;
    }
    // (nobody sees it, and it is asked again before anybody does)
    if (is === 1) return;
    const b = boxes.get(m.skeleton);
    const still = is === 3 && b?.slept === true && b.at !== frame;
    const _box = boneBox(m.skeleton, frame, is === 3);
    {
      footprints[at++] = (_box.min.x + _box.max.x) / 2;
      footprints[at++] = _box.min.y;
      footprints[at++] = (_box.min.z + _box.max.z) / 2;
      footprints[at++] = Math.max(_box.max.x - _box.min.x, _box.max.z - _box.min.z) / 2;
      footprints[at++] = m.id;
      if (still) return;
      const h = (m.material as THREE.ShaderMaterial).uniforms as unknown as KeyHandles | undefined;
      if (h?.uKeyDir) keyTo(h, (_box.min.x + _box.max.x) / 2, (_box.min.y + _box.max.y) / 2, (_box.min.z + _box.max.z) / 2, frame, dt);
    }
    // into the mesh's own space (the sphere is read with its matrixWorld)
    const s = m.boundingSphere!;
    _box.getBoundingSphere(s);
    s.radius += pad + 0.5;
    s.applyMatrix4(back(m.matrixWorld));
  });
  footprints.length = at;
  worn.forEach((b, m) => {
    const is = standing(m, scene);
    if (is === 0 || !bodies.has(b) || reach(m) > WORN_MAX) {
      release(m);
      worn.delete(m);
      return;
    }
    if (is === 1 || is === 3) return;
    // the body's sphere in the world, padded by what this thing reaches, in this thing's space
    _s.copy(b.boundingSphere!).applyMatrix4(b.matrixWorld);
    _s.radius += reach(m);
    (m as Bounded).boundingSphere!.copy(_s).applyMatrix4(back(m.matrixWorld));
  });
}
