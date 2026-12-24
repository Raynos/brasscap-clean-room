// @ts-nocheck
// The desktop picture is drawn small and put together large. The scene is drawn at a budget of
// pixels, whatever the window's size: each frame a fraction of a pixel to one side of the last, so
// that a run of frames holds the detail one of them lacks, and `rebuild` (three's TAAU) lays them
// together at the window's own size. At a Mac's full window (3456 by 1996) the scene was seven
// million pixels, and the scene is what the graphics chip spends its frame on.
import TAAUNode from 'three/addons/tsl/display/TAAUNode.js';
import { Fn, If, clamp, context, convertToTexture, float, getViewPosition, ivec2, max, min, mix, rtt, safeHalfFloat, smoothstep, uv as quadUv, vec2, vec3, vec4 } from 'three/tsl';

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
 * Light as tones, told apart by brightness first and tint second. The rebuilding is done in these (in
 * light, one lamp's edge outweighs a face), and its pictures are kept in them until they are shown.
 */
export const toTones = (c: any): any => {
  // (a bad number let in here would never leave the history)
  const l = safeHalfFloat(c).toVar();
  const t = l.div(max(l.r, max(l.g, l.b)).add(1)).toVar();
  return vec3(t.r.add(t.b).mul(0.25).add(t.g.mul(0.5)), t.r.sub(t.b).mul(0.5), t.g.mul(0.5).sub(t.r.add(t.b).mul(0.25)));
};
const TOP = 1 - 1 / 512;
/** The brightest of the three colours of tones `y`. */
const brightest = (y) => max(y.x.add(y.z), y.x.sub(y.z).add(y.y.abs()));
export const toLight = (y: any): any => {
  const g = y.x.sub(y.z).toVar();
  const t = max(vec3(g.add(y.y), y.x.add(y.z), g.sub(y.y)), 0).toVar();
  return t.div(float(1).sub(max(t.r, max(t.g, t.b)).min(TOP)));
};

const AROUND = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
/** What the scene's pixels say of the frame before, in `motion`'s third part. */
const BARED = 0, EDGE_BARED = 1, HELD = 2, EDGE = 3;

/**
 * three's TAAU with a resolve of our own (its targets, its steps to the side and its bookkeeping are
 * kept). Two things were wrong for a street seen by a moving eye:
 *  - It keeps a thin bright thing's history as it is, unchecked, where the depth has not changed; and
 *    it judges that on the depth buffer's own numbers, which past ten metres hardly differ. Turning,
 *    every sign that came out from behind a post left copies of itself. Here depth is compared in
 *    metres. What was hidden a frame ago has no history: it starts from this frame, softly, and counts
 *    its frames (in the picture's alpha) so that the first few weigh as much as they should.
 *  - It starts its history afresh when the scene's size changes: the picture would go soft for half a
 *    second each time the governor steps. The history is of the window's size, so it holds; only the
 *    depth of the frame before is of the old size, and that is read by share, not by pixel.
 * What asks only about the scene is worked out at the scene's size, in `motion`, and not for each of
 * the window's pixels.
 */
class Rebuild extends TAAUNode {
  static get type() {
    return 'Rebuild';
  }
  constructor(beauty, depth, velocity, camera) {
    super(beauty, depth, velocity, camera);
    this._cameraNearFar.value.set(camera.near, camera.far);
    const rep = this._reprojection;
    const near = this._cameraNearFar.x, far = this._cameraNearFar.y;
    const metres = (d) => near.mul(far).div(max(far.sub(d.mul(far.sub(near))), 1e-6));
    this.motion = rtt(
      Fn(() => {
        const at = quadUv();
        const size = depth.size();
        const last = ivec2(size).sub(1).toConst();
        const here = ivec2(at.mul(vec2(size))).toConst();
        // what is nearest here: an edge moves as the thing in front does
        const nearest = float(2).toVar(), furthest = float(0).toVar();
        const from = here.toVar();
        for (const [x, y] of AROUND) {
          const p = here.add(ivec2(x, y)).clamp(ivec2(0), last).toConst();
          const d = depth.load(p).r.toConst();
          furthest.assign(max(furthest, d));
          If(d.lessThan(nearest), () => {
            nearest.assign(d);
            from.assign(p);
          });
        }
        const step = velocity.load(from).xy.mul(vec2(0.5, -0.5)).toConst();
        const was = at.sub(step).toConst();
        // what stood there a frame ago, as far from the eye as it is now: nearer than anything here
        // now is something that has moved out of the way
        const now = metres(nearest).toConst();
        const before = getViewPosition(was, rep.previousDepthNode.sample(was).r, rep.previousCameraProjectionMatrixInverse);
        const then = rep.cameraViewMatrix.mul(rep.previousCameraWorldMatrix.mul(vec4(before, 1))).z.negate().toConst();
        const slack = now.mul(0.01).add(0.03).toConst();
        const bared = then.lessThan(now.sub(slack));
        const edge = metres(furthest).greaterThan(now.mul(1.08).add(0.1));
        const same = smoothstep(1, 3, now.sub(then).abs().div(slack)).oneMinus();
        return vec4(step, bared.select(edge.select(EDGE_BARED, BARED), edge.select(EDGE, HELD)), same);
      })(),
      null,
      null,
      { depthBuffer: false },
    );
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
    this.motion.build(builder);
    const beauty = this.beautyNode, history = this._historyTextureNode, motion = this.motion;
    const resolve = Fn(() => {
      const at = quadUv();
      const last = ivec2(beauty.size()).sub(1).toConst();
      const sizeF = vec2(beauty.size()).toConst();
      const hs = vec2(history.size()).toConst();
      const middle = at.mul(sizeF).sub(vec2(0.5).add(this._jitterOffset)).toConst();
      const nearTap = middle.round().toConst();
      const tap = ivec2(nearTap).toConst();
      const m = motion.load(tap.clamp(ivec2(0), last)).toConst();
      const was = at.sub(m.xy).toConst();
      const moved = m.xy.mul(hs).length().toConst(); // (in the window's pixels)
      const seen = was.greaterThanEqual(0).all().and(was.lessThanEqual(1).all()).toConst();
      const steady = smoothstep(0.4, 1.2, moved).oneMinus().mul(m.w).toConst();

      // the nine samples about this pixel, each where its frame's step to the side put it
      const zoom = hs.div(sizeF).min(1.99).toConst();
      const off0 = middle.sub(nearTap).toConst();
      let mid, lo, hi;
      const sum = vec3(0).toVar(), weight = float(0).toVar(), m1 = vec3(0).toVar(), m2 = vec3(0).toVar();
      const wide = vec3(0).toVar(), wideWeight = float(0).toVar(), peak = float(0).toVar();
      for (const [x, y] of AROUND) {
        const off = off0.sub(vec2(x, y)).toConst();
        const near = off.mul(zoom).toConst();
        const d2 = near.dot(near).toConst();
        const taper = d2.mul(0.25).oneMinus().max(0).toConst();
        const w = d2.oneMinus().mul(taper.mul(taper)).mul(taper).toConst(); // (Lanczos, as FSR 2 has it)
        const c = beauty.load(tap.add(ivec2(x, y)).clamp(ivec2(0), last)).rgb.toConst();
        lo = lo ? lo.min(c) : (mid = c);
        hi = hi ? hi.max(c) : c;
        const b = off.dot(off).mul(0.3).oneMinus().max(0).toConst();
        const b2 = b.mul(b).toConst();
        sum.addAssign(c.mul(w));
        weight.addAssign(w);
        wide.addAssign(c.mul(b2));
        wideWeight.addAssign(b2);
        m1.addAssign(c);
        m2.addAssign(c.mul(c));
        peak.assign(max(peak, brightest(c)));
      }

      // The history, through a curve that keeps its edges where it has moved (Catmull-Rom, in five
      // reads): read plainly, it lost a little sharpness at each frame of a walk.
      const kept = history.sample(was).toVar();
      const old = kept.rgb.toVar();
      If(moved.greaterThan(0.05), () => {
        const hp = was.mul(hs).toConst();
        const c1 = hp.sub(0.5).floor().add(0.5).toConst();
        const f = hp.sub(c1).toConst();
        const w0 = f.mul(f.mul(float(1).sub(f.mul(0.5))).sub(0.5)).toConst();
        const w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toConst();
        const w2 = f.mul(f.mul(float(2).sub(f.mul(1.5))).add(0.5)).toConst();
        const w12 = float(1).sub(w0).sub(w3).toConst();
        const t0 = c1.sub(1).div(hs).toConst(), t3 = c1.add(2).div(hs).toConst(), t12 = c1.add(w2.div(w12)).div(hs).toConst();
        const read = (x, y) => history.sample(vec2(x, y)).level(0).rgb;
        const wm = w12.x.mul(w12.y).toConst(), wl = w0.x.mul(w12.y).toConst(), wr = w3.x.mul(w12.y).toConst(), wu = w12.x.mul(w0.y).toConst(), wd = w12.x.mul(w3.y).toConst();
        const rm = read(t12.x, t12.y).toConst(), rl = read(t0.x, t12.y).toConst(), rr = read(t3.x, t12.y).toConst(), ru = read(t12.x, t0.y).toConst(), rd = read(t12.x, t3.y).toConst();
        const curve = rm.mul(wm).add(rl.mul(wl)).add(rr.mul(wr)).add(ru.mul(wu)).add(rd.mul(wd)).div(wm.add(wl).add(wr).add(wu).add(wd));
        // (within what it read: past a dark edge the curve dips below black, and that shone as dots)
        old.assign(curve.clamp(min(rm, min(min(rl, rr), min(ru, rd))), max(rm, max(max(rl, rr), max(ru, rd)))));
      });

      // (an outline is smooth because it is old: beside what was bared just now it would never get to be)
      const kind = m.z.toConst();
      const known = kind.greaterThan(2.5).select(kept.a.clamp(12, 32), kind.greaterThan(1.5).select(kept.a.clamp(0, 32), kind.greaterThan(0.5).select(2, 0)));
      const age = seen.select(known, 0).toConst();
      // the first frames are taken softly: one frame's few samples, sharpened, are teeth along every line
      const ripe = smoothstep(2, 12, age).toConst();
      const enough = weight.greaterThan(1e-5).toConst();
      const sharp = enough.select(sum.div(weight.max(1e-5)).clamp(lo, hi), mid);
      const colour = mix(wide.div(wideWeight), sharp, ripe).toConst();

      // and the history may differ from what is here now as much as the nine do from each other
      const mean = m1.div(9).toConst();
      const still = smoothstep(4, 24, moved).oneMinus().toConst();
      const spread = m2.div(9).sub(mean.mul(mean)).max(0).sqrt().mul(mix(1, 1.25, still)).add(1e-5).toConst();
      const apart = old.sub(mean).toConst();
      const over = apart.abs().div(spread).toConst();
      const checked = mean.add(apart.div(max(over.x, max(over.y, over.z)).max(1)));
      const thin = colour.x.sub(mean.x).abs().div(mean.x.max(1e-4)).smoothstep(0.04, 0.25);
      const trusted = mix(checked, old, thin.mul(steady));

      const caught = enough.select(weight.mul(zoom.x).mul(zoom.y), 0).clamp(0, 2).toConst();
      const least = mix(0.07, 0.035, still).mul(caught);
      const share = max(least, mix(1, caught.clamp(0.3, 1), ripe).div(age.add(1))).saturate();
      const made = mix(trusted, colour, share).toConst();
      // (near white a hair more tone is a great deal more light: no brighter than what went in, or
      // every lantern blooms like a fire)
      const top = max(peak, brightest(kept)).toConst();
      return vec4(made.mul(top.div(brightest(made).max(1e-4)).min(1)), age.add(1));
    });
    this._resolveMaterial.contextNode = context(builder.getSharedContext());
    this._resolveMaterial.fragmentNode = resolve();
    return out;
  }
}

/** `beauty` in tones; what comes back is too, and its alpha is how many frames went into it. */
export const rebuild = (beauty: any, depth: any, velocity: any, camera: any): any => new Rebuild(convertToTexture(beauty), depth, velocity, camera);

/**
 * The rebuilt picture (in tones) a little crisper: each pixel's brightness pushed away from the mean of
 * its four neighbours, and never past the brightest or darkest of them, so nothing gets a halo. Only
 * what has stood for some frames: sharpened, a first frame's few samples are teeth.
 */
export const crisp = (picture: any, uv: any, amount: any): any => {
  const px = vec2(1).div(vec2(picture.size()));
  const at = (x, y) => picture.sample(uv.add(px.mul(vec2(x, y)))).r.toVar();
  const e = picture.sample(uv).toVar();
  const a = at(0, -1), b = at(-1, 0), c = at(1, 0), d = at(0, 1);
  const lo = min(e.x, min(min(a, b), min(c, d))), hi = max(e.x, max(max(a, b), max(c, d)));
  const push = e.x.sub(a.add(b).add(c).add(d).mul(0.25)).mul(smoothstep(3, 14, e.a)).mul(amount);
  const y = clamp(e.x.add(push), lo, hi).toVar();
  // (the tint goes with it, or a sharpened red would go pale)
  return toLight(e.rgb.mul(y.div(max(e.x, 1e-3)).clamp(0.5, 2)));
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
