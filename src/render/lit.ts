// One lighting model for everything in the zone: low gold sun with two shadow
// ranges, purple sky ambient scaled by baked sky visibility, warm bounce, a
// handful of point lights. All geometry is flat shaded unless asked otherwise.
import * as THREE from 'three';
import { atmo, SKY_GLSL } from './atmosphere';

export const MAX_LIGHTS = 8;

export const lighting = {
  ...atmo,
  uShNear: { value: null as THREE.Texture | null },
  uShNearMat: { value: new THREE.Matrix4() },
  uShNearTexel: { value: 1 / 2048 },
  uShFar: { value: null as THREE.Texture | null },
  uShFarMat: { value: new THREE.Matrix4() },
  uProbe: { value: null as THREE.Texture | null },
  uProbeO: { value: new THREE.Vector3() },
  uProbeInv: { value: new THREE.Vector3(1, 1, 1) },
  uPLPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, -9999, 0, 1)) },
  uPLCol: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
  uPLCount: { value: 0 },
};

export const LIGHT_GLSL = /* glsl */ `
${SKY_GLSL}
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uGroundCol;
uniform highp sampler2DShadow uShNear;
uniform mat4 uShNearMat;
uniform float uShNearTexel;
uniform highp sampler2DShadow uShFar;
uniform mat4 uShFarMat;
uniform highp sampler3D uProbe;
uniform vec3 uProbeO;
uniform vec3 uProbeInv;
uniform vec4 uPLPos[${MAX_LIGHTS}];
uniform vec3 uPLCol[${MAX_LIGHTS}];
uniform int uPLCount;

float bcShadow(vec3 wp, vec3 N) {
  float ndl = dot(N, uSunDir);
  if (ndl <= 0.0) return 0.0;
  float slope = clamp(1.0 - ndl, 0.0, 1.0);
  // far, static: the whole zone
  vec3 q = (uShFarMat * vec4(wp + N * (0.35 + 0.9 * slope), 1.0)).xyz;
  float far = 1.0;
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 1.0) {
    float z = q.z - 0.0009;
    // the rim is a quarter kilometre up and the sun is low: its shadow lands
    // soft, so sample wide (also hides the facets of the rim, stretched long)
    vec2 t = vec2(3.2 / 4096.0);
    far = (texture(uShFar, vec3(q.xy, z)) * 2.0
         + texture(uShFar, vec3(q.xy + t * vec2(1.0, 0.0), z)) + texture(uShFar, vec3(q.xy + t * vec2(-1.0, 0.0), z))
         + texture(uShFar, vec3(q.xy + t * vec2(0.5, 0.866), z)) + texture(uShFar, vec3(q.xy + t * vec2(-0.5, 0.866), z))
         + texture(uShFar, vec3(q.xy + t * vec2(0.5, -0.866), z)) + texture(uShFar, vec3(q.xy + t * vec2(-0.5, -0.866), z))) * 0.125;
  }
  // near, every frame: around the player
  vec3 p = (uShNearMat * vec4(wp + N * (0.03 + 0.10 * slope), 1.0)).xyz;
  vec2 e = abs(p.xy - 0.5) * 2.0;
  float edge = max(e.x, e.y);
  if (edge >= 1.0 || p.z >= 1.0 || p.z <= 0.0) return far;
  float z = p.z - 0.00035;
  float t = uShNearTexel;
  float s = 0.25 * (texture(uShNear, vec3(p.xy + t * vec2(-0.7, -0.7), z)) + texture(uShNear, vec3(p.xy + t * vec2(0.7, -0.7), z))
                  + texture(uShNear, vec3(p.xy + t * vec2(-0.7, 0.7), z)) + texture(uShNear, vec3(p.xy + t * vec2(0.7, 0.7), z)));
  return min(far, mix(s, 1.0, smoothstep(0.82, 1.0, edge)));
}

float bcProbe(vec3 wp) {
  return texture(uProbe, (wp - uProbeO) * uProbeInv).r;
}

vec3 bcAmbient(vec3 N, float sky, float ao) {
  float up = N.y * 0.5 + 0.5;
  vec3 a = mix(uGroundCol, uSkyCol, up * up * (3.0 - 2.0 * up));
  // light bounced off the sunlit walls reaches faces turned from the sun
  float back = max(-dot(N.xz, normalize(uSunDir.xz)), 0.0);
  a += uGroundCol * back * 0.35;
  // and every wall catches the glow of the bright ground in front of it
  a += uGroundCol * (1.0 - abs(N.y)) * 0.42;
  // anywhere that sees even a sliver of sky also sees sunlit rock: the deep
  // canyon sits in violet shade, never in the dark (mines get none of this)
  float open = smoothstep(0.0, 0.1, sky);
  // (the fill is the colour of the far wall in the sun, since that is what the floor looks at; with
  // more of the sky's violet in it the whole canyon floor read as one flat purple on a phone)
  float skyEff = sky + 0.74 * open * (1.0 - sky);
  a += (uGroundCol * 0.92 + uSkyCol * 0.3) * open * (1.0 - sky) * 1.1;
  return a * skyEff * ao + vec3(0.010, 0.009, 0.016) * ao;
}

vec3 bcPointLights(vec3 wp, vec3 N) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uPLCount) break;
    vec3 L = uPLPos[i].xyz - wp;
    float d = length(L);
    float r = uPLPos[i].w;
    float att = clamp(1.0 - d / r, 0.0, 1.0);
    att *= att;
    float nl = clamp(dot(N, L / max(d, 1e-3)) * 0.75 + 0.25, 0.0, 1.0);
    sum += uPLCol[i] * att * nl;
  }
  return sum;
}
`;

