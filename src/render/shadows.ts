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

/** Mark a static object as a shadow caster in both ranges. */
export function castsStatic(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.enable(LAYER_SHADOW_NEAR);
    c.layers.enable(LAYER_SHADOW_FAR);
  });
}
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

  /** Render the shadow maps. `focus` is the point the near map centres on. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, focus: THREE.Vector3): void {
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
    this.pass(renderer, scene, cam, this.near);
  }
}
