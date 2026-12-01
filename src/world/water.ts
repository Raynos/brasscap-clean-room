// The Sorrow: a ribbon of moving water along the canyon floor. Depth is
// sampled from the baked ground so shallows run clear over the stones and
// the channel goes dark; the surface throws the sunset back at you.
import * as THREE from 'three';
import { LIGHT_GLSL, lighting } from '../render/lit';
import { RIVER_POOLS, RIVER_Y, riverPath } from './layout';

const VERT = /* glsl */ `
attribute float depth;
attribute vec2 flow;
varying vec3 vWp;
varying float vDepth;
varying vec2 vFlow;
varying vec2 vUv;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWp = wp.xyz;
  vDepth = depth;
  vFlow = flow;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
precision highp sampler2DShadow;
${LIGHT_GLSL}
varying vec3 vWp;
varying float vDepth;
varying vec2 vFlow;
varying vec2 vUv;
uniform sampler2D tBed;
uniform vec4 uBed; // x0, z0, 1/sizeX, 1/sizeZ

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// height of the ripples at p (metres-ish), moving with the current
float ripple(vec2 p, vec2 fl, float t) {
  vec2 q = p - fl * t * 1.6;
  float a = vnoise(q * 0.55 + vec2(0.0, t * 0.12));
  float b = vnoise(q * 1.7 - fl * t * 0.9 + 7.3);
  float c = vnoise(q * 4.3 + vec2(t * 0.5, -t * 0.4));
  return a * 0.55 + b * 0.3 + c * 0.15;
}

void main() {
  vec3 wp = vWp;
  vec2 fl = normalize(vFlow + 1e-4);
  float t = uTime;
  // depth of water over the ground, smooth across the 2 m mesh so the shoreline has no teeth
  float bed = texture2D(tBed, (wp.xz - uBed.xy) * uBed.zw).r;
  float dRaw = 6.5 - 8.0 * bed; // see BED_ABOVE / BED_RANGE
  float d = max(dRaw, 0.0);
  // faceted swell: sample the ripple field on a coarse grid so the surface
  // reads as low-poly glass, not as noise
  float e = 0.35;
  float h0 = ripple(wp.xz, fl, t);
  float hx = ripple(wp.xz + vec2(e, 0.0), fl, t);
  float hz = ripple(wp.xz + vec2(0.0, e), fl, t);
  float amp = 0.55 * smoothstep(0.0, 1.2, d);
  vec3 N = normalize(vec3(-(hx - h0) / e * amp, 1.0, -(hz - h0) / e * amp));
  vec3 V = normalize(cameraPosition - wp);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);

  float sh = bcShadow(wp, vec3(0.0, 1.0, 0.0));
  float sky = bcProbe(wp);

  // what is under the surface: stones in the shallows, green-brown depth
  // silt-laden jade: the one cool colour in a red country
  vec3 shallow = vec3(0.30, 0.38, 0.27);
  vec3 deep = vec3(0.035, 0.15, 0.14);
  vec3 body = mix(shallow, deep, smoothstep(0.2, 3.2, d));
  body *= 0.88 + 0.24 * vnoise(wp.xz * 0.21 - fl * t * 0.25);
  vec3 amb = bcAmbient(vec3(0.0, 1.0, 0.0), sky, 1.0);
  amb = mix(amb, vec3(dot(amb, vec3(0.3, 0.5, 0.2))), 0.6) * 1.25;
  vec3 lit = uSunCol * max(uSunDir.y, 0.0) * sh * 0.5 + amb;
  vec3 col = body * lit;

  // the sky and the lit walls, thrown back
  // reflections use a calmer surface than the highlights do, or the walls break into blots
  vec3 Nr = normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.45));
  vec3 R = reflect(-V, Nr);
  R.y = abs(R.y);
  vec3 refl = bcSky(R);
  // down in the canyon the low reflections are rock: violet shade at the
  // foot of the walls, burning sunlit strata above, then the strip of sky
  float deepIn = 1.0 - smoothstep(0.25, 0.75, sky);
  vec3 wallLit = vec3(0.72, 0.3, 0.16);
  vec3 wallShade = vec3(0.3, 0.15, 0.22);
  // (from the bank the eye meets the water at a low angle: the burning strata have to reach down into those reflections)
  vec3 wall = mix(wallShade, wallLit, smoothstep(0.03, 0.3, R.y));
  refl = mix(refl, wall, smoothstep(0.66, 0.3, R.y) * deepIn);
  col = mix(col, refl, clamp(fres * 1.25 + 0.04, 0.0, 1.0));

  // the sun on the water
  vec3 H = normalize(V + uSunDir);
  float sp = pow(max(dot(N, H), 0.0), 220.0);
  col += uSunCol * sp * sh * 2.2;
  // glitter: tiny facets catching the light
  float gl = step(0.985, vnoise(wp.xz * 9.0 - fl * t * 3.0)) * pow(max(dot(N, H), 0.0), 24.0);
  col += uSunCol * gl * sh * 1.5;

  // foam where the water runs thin over the bank, and streaks in the current
  float edge = smoothstep(0.9, 0.05, d);
  float lace = vnoise(wp.xz * 2.6 - fl * t * 1.3) * 0.7 + vnoise(wp.xz * 7.0 + t * 0.4) * 0.3;
  float foam = edge * smoothstep(0.42, 0.8, lace + edge * 0.45);
  float streak = smoothstep(0.72, 0.9, vnoise(vec2(dot(wp.xz, vec2(-fl.y, fl.x)) * 0.7, dot(wp.xz, fl) * 0.09 - t * 0.45))) * smoothstep(0.5, 1.6, d) * 0.22;
  vec3 foamCol = vec3(0.9, 0.86, 0.8) * (lit * 0.9 + 0.05);
  col = mix(col, foamCol, clamp(foam * 0.85 + streak, 0.0, 1.0));

  float alpha = clamp(smoothstep(0.0, 1.5, d) * (0.7 + 0.3 * smoothstep(0.6, 2.4, d)) + fres * 0.5 + foam * 0.8, 0.0, 1.0);
  alpha *= smoothstep(0.0, 0.5, dRaw);
  gl_FragColor = vec4(col, alpha);
}`;

