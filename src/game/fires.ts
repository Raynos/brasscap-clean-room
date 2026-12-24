// Fire that stands on something and spreads, for the bosses' grounds (Bess's
// burning cars, Ma Hobb's wharf, Lou's ring): sheets of painted flame, all of
// them in one draw, smoke and sparks from the common ones, no light and no pass of its
// own. Where it burns and whom it hurts is its owner's business.
import * as THREE from 'three';
import { abs, attribute, float, mix, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { air } from '../base/air';
import { cloudTexture } from '../base/detail';
import type { Vfx } from './vfx';

const _v = new THREE.Vector3();

/** Where the lens is, for the sheets of flame to be turned to: vfx.ts says, every frame. */
export const fireLens = new THREE.Vector3();

/** A sheet of flame is this much wider than it is tall. */
const WIDE = 1.1;

let shared: THREE.Material | null = null;
/**
 * One material for all of it. Each sheet is a card with fire cut out of it: two pictures of noise go up it, the slow one
 * shapes the licks and the quick one tears them, and they thin out as they rise. Dull red at every edge and at the foot,
 * orange inside that, gold at the heart. (Solid cones stood here before, and read as crystals.)
 */
export function flameMaterial(): THREE.Material {
  if (shared) return shared;
  const m = new MeshBasicNodeMaterial();
  m.name = 'flames';
  m.transparent = true;
  m.depthWrite = false;
  m.side = THREE.DoubleSide;
  const own = attribute('own', 'vec3'); // (a number of its own, its size in metres, and how much of it there is so near the lens)
  const p = uv();
  const q = p.x.mul(2).sub(1);
  const wide = q.mul(q);
  const t = air.time;
  const k = own.y.max(0.05).sqrt().mul(1.3);
  const [x, y] = [p.x.mul(k).mul(WIDE), p.y.mul(k)];
  const slow = texture(cloudTexture(), vec2(x.mul(0.5).add(own.x.mul(0.37)), y.mul(0.24).sub(t.mul(0.55)).add(own.x.mul(0.61)))).r;
  const quick = texture(cloudTexture(), vec2(x.mul(1.1).sub(own.x.mul(0.23)), y.mul(0.55).sub(t))).b;
  const n = slow.mul(0.66).add(quick.mul(0.34)).sub(0.5);
  const body = float(1.02)
    .sub(p.y.mul(1.5))
    .sub(wide.mul(p.y.add(0.5)))
    .add(n.mul(p.y.mul(1.7).add(1.5)))
    .sub(smoothstep(0.7, 1, abs(q)).mul(0.9))
    .sub(smoothstep(0.78, 1, p.y));
  const heat = body.sub(p.y.mul(0.1)).sub(smoothstep(0.34, 0, p.y).mul(0.5));
  // (only the tips are dull red: low down every sheet's edge lies over another sheet, and a dark one was a crack in the fire)
  const rim = mix(vec3(2.3, 0.42, 0.045), vec3(1.2, 0.12, 0.025), smoothstep(0.45, 0.95, p.y));
  let col = mix(rim, vec3(2.5, 0.5, 0.05), smoothstep(0.14, 0.34, heat));
  col = mix(col, vec3(3.4, 1.25, 0.16), smoothstep(0.58, 0.86, heat));
  col = mix(col, vec3(4.1, 2.2, 0.46), smoothstep(1.06, 1.36, heat));
  m.colorNode = col;
  m.opacityNode = smoothstep(0.02, 0.26, body).mul(smoothstep(0, 0.1, p.y.sub(wide.mul(0.07)))).mul(float(1).sub(smoothstep(0.35, 0.95, p.y).mul(0.5))).mul(own.z);
  shared = m as unknown as THREE.Material;
  return shared;
}

/** `most` sheets in one draw. */
export function flameSheets(most: number): THREE.InstancedMesh {
  const card = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  card.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage));
  return new THREE.InstancedMesh(card, flameMaterial(), most);
}

export class Fires {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  /** How many were asked for this frame, seen or not: a sheet's looks go by this, or all of them jumped whenever one went out. */
  private asked = 0;
  private t = 0;
  private smoke = 0;
  /** Each sheet as it is asked for: foot (3), up (3), across (3), own number, size, how much of it; and how far from the lens. */
  private readonly put: Float32Array;
  private readonly far: Float32Array;
  private readonly order: Uint16Array;

  constructor(scene: THREE.Object3D, readonly most: number, name: string) {
    this.mesh = flameSheets(most);
    this.put = new Float32Array(most * 12);
    this.far = new Float32Array(most);
    this.order = new Uint16Array(most);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.userData.now = true;
    this.mesh.visible = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }

