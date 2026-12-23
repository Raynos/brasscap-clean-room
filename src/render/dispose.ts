import type { Material, Object3D, SkinnedMesh } from 'three';

/** A temporary prop owns all its materials. Bodies share weapon materials,
 * so they pass only the materials made for this body. */
export function disposeTree(root: Object3D, owned?: readonly Material[]): void {
  root.removeFromParent();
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
