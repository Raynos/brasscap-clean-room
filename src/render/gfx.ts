// Renderer + the post chain: HDR scene -> aerial fog -> god rays -> bloom ->
// filmic grade. Everything renders linear HDR; only the last pass encodes sRGB.
import * as THREE from 'three';
import { atmo, FOG_GLSL, SKY_GLSL, SUN_DIR } from './atmosphere';
import { lighting, lights } from './lit';
import { SunShadows } from './shadows';

export interface Quality {
  /** Upper bound on device pixel ratio. */
  maxDpr: number;
  msaa: number;
  shadowNear: number;
  shadowFar: number;
  bloomLevels: number;
  godRays: boolean;
  /** The near shadow map is redrawn every this many frames (a phone draws it every other one). */
  shadowEvery: number;
}

// (?touch: a desk standing in for a phone gets the phone's picture too, so review shots are honest)
export const isTouch =
  typeof window !== 'undefined' &&
  (navigator.maxTouchPoints > 0 || 'ontouchstart' in window || new URLSearchParams(location.search).has('touch'));

export function pickQuality(): Quality {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  if (isTouch && small) return { maxDpr: 2, msaa: 4, shadowNear: 2048, shadowFar: 2048, bloomLevels: 5, godRays: true, shadowEvery: 2 };
  if (isTouch) return { maxDpr: 1.5, msaa: 4, shadowNear: 2048, shadowFar: 4096, bloomLevels: 5, godRays: true, shadowEvery: 2 };
  return { maxDpr: 2, msaa: 4, shadowNear: 2048, shadowFar: 4096, bloomLevels: 6, godRays: true, shadowEvery: 1 };
}

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

class FsPass {
  private static geo = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    return g;
  })();
  private static cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly mat: THREE.ShaderMaterial;
  private mesh: THREE.Mesh;
  private scene = new THREE.Scene();
  constructor(frag: string, uniforms: Record<string, THREE.IUniform>) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT,
      fragmentShader: frag,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(FsPass.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    r.setRenderTarget(target);
    r.render(this.scene, FsPass.cam);
  }
}

const FOG_FRAG = /* glsl */ `
precision highp float;
${SKY_GLSL}
${FOG_GLSL}
uniform sampler2D tColor;
uniform highp sampler2D tDepth;
uniform mat4 uInvViewProj;
uniform vec3 uCam;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(tColor, vUv);
  float d = texture2D(tDepth, vUv).r;
  float sky = step(0.99999, d);
  vec4 wp = uInvViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  wp /= wp.w;
  vec4 f = bcFogAmount(wp.xyz, uCam);
  vec3 col = mix(c.rgb, f.rgb, f.a * (1.0 - sky));
  // alpha carries the "open sky" mask the god rays march through
  gl_FragColor = vec4(col, sky);
}`;

const GOD_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform vec2 uSunUv;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec2 dv = uSunUv - vUv;
  float distToSun = length(dv * vec2(uAspect, 1.0));
  const int N = 28;
  float acc = 0.0;
  float w = 1.0;
  float wsum = 0.0;
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  for (int i = 0; i < N; i++) {
    float t = (float(i) + jitter) / float(N);
    vec2 uv = vUv + dv * t * 0.96;
    vec4 s = texture2D(tColor, uv);
    float lum = dot(s.rgb, vec3(0.3, 0.5, 0.2));
    float sd = length((uv - uSunUv) * vec2(uAspect, 1.0));
    acc += s.a * max(min(lum, 8.0) - 0.9, 0.0) * w * smoothstep(0.6, 0.0, sd);
    wsum += w;
    w *= 0.965;
  }
  float rays = acc / wsum;
  rays *= smoothstep(1.5, 0.15, distToSun);
  gl_FragColor = vec4(vec3(rays), 1.0);
}`;

const DOWN_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb * 4.0;
  c += texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.125;
  if (uThreshold > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    float k = max(l - uThreshold, 0.0);
    c *= k / max(l, 1e-4);
    c = min(c, vec3(24.0));
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const UP_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tAdd;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tColor, vUv + uTexel * vec2(-2.0, 0.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(2.0, 0.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(0.0, -2.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(0.0, 2.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 2.0;
  c += texture2D(tColor, vUv + uTexel * vec2(1.0, -1.0)).rgb * 2.0;
  c += texture2D(tColor, vUv + uTexel * vec2(-1.0, 1.0)).rgb * 2.0;
  c += texture2D(tColor, vUv + uTexel * vec2(1.0, 1.0)).rgb * 2.0;
  c /= 12.0;
  gl_FragColor = vec4(c + texture2D(tAdd, vUv).rgb, 1.0);
}`;

const FINAL_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform sampler2D tGod;
uniform float uBloom;
uniform float uGod;
uniform float uExposure;
uniform float uTime;
uniform float uVignette;
uniform float uDamage;      // red edge pulse when hurt
uniform float uDesat;       // 1 = near death / dead
uniform float uFade;        // fade to black
uniform vec2 uRes;
varying vec2 vUv;

