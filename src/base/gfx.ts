// @ts-nocheck
// The render base (docs/REMASTER-MANUAL.md, stage 0): one renderer, one frame.
// `installBase` readies three's WebGPURenderer and hands the game its lit
// materials (`makeLit`, render/lit.ts); `newGfx` is the game's frame.
//
// The frame: sun shadow maps (drawn only as they change) -> the scene in
// linear HDR, hazed in the materials, writing normal and velocity beside its
// colour on the desktop tier -> occlusion -> stable anti-aliasing -> bloom ->
// shafts of sun through the dust ->
// the room's filmic grade.
//
// Flags: nothrift (bloom, shafts and lens as large as they were), noloop (the phone's lamps written out
// one by one), gl (the WebGL2 backend), tier=phone|desktop, pre (a prepass), nopre (no screen-space effects), noao, notraa, traa (three's own, no rebuilding),
// px=N (the desktop's scene budget in millions of pixels), lamps=N, noclust.
import * as THREE from 'three/webgpu';
import { changedPrefix } from '../render/stream';
import {
  Fn, If, Loop, attribute, builtinAOContext, cameraPosition, clamp, dot, float, fract, length, log2, max, mix, modelNormalMatrix,
  modelWorldMatrixInverse, mrt, normalView, output, packNormalToRGB, pass, positionGeometry, positionLocal, positionWorld, pow, rtt, sample,
  screenCoordinate, screenUV, sin, smoothstep, texture, textureMatrix, uniform, unpackRGBToNormal, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { SUN_DIR, atmo } from '../render/atmosphere';
import { litBase } from '../render/lit';
import { Blocks } from '../world/blocks';
import { lean } from '../render/lean';
import { still } from '../render/still';
import { bunching, drawInBunches, gatherCrowd } from '../render/bunch';
import { Crowd, PLACES, ROW } from '../render/crowd';
import { crowdMaterial } from '../chars/folk/mats';
import { BONES } from '../chars/skeleton';
import { keepPlaces } from '../render/places';
import { shortLists, walks } from '../render/standing';
import { checkDetached, type WorldKeep } from '../render/letgo';
import { seeFarland } from '../world/farland';
import { boundMovers, footprints } from '../render/movers';
import { keyAir, keyHere } from '../render/key';
import { smallBase } from '../world/small';
import { terrainBase } from '../world/terrain';
import { air, fall, fogAmount, haze, inMesaShade, placeHaze, skyBackground, syncAir, veiledNormal } from './air';
import { LAYER_SHADOW_FAR, LAYER_SHADOW_MOVE, LAYER_SHADOW_NEAR } from '../render/shadows';
import { Lamps, MesaAmbient, makeSun, skyAtPoint, syncProbe, type ShadowTier } from './light';
import { CostMeter } from './cost';
import { lens, throughLens } from './focus';
import { LampLighting } from './lamploop';
import { litNode, surface, terrainNode, thinNode } from './mat';
import { poolTier } from './pools';
import { glowOf, shortGlow, whenWanted } from './thrift';
import { Round } from './round';
import { setTier, tier as share } from './tier';
import { crisp, deskSize, finer, rebuild, shareFor, toLight, toTones } from './upscale';
import { frame, fxLight, installPorts, particleTwin, unported } from './ports';

const q = new URLSearchParams(location.search);
const budget = q.has('px') ? Number(q.get('px')) : undefined;

// (?touch: a desk standing in for a phone gets the phone's picture too, so review shots are honest)
const isTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window || q.has('touch');

export interface Tier {
  name: 'phone' | 'desktop';
  maxDpr: number;
  shadows: ShadowTier[];
  /**
   * Where occlusion and stable anti-aliasing get depth, normal and velocity:
   * 'two' a prepass (occlusion on indirect light only, at the cost of drawing
   * the scene twice), 'one' the scene pass itself, 'none' neither effect.
   */
  screen: 'two' | 'one' | 'none';
  /** Multisampling of the scene when 'none'. */
  samples: number;
  lamps: number;
  clustered: boolean;
}

/** The layers of the shadow maps: whatever is on one of them casts. */
const CASTS = (1 << LAYER_SHADOW_NEAR) | (1 << LAYER_SHADOW_FAR) | (1 << LAYER_SHADOW_MOVE);

export function pickTier(): Tier {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const phone = q.get('tier') ? q.get('tier') === 'phone' : isTouch && small;
  if (phone)
    return {
      name: 'phone',
      maxDpr: 2,
      shadows: [
        // the near map holds what stands within 40 m of the drifter toward the sun (?reach=0: all of it).
        // (24 m round him, and not 32, for the same dot of 3 cm from half the map: 1536 for 2048.)
        // (a bias of 6 cm toward the sun: at 22 a rafter's shadow began a hand below the rafter, and a
        // porch beam wore a row of loose smudges. A dot of the map is 3 cm.)
        { radius: 24, size: 1536, every: 2, bias: -0.06 / 559, normalBias: 0.05, reach: Number(q.get('reach') ?? 40), behind: 60, moving: q.has('onemap') ? 0 : 1536 },
        { radius: 0, size: 2048, every: 0, bias: -0.0006, normalBias: 0.6 },
      ],
      screen: 'none',
      samples: Number(q.get("samples") ?? 4),
      lamps: 12,
      clustered: false,
    };
  return {
    name: 'desktop',
    maxDpr: 2,
    shadows: [
      // (each near map holds the casters close by, and reads the zone map for the cliffs beyond: that
      // is what lets the evening glow tell a post's shadow from a mesa's, see SunShadowNode)
      { radius: 24, size: 2048, every: 1, bias: -0.05 / 559, normalBias: 0.04, reach: 40, behind: 60, moving: q.has('onemap') ? 0 : 1536 },
      { radius: 100, size: 2048, every: 5, bias: -0.0004, normalBias: 0.14, reach: 70, behind: 110 },
      { radius: 0, size: 4096, every: 0, bias: -0.0006, normalBias: 0.45 },
    ],
    screen: q.has('nopre') ? 'none' : q.has('pre') ? 'two' : 'one',
    samples: 4,
    lamps: Number(q.get('lamps') ?? 48),
    clustered: !q.has('noclust'),
  };
}

const filmic = (x: any) => clamp(x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)), 0, 1);

