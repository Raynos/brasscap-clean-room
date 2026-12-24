// @ts-nocheck
// The phone's real lamps, in a loop over the ones that are lit. three writes every point light in the
// scene out in every material, lit or not: with the phone's twelve and the talk's reflector each pixel
// worked thirteen lamps' sums, on a street where five were lit. Here the pool is a list on the card, as
// long as the lamps that are lit this frame, and a lamp the pixel is out of reach of costs its distance.
// (The desktop has clusters for the same: gfx.ts.)
import * as THREE from 'three/webgpu';
import { If, Loop, getDistanceAttenuation, positionView, renderGroup, uniform, uniformArray, vec3 } from 'three/tsl';

const _p = new THREE.Vector3();

/** The lit lamps, from the front of the lists: place as the camera sees it and reach, colour and falloff. How many. */
export function packLamps(lamps: THREE.PointLight[], view: THREE.Matrix4, at: THREE.Vector4[], col: THREE.Vector4[]): number {
  let n = 0;
  for (const l of lamps) {
    if (l.intensity <= 0 || n >= at.length) continue;
    _p.setFromMatrixPosition(l.matrixWorld).applyMatrix4(view);
    at[n].set(_p.x, _p.y, _p.z, l.distance);
    col[n++].set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, l.decay);
  }
  return n;
}

class LitLamps extends THREE.Node {
  static get type() {
    return 'LitLamps';
  }
  private lamps: THREE.PointLight[] = [];
  private col: THREE.Vector4[] = [];
  private at: THREE.Vector4[] = [];
  private colN: any;
  private atN: any;
  private n = uniform(0, 'int').setGroup(renderGroup);
  constructor(private most: number) {
    super();
    for (let i = 0; i < most; i++) {
      this.col.push(new THREE.Vector4());
      this.at.push(new THREE.Vector4());
    }
    this.colN = uniformArray(this.col, 'vec4').setGroup(renderGroup);
    this.atN = uniformArray(this.at, 'vec4').setGroup(renderGroup);
    this.updateType = THREE.NodeUpdateType.RENDER;
  }
  isCacheable() {
    return false;
  }
  setLights(l: THREE.PointLight[]) {
    this.lamps = l;
    return this;
  }
  update({ camera }: any) {
    this.n.value = packLamps(this.lamps, camera.matrixWorldInverse, this.at, this.col);
  }
  setup(builder: any) {
    const here = builder.context.positionView || positionView;
    const { lightingModel, reflectedLight } = builder.context;
    const directDiffuse = vec3(0).toVar('lampDiffuse');
    const directSpecular = vec3(0).toVar('lampSpecular');
    Loop(this.n, ({ i }: any) => {
      const at = this.atN.element(i).toVar();
      const to = at.xyz.sub(here).toVar();
      const lightDistance = to.length().toVar();
      If(lightDistance.lessThan(at.w), () => {
        const c = this.colN.element(i);
        const lightColor = c.rgb.mul(getDistanceAttenuation({ lightDistance, cutoffDistance: at.w, decayExponent: c.w })).toVar();
        const lightDirection = to.div(lightDistance).toVar();
        lightingModel.direct({ lightDirection, lightColor, lightNode: { light: {}, shadowNode: null }, reflectedLight: { directDiffuse, directSpecular } }, builder);
      });
    });
    reflectedLight.directDiffuse.addAssign(directDiffuse);
    reflectedLight.directSpecular.addAssign(directSpecular);
  }
}

class LampLights extends THREE.LightsNode {
  static get type() {
    return 'LampLights';
  }
  private lit: LitLamps;
  private rest: THREE.Light[] = [];
  constructor(most: number) {
    super();
    this.lit = new LitLamps(most);
  }
  setupLightsNode(builder: any) {
    const nodes = super.setupLightsNode(builder);
    nodes.push(this.lit);
    return nodes;
  }
  setLights(lights: any[]) {
    this.rest.length = 0;
    const lamps = [];
    for (const l of lights) (l.isPointLight && !l.castShadow ? lamps : this.rest).push(l);
    this.lit.setLights(lamps);
    return super.setLights(lights);
  }
  getBuiltinLights() {
    return this.rest;
  }
  get hasLights() {
    return true;
  }
}

/** `renderer.lighting` for a tier without clusters: `most` lamps at a time. */
export class LampLighting extends THREE.Lighting {
  constructor(private most: number) {
    super();
  }
  createNode(lights: any[] = []) {
    return new LampLights(this.most).setLights(lights);
  }
}