export interface LitOpts {
  /** Multiplies vertex colour. */
  color?: THREE.ColorRepresentation;
  /** Use the normal attribute instead of faceted normals. */
  smooth?: boolean;
  /** Albedo texture (sRGB), multiplied with the vertex colour; needs a uv attribute. */
  map?: THREE.Texture;
  /** Wrap lighting amount (soft terminator on characters / foliage). */
  wrap?: number;
  /** Back-light rim strength. */
  rim?: number;
  /** Sway in the wind: metres of travel at 1 m above the pivot. */
  wind?: number;
  /** Held at the eye in first person: lit by `hand`, no shadow-map lookups. */
  hand?: boolean;
  /** Extra uniform gloss on top of the per-vertex alpha. */
  gloss?: number;
  side?: THREE.Side;
  /** Baked sky visibility override (else read from the probe volume). */
  transparent?: boolean;
  /** Fixed emissive colour added on top (HDR). */
  emissive?: THREE.ColorRepresentation;
  emissiveStrength?: number;
  depthWrite?: boolean;
}

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uTime;
uniform float uWind;
varying vec3 vWp;
varying vec4 vCol;
varying vec3 vN;
#ifdef MAP
varying vec2 vUv;
#endif
#ifdef HAND
varying vec3 vVp;
#endif
void main() {
  #ifdef MAP
    vUv = uv;
  #endif
  #if defined(USE_COLOR_ALPHA)
    vCol = color;
  #elif defined(USE_COLOR)
    vCol = vec4(color, 0.0);
  #else
    vCol = vec4(1.0, 1.0, 1.0, 0.0);
  #endif
  #ifdef USE_INSTANCING_COLOR
    vCol.rgb *= instanceColor;
  #endif
  vec3 transformed = position;
  vec3 objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 wp = vec4(transformed, 1.0);
  vec3 nrm = objectNormal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    nrm = mat3(instanceMatrix) * nrm;
  #endif
  #ifdef WIND
    vec4 pivot = vec4(0.0, 0.0, 0.0, 1.0);
    #ifdef USE_INSTANCING
      pivot = instanceMatrix * pivot;
    #endif
    pivot = modelMatrix * pivot;
    float hgt = max(wp.y - pivot.y + position.y * 0.0, 0.0);
  #endif
  wp = modelMatrix * wp;
  #ifdef WIND
    float ph = pivot.x * 0.13 + pivot.z * 0.17;
    float gust = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.4;
    float flutter = sin(uTime * 7.0 + wp.x * 2.1 + wp.z * 1.7) * 0.12;
    float amt = uWind * hgt * hgt * 0.5;
    wp.x += (gust + flutter) * amt * 0.8;
    wp.z -= (gust * 0.6 + flutter) * amt * 0.5;
  #endif
  vWp = wp.xyz;
  vN = normalize(mat3(modelMatrix) * nrm);
  #ifdef HAND
    // tiny and at the eye: stay in view space, where floats are still fine
    vec4 vp = modelViewMatrix * vec4(transformed, 1.0);
    vVp = vp.xyz;
    gl_Position = projectionMatrix * vp;
  #else
    gl_Position = projectionMatrix * viewMatrix * wp;
  #endif
}
`;

const FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
precision highp sampler2DShadow;
${LIGHT_GLSL}
uniform vec3 uTint;
uniform float uWrap;
uniform float uRim;
uniform float uGloss;
uniform vec3 uEmissive;
uniform vec3 uFlashCol;
uniform float uFlash;
uniform float uOpacity;
#ifdef HAND
uniform float uHandSun;
uniform vec3 uHandKey;
varying vec3 vVp;
#endif
varying vec3 vWp;
varying vec4 vCol;
varying vec3 vN;
#ifdef MAP
varying vec2 vUv;
uniform sampler2D uMap;
#endif
void main() {
  #ifdef SMOOTH
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
  #elif defined(HAND)
    vec3 N = normalize(cross(dFdx(vVp), dFdy(vVp))) * mat3(viewMatrix);
  #else
    vec3 N = normalize(cross(dFdx(vWp), dFdy(vWp)));
  #endif
  vec3 alb = vCol.rgb * uTint;
  #ifdef MAP
    alb *= pow(texture2D(uMap, vUv).rgb, vec3(2.2));
  #endif
  vec3 emis = max(alb - 1.0, 0.0) * 5.0 + uEmissive;
  alb = min(alb, 1.0);
  float gloss = clamp(vCol.a + uGloss, 0.0, 1.0);
  vec3 V = normalize(cameraPosition - vWp);

  float ndl = dot(N, uSunDir);
  float dif = clamp((ndl + uWrap) / (1.0 + uWrap), 0.0, 1.0);
  #ifdef HAND
    // things held at the eye: lit as the head is lit, never by their own tiny shadows
    float sh = uHandSun;
  #else
    float sh = bcShadow(vWp, uWrap > 0.0 ? normalize(N + uSunDir * uWrap) : N);
  #endif
  float sky = bcProbe(vWp);
  // no sun underground, whatever the shadow maps think
  sh *= smoothstep(0.0, 0.03, sky);
  // objects keep more of their own hue than the rock does: pull the key
  // light a third of the way to white so cloth and skin don't all go amber
  vec3 sunC = mix(uSunCol, vec3(dot(uSunCol, vec3(0.3, 0.5, 0.2))), 0.34) * 0.86;
  vec3 col = alb * (sunC * dif * sh + bcAmbient(N, sky, 1.0) + bcPointLights(vWp, N));

  if (gloss > 0.01) {
    vec3 H = normalize(V + uSunDir);
    float sp = pow(max(dot(N, H), 0.0), mix(10.0, 120.0, gloss)) * (0.4 + 3.0 * gloss);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 specCol = mix(vec3(0.5), alb, 0.75);
    col += uSunCol * sp * sh * specCol * gloss;
    col += bcSky(reflect(-V, N)) * specCol * gloss * (0.12 + 0.6 * fres) * sky;
  }
  if (uRim > 0.0) {
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    float toward = max(dot(-V, uSunDir), 0.0);
    col += rim * uRim * (uSunCol * (0.06 + 0.5 * toward * toward) * max(sh, 0.15) + uSkyCol * 0.25) * sky;
  }
  #ifdef HAND
    // a soft key over the shoulder so steel and walnut always read
    float key = max(dot(N, uHandKey), 0.0);
    col += alb * (vec3(1.0, 0.86, 0.7) * key * 0.55 + uSkyCol * 0.25) * max(sky, 0.35);
  #endif
  col += emis;
  col = mix(col, uFlashCol, uFlash);
  gl_FragColor = vec4(col, uOpacity);
}
`;

