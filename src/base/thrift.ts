// @ts-nocheck
// What comes after the scene, for the desktop, done no larger than it needs to be and not at all
// when there is nothing to do.
import { QuadMesh, RendererUtils, Vector2 } from 'three/webgpu';
import BloomNode from 'three/addons/tsl/display/BloomNode.js';
import { Fn, luminance, mix, rtt, smoothstep, texture, uv, vec2, vec4 } from 'three/tsl';
import { toLight } from './upscale';

const quad = new QuadMesh();
const across = new Vector2(1, 0), down = new Vector2(0, 1);
const size = new Vector2();
let kept;

/**
 * three's bloom (of a picture in tones: upscale.ts), begun at a quarter of the window and not a half. Its four wide blurs are what they
 * were, at the sizes they were; the narrowest, four pixels of the window and most of the work, is the
 * quarter picture itself, each pixel the mean of sixteen.
 */
class Glow extends BloomNode {
  static get type() {
    return 'Glow';
  }
  constructor(picture, strength, radius, threshold) {
    super(picture, strength, radius, threshold);
    this._textureNodeBlur0.value = this._renderTargetBright.texture;
    this.highPassFn = Fn(({ threshold: from, smoothWidth }) => {
      const px = vec2(1).div(vec2(picture.size()));
      const out = vec4(0).toVar();
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const c = vec4(toLight(picture.sample(uv().add(px.mul(vec2(x, y)))).rgb), 1).toConst();
        out.addAssign(mix(vec4(0), c, smoothstep(from, from.add(smoothWidth), luminance(c.rgb))));
      }
      return out.mul(0.25);
    });
  }
  setSize(w, h) {
    let x = Math.max(1, w >> 2), y = Math.max(1, h >> 2);
    this._renderTargetBright.setSize(x, y);
    this._renderTargetsHorizontal[0].setSize(x, y); // (the sum of them all)
    for (let i = 1; i < this._nMips; i++) {
      this._renderTargetsHorizontal[i].setSize(x, y);
      this._renderTargetsVertical[i].setSize(x, y);
      this._separableBlurMaterials[i].invSize.value.set(1 / x, 1 / y);
      x = Math.max(1, x >> 1);
      y = Math.max(1, y >> 1);
    }
  }
  updateBefore({ renderer }) {
    kept = RendererUtils.resetRendererState(renderer, kept);
    renderer.getDrawingBufferSize(size);
    this.setSize(size.width, size.height);
    const draw = (target, material, name) => {
      renderer.setRenderTarget(target);
      quad.material = material;
      quad.name = name;
      quad.render(renderer);
    };
    draw(this._renderTargetBright, this._highPassFilterMaterial, 'Bloom / High Pass');
    let from = this._renderTargetBright;
    for (let i = 1; i < this._nMips; i++) {
      const m = this._separableBlurMaterials[i], a = this._renderTargetsHorizontal[i], b = this._renderTargetsVertical[i];
      m.colorTexture.value = from.texture;
      m.direction.value = across;
      draw(a, m, 'Bloom / Across');
      m.colorTexture.value = a.texture;
      m.direction.value = down;
      draw(b, m, 'Bloom / Down');
      from = b;
    }
    draw(this._renderTargetsHorizontal[0], this._compositeMaterial, 'Bloom / Composite');
    RendererUtils.restoreRendererState(renderer, kept);
  }
}

/**
 * The phone's: the bright of the picture at a quarter of its size, blurred at an eighth and that again at a
 * thirty-second, and the three laid over the picture by whoever reads this: five small passes for three's eleven.
 * Each stands in for the blurs of three's nearest its own breadth, with their weights together.
 */
const SHORT = [2, 4];
const WEIGHTS = [0.7, 1.2, 1.1];
class ShortGlow extends BloomNode {
  static get type() {
    return 'ShortGlow';
  }
  constructor(picture, strength, radius, threshold) {
    super(picture, strength, radius, threshold);
    this.highPassFn = Fn(({ threshold: from, smoothWidth }) => {
      const px = vec2(1).div(vec2(picture.size()));
      const out = vec4(0).toVar();
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const c = vec4(picture.sample(uv().add(px.mul(vec2(x, y)))).rgb, 1).toConst();
        out.addAssign(mix(vec4(0), c, smoothstep(from, from.add(smoothWidth), luminance(c.rgb))));
      }
      return out.mul(0.25);
    });
  }
  setup(builder) {
    super.setup(builder);
    const [a, b] = SHORT;
    return texture(this._renderTargetBright.texture).mul(WEIGHTS[0])
      .add(texture(this._renderTargetsVertical[a].texture).mul(WEIGHTS[1]))
      .add(texture(this._renderTargetsVertical[b].texture).mul(WEIGHTS[2]))
      .mul(this.strength);
  }
  setSize(w, h) {
    this._renderTargetBright.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    for (const i of SHORT) {
      const x = Math.max(1, w >> (i + 1)), y = Math.max(1, h >> (i + 1));
      this._renderTargetsHorizontal[i].setSize(x, y);
      this._renderTargetsVertical[i].setSize(x, y);
      this._separableBlurMaterials[i].invSize.value.set(1 / x, 1 / y);
    }
  }
  updateBefore({ renderer }) {
    kept = RendererUtils.resetRendererState(renderer, kept);
    renderer.getDrawingBufferSize(size);
    this.setSize(size.width, size.height);
    const draw = (target, material, name) => {
      renderer.setRenderTarget(target);
      quad.material = material;
      quad.name = name;
      quad.render(renderer);
    };
    draw(this._renderTargetBright, this._highPassFilterMaterial, 'Bloom / High Pass');
    let from = this._renderTargetBright;
    for (const i of SHORT) {
      const m = this._separableBlurMaterials[i], a = this._renderTargetsHorizontal[i], b = this._renderTargetsVertical[i];
      m.colorTexture.value = from.texture;
      m.direction.value = across;
      draw(a, m, 'Bloom / Across');
      m.colorTexture.value = a.texture;
      m.direction.value = down;
      draw(b, m, 'Bloom / Down');
      from = b;
    }
    RendererUtils.restoreRendererState(renderer, kept);
  }
}
export const shortGlow = (picture: any, strength: number, radius: number, threshold: number): any => new ShortGlow(picture, strength, radius, threshold);

export const glowOf = (picture: any, strength: number, radius: number, threshold: number): any => new Glow(picture, strength, radius, threshold);

/**
 * A pass of its own, `share` of the window's width and height, drawn only while `wanted()`. While it
 * is not, its picture is one pixel, drawn once (so that what draws it is ready when it is wanted).
 */
export function whenWanted(node: any, share: number, wanted: () => boolean, options: any = {}): any {
  const pass = rtt(node, 1, 1, { depthBuffer: false, ...options });
  const draw = pass.updateBefore;
  let idle = false;
  pass.updateBefore = function (frame) {
    const on = wanted();
    if (!on && idle) return;
    idle = !on;
    frame.renderer.getDrawingBufferSize(size);
    this.renderTarget.setSize(on ? Math.max(1, Math.floor(size.width * share)) : 1, on ? Math.max(1, Math.floor(size.height * share)) : 1);
    draw.call(this, frame);
  };
  return pass;
}
