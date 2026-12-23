// @ts-nocheck
// The edge a low light draws on a body (which light, and how strong: render/key.ts).
import { cameraViewMatrix, dot, float, length, max, min, mix, normalView, normalize, positionView, positionViewDirection, smoothstep, vec3, vec4 } from 'three/tsl';

/**
 * Light along the edge that faces the lamp, and only that edge. `dir` is the way to the light in the
 * world, `col` its colour times its strength, `n` the surface's normal as the eye has it.
 *
 * The light is laid flat on the picture first (its part along the line of sight taken out), so a sun
 * behind the body or behind the camera still picks one side; with nothing left over it falls from
 * above, on hat and shoulders. A small figure gets a broader edge: one of a pixel and a half is lost.
 */
export const keyRim = (dir: any, col: any, n: any = normalView) => {
  // (by how far it turns to the light, not by how edge-on it is to the eye: that was a pixel wide on a
  // phone, and a coat's back, all broad flat cloth, had none)
  const far = smoothstep(3, 14, length(positionView));
  const to = dot(n, toKey(dir));
  const side = smoothstep(mix(float(0.32), float(0.2), far), mix(float(0.96), float(0.8), far), to);
  // (and a thing seen edge-on, a hat's brim, a blade, a flat hem, if it leans to the light at all)
  const thin = smoothstep(0.55, 1, float(1).sub(max(dot(n, positionViewDirection), 0))).mul(smoothstep(0.08, 0.5, to));
  // (a face in a talk's close-up needs half of what lifts a small figure off a road)
  return col.mul(max(side.mul(side), thin.mul(0.7))).mul(smoothstep(0.8, 3.6, length(positionView)).mul(0.55).add(0.45));
};

/** The way to the light with its part along the line of sight taken out, as the eye has it. */
const toKey = (dir: any) => {
  const V = positionViewDirection;
  const L = cameraViewMatrix.mul(vec4(dir, 0)).xyz;
  return normalize(L.sub(V.mul(dot(L, V))).add(vec3(0, 0.12, 0)));
};

/**
 * And the other side falls away: what a body's own colour is multiplied by. `col` is the edge's, so a
 * figure with little edge loses little.
 */
export const keyFall = (dir: any, col: any, n: any = normalView) => float(1).sub(smoothstep(-0.2, 0.75, dot(n, toKey(dir)).negate()).mul(min(max(col.r, col.b).mul(0.2), 0.5)));
