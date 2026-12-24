// @ts-nocheck
// Built things are drawn through a mask (mat.ts `lensMask`), so that a post between the lens and the
// drifter can be left out of the picture. A chip that has to ask each pixel whether it is there cannot
// throw away what lies hidden behind it before working out its colour, and on a street most of what is
// drawn is such a thing. The mask can only bite within a stride of the line from the lens to the drifter,
// so whatever stands clear of that line is drawn by a twin of its material that has no mask.
import * as THREE from 'three/webgpu';
import { atmo } from '../render/atmosphere';

const eye = new THREE.Vector3();
const way = new THREE.Vector3();
const _c = new THREE.Vector3();
const _b = new THREE.Box3();

/** How near the line from `a` along `ab` comes to the box, 0 when it goes through it: the box grown by `r` is asked. */
export function lineMeets(box: THREE.Box3, a: THREE.Vector3, ab: THREE.Vector3, r: number): boolean {
  let from = 0;
  let to = 1;
  for (const k of ['x', 'y', 'z'] as const) {
    const lo = box.min[k] - r - a[k];
    const hi = box.max[k] + r - a[k];
    if (Math.abs(ab[k]) < 1e-6) {
      if (lo > 0 || hi < 0) return false;
      continue;
    }
    const p = lo / ab[k];
    const q = hi / ab[k];
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
    if (from > to) return false;
  }
  return true;
}

/** Whether the mask could leave out any of this. */
export function byTheLens(o: any): boolean {
  const at = atmo.uLensAt.value;
  const fade = atmo.uLensFade.value;
  if (at.w <= 0 && fade.x <= 0 && fade.y <= 0) return false;
  const g = o.geometry;
  const s = o.isInstancedMesh ? o.boundingSphere : (g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere));
  if (!s) return true;
  const r = Math.max(1.4, fade.z + 0.9);
  eye.set(at.x, at.y, at.z);
  way.copy(atmo.uLensTo.value).sub(eye);
  _c.copy(s.center).applyMatrix4(o.matrixWorld);
  const t = Math.min(1, Math.max(0, ((_c.x - eye.x) * way.x + (_c.y - eye.y) * way.y + (_c.z - eye.z) * way.z) / Math.max(way.lengthSq(), 1e-6)));
  const x = eye.x + way.x * t - _c.x;
  const y = eye.y + way.y * t - _c.y;
  const z = eye.z + way.z * t - _c.z;
  const far = s.radius * o.matrixWorld.getMaxScaleOnAxis() + r;
  if (x * x + y * y + z * z > far * far) return false;
  if (o.isInstancedMesh || o.isSkinnedMesh) return true;
  if (!g.boundingBox) g.computeBoundingBox();
  return lineMeets(_b.copy(g.boundingBox).applyMatrix4(o.matrixWorld), eye, way, r);
}

const SAME = ['flatShading', 'side', 'shadowSide', 'depthWrite', 'depthTest', 'colorNode', 'roughnessNode', 'metalnessNode', 'emissiveNode', 'positionNode', 'normalNode', 'userData', 'uniforms', 'visible'];
const twins = new WeakMap<any, { mask: any; whole: any }>();
/** Say that `m` is masked by the lens: it has a twin without. */
export function masked(m: any): void {
  twins.set(m, { mask: m.maskNode, whole: null });
}
const wholeOf = (m: any): any => {
  const t = twins.get(m);
  // (somebody drawn thin has another mask laid over it: that one is asked everywhere)
  if (!t || t.mask !== m.maskNode) return null;
  if (!t.whole) {
    t.whole = new THREE.MeshStandardNodeMaterial();
    for (const k of SAME) t.whole[k] = m[k];
    if (Object.hasOwn(m, 'receivedShadowNode')) t.whole.receivedShadowNode = m.receivedShadowNode;
  }
  return t.whole;
};

/** Let `renderer` draw the twin wherever the mask cannot bite. */
export function drawWhole(renderer: any): void {
  const own = renderer.renderObject;
  const made = new Set<string>();
  renderer.renderObject = function (o: any, scene: any, camera: any, geometry: any, m: any, group: any, lights: any, clip: any, pass: any) {
    const whole = m.maskNode && scene.overrideMaterial === null ? wholeOf(m) : null;
    if (whole === null) return own.call(this, o, scene, camera, geometry, m, group, lights, clip, pass);
    const near = byTheLens(o);
    // (made ready before the first picture: one of each kind both ways, so that neither is first met in play)
    if (this._handleObjectFunction === this._createObjectPipeline) {
      const kind = `${m.id} ${!!o.isInstancedMesh} ${Object.keys(geometry.attributes).join()}`;
      if (!made.has(kind)) {
        made.add(kind);
        own.call(this, o, scene, camera, geometry, near ? whole : m, group, lights, clip, pass);
      }
    }
    return own.call(this, o, scene, camera, geometry, near ? m : whole, group, lights, clip, pass);
  };
}
