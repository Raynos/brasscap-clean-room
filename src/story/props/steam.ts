// @ts-nocheck
// Steam, smoke, spray and dust that can be looked at: a few dozen soft bodies,
// each a rolling cloud with a lit side and a dark one, sorted back to front.
// (The game's own particles are cut stones of dust a hand across; one of them
// four metres wide is a hexagon.) It is the title's four notes too.
import * as THREE from 'three/webgpu';
import { changedPrefix } from '../../render/stream';
import {
  Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, dot, float, length, max, mix, mrt, normalize, positionGeometry, smoothstep, sqrt, uniform, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N } from '../../base/air';
import { frame } from '../../base/ports';

export interface Puff {
  at: THREE.Vector3;
  vel?: THREE.Vector3;
  /** Metres across when new, and how many times that when gone. */
  size: number;
  grow?: number;
  life: number;
  alpha?: number;
  /** Rises (or falls) at this many m/s², and is slowed by so much a second. */
  rise?: number;
  drag?: number;
  /** 0..1: how white; soot is dark. */
  white?: number;
  /** How soon it is whole, seconds. */
  swell?: number;
}

const MOST = 96;
interface Live extends Required<Omit<Puff, 'at' | 'vel'>> {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  seed: number;
  d: number;
}

export class Steam {
  readonly mesh: THREE.Mesh;
  /** The air's own drift, m/s: what it is all carried along by. */
  readonly wind = new THREE.Vector3();
  readonly look = {
    /** Where its light comes from, what the light is, the shaded side, and a glow from underneath. */
    dir: uniform(new THREE.Vector3(-0.7, 0.35, 0.4).normalize()),
    lit: uniform(new THREE.Color(1.5, 0.85, 0.5)),
    dark: uniform(new THREE.Color(0.28, 0.2, 0.26)),
    under: uniform(new THREE.Color(0, 0, 0)),
    /** 0: solid billows; 1: torn thin. */
    torn: uniform(0.35),
  };
  private readonly live: Live[] = [];
  private readonly pos = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly how = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos.setUsage(THREE.StreamDrawUsage);
    this.how.setUsage(THREE.StreamDrawUsage);
    g.setAttribute('sPos', this.pos);
    g.setAttribute('sHow', this.how);
    g.instanceCount = 0;
    const m = new THREE.NodeMaterial();
    m.lights = false;
    m.fog = false;
    const L = this.look;
    const p = attribute('sPos', 'vec4');
    const h = attribute('sHow', 'vec4'); // alpha, age 0..1, seed, white
    const corner = positionGeometry.xy;
    const mv = cameraViewMatrix.mul(vec4(p.xyz, 1));
    m.vertexNode = Fn(() => cameraProjectionMatrix.mul(vec4(mv.xy.add(corner.mul(p.w)), mv.z, 1)))();
    const q = varying(vec2(corner));
    const a = varying(h);
    const nearby = varying(smoothstep(0.25, 1.3, mv.z.negate()));
    // rolling: two noises, the coarse one turning slowly in on itself as it ages
    const spin = a.z.mul(6.283);
    const rot = vec2(q.x.mul(spin.cos()).sub(q.y.mul(spin.sin())), q.x.mul(spin.sin()).add(q.y.mul(spin.cos())));
    const c1 = N(rot.mul(0.11).add(vec2(a.z.mul(3.7), a.z.mul(9.1).add(a.y.mul(0.09)))));
    const c2 = N(rot.mul(0.29).add(vec2(a.z.mul(5.3).sub(a.y.mul(0.12)), a.z.mul(2.9))));
    const lump = c1.r.mul(0.62).add(c2.g.mul(0.38)).sub(0.5);
    const r = length(q);
    const body = float(1).sub(r).add(lump.mul(mix(float(0.75), float(1.5), L.torn)));
    const cover = smoothstep(0.08, mix(float(0.42), float(0.85), a.y), body).mul(smoothstep(1, 0.82, r)).mul(a.x).mul(nearby);
    // a ball of it, its skin pushed about by the same lumps
    const nz = sqrt(clamp(float(1).sub(r.mul(r)), 0.04, 1));
    const lift = vec2(c1.r.sub(N(rot.mul(0.11).add(vec2(a.z.mul(3.7).add(0.02), a.z.mul(9.1).add(a.y.mul(0.09))))).r), c2.g.sub(N(rot.mul(0.29).add(vec2(a.z.mul(5.3).sub(a.y.mul(0.12)), a.z.mul(2.9).add(0.02)))).g)).mul(3.2);
    const n = normalize(vec3(q.add(lift), nz));
    const l = normalize(cameraViewMatrix.mul(vec4(L.dir, 0)).xyz);
    const sun = smoothstep(-0.35, 0.95, dot(n, l).add(lump.mul(0.5)));
    // thin edges with the light behind them glow
    const through = smoothstep(0.5, 0.12, body).mul(max(l.z.negate(), 0)).mul(0.8);
    const col = mix(L.dark, L.lit, clamp(sun.add(through), 0, 1)).add(L.under.mul(smoothstep(0.2, -0.9, n.y))).mul(mix(float(0.22), float(1), a.w));
    m.outputNode = Fn(() => {
      cover.lessThan(0.004).discard();
      return vec4(col.mul(cover), cover);
    })();
    if (frame.targets) m.mrtNode = mrt({ normal: vec4(0, 0, 0, cover), velocity: vec4(0) });
    m.transparent = true;
    m.depthWrite = false;
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.OneFactor;
    m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  puff(o: Puff): void {
    if (this.live.length >= MOST) this.live.shift();
    const v = o.vel;
    this.live.push({
      x: o.at.x, y: o.at.y, z: o.at.z, vx: v?.x ?? 0, vy: v?.y ?? 0, vz: v?.z ?? 0,
      size: o.size, grow: o.grow ?? 3, life: o.life, alpha: o.alpha ?? 0.85, rise: o.rise ?? 0, drag: o.drag ?? 0.8, white: o.white ?? 1, swell: o.swell ?? 0.12, age: 0, seed: Math.random(), d: 0,
    });
  }
  get count(): number {
    return this.live.length;
  }
  clear(): void {
    this.live.length = 0;
    this.mesh.geometry.instanceCount = 0;
  }

  update(dt: number, cam: THREE.Vector3): void {
    const w = this.wind;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        this.live.splice(i, 1);
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx = w.x + (p.vx - w.x) * k;
      p.vy = (p.vy - w.y) * k + w.y + p.rise * dt;
      p.vz = w.z + (p.vz - w.z) * k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.d = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
    }
    this.live.sort((a, b) => b.d - a.d);
    this.live.forEach((p, i) => {
      const u = p.age / p.life;
      const s = (p.size * (1 + (p.grow - 1) * (1 - (1 - u) ** 2.2))) / 2;
      this.pos.array.set([p.x, p.y, p.z, s * 1.25], i * 4);
      const a = p.alpha * Math.min(1, p.age / Math.max(p.swell, 1e-3)) * (1 - u) ** 0.9;
      this.how.array.set([a, u, p.seed, p.white], i * 4);
    });
    changedPrefix(this.pos, this.live.length);
    changedPrefix(this.how, this.live.length);
    this.mesh.geometry.instanceCount = this.live.length;
  }
}
