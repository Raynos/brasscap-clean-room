// @ts-nocheck
// Still water in a dark room, seen from a hand over it: rings going out from
// what fell in, the one hole of daylight in its face, and the thing itself
// upside down. No second picture is drawn for the mirror: what there is to see
// in it is the hole, the walls and one round shape, and those are worked out.
import * as THREE from 'three/webgpu';
import {
  abs, cameraPosition, clamp, cos, cross, dot, exp, float, length, max, mix, mx_noise_float, normalView, normalize, positionLocal, positionViewDirection, positionWorld, pow, reflect, smoothstep, uniform, uv, vec2, vec3, vec4,
} from 'three/tsl';
import { air } from '../../base/air';

export class Pool {
  readonly mesh: THREE.Mesh;
  /** In the world: the middle of the hole overhead and its radius; what lies in the water, and its. */
  readonly hole = uniform(new THREE.Vector4(0, 5, 0, 1));
  readonly thing = uniform(new THREE.Vector4(0, 0, 0, 0.4));
  /** What colour the thing is on its lit side. */
  readonly gold = uniform(new THREE.Color(1.5, 0.8, 0.22));
  /** How hard the rings still run, 0..1. */
  readonly stir = uniform(1);

  constructor(r: number) {
    const m = new THREE.MeshBasicNodeMaterial();
    const P = positionWorld;
    const c = this.thing.xz;
    const d = P.xz.sub(c);
    const len = length(d).max(0.05);
    // the slope of the rings, and of the water's own small unrest
    const ring = cos(len.mul(34).sub(air.time.mul(6.2))).mul(0.55).add(cos(len.mul(19).sub(air.time.mul(4.1))).mul(0.45));
    const k = ring.mul(this.stir).mul(0.085).mul(exp(len.mul(-0.75)));
    const n1 = mx_noise_float(vec3(P.x.mul(3.1), P.z.mul(3.1), air.time.mul(0.35)));
    const n2 = mx_noise_float(vec3(P.z.mul(3.7).add(9), P.x.mul(3.7), air.time.mul(0.31)));
    const slope = d.div(len).mul(k).add(vec2(n1, n2).mul(0.014));
    const N = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));
    const V = normalize(cameraPosition.sub(P));
    const R = reflect(V.negate(), N);
    const f = float(0.05).add(pow(float(1).sub(clamp(dot(V, N), 0, 1)), 4).mul(0.95));
    // the hole overhead: where the mirrored ray goes through its height
    const up = this.hole.y.sub(P.y);
    const at = P.xz.add(R.xz.mul(up.div(max(R.y, 0.02))));
    const sky = smoothstep(this.hole.w.mul(1.25), this.hole.w.mul(0.7), length(at.sub(this.hole.xz)));
    // the bell: how near the ray passes to its middle
    const to = this.thing.xyz.sub(P);
    const near = length(cross(to, R));
    const bell = smoothstep(this.thing.w, this.thing.w.mul(0.86), near).mul(smoothstep(0, 0.1, dot(to, R)));
    const lit = clamp(dot(R, normalize(vec3(0.3, 0.5, 0.2))).mul(0.5).add(0.5), 0, 1);
    const wall = mix(vec3(0.05, 0.028, 0.03), vec3(0.022, 0.016, 0.026), clamp(R.y.mul(1.6), 0, 1));
    const seen = mix(mix(wall, this.gold.mul(lit.mul(0.7).add(0.06)), bell), vec3(4.6, 3.1, 1.75), sky);
    // where the light comes down on it, it goes a little way in
    const under = smoothstep(this.hole.w.mul(1.5), 0, length(P.xz.sub(this.hole.xz)));
    const deep = vec3(0.006, 0.022, 0.024).add(vec3(0.05, 0.085, 0.06).mul(under));
    m.colorNode = vec4(deep.add(seen.mul(f.mul(1.5).min(1))), 1);
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), m);
  }
}

/** Light coming down through dust: a sleeve of it, bright down its middle and gone at its edges. */
export function shaft(top: number, foot: number, tall: number, color: readonly [number, number, number]): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial();
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  m.side = THREE.FrontSide;
  const face = abs(dot(normalView, positionViewDirection));
  const p = positionLocal;
  const motes = mx_noise_float(vec3(p.x.mul(2.6), p.y.mul(0.55).sub(air.time.mul(0.06)), p.z.mul(2.6).add(air.time.mul(0.05))));
  const down = uv().y;
  const a = pow(face, 2.4).mul(down.mul(0.75).add(0.25)).mul(motes.mul(0.45).add(0.75));
  m.colorNode = vec4(uniform(new THREE.Vector3(...color)).mul(a), 1);
  m.opacityNode = a;
  return new THREE.Mesh(new THREE.CylinderGeometry(top, foot, tall, 40, 1, true), m);
}
