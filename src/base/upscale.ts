// @ts-nocheck
// The desktop picture is drawn small and put together large. The scene is drawn at a budget of
// pixels, whatever the window's size: each frame a fraction of a pixel to one side of the last, so
// that a run of frames holds the detail one of them lacks, and `rebuild` (three's TAAU) lays them
// together at the window's own size. At a Mac's full window (3456 by 1996) the scene was seven
// million pixels, and the scene is what the graphics chip spends its frame on.
import TAAUNode from 'three/addons/tsl/display/TAAUNode.js';
import { clipAABB, flickerReduction } from 'three/addons/tsl/utils/TAAUtils.js';
import { Fn, If, clamp, context, convertToTexture, float, ivec2, luminance, max, min, mix, safeHalfFloat, smoothstep, uv as quadUv, vec2, vec3, vec4 } from 'three/tsl';

/** How many pixels of scene the desktop draws at most, in millions. */
export const BUDGET = 2.6;
/** Never less than this share of the window's width, however large the window. */
export const LEAST = 0.5;

/** The canvas' own most, in pixels: a 4K screen in full. A larger one is stretched to by the browser. */
export const MOST = 3840 * 2160;

/** The canvas of a window of cw by ch, in pixels. */
export function deskSize(cw: number, ch: number, dpr: number): [number, number] {
  const k = Math.min(dpr, Math.sqrt(MOST / Math.max(1, cw * ch)));
  return [Math.max(2, Math.round(cw * k)), Math.max(2, Math.round(ch * k))];
}

/** The scene's share of the window's width and height, for a window of w by h real pixels. */
export const shareFor = (w: number, h: number, budget = BUDGET): number =>
  Math.min(1, Math.max(LEAST, Math.sqrt((budget * 1e6) / Math.max(1, w * h))));

/**
 * three's TAAU with a resolve of our own (its targets, its steps to the side and its bookkeeping are
 * kept). Two things were wrong for a street seen by a moving eye:
 *  - It keeps a thin bright thing's history as it is, unchecked against what is there now, where the
 *    depth has not changed; and it judges that on the depth buffer's own numbers, which past ten
 *    metres hardly differ. Turning, every sign and post left copies of itself behind. Here depth is
 *    compared in metres, and nothing is kept unchecked where the picture moves.
 *  - It starts its history afresh when the scene's size changes: the picture would go soft for half a
 *    second each time the governor steps. The history is of the window's size, so it holds; only the
 *    depth of the frame before is of the old size, and that is read by share, not by pixel.
 */
class Rebuild extends TAAUNode {
  static get type() {
    return 'Rebuild';
  }
  updateBefore(frame) {
    const rep = this._reprojection;
    const own = rep.needsHistoryReset;
    let asked = this._started !== true;
    this._started = true;
    rep.needsHistoryReset = function () {
      if (asked) return own.call(this);
      asked = true;
      return false;
    };
    super.updateBefore(frame);
    delete rep.needsHistoryReset;
  }

