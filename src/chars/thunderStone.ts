// The meadow is on the soft bed above the shelf at 249 m. The burst
// peels up a piece of that ledge, dark underneath, chipped on top.
import type { ShaderMaterial } from 'three';
import type { MeshStandardNodeMaterial, Node } from 'three/webgpu';
import { attribute, float, mix, positionGeometry, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { cloudTexture, detailTexture } from '../base/detail';
import { bedAt, BEDS } from '../world/beds';
import { type MeshBuilder, mixCol, shade } from './build';
import { point, tau, type Point } from './creaturesLod';

const lower = BEDS[bedAt(248)]!.c;
const upper = BEDS[bedAt(251)]!.c;

export function shale(m: MeshBuilder, near: boolean, i: number, centre: Point) {
  const bone = 16 + i;
  const n = near ? 6 + (i % 2) : 4;
  const spin = i * 2.39;
  const w = 0.166 + 0.032 * Math.sin(i * 3.42);
  const h = 0.102 + 0.032 * Math.cos(i * 2);
  const z = 0.132 + 0.022 * Math.sin(i * 1.55);
  const p = (x: number, y: number, d: number): Point => [
    centre[0] + x * w * Math.cos(spin) - d * z * Math.sin(spin),
    0.035 + y * h,
    centre[2] + x * w * Math.sin(spin) + d * z * Math.cos(spin),
  ];
  const bed = mixCol(lower, upper, 0.5 + 0.44 * Math.sin(i * 4.9));
  const underside = m.vert(...p(0.16, -1, -0.13), shade(upper, 0.64), 0, bone);
  const top = m.vert(...p(-0.27, 1.05, 0.18), 0xb57a50, 0, bone);
  const first = m.count;
  const rows = near ? 4 : 3;
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < n; k++) {
      const a = tau * (k + 0.15 * Math.sin(7 * i + 5 * k)) / n;
      const notch = k === 2 && near;
      const r = (notch ? 0.57 : 1 + 0.17 * Math.cos(k * 4.73 + i)) * (j === 0 ? 0.74 : j === rows - 1 ? 0.81 : 1);
      const x = r * Math.cos(a), d = r * Math.sin(a);
      const cut = 0.23 * x - 0.19 * d + 0.12 * Math.sin(a * 3.1 + i);
      const cap = j === rows - 1;
      const y = (j === 0 ? -0.79 : j === 1 ? -0.14 : cap ? 0.94 : 0.34) + cut - (notch && cap ? 0.39 : 0);
      const colour = cap ? 0xc48c5c : j === 1 ? upper : bed;
      const v = m.vert(...p(x + 0.14 * y, y, d), shade(colour, 0.91 + 0.17 * Math.cos(a + spin)), 0, bone);
      const next = first + j * n + (k + 1) % n;
      if (j) m.quadI(v - n, v, next, next - n);
      else m.tri(underside, v, next);
      if (cap) m.tri(top, next, v);
    }
  }
  if (near) point(m, p(-0.47, 0.1, 0.65), p(-0.38, 0.65, 0.69), p(0.2, 0.38, 0.8), p(-0.42, 0.12, 1.51), lower, bone, 0);
}

// The ground's joint, block-tone and grain channels in the unposed rock.
// The moving chunks keep their cracks even as the warning spot moves from
// the spine to the drifter. No second material or texture per stone.
export function shaleSurface(material: ShaderMaterial) {
  const m = material as unknown as MeshStandardNodeMaterial;
  if (!m.colorNode) return;
  const bone = varying(float(attribute('skinIndex', 'uvec4').x)).setInterpolation('flat');
  const rock = bone.greaterThan(15.5).and(bone.lessThan(24.5));
  const p = positionGeometry.mul(4.5);
  const q = vec2(p.x.add(p.z.mul(0.55)), p.y.sub(p.z.mul(0.64)));
  const blocks = texture(detailTexture(), q.div(7.3));
  const fleck = texture(cloudTexture(), q.mul(0.86));
  const joint = blocks.r.mul(smoothstep(0.27, 0.62, fleck.r));
  const tone = blocks.g.sub(0.5).mul(0.35).add(blocks.a.sub(0.5).mul(0.31)).add(fleck.b.sub(0.5).mul(0.32)).add(1);
  const shade = mix(vec3(1), vec3(0.52, 0.44, 0.68), joint).mul(tone);
  // The same two pictures, looked up once, are the grain of his hide: scuffs, and grit in the cracks.
  const hide = bone.greaterThan(0.5).and(bone.lessThan(12.5));
  const worn = fleck.b.sub(0.5).mul(0.55).add(blocks.a.sub(0.5).mul(0.3)).add(1);
  const skin = mix(vec3(1), vec3(0.58, 0.4, 0.34), blocks.r.mul(smoothstep(0.35, 0.7, fleck.g)).mul(0.8)).mul(worn);
  m.colorNode = (m.colorNode as Node<'vec4'>).mul(vec4(mix(mix(vec3(1), skin, float(hide)), shade, float(rock)), 1));
}
