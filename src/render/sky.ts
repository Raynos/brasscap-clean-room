// The sky: a huge low sun, streaked evening cloud lit from below, far mesas
// stepping away into the haze, and the first stars overhead.
import * as THREE from 'three';
import { atmo, SKY_GLSL } from './atmosphere';
import { noiseTexture } from './noiseTex';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;

const FRAG = /* glsl */ `
precision highp float;
${SKY_GLSL}
uniform sampler2D tNoise;
varying vec3 vDir;

float mesaLine(vec2 dirXZ, float seed, float freq) {
  // stepped skyline: flat tops, sheer sides. Sampled round a circle in noise
  // space so it has no seam.
  vec2 c = dirXZ * freq + seed;
  float n = texture2D(tNoise, c * 0.31).r;                 // broad tablelands
  float m = texture2D(tNoise, c * 1.37 + 0.4).g;           // buttes
  float b = texture2D(tNoise, c * 4.1 + 0.7).g;            // spires
  float mesa = smoothstep(0.47, 0.515, n) * (0.4 + 0.3 * smoothstep(0.56, 0.6, n));
  float butte = smoothstep(0.585, 0.63, m) * (0.5 + 0.22 * smoothstep(0.66, 0.69, m));
  float spire = smoothstep(0.7, 0.715, b) * 0.62 * step(0.5, n);
  return max(max(mesa, butte), spire);
}

vec4 clouds(vec3 d, float sunAz) {
  if (d.y < 0.012) return vec4(0.0);
  vec2 p = d.xz / (d.y + 0.11);
  // long streaks running toward the sun
  vec2 s = normalize(uSunDir.xz);
  vec2 q = vec2(dot(p, s), dot(p, vec2(-s.y, s.x)));
  float t = uTime * 0.0035;
  float a = texture2D(tNoise, q * vec2(0.035, 0.11) + vec2(t, 0.0)).r;
  float b = texture2D(tNoise, q * vec2(0.09, 0.26) + vec2(t * 1.7, 0.3)).g;
  float c = texture2D(tNoise, q * vec2(0.3, 0.6) - vec2(t * 2.0, 0.0)).g;
  float den = a * 0.62 + b * 0.3 + c * 0.14;
  float cover = smoothstep(0.50, 0.74, den);
  // lighting: thin edges glow, thick middles stay dusky
  float thick = smoothstep(0.52, 0.86, den);
  float sd = max(dot(d, uSunDir), 0.0);
  vec3 lit = mix(vec3(1.25, 0.5, 0.42), vec3(3.2, 1.55, 0.5), pow(sunAz, 1.7));
  vec3 dark = mix(vec3(0.24, 0.17, 0.36), vec3(0.62, 0.26, 0.3), pow(sunAz, 1.2));
  vec3 col = mix(lit, dark, thick * 0.92);
  col += vec3(2.8, 1.5, 0.5) * pow(sd, 10.0) * (1.0 - thick) * 0.8;
  float fade = smoothstep(0.012, 0.13, d.y);
  return vec4(col, cover * fade * 0.92);
}

void main() {
  vec3 d = normalize(vDir);
  float sunAz = bcSunAz(d);
  vec3 col = bcSky(d);

  // stars, only high and away from the sun
  vec3 sp = d * 190.0;
  vec3 cell = floor(sp);
  float rnd = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float star = step(0.9975, rnd) * smoothstep(0.5, 0.15, length(fract(sp) - 0.5));
  float tw = 0.7 + 0.3 * sin(uTime * 2.0 + rnd * 90.0);
  col += vec3(1.2, 1.15, 1.4) * star * tw * smoothstep(0.3, 0.8, d.y) * (1.0 - sunAz) * 0.9;

  // sun disc
  float sd = dot(d, uSunDir);
  float disc = smoothstep(0.99905, 0.99945, sd);
  col += vec3(34.0, 20.0, 7.0) * disc;
  col += vec3(5.0, 2.4, 0.7) * pow(max(sd, 0.0), 900.0);

  vec4 cl = clouds(d, sunAz);
  col = mix(col, cl.rgb, cl.a * (1.0 - disc * 0.6));

  // far country: three ranks of mesas fading into the haze
  vec2 dxz = normalize(d.xz + 1e-5);
  vec3 hz = bcHorizon(d);
  float el = d.y;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float h = mesaLine(dxz, 3.7 + fi * 11.3, 0.8 - fi * 0.2);
    float top = (0.07 * h) * (0.5 + fi * 0.25) - 0.001;
    float m = smoothstep(top + 0.0012, top - 0.0012, el) * step(0.0005, h);
    float haze = 0.86 - fi * 0.2;
    vec3 rock = mix(vec3(0.2, 0.09, 0.13), vec3(0.42, 0.16, 0.1), sunAz);
    vec3 mc = mix(rock, hz, haze);
    // warm rim where the sun grazes the tops
    mc += vec3(1.3, 0.6, 0.2) * pow(sunAz, 6.0) * smoothstep(top - 0.012, top, el) * 0.22;
    col = mix(col, mc, m);
  }
  // below the horizon: the desert floor lost in dust
  vec3 floorCol = mix(hz * vec3(0.62, 0.5, 0.56), hz * vec3(0.3, 0.22, 0.34), smoothstep(0.0, -0.4, el));
  col = mix(col, floorCol, smoothstep(0.002, -0.002, el));
  gl_FragColor = vec4(col, 1.0);
}`;

export function createSky(): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uSunDir: atmo.uSunDir,
      uTime: atmo.uTime,
      uDust: atmo.uDust,
      tNoise: { value: noiseTexture() },
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}