vec3 filmic(vec3 x) {
  // ACES fit (Narkowicz), applied on a slightly desaturated axis so hot golds keep their hue
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
void main() {
  vec3 col = texture2D(tColor, vUv).rgb;
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  float god = texture2D(tGod, vUv).r;
  col += bloom * uBloom;
  col += vec3(1.0, 0.62, 0.26) * god * uGod;
  col *= uExposure;

  // tone map with hue preservation: map the peak channel, scale the others
  float peak = max(col.r, max(col.g, col.b));
  vec3 mapped = filmic(col);
  float mp = filmic(vec3(peak)).r;
  vec3 hueKeep = col * (mp / max(peak, 1e-4));
  col = mix(mapped, hueKeep, 0.55);

  // grade: purple shadows, gold highlights, a little extra punch
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, 1.14);
  col += vec3(0.022, 0.0, 0.05) * (1.0 - smoothstep(0.0, 0.35, l));
  col *= mix(vec3(1.0), vec3(1.05, 1.0, 0.92), smoothstep(0.4, 1.0, l));
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);

  // hurt + death
  float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, vec3(l2) * vec3(1.0, 0.9, 0.86), uDesat);

  vec2 q = vUv - 0.5;
  float vig = 1.0 - dot(q, q) * uVignette;
  col *= vig;
  col = mix(col, vec3(0.55, 0.02, 0.0), clamp(dot(q, q) * 2.6, 0.0, 1.0) * uDamage);

  // grain
  float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) * 0.018;
  col *= 1.0 - uFade;

  col = max(col, 0.0);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * The render base takes over here (src/base): when it has set `make`, `new Gfx`
 * hands back the base's frame, which has the same fields and calls.
 */
export const gfxBase: { make: ((canvas: HTMLCanvasElement) => unknown) | null } = { make: null };

