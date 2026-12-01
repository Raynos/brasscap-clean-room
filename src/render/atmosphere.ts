// The look of the air: one long sunset. Shared GLSL + uniforms used by the
// sky dome, the fog pass and every lit material so they always agree.
import * as THREE from 'three';

/** Direction *to* the sun: low in the west-south-west, straight up the canyon. */
export const SUN_DIR = new THREE.Vector3(-0.8, 0.235, 0.45).normalize();

export const atmo = {
  uSunDir: { value: SUN_DIR.clone() },
  /** Direct sunlight (linear HDR). */
  uSunCol: { value: new THREE.Color(5.4, 3.0, 1.25) },
  /** Ambient from the sky dome above. */
  uSkyCol: { value: new THREE.Color(0.33, 0.35, 0.74) },
  /** Ambient bounced from the sunlit rock below. */
  uGroundCol: { value: new THREE.Color(0.7, 0.31, 0.23) },
  uTime: { value: 0 },
  /** 0 = clear evening, 1 = inside a dust storm. */
  uDust: { value: 0 },
  uFogDensity: { value: 0.00046 },
};

/** GLSL: sky radiance for a view direction. Needs uSunDir, uTime, uDust. */
export const SKY_GLSL = /* glsl */ `
uniform vec3 uSunDir;
uniform float uTime;
uniform float uDust;

// 1 toward the sun's compass bearing, 0 directly away
float bcSunAz(vec3 d) {
  return clamp(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0, 1.0);
}

vec3 bcHorizon(vec3 d) {
  // colour of the sky right at the horizon in direction d
  float az = bcSunAz(d);
  vec3 away = vec3(0.40, 0.25, 0.40);        // the pink belt opposite the sun
  vec3 side = vec3(0.95, 0.44, 0.33);        // ember rose
  vec3 sunw = vec3(1.55, 0.72, 0.2);         // hot gold
  vec3 c = mix(away, side, smoothstep(0.05, 0.62, az));
  c = mix(c, sunw, pow(az, 4.0));
  vec3 storm = vec3(0.95, 0.52, 0.26) * (0.55 + 0.6 * az * az);
  return mix(c, storm, uDust * 0.85);
}

vec3 bcSky(vec3 d) {
  float h = max(d.y, 0.0);
  float az = bcSunAz(d);
  vec3 hor = bcHorizon(d);
  // (away from the sun the dusk is lavender, not navy: seen as a strip between canyon walls, navy read as a hole)
  vec3 mid = mix(vec3(0.25, 0.19, 0.45), vec3(0.98, 0.36, 0.34), pow(az, 1.4));
  vec3 zen = mix(vec3(0.048, 0.056, 0.215), vec3(0.085, 0.075, 0.25), az);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, h));
  c = mix(c, zen, smoothstep(0.1, 0.72, h));
  float sd = max(dot(d, uSunDir), 0.0);
  c += vec3(1.6, 0.7, 0.2) * pow(sd, 7.0) * 0.32;
  c += vec3(2.6, 1.3, 0.4) * pow(sd, 60.0) * 0.8;
  vec3 storm = vec3(0.9, 0.5, 0.26) * (0.5 + 0.7 * pow(sd, 3.0));
  return mix(c, storm, uDust * 0.8);
}
`;

/**
 * GLSL: aerial perspective. A thin evening haze everywhere plus dust that
 * hangs low in the canyon; gold where the sun reaches it, violet in shadow.
 */
export const FOG_GLSL = /* glsl */ `
uniform float uFogDensity;
vec4 bcFogAmount(vec3 wp, vec3 cam) {
  vec3 v = wp - cam;
  float dist = length(v);
  vec3 d = v / max(dist, 1e-4);
  float storm = uDust * 0.02;
  float far = max(dist - 12.0, 0.0);
  // constant haze
  float od = (uFogDensity + storm) * far;
  // canyon dust: density falls off with height above the river
  const float H = 46.0;
  float dy = d.y * dist;
  float k = abs(dy) > 0.01 ? (1.0 - exp(-dy / H)) / (dy / H) : 1.0;
  od += uFogDensity * 4.6 * exp(-max(cam.y - 8.0, -30.0) / H) * far * k;
  float f = 1.0 - exp(-od);

  float az = bcSunAz(d);
  float sd = max(dot(d, uSunDir), 0.0);
  // how much of this haze the sun is actually lighting (little, down in the gorge)
  float midY = cam.y + dy * 0.5;
  float lit = smoothstep(30.0, 240.0, midY) * 0.8 + 0.2;
  vec3 shade = vec3(0.27, 0.2, 0.4);
  vec3 gold = mix(vec3(0.46, 0.27, 0.27), vec3(1.0, 0.54, 0.2), pow(az, 2.2));
  vec3 col = mix(shade, gold, lit * (0.3 + 0.7 * az));
  col += vec3(1.3, 0.65, 0.2) * pow(sd, 12.0) * 0.3 * lit;
  // far away the haze simply becomes the horizon
  col = mix(col, bcHorizon(d) * 0.92, smoothstep(350.0, 2600.0, dist));
  col = mix(col, vec3(0.9, 0.5, 0.25) * (0.5 + 0.6 * az), uDust * 0.8);
  return vec4(col, clamp(f, 0.0, 1.0));
}
`;
