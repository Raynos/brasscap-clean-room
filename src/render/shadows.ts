// Sun shadows in two ranges: a static map of the whole zone rendered once, and
// a small sharp map that follows the camera every frame.
import * as THREE from 'three';
import { APRON, ZONE } from '../world/layout';
import { SUN_DIR } from './atmosphere';
import { lighting } from './lit';

/** Objects on this layer cast into the near (per-frame) shadow map. */
export const LAYER_SHADOW_NEAR = 1;
/** Objects on this layer cast into the far (static) shadow map. */
export const LAYER_SHADOW_FAR = 2;

/**
 * Static casters with a bound: the near pass leaves one out while its
 * shadow cannot fall anywhere the camera sees (see `SunShadows.pickCasters`).
 */
const bounded: { o: THREE.Object3D; s: THREE.Sphere }[] = [];

/**
 * Mark a static object as a shadow caster in both ranges. With `bound` (its
 * world bounding sphere, for a single mesh that never moves) the near pass
 * may leave it out when its shadow cannot be seen.
 */
export function castsStatic(o: THREE.Object3D, bound?: THREE.Sphere): void {
  o.traverse((c) => {
    c.layers.enable(LAYER_SHADOW_NEAR);
    c.layers.enable(LAYER_SHADOW_FAR);
  });
  if (bound) bounded.push({ o, s: bound.clone() });
}

/** Take a static caster out of the near pass for good (it can never shadow what is seen: the mines, cull-logic.ts). */
export function castsFarOnly(o: THREE.Object3D): void {
  o.traverse((c) => c.layers.disable(LAYER_SHADOW_NEAR));
  for (let i = bounded.length - 1; i >= 0; i--) if (bounded[i]!.o === o) bounded.splice(i, 1);
}

/** How far a shadow is followed from its caster (past the near map's depth: everything it can reach). */
const SHADOW_RUN = 600;
/**
 * Slack on every caster's bound: the camera is caught as the last frame drew,
 * so a turn of the view since then must not uncover a shadow that was left out.
 */
const PICK_PAD = 12;

/**
 * Can a caster (bound `s`) shadow anything inside the frustum? Its shadow
 * lies in the capsule swept from it away from the sun; if that capsule is
 * wholly outside any one plane of the frustum, nothing it darkens is seen.
 */
export function shadowSeen(fr: THREE.Frustum, s: THREE.Sphere, away: THREE.Vector3, run = SHADOW_RUN, pad = 0): boolean {
  const r = s.radius + pad;
  for (const pl of fr.planes) {
    const d0 = pl.distanceToPoint(s.center);
    const d1 = d0 + pl.normal.dot(away) * run;
    if (d0 < -r && d1 < -r) return false;
  }
  return true;
}
/**
 * The render base's near map with a reach (src/base/light.ts) is a short box; the renderer
 * tests a caster against it by its bounding sphere, which for a far block 200 m across, or a
 * cell standing tall on a slope, takes in casters a long way off. Before the map is drawn:
 * every big bounded caster whose box is out of the map's frustum leaves the near pass.
 */
export function pickNear(cam: THREE.OrthographicCamera, minR = 30): void {
  // the map's box in world space (an axis-aligned bound of its corners), for the test on the world's axes
  const inv = cam.matrixWorldInverse;
  _wb.makeEmpty();
  for (let i = 0; i < 8; i++)
    _wb.expandByPoint(_p.set(i & 1 ? cam.right : cam.left, i & 2 ? cam.top : cam.bottom, i & 4 ? -cam.far : -cam.near).applyMatrix4(cam.matrixWorld));
  for (const b of bounded) {
    if (b.s.radius < minR) continue;
    const o = b.o as THREE.Mesh & { boundingBox?: THREE.Box3 | null };
    const box = o.boundingBox ?? o.geometry?.boundingBox;
    if (!box) continue;
    // apart on the world's axes, or on the map's own (the box's corners seen from the sun)
    let on = _wb.intersectsBox(box);
    if (on) {
      _lb.makeEmpty();
      for (let i = 0; i < 8; i++) _lb.expandByPoint(_p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv));
      on = _lb.max.x >= cam.left && _lb.min.x <= cam.right && _lb.max.y >= cam.bottom && _lb.min.y <= cam.top && _lb.max.z >= -cam.far && _lb.min.z <= -cam.near;
    }
    if (on) o.layers.enable(LAYER_SHADOW_NEAR);
    else o.layers.disable(LAYER_SHADOW_NEAR);
  }
}
const _wb = new THREE.Box3();
const _lb = new THREE.Box3();
const _p = new THREE.Vector3();

/** Mark a moving object as a caster in the near range only. */
export function castsDynamic(o: THREE.Object3D): void {
  o.traverse((c) => c.layers.enable(LAYER_SHADOW_NEAR));
}

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

function depthTarget(size: number): THREE.WebGLRenderTarget {
  const rt = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: true,
    stencilBuffer: false,
    generateMipmaps: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  dt.compareFunction = THREE.LessEqualCompare;
  dt.minFilter = THREE.LinearFilter;
  dt.magFilter = THREE.LinearFilter;
  rt.depthTexture = dt;
  return rt;
}