  /** Before the tongues of this frame are set down. */
  begin(dt: number): void {
    this.t += dt;
    this.smoke -= dt;
    this.n = this.asked = 0;
  }

  /** One at `p`, `size` metres tall, blown `lean` radians toward heading `to`; `much`: how much of it there is, 1 as a rule (more: it stays longer as the lens comes near). */
  tongue(p: THREE.Vector3, size: number, lean = 0, to = 0, much = 1): void {
    const i = this.asked++;
    if (this.n >= this.most || size < 0.05) return;
    const [dx, dz] = [fireLens.x - p.x, fireLens.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    // (right at the lens a flame is an orange smear over the picture: it is gone by the time the lens is in it)
    const there = THREE.MathUtils.smoothstep(d, 1.3, 3) * much;
    if (there < 0.02) return;
    const t = this.t * (3 + (i % 5) * 0.4) + i * 2.4;
    const h = size * (1.12 + 0.08 * Math.sin(t));
    const w = size * WIDE * (1 + 0.05 * Math.sin(t * 1.3 + 1));
    // up it, blown over; across it, square to the lens; its foot a little in the ground
    const [s, c] = [Math.sin(lean) * h, Math.cos(lean) * h];
    // (never two in one plane: every other one is turned a little further)
    const a = 0.22 * Math.sin(i * 2.3);
    const [fx, fz] = [(dx * Math.cos(a) + dz * Math.sin(a)) / d, (dz * Math.cos(a) - dx * Math.sin(a)) / d];
    const P = this.put;
    const o = this.n * 12;
    P[o] = p.x;
    P[o + 1] = p.y - 0.05 * h;
    P[o + 2] = p.z;
    P[o + 3] = Math.sin(to) * s;
    P[o + 4] = c;
    P[o + 5] = Math.cos(to) * s;
    P[o + 6] = fz * w;
    P[o + 7] = 0;
    P[o + 8] = -fx * w;
    P[o + 9] = (i * 1.7) % 31;
    P[o + 10] = size;
    P[o + 11] = Math.min(1, there);
    this.far[this.n++] = d;
  }

  /** Smoke and sparks off one of them now and then, `every` seconds over them all. */
  reek(vfx: Vfx, p: THREE.Vector3, size: number, every: number): void {
    if (this.smoke > 0) return;
    this.smoke = every;
    _v.copy(p).setY(p.y + size * 0.9);
    vfx.burst(_v, SMOKE(size));
    vfx.burst(_v, SPARKS);
  }

  /** The furthest first, so that each lies over what is behind it. */
  end(): void {
    const { n, order, far, put } = this;
    for (let i = 0; i < n; i++) {
      let k = i;
      for (; k > 0 && far[order[k - 1]!]! < far[i]!; k--) order[k] = order[k - 1]!;
      order[k] = i;
    }
    const M = this.mesh.instanceMatrix.array as Float32Array;
    const own = this.mesh.geometry.getAttribute('own') as THREE.InstancedBufferAttribute;
    for (let k = 0; k < n; k++) {
      const o = order[k]! * 12;
      const m = k * 16;
      M[m] = put[o + 6]!;
      M[m + 1] = 0;
      M[m + 2] = put[o + 8]!;
      M[m + 4] = put[o + 3]!;
      M[m + 5] = put[o + 4]!;
      M[m + 6] = put[o + 5]!;
      M[m + 8] = -put[o + 8]!;
      M[m + 9] = 0;
      M[m + 10] = put[o + 6]!;
      M[m + 12] = put[o]!;
      M[m + 13] = put[o + 1]!;
      M[m + 14] = put[o + 2]!;
      M[m + 3] = M[m + 7] = M[m + 11] = 0;
      M[m + 15] = 1;
      own.setXYZ(k, put[o + 9]!, put[o + 10]!, put[o + 11]!);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    own.needsUpdate = true;
  }
}

const DIR = new THREE.Vector3(0, 1, 0);
const smoke = { shape: 'smoke' as const, n: 1, speed: [0.8, 2] as [number, number], dir: DIR, cone: 0.35, life: [0.9, 1.8] as [number, number], size: [0.3, 0.6] as [number, number], grow: 3, color: [0.2, 0.17, 0.17] as [number, number, number], alpha: 0.4, drag: 0.8, gravity: -1.5 };
const SMOKE = (size: number) => {
  smoke.size[0] = 0.25 * size;
  smoke.size[1] = 0.5 * size;
  return smoke;
};
const SPARKS = { n: 4, speed: [1, 3] as [number, number], dir: DIR, cone: 0.7, life: [0.5, 1.1] as [number, number], size: [0.03, 0.07] as [number, number], color: [6, 2.6, 0.5] as [number, number, number], gravity: -1 };
