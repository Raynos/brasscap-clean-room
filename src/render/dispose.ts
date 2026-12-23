import type { Material, Object3D, SkinnedMesh } from 'three';

/** Three's renderer holds each draw until its object or material says
 * dispose. Geometry disposal alone only invalidates its vertex bindings.
 * Use this alone when the geometry, skin or material is still shared. */
export function retire(root: Object3D): void {
  root.removeFromParent();
  root.traverse(node => {
    if ('geometry' in node) node.dispatchEvent({ type: 'dispose' });
  });
}

/** A temporary prop owns all its materials. Bodies share weapon materials,
 * so they pass only the materials made for this body. */
export function disposeTree(root: Object3D, owned?: readonly Material[]): void {
  retire(root);
  const resources = new Set<{ dispose(): void }>(owned);
  root.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (mesh.geometry && !mesh.geometry.userData.kept) resources.add(mesh.geometry);
    if (mesh.isSkinnedMesh && mesh.skeleton) resources.add(mesh.skeleton);
    if (owned || !mesh.material) return;
    const mat = mesh.material;
    for (const m of Array.isArray(mat) ? mat : [mat]) if (!m.userData.kept) resources.add(m);
  });
  for (const r of resources) r.dispose();
}