/** Lighting for things held in first person, set by whoever owns the view model. */
export const hand = { sun: { value: 1 }, key: { value: new THREE.Vector3(0, 1, 0) } };

/**
 * The render base takes over here (src/base): when it has set `make`, every lit
 * surface is built by it instead of by the hand-written shader below.
 */
export const litBase: { make: ((opts: LitOpts) => THREE.Material) | null } = { make: null };

/** A lit, faceted material. Vertex colours are albedo (alpha = gloss). */
export function makeLit(opts: LitOpts = {}): THREE.ShaderMaterial {
  if (litBase.make) return litBase.make(opts) as unknown as THREE.ShaderMaterial;
  const defines: Record<string, string> = {};
  if (opts.smooth) defines.SMOOTH = '';
  if (opts.wind) defines.WIND = '';
  if (opts.map) defines.MAP = '';
  if (opts.hand) defines.HAND = '';
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...lighting,
      uTint: { value: new THREE.Color(opts.color ?? 0xffffff) },
      uWrap: { value: opts.wrap ?? 0 },
      uRim: { value: opts.rim ?? 0 },
      uGloss: { value: opts.gloss ?? 0 },
      uWind: { value: opts.wind ?? 0 },
      uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000).multiplyScalar(opts.emissiveStrength ?? 1) },
      uFlashCol: { value: new THREE.Color(3, 2.6, 2.2) },
      uFlash: { value: 0 },
      uOpacity: { value: 1 },
      uMap: { value: opts.map ?? null },
      uHandSun: hand.sun,
      uHandKey: hand.key,
    },
    defines,
    vertexShader: VERT,
    fragmentShader: FRAG,
    vertexColors: true,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    depthWrite: opts.depthWrite ?? true,
  });
  return mat;
}