export class Gfx {
  readonly renderer!: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.12, 1600);
  readonly quality!: Quality;
  readonly shadows!: SunShadows;
  /** Point the near shadow map follows (usually the player). */
  readonly shadowFocus = new THREE.Vector3();
  width = 1;
  height = 1;
  /** Multiplier on top of the capped DPR; lowered automatically if frames run long. */
  resScale = 1;

  private rtScene!: THREE.WebGLRenderTarget;
  private rtFog!: THREE.WebGLRenderTarget;
  private rtGod!: THREE.WebGLRenderTarget;
  private bloomDown: THREE.WebGLRenderTarget[] = [];
  private bloomUp: THREE.WebGLRenderTarget[] = [];
  private fogPass!: FsPass;
  private godPass!: FsPass;
  private downPass!: FsPass;
  private upPass!: FsPass;
  private finalPass!: FsPass;
  private black!: THREE.DataTexture;
  private tmpV = new THREE.Vector3();
  private vp = new THREE.Matrix4();

  /** Final-pass controls driven by the game. */
  readonly fx = { exposure: 1.0, bloom: 0.8, god: 0.28, vignette: 0.75, damage: 0, desat: 0, fade: 0 };

  constructor(canvas: HTMLCanvasElement) {
    if (gfxBase.make) return gfxBase.make(canvas) as Gfx;
    this.quality = pickQuality();
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.autoClear = true;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.info.autoReset = false;

    this.shadows = new SunShadows(this.quality.shadowNear, this.quality.shadowFar);
    this.shadows.every = this.quality.shadowEvery;

    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;

    this.fogPass = new FsPass(FOG_FRAG, {
      tColor: { value: null },
      tDepth: { value: null },
      uInvViewProj: { value: new THREE.Matrix4() },
      uCam: { value: new THREE.Vector3() },
      uSunDir: atmo.uSunDir,
      uTime: atmo.uTime,
      uDust: atmo.uDust,
      uFogDensity: atmo.uFogDensity,
    });
    this.godPass = new FsPass(GOD_FRAG, {
      tColor: { value: null },
      uSunUv: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
    });
    this.downPass = new FsPass(DOWN_FRAG, {
      tColor: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uThreshold: { value: 0 },
    });
    this.upPass = new FsPass(UP_FRAG, {
      tColor: { value: null },
      tAdd: { value: null },
      uTexel: { value: new THREE.Vector2() },
    });
    this.finalPass = new FsPass(FINAL_FRAG, {
      tColor: { value: null },
      tBloom: { value: null },
      tGod: { value: null },
      uBloom: { value: 1 },
      uGod: { value: 1 },
      uExposure: { value: 1 },
      uTime: atmo.uTime,
      uVignette: { value: 0.8 },
      uDamage: { value: 0 },
      uDesat: { value: 0 },
      uFade: { value: 0 },
      uRes: { value: new THREE.Vector2() },
    });
    this.resize();
  }

  /** Call when the canvas' CSS size or the render scale changes. */
  resize(): void {
    const canvas = this.renderer.domElement;
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resScale;
    const w = Math.max(2, Math.round(cw * dpr));
    const h = Math.max(2, Math.round(ch * dpr));
    if (w === this.width && h === this.height && this.rtScene) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false } as const;
    this.rtScene?.dispose();
    this.rtFog?.dispose();
    this.rtGod?.dispose();
    this.bloomDown.forEach((t) => t.dispose());
    this.bloomUp.forEach((t) => t.dispose());

    this.rtScene = new THREE.WebGLRenderTarget(w, h, { ...hdr, samples: this.quality.msaa, depthBuffer: true });
    this.rtScene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rtScene.texture.minFilter = THREE.LinearFilter;
    this.rtFog = new THREE.WebGLRenderTarget(w, h, { ...hdr, depthBuffer: false });
    this.rtGod = new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), { ...hdr, depthBuffer: false });
    this.bloomDown = [];
    this.bloomUp = [];
    let bw = w;
    let bh = h;
    for (let i = 0; i < this.quality.bloomLevels; i++) {
      bw = Math.max(2, Math.ceil(bw / 2));
      bh = Math.max(2, Math.ceil(bh / 2));
      this.bloomDown.push(new THREE.WebGLRenderTarget(bw, bh, { ...hdr, depthBuffer: false }));
      this.bloomUp.push(new THREE.WebGLRenderTarget(bw, bh, { ...hdr, depthBuffer: false }));
    }
  }

  render(dt: number, time: number): void {
    const r = this.renderer;
    atmo.uTime.value = time;
    lights.update(dt, this.camera.position, time);
    this.camera.updateMatrixWorld();
    r.info.reset();

    this.shadows.render(r, this.scene, this.shadowFocus);

    // 1. scene
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(this.scene, this.camera);

    // 2. aerial fog
    const fu = this.fogPass.mat.uniforms;
    fu.tColor!.value = this.rtScene.texture;
    fu.tDepth!.value = this.rtScene.depthTexture;
    this.vp.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    (fu.uInvViewProj!.value as THREE.Matrix4).copy(this.vp).invert();
    (fu.uCam!.value as THREE.Vector3).copy(this.camera.position);
    this.fogPass.render(r, this.rtFog);

    // 3. god rays (only when the sun is roughly ahead)
    let god = 0;
    if (this.quality.godRays) {
      this.tmpV.copy(SUN_DIR).multiplyScalar(1000).add(this.camera.position).project(this.camera);
      const facing = this.camera.getWorldDirection(new THREE.Vector3()).dot(SUN_DIR);
      if (facing > 0.05 && this.tmpV.z < 1) {
        god = THREE.MathUtils.smoothstep(facing, 0.05, 0.45);
        const gu = this.godPass.mat.uniforms;
        gu.tColor!.value = this.rtFog.texture;
        (gu.uSunUv!.value as THREE.Vector2).set(this.tmpV.x * 0.5 + 0.5, this.tmpV.y * 0.5 + 0.5);
        gu.uAspect!.value = this.width / this.height;
        this.godPass.render(r, this.rtGod);
      }
    }

    // 4. bloom
    let src: THREE.Texture = this.rtFog.texture;
    let sw = this.width;
    let sh = this.height;
    const du = this.downPass.mat.uniforms;
    for (let i = 0; i < this.bloomDown.length; i++) {
      du.tColor!.value = src;
      (du.uTexel!.value as THREE.Vector2).set(1 / sw, 1 / sh);
      du.uThreshold!.value = i === 0 ? 1.15 : 0;
      this.downPass.render(r, this.bloomDown[i]!);
      src = this.bloomDown[i]!.texture;
      sw = this.bloomDown[i]!.width;
      sh = this.bloomDown[i]!.height;
    }
    const uu = this.upPass.mat.uniforms;
    let acc: THREE.Texture = this.bloomDown[this.bloomDown.length - 1]!.texture;
    for (let i = this.bloomDown.length - 2; i >= 0; i--) {
      const t = this.bloomUp[i]!;
      uu.tColor!.value = acc;
      uu.tAdd!.value = this.bloomDown[i]!.texture;
      (uu.uTexel!.value as THREE.Vector2).set(0.5 / t.width, 0.5 / t.height);
      this.upPass.render(r, t);
      acc = t.texture;
    }

    // 5. grade
    const u = this.finalPass.mat.uniforms;
    u.tColor!.value = this.rtFog.texture;
    u.tBloom!.value = acc;
    u.tGod!.value = god > 0 ? this.rtGod.texture : this.black;
    u.uBloom!.value = (this.fx.bloom / this.bloomDown.length) * 1.0;
    u.uGod!.value = this.fx.god * god;
    u.uExposure!.value = this.fx.exposure;
    u.uVignette!.value = this.fx.vignette;
    u.uDamage!.value = this.fx.damage;
    u.uDesat!.value = this.fx.desat;
    u.uFade!.value = this.fx.fade;
    (u.uRes!.value as THREE.Vector2).set(this.width, this.height);
    this.finalPass.render(r, null);
  }
}

export { lighting };