/** The bed texture stores ground height from BED_ABOVE over the water down to BED_RANGE below that. */
const BED_ABOVE = 1.5;
const BED_RANGE = 8;

/** Half-width of the ribbon at a point (it runs under the banks; the ground hides the rest). */
function halfWidth(x: number, z: number): number {
  let w = 15.5;
  for (const p of RIVER_POOLS) {
    const d = Math.hypot(x - p[0]!, z - p[1]!);
    if (d < p[2]!) w += p[3]! * (1 - THREE.MathUtils.smoothstep(d, p[2]! * 0.35, p[2]!));
  }
  return w;
}

export function buildRiver(heightAt: (x: number, z: number) => number): THREE.Mesh {
  // ground height near the waterline, as a texture the shader can read smoothly
  const BN = 720;
  const bx0 = -110;
  const bsize = 720;
  const bedData = new Uint8Array(BN * BN);
  for (let j = 0; j < BN; j++) {
    for (let i = 0; i < BN; i++) {
      const h = heightAt(bx0 + ((i + 0.5) / BN) * bsize, bx0 + ((j + 0.5) / BN) * bsize);
      bedData[j * BN + i] = Math.round(255 * THREE.MathUtils.clamp((h - (RIVER_Y + BED_ABOVE - BED_RANGE)) / BED_RANGE, 0, 1));
    }
  }
  const bed = new THREE.DataTexture(bedData, BN, BN, THREE.RedFormat, THREE.UnsignedByteType);
  bed.minFilter = bed.magFilter = THREE.LinearFilter;
  bed.unpackAlignment = 1;
  bed.needsUpdate = true;
  const path = riverPath();
  const ACROSS = 12;
  const step = 3;
  const rows = Math.floor(path.length / step) + 1;
  const pos: number[] = [];
  const depth: number[] = [];
  const flow: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p: [number, number, number] = [0, 0, 0];
  const tg: [number, number, number] = [0, 0, 0];
  for (let r = 0; r < rows; r++) {
    const s = Math.min(path.length, r * step);
    path.at(s, p);
    path.tangent(s, tg);
    const tl = Math.hypot(tg[0], tg[2]) || 1;
    const tx = tg[0] / tl;
    const tz = tg[2] / tl;
    const hw = halfWidth(p[0], p[2]);
    for (let c = 0; c <= ACROSS; c++) {
      const u = (c / ACROSS) * 2 - 1;
      const x = p[0] - tz * u * hw;
      const z = p[2] + tx * u * hw;
      pos.push(x, RIVER_Y, z);
      // the river runs east to west: against the path's parameter
      flow.push(-tx, -tz);
      uv.push(u, s);
      const inZone = x > -108 && x < 608 && z > -108 && z < 608;
      depth.push(inZone ? RIVER_Y - heightAt(x, z) : 2);
    }
  }
  const W = ACROSS + 1;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < ACROSS; c++) {
      const a = r * W + c;
      const b = a + 1;
      const d = a + W;
      const e = d + 1;
      // skip quads that are wholly dry
      if (depth[a]! < -0.3 && depth[b]! < -0.3 && depth[d]! < -0.3 && depth[e]! < -0.3) continue;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...lighting, tBed: { value: bed }, uBed: { value: new THREE.Vector4(bx0, bx0, 1 / bsize, 1 / bsize) } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 2;
  mesh.name = 'river';
  return mesh;
}
