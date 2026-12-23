import { type ShaderMaterial, Vector4 } from 'three';
import type * as T from 'three/webgpu';
import { attribute, dot, float, fract, length, normalize, positionWorld, screenCoordinate, smoothstep, uniform, varying, vec2, vec3 } from 'three/tsl';
import { air } from '../base/air';

// The moving neck can still cross the eye as he rears or when a wall
// stops the arm. Open only the sliver between the lens and the coat.
// The skull may get in the way after the slam has landed. Never
// cut into the tell, the lower jaw or the bite.
export function thunderLens(material: ShaderMaterial) {
  const m = material as unknown as T.MeshStandardNodeMaterial;
  const last = uniform(10.5);
  const target = uniform(new Vector4(0, 0, 0, 0));
  material.uniforms.uLastCoil = last;
  material.uniforms.uThunderChest = target;
  if (!m.colorNode) return last;
  const bone = varying(float(attribute('skinIndex', 'uvec4').x)).setInterpolation('flat');
  const trunk = bone.lessThan(last);
  const ray = positionWorld.sub(air.lensAt.xyz);
  const dir = normalize(ray);
  const chest = target.xyz.sub(air.lensAt.xyz);
  const along = dot(chest, dir);
  const gap = chest.sub(dir.mul(along));
  const across = length(vec3(gap.x, gap.y.sub(0.24).abs().sub(0.68).max(0), gap.z));
  const between = smoothstep(0.04, 0.32, along.sub(length(ray)));
  const hide = float(1).sub(smoothstep(0.33, 0.7, across)).mul(between).mul(air.lensAt.w).mul(target.w);
  const dither = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
  m.maskNode = trunk.not().or(hide.mul(1.02).lessThanEqual(dither));
  return last;
}
