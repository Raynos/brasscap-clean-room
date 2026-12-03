import * as THREE from 'three';

/**
 * Bounds for the skinned bodies (people, horses, creatures). They are made with frustum culling
 * off, since a body's bind-pose bound does not follow its bones, so every one in the world was
 * drawn in every pass, off screen or not, and cast into the near shadow map from hundreds of
 * metres away. Here each is given a sphere about its bones as they stand (one frame old, so it is
 * padded), and culled again: the view and the shadow maps leave out the bodies they cannot see.
 * A body taken out of the scene gets its old setting back.
 */
const tracked = new Map<THREE.SkinnedMesh, number>();
let lastScan = -1e9;
const _p = new THREE.Vector3();
const _box = new THREE.Box3();
const _inv = new THREE.Matrix4();

function inScene(o: THREE.Object3D, scene: THREE.Scene): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === scene) return true;
  return false;
}

/** Call once a frame before the scene is drawn. */
export function boundMovers(scene: THREE.Scene, frame: number): void {
  if (frame - lastScan >= 30) {
    lastScan = frame;
    scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || m.frustumCulled || tracked.has(m) || !m.skeleton) return;
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      // a limb's flesh about its bone: a share of the body's size, at least a metre
      tracked.set(m, Math.max(1, g.boundingSphere!.radius * 0.35));
      m.boundingSphere = new THREE.Sphere();
      m.frustumCulled = true;
    });
  }
  for (const [m, pad] of tracked) {
    if (!inScene(m, scene)) {
      m.frustumCulled = false;
      tracked.delete(m);
      continue;
    }
    _box.makeEmpty();
    for (const b of m.skeleton.bones) _box.expandByPoint(_p.setFromMatrixPosition(b.matrixWorld));
    // into the mesh's own space (the sphere is read with its matrixWorld)
    const s = m.boundingSphere!;
    _box.getBoundingSphere(s);
    s.radius += pad + 0.5;
    s.applyMatrix4(_inv.copy(m.matrixWorld).invert());
  }
}