  setup(builder) {
    const out = super.setup(builder);
    const beauty = this.beautyNode, depth = this.depthNode, history = this._historyTextureNode, rep = this._reprojection;
    const near = this._cameraNearFar.x, far = this._cameraNearFar.y;
    const metres = (d) => near.mul(far).div(max(far.sub(d.mul(far.sub(near))), 1e-6));
    const resolve = Fn(() => {
      const at = quadUv();
      const size = beauty.size();
      const last = ivec2(size).sub(1).toConst();
      const sizeF = vec2(size).toConst();
      const pIn = at.mul(sizeF).toConst();
      const tap = ivec2(pIn.sub(vec2(0.5).add(this._jitterOffset)).round()).toConst();
      const held = (p) => p.clamp(ivec2(0), last);

      // what is nearest here: an edge moves as the thing in front of it does
      const here = depth.load(held(tap)).r.toConst();
      const nearest = here.toVar();
      const from = held(tap).toVar();
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const p = held(tap.add(ivec2(x, y))).toConst();
        const d = depth.load(p).r.toConst();
        If(d.lessThan(nearest), () => {
          nearest.assign(d);
          from.assign(p);
        });
      }
      const was = rep.getHistoryUV(at, from).toConst();
      const moved = at.sub(was).mul(vec2(history.size())).length().toConst(); // (in the window's pixels)
      const seen = was.greaterThanEqual(0).all().and(was.lessThanEqual(1).all());
      const now = metres(nearest).toConst(), then = metres(rep.previousDepthNode.sample(was).r).toConst();
      // bare now, and something nearer was in front of it (far ground leaps a little from pixel to pixel)
      const bared = smoothstep(0.03, 0.12, now.sub(then).sub(0.1).div(now)).toConst();
      const steady = smoothstep(0.4, 1.2, moved).oneMinus().mul(smoothstep(0.01, 0.03, now.sub(then).abs().div(now)).oneMinus());

      // the nine samples about this pixel, each where its frame's step to the side put it
      const zoom = seen.select(vec2(history.size()).div(sizeF).min(1.99), vec2(1)).toConst();
      let mid, lo, hi;
      const sum = vec4(0).toVar(), weight = float(0).toVar(), m1 = vec4(0).toVar(), m2 = vec4(0).toVar();
      for (const [x, y] of [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
        const t = tap.add(ivec2(x, y));
        const off = pIn.sub(vec2(t).add(vec2(0.5).add(this._jitterOffset))).mul(zoom);
        const d2 = off.dot(off).toConst();
        const taper = d2.mul(0.25).oneMinus().max(0).toConst();
        const w = d2.oneMinus().mul(taper.mul(taper)).mul(taper).toConst(); // (Lanczos, as FSR 2 has it)
        const c = safeHalfFloat(beauty.load(held(t))).toConst();
        if (!mid) mid = lo = hi = c;
        else {
          lo = lo.min(c);
          hi = hi.max(c);
        }
        sum.addAssign(c.mul(w));
        weight.addAssign(w);
        m1.addAssign(c);
        m2.addAssign(c.mul(c));
      }
      const enough = weight.greaterThan(1e-5);
      const colour = enough.select(sum.div(weight.max(1e-5)).clamp(lo, hi), mid).toConst();
      const mean = m1.div(9).toConst();
      const spread = m2.div(9).sub(mean.mul(mean)).max(0).sqrt().mul(mix(1, 1.25, steady)).toConst();
      const least = mean.sub(spread).toConst(), most = mean.add(spread).toConst();

      const old = safeHalfFloat(history.sample(was)).toConst();
      const checked = clipAABB(mean, old, least, most);
      const lum = luminance(mean.rgb).toConst();
      const thin = luminance(colour.rgb).sub(lum).abs().div(lum.max(1e-4)).smoothstep(0.04, 0.25);
      const kept = mix(checked, old, thin.mul(steady));

      const share = enough.select(weight.mul(zoom.x).mul(zoom.y), 0).mul(mix(0.06, 0.03, steady)).toVar();
      // (an eye turning fast sees no stair-steps, but it does see copies)
      share.addAssign(moved.sub(1).max(0).div(130).min(0.25));
      share.assign(max(share, bared.mul(0.45)));
      return flickerReduction(colour, kept, seen.select(share.saturate(), 1));
    });
    this._resolveMaterial.contextNode = context(builder.getSharedContext());
    this._resolveMaterial.fragmentNode = resolve();
    return out;
  }
}

export const rebuild = (beauty: any, depth: any, velocity: any, camera: any): any => new Rebuild(convertToTexture(beauty), depth, velocity, camera);

/**
 * The rebuilt picture a little crisper: each pixel pushed away from the mean of its four neighbours,
 * and never past the brightest or darkest of them, so nothing gets a halo. Worked out on light bent
 * into tones, or a lamp's edge would count for more than a face.
 */
export const crisp = (picture: any, uv: any, amount: any): any => {
  const px = vec2(1).div(vec2(picture.size()));
  const tone = (c) => c.div(max(c.r, max(c.g, c.b)).add(1));
  const at = (x, y) => tone(picture.sample(uv.add(px.mul(vec2(x, y)))).rgb).toVar();
  const e = tone(picture.sample(uv).rgb).toVar();
  const a = at(0, -1), b = at(-1, 0), c = at(1, 0), d = at(0, 1);
  const lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
  const out = clamp(e.add(e.sub(a.add(b).add(c).add(d).mul(0.25)).mul(amount)), lo, hi).toVar();
  return out.div(max(float(1).sub(max(out.r, max(out.g, out.b))), 1e-3)).max(vec3(0));
};

/**
 * Textures are read as finely as the window's size asks for, not the smaller size the scene is drawn
 * at: the rebuilt picture then has their detail. `bias`: steps of the texture's own smaller copies.
 */
export function finer(renderer: any, bias: number): void {
  const backend = renderer.backend;
  if (!backend.isWebGPUBackend || !(bias < -0.05)) return;
  const own = backend.createNodeBuilder;
  const by = bias.toFixed(2);
  backend.createNodeBuilder = function (...args) {
    const b = own.apply(this, args);
    const sample = b.generateTexture;
    b.generateTexture = function (tex, name, uv, depth, offset, stage = this.shaderStage) {
      if (stage !== 'fragment' || tex.isDepthTexture || this.isUnfilterable(tex)) return sample.call(this, tex, name, uv, depth, offset, stage);
      return this.generateTextureBias(tex, name, uv, by, depth, offset, stage);
    };
    return b;
  };
}
