import * as THREE from 'three';
import { keyTo, type KeyHandles } from './key';
import { newcomers } from './places';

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
/** The scene that was gone through whole, once. */
let known: THREE.Scene | null = null;
/** Things let go of that are still there: looked at again. */
let again: THREE.Object3D[] = [];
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

/** (a body's skin, hair, coat and boots hang side by side: the way up from there is gone once for all of them) */
let _above: THREE.Object3D | null = null;
let _is: 0 | 1 | 2 | 3 = 0;

/** 0 out of the scene, 1 in it and hidden, 2 in it and to be seen, 3 the same but asleep: as it was last time (chars/pace.ts). */
function standing(o: THREE.Object3D, scene: THREE.Scene): 0 | 1 | 2 | 3 {
  if (o === scene) return 2;
  const { parent } = o;
  if (!parent) return 0;
  if (parent !== _above) {
    _above = parent;
    let on: 0 | 1 | 2 | 3 = 2;
    let p: THREE.Object3D | null = parent;
    for (; p && p !== scene; p = p.parent) {
      if (!p.visible) on = 1;
      else if (on === 2 && (p as { asleep?: number }).asleep === 1) on = 3;
    }
    _is = p ? on : 0;
  }
  if (_is === 0) return 0;
  if (!o.visible) return 1;
  return _is === 2 && (o as { asleep?: number }).asleep === 1 ? 3 : _is;
}

/** The box about each set of bones, this frame: a body is several meshes on one set. */
const boxes = new WeakMap<THREE.Skeleton, { at: number; box: THREE.Box3; slept?: boolean; bones: THREE.Bone[]; places: ArrayLike<number>[] }>();
function boneBox(s: THREE.Skeleton, frame: number, asleep: boolean): THREE.Box3 {
  let b = boxes.get(s);
  // (the numbers of each bone's matrix, side by side: a bone keeps its own for good)
  if (!b || b.bones !== s.bones || b.places.length !== s.bones.length) boxes.set(s, (b = { at: -1, box: b?.box ?? new THREE.Box3(), bones: s.bones, places: s.bones.map((o) => o.matrixWorld.elements) }));
  if (b.at === frame) return b.box;
  // (once more after it lies down: the bones read here are the last frame's)
  if (asleep && b.slept) return b.box;
  b.slept = asleep;
  b.at = frame;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  const { places } = b;
  for (let i = 0; i < places.length; i++) {
    const e = places[i]!;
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
  _above = null;
  if (frame - lastScan >= 30) {
    lastScan = frame;
    // (only what has been hung on something since: to go through all there is took 5 ms on a phone, in one frame of thirty)
    const come = newcomers();
    const some = come && known === scene ? [...come, ...again].filter((o) => standing(o, scene)) : [scene];
    known = scene;
    again = [];
    const now: THREE.SkinnedMesh[] = [];
    for (const root of some) root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      // (the crowd has no bones of its own, stands nowhere and hangs straight on the scene: taken for a body, it wore every
      // small thing in the country, and on a phone fires and ropes went whenever 0, 0, 0 was out of the picture)
      if (!m.isSkinnedMesh || m.frustumCulled || bodies.has(m) || !m.skeleton?.bones.length) return;
      now.push(m);
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      // a limb's flesh about its bone: a share of the body's size, at least a metre
      bodies.set(m, Math.max(1, g.boundingSphere!.radius * 0.35));
      m.boundingSphere = new THREE.Sphere();
      m.frustumCulled = true;
    });
    // what each body wears or holds (things come and go: a drawn gun)
    const wears = (b: THREE.SkinnedMesh, all: THREE.Object3D | null): void =>
      all?.traverse((o) => {
        const m = o as Bounded;
        if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || m.frustumCulled || worn.has(m) || reach(m) > WORN_MAX) return;
        worn.set(m, b);
        m.boundingSphere = new THREE.Sphere();
        m.frustumCulled = true;
      });
    for (const b of now) wears(b, b.parent);
    if (some[0] !== scene && some.length) {
      const of = new Map<THREE.Object3D, THREE.SkinnedMesh>();
      for (const b of bodies.keys()) if (b.parent && !of.has(b.parent)) of.set(b.parent, b);
      for (const o of some)
        for (let p = o.parent; p; p = p.parent) {
          const b = of.get(p);
          if (b) wears(b, o);
        }
    }
  }
  // (written over, not emptied and filled: an emptied list gives its room back)
  let at = 0;
  _above = null;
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
  _above = null;
  worn.forEach((b, m) => {
    const is = standing(m, scene);
    if (is === 0 || !bodies.has(b) || reach(m) > WORN_MAX) {
      release(m);
      worn.delete(m);
      if (is) again.push(m);
      return;
    }
    if (is === 1 || is === 3) return;
    // the body's sphere in the world, padded by what this thing reaches, in this thing's space
    _s.copy(b.boundingSphere!).applyMatrix4(b.matrixWorld);
    _s.radius += reach(m);
    (m as Bounded).boundingSphere!.copy(_s).applyMatrix4(back(m.matrixWorld));
  });
}