// ---------------------------------------------------------------- point lights

export interface PointLight {
  pos: THREE.Vector3;
  color: THREE.Color;
  radius: number;
  /** Multiplier, animated by flicker / fades. */
  intensity: number;
  /** Seconds left; Infinity for fixed lights. */
  ttl: number;
  life: number;
  flicker: number;
  priority: number;
}

class LightPool {
  readonly lights: PointLight[] = [];
  private scored: { l: PointLight; s: number }[] = [];

  add(pos: THREE.Vector3, color: THREE.ColorRepresentation, radius: number, opts: Partial<PointLight> = {}): PointLight {
    const l: PointLight = {
      pos: pos.clone(),
      color: new THREE.Color(color),
      radius,
      intensity: 1,
      ttl: Infinity,
      life: 0,
      flicker: 0,
      priority: 0,
      ...opts,
    };
    if (l.ttl !== Infinity) l.life = l.ttl;
    this.lights.push(l);
    return l;
  }

  remove(l: PointLight): void {
    const i = this.lights.indexOf(l);
    if (i >= 0) this.lights.splice(i, 1);
  }

  /** Pick the lights that matter most to the camera and upload them. */
  update(dt: number, cam: THREE.Vector3, time: number): void {
    const ls = this.lights;
    this.scored.length = 0;
    for (let i = ls.length - 1; i >= 0; i--) {
      const l = ls[i]!;
      if (l.ttl !== Infinity) {
        l.ttl -= dt;
        if (l.ttl <= 0) {
          ls.splice(i, 1);
          continue;
        }
      }
      const d = l.pos.distanceTo(cam);
      if (d > 90 + l.radius) continue;
      this.scored.push({ l, s: d - l.radius * 1.5 - l.priority * 40 });
    }
    this.scored.sort((a, b) => a.s - b.s);
    const n = Math.min(MAX_LIGHTS, this.scored.length);
    for (let i = 0; i < n; i++) {
      const l = this.scored[i]!.l;
      let k = l.intensity;
      if (l.ttl !== Infinity) k *= Math.pow(Math.max(l.ttl / l.life, 0), 1.6);
      if (l.flicker > 0) {
        const ph = l.pos.x * 3.1 + l.pos.z * 1.7;
        k *= 1 - l.flicker * (0.5 + 0.3 * Math.sin(time * 11 + ph) + 0.2 * Math.sin(time * 23.7 + ph * 2.3));
      }
      lighting.uPLPos.value[i]!.set(l.pos.x, l.pos.y, l.pos.z, l.radius);
      lighting.uPLCol.value[i]!.set(l.color.r * k, l.color.g * k, l.color.b * k);
    }
    lighting.uPLCount.value = n;
  }
}

export const lights = new LightPool();