const _sun = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _view = new THREE.Frustum();
const _vp = new THREE.Matrix4();
const _footM = new THREE.Matrix4();
const _footP = new THREE.Vector3();

const nearer = (a: number[], b: number[]): number => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

/** The game's renderer and frame (`game.gfx`), made by `newGfx`. */
export class BaseGfx {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.12, 20000);
  readonly tier: Tier;
  /** The sun's shadow maps; the game sets `farDirty` when the static world is built. */
  readonly shadows: any;
  readonly shadowFocus: THREE.Vector3;
  /** The size the scene is drawn at; the desktop's canvas is larger (upscale.ts). */
  width = 1;
  height = 1;
  /** The governor's share, 1 at full sharpness. */
  resScale = 1;
  /** Desktop: the scene's share of the canvas' width and height, before the governor's. */
  private share = 1;
  private canvasW = 1;
  private canvasH = 1;
  /** Whatever is sized by the canvas and must follow the scene: told the scene's share of it. */
  private readonly sized: ((share: number, w: number, h: number) => void)[] = [];
  /** Final-pass controls driven by the game. */
  readonly fx = { exposure: 1.0, bloom: 0.8, god: 0.28, vignette: 0.75, damage: 0, desat: 0, fade: 0 };
  /** What the last frame cost. */
  /** What a phone does less of (base/tier.ts): here so that a check can turn one number and compare on one page. */
  readonly less = share;
  readonly stat = { draws: 0, tris: 0, cpu: 0, frames: 0, lamps: 0, backend: '', tier: '', unported: 0 };

  private lamps: Lamps;
  private pipeline: any;
  private u = { exposure: uniform(1), bloom: uniform(0.8), vignette: uniform(0.75), damage: uniform(0), desat: uniform(0), fade: uniform(0), god: uniform(0), sunUv: uniform(new THREE.Vector2(0.5, 0.5)), aspect: uniform(1), crisp: uniform(0) };
  private cpu: number[] = [];

  constructor(readonly renderer: THREE.WebGPURenderer) {
    const tier = (this.tier = pickTier());
    const { scene, camera } = this;
    if (q.get('places') !== '0') {
      keepPlaces(scene, renderer);
      shortLists(renderer, scene);
      (window as any).__places = walks; // (for checks: docs/v3/checks/script.mjs --ab)
    }
    // far bodies drawn as one: it hangs in the scene from the start, so that its program is there when they are
    if (share.crowdFrom < Infinity && bunching()) {
      const rows = Array.from({ length: PLACES * ROW }, () => new THREE.Vector4());
      const crowd = new Crowd(crowdMaterial(rows, BONES.length) as unknown as THREE.Material, rows, BONES.length);
      scene.add(crowd.mesh);
      gatherCrowd(crowd);
    }
    frame.targets = tier.screen === 'one';
    if (tier.clustered) renderer.lighting = new ClusteredLighting(256, 32, 24, 32);
    else if (tier.screen === 'none' && !q.has('noloop')) renderer.lighting = new LampLighting(tier.lamps + 1); // (and the talk's reflector)

    haze.layers = q.has('nohaze') ? 0 : tier.screen === 'none' ? 3 : 5; // (before any material is built)
    scene.backgroundNode = skyBackground();
    // aerial perspective, in every material that takes fog
    scene.fogNode = Fn(() => {
      const f = fogAmount(positionWorld, cameraPosition);
      return vec4(mix(output.rgb, f.rgb, f.a), output.a);
    })();

    const { sun, shadows } = makeSun(tier.shadows);
    this.shadows = shadows;
    this.shadowFocus = shadows.focus;
    scene.add(sun, sun.target, new MesaAmbient());
    this.lamps = new Lamps(scene, tier.lamps);

    // the frame
    const pipeline = (this.pipeline = new THREE.RenderPipeline(renderer));
    const scenePass = pass(scene, camera, tier.screen === 'none' ? { samples: tier.samples } : {});
    let hdr: any = scenePass;
    // (a direction is well served by 4 bytes a pixel, not 8)
    if (tier.screen === 'one') scenePass.getTexture('normal').type = THREE.UnsignedByteType;
    const up = tier.screen === 'one' && !q.has('notraa') && !q.has('traa');
    if (tier.screen === 'one') this.sized.push((k, w, h) => scenePass.setResolutionScale(k).setSize(w, h));
    let skyDepth: any = null;
    const occlusion = (depth: any, normal: any) => {
      const occ = ao(depth, normal, camera);
      occ.resolutionScale = 0.5;
      if (tier.screen === 'one') this.sized.push((k) => (occ.resolutionScale = 0.5 * k));
      occ.useTemporalFiltering = !q.has('notraa');
      occ.radius.value = 1.2;
      occ.thickness.value = 1.5;
      return occ.getTextureNode().sample(screenUV).r;
    };
    if (tier.screen === 'two') {
      // depth, normal and velocity first: occlusion then falls on indirect light only, as it should
      const pre = pass(scene, camera);
      pre.setMRT(mrt({ output: packNormalToRGB(normalView), velocity }));
      pre.transparent = false; // glows, water and dust have no depth to give
      const preDepth = pre.getTextureNode('depth');
      if (!q.has('noao')) scenePass.contextNode = builtinAOContext(occlusion(preDepth, sample((uv: any) => unpackRGBToNormal(pre.getTextureNode().sample(uv)))));
      if (!q.has('notraa')) hdr = traa(scenePass, preDepth, pre.getTextureNode('velocity'), camera);
      skyDepth = preDepth;
    } else if (tier.screen === 'one') {
      // the scene itself writes normal and velocity beside its colour; occlusion is laid over the lit
      // picture, fading out of what the sun or a lamp lights brightly (the cheap road: no second pass)
      // The normal's alpha is a veil: solid things write 0, and whatever is drawn over them without
      // depth (dust, smoke, the river) adds its own coverage there. Occlusion belongs to the ground
      // underneath, so it fades out under the veil instead of blackening a pale puff of dust.
      // (three blends only the colour target unless told: without this a puff of dust overwrote the
      // normal under it with nothing, and occlusion drew every puff as a dark disc)
      // Motion too belongs to what is underneath: a lantern's halo wrote "nothing moves here" over the
      // sign behind it, and as the view turned the sign left copies of its letters across the halo.
      // (its fourth part is how much of it counts: 1 for a thing, 0 for a glow, added light or dust)
      const motion = Fn((_: any, { material }: any) => (material.blending === THREE.AdditiveBlending || material.blending === THREE.CustomBlending ? vec4(0) : vec4(velocity, 0, 1)));
      const targets = mrt({ output, normal: veiledNormal(normalView), velocity: motion() });
      targets.setBlendMode('normal', new THREE.BlendMode(THREE.MaterialBlending));
      targets.setBlendMode('velocity', new THREE.BlendMode(THREE.MaterialBlending));
      scenePass.setMRT(targets);
      const depth = scenePass.getTextureNode('depth');
      skyDepth = depth;
      const lit: any = scenePass.getTextureNode('output');
      hdr = lit;
      if (!q.has('noao')) {
        const nrm: any = scenePass.getTextureNode('normal');
        // a veiled normal was scaled down by what covers it; dividing the veil out restores it
        const occ = occlusion(depth, sample((uv: any) => {
          const t = nrm.sample(uv);
          return unpackRGBToNormal(t.rgb.div(max(float(1).sub(t.a), 0.02)));
        }));
        const luma = dot(lit.rgb, vec3(0.3, 0.5, 0.2));
        hdr = vec4(lit.rgb.mul(mix(occ, float(1), max(smoothstep(0.35, 1.6, luma).mul(0.75), nrm.a))), lit.a);
      }
      if (up) {
        const lightNow = hdr;
        const small: any = rtt(Fn(() => vec4(toTones(lightNow.rgb), 1))(), null, null, { depthBuffer: false });
        const rebuilt = rebuild(small, depth, scenePass.getTextureNode('velocity'), camera);
        for (const p of [small, rebuilt.motion]) this.sized.push((k, w, h) => p.setResolutionScale(k).setSize(w, h));
        hdr = rebuilt.getTextureNode();
      }
      else if (!q.has('notraa')) hdr = traa(hdr, depth, scenePass.getTextureNode('velocity'), camera);
    }
    this.scenePass = scenePass;
    const thrift = up && !q.has('nothrift');
    const glow = thrift ? glowOf(hdr, 0.22, 0.7, 1.15) : share.shortGlow && !up ? shortGlow(scenePass.getTextureNode(), 0.22, 0.7, 1.15) : bloom(up ? Fn(() => vec4(toLight(hdr.rgb), 1))() : hdr, 0.22, 0.7, 1.15);
    const u = this.u;
    // Shafts of sun: from each pixel, walk toward the sun on the screen and count how much of the way
    // is open sky. Whatever stands between (a butte, a roofline, a rider) cuts its shape out of the glow.
    const shafts = Fn(() => {
      const rays = float(0).toVar();
      If(u.god.greaterThan(0.002), () => {
        const asp = vec2(u.aspect, 1);
        const dv = u.sunUv.sub(screenUV);
        const jit = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453));
        const acc = float(0).toVar();
        const w = float(1).toVar();
        const ws = float(0).toVar();
        Loop(24, ({ i }: any) => {
          const at = screenUV.add(dv.mul(float(i).add(jit).div(24)).mul(0.96));
          const open = smoothstep(0.999985, 0.999999, skyDepth.sample(at).r);
          acc.addAssign(open.mul(w).mul(fall(0.0, 0.42, length(at.sub(u.sunUv).mul(asp)))));
          ws.addAssign(w);
          w.mulAssign(0.965);
        });
        rays.assign(acc.div(ws).mul(fall(0.1, 1.1, length(dv.mul(asp)))).mul(u.god));
      });
      return rays;
    });
    // (a pass of its own, and a small one, only while the camera faces the sun: light in dust has no edges)
    const rays = thrift ? whenWanted(vec4(shafts(), 0, 0, 1), 0.25, () => u.god.value > 0.002, { format: THREE.RedFormat }) : null;
    const softRays = () => {
      const px = vec2(1).div(vec2(rays.size()));
      const at = (x: number, y: number) => rays.sample(screenUV.add(px.mul(vec2(x, y)))).r;
      return at(-1, -0.5).add(at(0.5, -1)).add(at(1, 0.5)).add(at(-0.5, 1)).mul(0.25);
    };
    const throughGlass = () => throughLens(up ? crisp(hdr, screenUV, u.crisp) : hdr.rgb, scenePass.getTextureNode('output'), scenePass.getTextureNode('depth'));
    // (and the lens only while a scene has set it on something)
    const glass = thrift ? whenWanted(vec4(throughGlass(), 1), 1, () => lens.at.value > 0.001) : null;
    const graded = Fn(([grain]: any) => {
      let seen: any;
      if (thrift) {
        seen = crisp(hdr, screenUV, u.crisp).toVar();
        If(lens.at.greaterThan(0.001), () => {
          seen.assign(glass.sample(screenUV).rgb);
        });
      } else seen = throughGlass();
      const lin = seen.add(glow.rgb.mul(u.bloom.div(0.8))).toVar();
      if (skyDepth) lin.addAssign(vec3(1.0, 0.62, 0.26).mul(thrift ? softRays() : shafts()).mul(0.7));
      const col = lin.mul(u.exposure.mul(0.58)).toVar();
      // tone map with hue kept: map the peak channel, scale the others
      const peak = max(col.r, max(col.g, col.b));
      col.assign(mix(filmic(col), col.mul(filmic(peak).div(max(peak, 1e-4))), 0.55));
      // grade: purple shadows, gold highlights, a little extra punch
      const l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col.assign(mix(vec3(l), col, 1.1));
      col.addAssign(vec3(0.01, 0, 0.0225).mul(float(1).sub(smoothstep(0, 0.35, l))));
      col.mulAssign(mix(vec3(1), vec3(1.05, 1, 0.92), smoothstep(0.4, 1, l)));
      // Contrast. In the dark tones it goes by brightness, with the hue kept: bent channel by
      // channel, a dark red lost what green it had and kept its blue, every wall in shade went
      // magenta and a third darker than its painting, and the roof of a cave was crushed to one
      // plum. In the light tones it stays by channel, which is what makes sunlit rock a deep red.
      const byChannel = col.mul(col).mul(col.mul(-2).add(3));
      const lc = dot(col, vec3(0.2126, 0.7152, 0.0722));
      const byLight = col.mul(lc.mul(lc.mul(-2).add(3)));
      const dark = float(1).sub(smoothstep(0.16, 0.42, lc));
      col.assign(mix(col, mix(byChannel, byLight, dark), 0.5));
      // The top of the range is used: the brightest tenth of the picture (the sun's edge on a cloud,
      // a lit window, a rim of rock) is carried on up to white. The curve above tops out near 0.9,
      // and with nothing brighter than that no frame had a brightest point.
      const hi = max(dot(col, vec3(0.2126, 0.7152, 0.0722)).sub(0.66), 0);
      col.mulAssign(hi.add(1));
      // hurt and death
      const l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col.assign(mix(col, vec3(l2).mul(vec3(1, 0.9, 0.86)), u.desat));
      const p = screenUV.sub(0.5);
      const r2 = dot(p, p);
      col.mulAssign(float(1).sub(r2.mul(u.vignette)));
      col.assign(mix(col, vec3(0.55, 0.02, 0), clamp(r2.mul(2.6), 0, 1).mul(u.damage)));
      const g = fract(sin(dot(screenCoordinate.xy.add(fract(air.time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453));
      // enough to break banding in the dark; more only where the picture is bright enough to hide it
      col.addAssign(g.sub(0.5).mul(dot(col, vec3(0.3, 0.5, 0.2)).mul(0.012).add(0.005)).mul(grain));
      col.mulAssign(float(1).sub(u.fade));
      return vec4(max(col, 0), 1);
    });
    // The phone's edges are smoothed twice. Its four samples are averaged while the picture is
    // still in light, not in tones: a sunlit coat against a wall in shade is ten to one, the
    // average of an edge pixel is the coat's, and every outline in the sun was a staircase one
    // pixel to the step (the critic's "stair-step edges on the hero"). So the finished picture,
    // in tones, is gone over once more for its edges. (?nofxaa: without.)
    if (tier.screen === 'none' && !q.has('nofxaa')) {
      const toned = graded(0);
      // (in tones: eight bits do)
      const smooth = fxaa(rtt(vec4(pow(toned.rgb, vec3(1 / 2.2)), 1), null, null, { type: THREE.UnsignedByteType, depthBuffer: false }));
      // (the grain that breaks banding goes on after: laid on before, every speck of it is an edge)
      const out = pow(max(smooth.rgb, 0), vec3(2.2));
      const g = fract(sin(dot(screenCoordinate.xy.add(fract(air.time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453));
      pipeline.outputNode = vec4(max(out.add(g.sub(0.5).mul(dot(out, vec3(0.3, 0.5, 0.2)).mul(0.012).add(0.005)).mul(float(1).sub(u.fade))), 0), 1);
    } else pipeline.outputNode = graded(1);

    // ?cost: what each frame costs by pass and by source (cost.ts)
    if (q.has('cost')) this.cost = new CostMeter(renderer, camera, shadows);
    this.stat.backend = renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
    this.stat.tier = tier.name;
    (window as any).__base = this.stat;
    this.resize();
  }

  /** Call when the canvas' CSS size or the render scale changes. */
  /** How much sky a point sees (the baked probe): 0 underground, 1 in the open. For looking into a place's light. */
  skyAt(x: number, y: number, z: number): number {
    return skyAtPoint(_sun.set(x, y, z));
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const cw = canvas.clientWidth || innerWidth;
    const ch = canvas.clientHeight || innerHeight;
    const inside = this.tier.screen === 'one';
    const dpr = Math.min(devicePixelRatio || 1, this.tier.maxDpr);
    const small = dpr * this.resScale;
    const [w, h] = inside ? deskSize(cw, ch, dpr) : [Math.max(2, Math.round(cw * small)), Math.max(2, Math.round(ch * small))];
    const share = inside ? shareFor(w, h, budget) * this.resScale : 1;
    if (w === this.canvasW && h === this.canvasH && share === this.share) return;
    this.share = share;
    // (sized now and not as they are drawn: the first frame's step to the side is reckoned in their pixels)
    for (const f of this.sized) f(share, w, h);
    // (drawn at the window's own size it is as sharp as it should be)
    this.u.crisp.value = 0.6 * Math.min(1, (1 - share) / 0.35);
    this.width = Math.floor(w * share);
    this.height = Math.floor(h * share);
    if (w === this.canvasW && h === this.canvasH) return;
    this.canvasW = w;
    this.canvasH = h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Things the game adds to the scene know nothing of the base. Every so often:
   * whatever is on a shadow layer casts, everything receives, the effects'
   * point cloud gets its quads.
   */
  private adopt(): void {
    this.adopting.go(share.adoptIn);
    for (const [parent, pts] of this.twins) {
      parent.add(particleTwin(pts));
      pts.visible = false;
    }
    this.twins.length = 0;
    this.stat.unported = unported.size;
  }
  private readonly twins: [THREE.Object3D, THREE.Points][] = [];
  private readonly adopting = new Round(this.scene, (o: any) => {
    if (!o.isMesh && !o.isPoints) return;
    const mat = o.material;
    o.castShadow = (o.layers.mask & CASTS) !== 0 && !(mat && mat.transparent);
    o.receiveShadow = true;
    if (!o.isPoints || !mat || !mat.isShaderMaterial || o.userData.based) return;
    // (taken away since the round began: it is met again when it is back)
    if (!o.parent) return;
    o.userData.based = true;
    this.twins.push([o.parent, o]);
  });

  /** The eye's opening: 1 under the sky, more underground. */
  /** The head of whoever a talk's close-up is on, or null: the base holds a reflector to the face. */
  portrait: THREE.Vector3 | null = null;
  /** The game says where the floor under a point is; the lamp pools are baked onto it. */
  set floorUnder(f: (p: THREE.Vector3) => number | null) {
    this.lamps.floorUnder = f;
    this.floorOf = f;
  }
  private floorOf: ((p: THREE.Vector3) => number | null) | null = null;

  // A soft shade on the ground under every figure near the camera. The sun's shadow seats a figure
  // in the sun, and the evening glow's in a cliff's shade; where only lamps light a place (the
  // Hollow, a mine) nothing casts, and people stood on the ground like cut-outs laid on a picture.
  private feet = (() => {
    const g = new THREE.CircleGeometry(1, 20);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    m.colorNode = vec3(0.05, 0.02, 0.05);
    g.setAttribute('k', new THREE.InstancedBufferAttribute(new Float32Array(16), 1));
    m.opacityNode = float(1).sub(smoothstep(0.05, 1, length(positionGeometry.xz))).mul(attribute('k', 'float'));
    m.polygonOffset = true;
    m.polygonOffsetFactor = -3;
    m.polygonOffsetUnits = -3;
    const mesh = new THREE.InstancedMesh(g, m, 16);
    mesh.frustumCulled = false;
    // Three sizes the uniform from instanceMatrix.count (capacity), not mesh.count.
    mesh.instanceMatrix.setUsage(THREE.StreamDrawUsage);
    mesh.renderOrder = 1;
    mesh.name = 'feet';
    return mesh;
  })();
  private readonly footRows: number[][] = [];
  /** What of the built world is held where (render/letgo.ts); the game sets it. */
  keep: WorldKeep | null = null;
  /** The game says whether something close by stands between a point and the sun. */
  sunBlocked: ((p: THREE.Vector3) => boolean) | null = null;
  // Someone who stands in the shade of a house has no sun to block, and so no shadow: on a street
  // half in the sun, the posts had long ones and the people none. But the bright sky low in the west
  // still comes from one side, and a body stands in its way. So where something near has taken the
  // sun, a figure lays a long soft shade the same way, fading as it goes.
  private lee = (() => {
    const g = new THREE.PlaneGeometry(1, 1, 1, 5);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, 0.5);
    g.setAttribute('k', new THREE.InstancedBufferAttribute(new Float32Array(16), 1));
    g.setAttribute('bow', new THREE.InstancedBufferAttribute(new Float32Array(16), 1));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    m.colorNode = vec3(0.06, 0.02, 0.05);
    const z = positionGeometry.z;
    // bent to the ground at its middle too: laid straight, a hump of ground cut it off short
    m.positionNode = positionLocal.add(vec3(0, attribute('bow', 'float').mul(z).mul(float(1).sub(z)).mul(4), 0));
    // (narrow at the boots, broad at the shoulder, softer all the way out)
    const side = positionGeometry.x.abs().mul(2);
    const edge = mix(float(0.42), float(0.72), smoothstep(0, 0.6, z));
    m.opacityNode = float(1).sub(smoothstep(edge.mul(float(0.3).sub(z.mul(0.3))), edge.add(z.mul(0.25)).add(0.06), side)).mul(float(1).sub(smoothstep(0.08, 0.95, z))).mul(smoothstep(0, 0.04, z)).mul(attribute('k', 'float'));
    m.polygonOffset = true;
    m.polygonOffsetFactor = -3;
    m.polygonOffsetUnits = -3;
    const mesh = new THREE.InstancedMesh(g, m, 16);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.StreamDrawUsage);
    mesh.renderOrder = 1;
    mesh.name = 'lee';
    return mesh;
  })();
  /** By body: how much of its shade in the lee is laid now, and what it is easing to. */
  private leeOf = new Map<number, { k: number; to: number; due: number; rise: number; bow: number }>();
  /** How long this frame is, seconds. */
  private dt = 1 / 60;

  private placeLee(n: number, id: number, x: number, y: number, z: number, half: number, fade: number): void {
    let l = this.leeOf.get(id);
    if (!l) this.leeOf.set(id, (l = { k: 0, to: 0, due: 0, rise: 0, bow: 0 }));
    const L = 6;
    const h = Math.hypot(SUN_DIR.x, SUN_DIR.z);
    const dx = -SUN_DIR.x / h;
    const dz = -SUN_DIR.z / h;
    // (a ray or two for one body every quarter of a second)
    if (this.stat.frames >= l.due) {
      l.due = this.stat.frames + 14 + (id % 5);
      // (a mesa's shade by the line the sun reaches down to: the ray looks 40 m, and most of the
      // country in shade has its mesa further off than that)
      // (and fainter there: the ground is dark already, and at full strength it lay like a black plank)
      l.to = skyAtPoint(_footP.set(x, y + 1, z)) <= 0.25 ? 0 : inMesaShade(x, y, z) ? 0.6 : this.sunBlocked?.(_footP.set(x, y + 0.45, z)) ? 1 : 0;
      // laid along the ground as it lies: from the feet, over its middle, to where its far end comes down
      if (l.to) {
        const fall = (t: number, most: number) => THREE.MathUtils.clamp((this.floorOf?.(_footP.set(x + dx * L * t, y + 1.6, z + dz * L * t)) ?? y) - y, -most, most);
        l.rise = fall(1, 1.2);
        l.bow = fall(0.5, 1) - l.rise / 2;
      }
    }
    l.k += (l.to - l.k) * (1 - Math.exp(-7.7 * this.dt));
    const at = this.lee.geometry.attributes.k;
    if (l.k < 0.02 || fade < 0.02) {
      at.setX(n, 0);
      this.lee.setMatrixAt(n, _footM.makeScale(0, 0, 0));
      return;
    }
    const w = THREE.MathUtils.clamp(half * 2.8, 1.15, 3);
    // x across, z along (its columns are where each axis goes)
    _footM.set(dz * w, 0, dx * L, x, 0, 1, l.rise, y + 0.035, -dx * w, 0, dz * L, z, 0, 0, 0, 1);
    this.lee.setMatrixAt(n, _footM);
    at.setX(n, 0.55 * l.k * fade);
    this.lee.geometry.attributes.bow.setX(n, l.bow);
  }
  private placeFeet(): void {
    const cam = this.camera.position;
    // (rows kept from frame to frame)
    const near = this.footRows;
    let rows = 0;
    const k = this.feet.geometry.attributes.k;
    for (let i = 0; i < footprints.length; i += 5) {
      const d = Math.hypot(footprints[i] - cam.x, footprints[i + 1] - cam.y, footprints[i + 2] - cam.z);
      if (d > 45) continue;
      const r = (near[rows++] ??= [0.5, 0.5, 0.5, 0.5, 0.5, 0]);
      r[0] = d;
      for (let j = 0; j < 5; j++) r[j + 1] = footprints[i + j];
    }
    for (let i = rows; i < near.length; i++) near[i][0] = Infinity;
    near.sort(nearer);
    let n = 0;
    for (let i = 0; i < rows && n < 16; i++) {
      const row = near[i];
      const d = row[0], x = row[1], y = row[2], z = row[3], half = row[4], id = row[5];
      const floor = this.floorOf ? this.floorOf(_footP.set(x, y + 0.6, z)) : null;
      const fy = floor ?? y;
      const up = y - fy; // how far the lowest bone is off the floor: a jump, a fall
      if (up > 2.5 || up < -1) continue;
      // smaller and fainter the higher it is, and gone before it is too far to matter
      const r = THREE.MathUtils.clamp(half * 1.3 + 0.2, 0.42, 1.8) * (1 - Math.max(up, 0) / 2.5) * (1 - THREE.MathUtils.smoothstep(d, 34, 45));
      if (r < 0.05) continue;
      _footM.makeScale(r, 1, r).setPosition(x, fy + 0.03, z);
      // under the sky the sun's own shadow does most of the work
      // (and where a body is too far off to throw one, this does all of it)
      k.setX(n, 0.78 * (1 - (d > share.castTo ? 0.2 : 0.55) * skyAtPoint(_footP.set(x, fy + 1, z))));
      this.feet.setMatrixAt(n, _footM);
      this.placeLee(n++, id, x, fy, z, half, (1 - Math.max(up, 0) / 2.5) * (1 - THREE.MathUtils.smoothstep(d, 34, 45)));
    }
    changedPrefix(k, n);
    changedPrefix(this.lee.geometry.attributes.k, n);
    changedPrefix(this.lee.geometry.attributes.bow, n);
    // Keep the 16-matrix uniform capacity fixed. Only the occupied instances
    // draw, including when the previous frame had more feet than this one.
    this.feet.count = this.lee.count = n;
    changedPrefix(this.feet.instanceMatrix, n);
    changedPrefix(this.lee.instanceMatrix, n);
    if (this.leeOf.size > 200) this.leeOf.clear();
  }
  private eye = 1;
  /** How far the wind gets to the eye: 0 under rock. */
  private blown = 1;
  /** A scene holds the eye at one opening from cut to cut; null: it opens and shuts by itself. */
  heldEye: number | null = null;
  /** What a scene has sharp: metres from the lens (0: everything), and how shallow it is, 0..1. */
  readonly focus = { at: 0, open: 0.5 };
  /** The picture's middle brightness before exposure, metered a few times a second; 0 until the first reading. */
  seen = 0;
  seenTop = 0;
  private scenePass: any = null;
  /** Draws and triangles by pass and source, with ?cost (cost.ts). */
  cost: CostMeter | null = null;
  private meterQuad: any = null;
  private meterTarget: any = null;
  private metering = false;

  /**
   * A light meter: the lit picture drawn very small (each of 16 by 9 cells the mean log brightness of
   * sixteen taps), read back off the card, and its mean kept. A reading arrives a few frames late,
   * which the eye's own slowness hides.
   */
  private meter(): void {
    if (this.metering) return;
    if (!this.meterQuad) {
      const rt = this.scenePass.renderTarget;
      const src = texture(rt.textures.find((t: any) => t.name === 'output') ?? rt.texture);
      let sum: any = float(0);
      for (let i = 0; i < 16; i++) {
        const o = vec2(((i % 4) - 1.5) / 4 / 16, (Math.floor(i / 4) - 1.5) / 4 / 9);
        sum = sum.add(log2(max(dot(src.sample(screenUV.add(o)).rgb, vec3(0.3, 0.5, 0.2)), 0.002)));
      }
      const m = new THREE.NodeMaterial();
      m.outputNode = vec4(vec3(sum.div(16).div(16).add(0.6)), 1);
      this.meterQuad = new THREE.QuadMesh(m);
      this.meterTarget = new THREE.RenderTarget(16, 9, { depthBuffer: false });
    }
    const r: any = this.renderer;
    const was = r.getRenderTarget();
    r.setRenderTarget(this.meterTarget);
    this.meterQuad.render(r);
    r.setRenderTarget(was);
    this.metering = true;
    r.readRenderTargetPixelsAsync(this.meterTarget, 0, 0, 16, 9)
      .then((px: Uint8Array) => {
        let sum = 0;
        // the middle of the frame counts double: that is where the player is looking
        let w = 0;
        const cells: number[] = [];
        for (let y = 0; y < 9; y++)
          for (let x = 0; x < 16; x++) {
            const k = x > 3 && x < 12 && y > 1 && y < 7 ? 2 : 1;
            const v = (px[(y * 16 + x) * 4] / 255 - 0.6) * 16;
            cells.push(v);
            sum += v * k;
            w += k;
          }
        cells.sort((a, b) => a - b);
        this.seen = Math.pow(2, sum / w);
        // the bright end: the mean of the brightest eighth of the picture
        let top = 0;
        for (let i = 126; i < 144; i++) top += cells[i] / 18;
        this.seenTop = Math.pow(2, top);
      })
      .catch(() => (this.seen = 0))
      .finally(() => (this.metering = false));
  }

  render(dt: number, time: number): void {
    const t0 = this.prepare(dt, time);
    this.draw(t0);
  }

  /** Compile after posing the camera, lamps, bodies and their shadows. Compiling
   * against the canvas or in sRGB misses the pipelines used by the scene. */
  async firstRender(dt: number, time: number): Promise<void> {
    this.prepare(dt, time);
    const r = this.renderer;
    const queue = r.backend.device?.queue;
    const start = performance.now();
    let result = 'fallback';
    if (queue && this.scenePass.compileAsync) {
      const output = r.outputColorSpace;
      try {
        // Match RenderPipeline.render while PassNode binds its own target.
        r.outputColorSpace = THREE.ColorManagement.workingColorSpace;
        await this.scenePass.compileAsync(r);
        result = 'ready';
      } catch (error) {
        console.warn('Compiling on first draw instead', error);
      } finally {
        r.outputColorSpace = output;
        // Precompilation can visit the shadow nodes without drawing a map.
        this.shadows.farDirty = true;
      }
    }
    performance.measure('startup:shaders', { start, detail: result });
    performance.mark('boot:warm end');
    performance.mark('boot:first render');
    this.draw(performance.now());
    performance.mark('boot:submitted');
    // Do not advance the train or dismiss the title ahead of the first picture.
    if (queue) await queue.onSubmittedWorkDone();
    performance.mark('boot:gpu ready');
  }

  private prepare(dt: number, time: number): number {
    this.dt = dt;
    atmo.uTime.value = time;
    // (over a second, so the dust thins as he walks in and does not go out like a lamp)
    this.blown += (THREE.MathUtils.smoothstep(skyAtPoint(this.camera.position), 0.02, 0.16) - this.blown) * Math.min(1, dt * 1.5);
    syncAir(this.blown);
    placeHaze(this.camera.position);
    syncProbe();
    this.lamps.update(dt, this.camera.position, time);
    this.lamps.portrait(this.portrait, this.camera, dt);
    if (share.adoptIn > 1 || this.stat.frames % 20 === 0) this.adopt();
    const { u, fx, stat } = this;
    // The eye opens up underground: where the camera sees no sky the exposure rises, over a couple
    // of seconds, so a mine lit by a few lamps reads without the lamps having to be floodlights.
    const dark = 1 - THREE.MathUtils.smoothstep(skyAtPoint(this.camera.position), 0.02, 0.3);
    fxLight.value = 1 - dark * 0.65;
    // How far is read off the picture itself (see `meter`): a station full of lamps on pale sand
    // needs no help, a dark machine room needs a lot.
    // The middle of the picture is brought toward a key, unless that would burn its bright end out.
    const open =
      this.seen > 0
        ? THREE.MathUtils.clamp(Math.min(0.16 / (this.seen * fx.exposure), 0.24 / (this.seenTop * fx.exposure)), 0.65, 1.7)
        : 1.6;
    // Under the sky the eye stops down a little for a picture that is nearly all sunlit sand (a
    // mesa top, a rim): it came out a third brighter than its painting, the path lost in the
    // ground. Never in a dust storm, which is meant to be a bright veil.
    const day = this.seen > 0 ? 1 - (1 - THREE.MathUtils.clamp(0.42 / (this.seen * fx.exposure), 0.66, 1)) * (1 - Math.min(1, air.dust.value * 2)) : 1;
    this.eye += ((1 + dark * (open - 1)) * (1 + (1 - dark) * (day - 1)) - this.eye) * Math.min(1, dt * 1.5);
    if (this.heldEye !== null) this.eye = this.heldEye;
    u.exposure.value = fx.exposure * this.eye;
    lens.at.value = this.focus.at;
    lens.open.value = this.focus.open;
    lens.near.value = this.camera.near;
    lens.far.value = this.camera.far;
    lens.aspect.value = this.width / Math.max(1, this.height);
    u.bloom.value = fx.bloom;
    u.vignette.value = fx.vignette;
    u.damage.value = fx.damage;
    u.desat.value = fx.desat;
    u.fade.value = fx.fade;
    // the sun's place on the screen, and how squarely the camera faces it
    _sun.copy(SUN_DIR).multiplyScalar(1000).add(this.camera.position).project(this.camera);
    const facing = this.camera.getWorldDirection(_fwd).dot(SUN_DIR);
    u.god.value = facing > 0.05 && _sun.z < 1 ? fx.god * THREE.MathUtils.smoothstep(facing, 0.05, 0.45) : 0;
    u.sunUv.value.set(_sun.x * 0.5 + 0.5, 0.5 - _sun.y * 0.5);
    u.aspect.value = this.width / Math.max(1, this.height);
    const t0 = performance.now();
    // far blocks drawn whole leave the picture when their box is out of the view (blocks.ts)
    if (!q.has('nosee')) {
      const cam = this.camera;
      cam.updateMatrixWorld();
      _view.setFromProjectionMatrix(_vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem);
      Blocks.seeAll(_view);
      seeFarland(_view);
    }
    // the skinned bodies culled by a bound about their bones (render/movers.ts)
    if (!q.has('nobound')) {
      keyHere(this.shadowFocus, stat.frames, dt);
      boundMovers(this.scene, stat.frames, dt);
      if (!this.feet.parent) this.scene.add(this.feet, this.lee);
      this.placeFeet();
    }
    return t0;
  }

  private draw(t0: number): void {
    const stat = this.stat;
    this.cost?.begin();
    this.pipeline.render();
    if (import.meta.env.DEV) checkDetached(this.renderer, this.scene, t0 / 1000);
    this.keep?.update(this.renderer, t0 / 1000);
    if (stat.frames % 8 === 4) this.meter();
    this.cost?.end();
    this.cpu.push(performance.now() - t0);
    if (this.cpu.length > 120) this.cpu.shift();
    const info: any = this.renderer.info.render;
    stat.draws = info.drawCalls;
    stat.tris = info.triangles;
    stat.lamps = this.lamps.live;
    stat.frames++;
    if (stat.frames % 30 === 0) stat.cpu = [...this.cpu].sort((a, b) => a - b)[this.cpu.length >> 1];
  }
}

let ready: THREE.WebGPURenderer | null = null;

/** Ready the renderer (it starts asynchronously); main.ts waits for it before the game or the fly camera starts. */
export async function installBase(canvas: HTMLCanvasElement): Promise<void> {
  setTier(pickTier().name === 'phone');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: q.has('gl'), powerPreference: 'high-performance' });
  await renderer.init();
  if (q.get('lean') !== '0') lean(renderer);
  if (q.get('still') !== '0') (window as any).__still = still(renderer, '188', [modelNormalMatrix, modelWorldMatrixInverse], textureMatrix);
  if (!q.has('nobunch')) drawInBunches(renderer);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  installPorts(renderer);
  surface.rich = pickTier().name !== 'phone';
  surface.targets = pickTier().screen !== 'none';
  // the phone lights its fixed lamps from the baked map and keeps real lights for what moves or dies
  poolTier.on = q.has('pools') ? q.get('pools') !== '0' : pickTier().name === 'phone';
  litBase.make = litNode;
  litBase.thin = thinNode;
  terrainBase.make = terrainNode;
  keyAir.sky = skyAtPoint;
  keyAir.shaded = inMesaShade;
  // the phone draws far blocks of rock coarser (?farlod=a,b: the error allowed past 75 and 150 m; 0 for none)
  const farlod = (q.get('farlod') ?? '0.15,0.3').split(',').map(Number);
  terrainBase.far = pickTier().name === 'phone' && farlod[0]! > 0 ? { 75: farlod[0]!, 150: farlod[1] ?? farlod[0]! } : null;
  smallBase.per = pickTier().name === 'phone' ? 480 : 1000;
  if (pickTier().screen === 'one') {
    const dpr = Math.min(devicePixelRatio || 1, pickTier().maxDpr);
    const [w, h] = deskSize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, dpr);
    finer(renderer, Math.log2(shareFor(w, h, budget)));
  }
  ready = renderer;
}

/** The game's frame, on the renderer `installBase` readied. */
export function newGfx(): BaseGfx {
  if (!ready) throw new Error('newGfx before installBase');
  return new BaseGfx(ready);
}