export class SunShadows {
  readonly near: THREE.WebGLRenderTarget;
  readonly far: THREE.WebGLRenderTarget;
  private nearCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  private farCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  private depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  private nearSize: number;
  /** Half-width of the near shadow box in metres. */
  nearRadius = 44;
  farDirty = true;
  /**
   * Redraw the near map every this many frames. It is half the triangles of a
   * frame, and at 2 a shadow is one frame behind its caster, which nobody sees.
   */
  every = 1;
  private tick = 0;
  private tmp = new THREE.Vector3();
  private m = new THREE.Matrix4();
  /** The camera the scene was last drawn for (caught as the scene is rendered: see `watchView`). */
  private view: THREE.PerspectiveCamera | null = null;
  private watching: THREE.Scene | null = null;
  private fr = new THREE.Frustum();
  private away = SUN_DIR.clone().negate();
  /** Bounded casters the last near pass drew, of all it might have (for the budget tool). */
  readonly picked = { drawn: 0, of: 0 };

  constructor(nearSize: number, farSize: number) {
    this.nearSize = nearSize;
    this.near = depthTarget(nearSize);
    this.far = depthTarget(farSize);
    this.nearCam.layers.set(LAYER_SHADOW_NEAR);
    this.farCam.layers.set(LAYER_SHADOW_FAR);
    lighting.uShNear.value = this.near.depthTexture;
    lighting.uShFar.value = this.far.depthTexture;
    lighting.uShNearTexel.value = 1 / nearSize;
    this.fitFar();
  }

  private fitFar(): void {
    const cam = this.farCam;
    cam.position.copy(SUN_DIR).multiplyScalar(1000).add(new THREE.Vector3(ZONE / 2, ZONE / 2, ZONE / 2));
    cam.up.set(0, 1, 0);
    cam.lookAt(ZONE / 2, ZONE / 2, ZONE / 2);
    cam.updateMatrixWorld(true);
    const inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < 8; i++) {
      this.tmp
        .set(i & 1 ? ZONE + APRON : -APRON, i & 2 ? ZONE + 10 : 0, i & 4 ? ZONE + APRON : -APRON)
        .applyMatrix4(inv);
      minX = Math.min(minX, this.tmp.x);
      maxX = Math.max(maxX, this.tmp.x);
      minY = Math.min(minY, this.tmp.y);
      maxY = Math.max(maxY, this.tmp.y);
      minZ = Math.min(minZ, this.tmp.z);
      maxZ = Math.max(maxZ, this.tmp.z);
    }
    cam.left = minX;
    cam.right = maxX;
    cam.bottom = minY;
    cam.top = maxY;
    cam.near = -maxZ - 5;
    cam.far = -minZ + 5;
    cam.updateProjectionMatrix();
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    lighting.uShFarMat.value.multiplyMatrices(BIAS, this.m);
  }

  private pass(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, rt: THREE.WebGLRenderTarget): void {
    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    scene.overrideMaterial = this.depthMat;
    scene.background = null;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
  }

  /**
   * Learn the camera the picture is drawn with, without being handed it:
   * the renderer tells a scene's onBeforeRender which camera each pass uses,
   * and the picture is the one perspective camera among them. It is the same
   * camera object every frame, its matrices updated before the shadows draw.
   */
  private watchView(scene: THREE.Scene): void {
    if (this.watching === scene) return;
    this.watching = scene;
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, sc, camera, target, material, group) => {
      if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) this.view = camera as THREE.PerspectiveCamera;
      prev.call(scene, renderer, sc, camera, target, material, group);
    };
  }

  /** Leave out of the near pass every bounded static caster whose shadow the camera cannot see. */
  private pickCasters(): void {
    const v = this.view;
    let drawn = 0;
    if (!v) {
      for (const b of bounded) b.o.layers.enable(LAYER_SHADOW_NEAR);
      this.picked.drawn = this.picked.of = bounded.length;
      return;
    }
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse));
    for (const b of bounded) {
      const on = shadowSeen(this.fr, b.s, this.away, SHADOW_RUN, PICK_PAD);
      if (on) {
        b.o.layers.enable(LAYER_SHADOW_NEAR);
        drawn++;
      } else b.o.layers.disable(LAYER_SHADOW_NEAR);
    }
    this.picked.drawn = drawn;
    this.picked.of = bounded.length;
  }

  /** Render the shadow maps. `focus` is the point the near map centres on. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, focus: THREE.Vector3): void {
    this.watchView(scene);
    if (this.farDirty) {
      this.farDirty = false;
      this.pass(renderer, scene, this.farCam, this.far);
    }
    // (the map and its matrix are left as they were drawn: they still agree with each other)
    if (this.tick++ % this.every !== 0) return;
    const cam = this.nearCam;
    const r = this.nearRadius;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = 560;
    cam.updateProjectionMatrix();
    // Snap the focus to shadow texels (in light space) so the map doesn't swim.
    cam.position.copy(SUN_DIR).multiplyScalar(380).add(focus);
    cam.up.set(0, 1, 0);
    cam.lookAt(focus);
    cam.updateMatrixWorld(true);
    const texel = (2 * r) / this.nearSize;
    this.tmp.copy(focus).applyMatrix4(cam.matrixWorldInverse);
    const sx = this.tmp.x - Math.round(this.tmp.x / texel) * texel;
    const sy = this.tmp.y - Math.round(this.tmp.y / texel) * texel;
    this.tmp.set(-sx, -sy, 0).transformDirection(cam.matrixWorld).multiplyScalar(Math.hypot(sx, sy));
    cam.position.add(this.tmp);
    cam.updateMatrixWorld(true);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    lighting.uShNearMat.value.multiplyMatrices(BIAS, this.m);
    this.pickCasters();
    this.pass(renderer, scene, cam, this.near);
  }
}
