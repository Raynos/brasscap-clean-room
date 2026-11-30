// Everything that flashes, drifts, flies and fades: one particle pool, bullet
// tracers, blade trails, shock rings and the fires that burn in camps.
import * as THREE from 'three';
import { lights } from '../render/lit';
import { atmo } from '../render/atmosphere';

const MAX = 2600;
const MAX_TRACERS = 40;
const MAX_RINGS = 12;

const VERT = /* glsl */ `
attribute vec4 aCol;
attribute float aSize;
uniform float uScale;
varying vec4 vCol;
void main() {
  vCol = aCol;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSize * uScale / max(-mv.z, 0.05), 420.0);
}`;
const FRAG = /* glsl */ `
precision highp float;
varying vec4 vCol;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  // a soft-edged facet rather than a fuzzy blob: reads as low-poly dust
  float a = smoothstep(1.0, 0.55, d);
  // premultiplied: vCol.a is coverage, negative alpha marks additive glow
  float cover = abs(vCol.a) * a;
  gl_FragColor = vec4(vCol.rgb * cover, vCol.a < 0.0 ? 0.0 : cover);
}`;

interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  r: number;
  g: number;
  b: number;
  a: number;
  add: boolean;
  grav: number;
  drag: number;
}

export interface Burst {
  n: number;
  /** Speed range, m/s. */
  speed: [number, number];
  /** Cone: direction and half-angle (radians); omit for a sphere. */
  dir?: THREE.Vector3;
  cone?: number;
  life: [number, number];
  size: [number, number];
  /** Size at the end as a multiple of the start. */
  grow?: number;
  color: [number, number, number];
  /** Random brightness spread 0..1. */
  vary?: number;
  alpha?: number;
  add?: boolean;
  gravity?: number;
  drag?: number;
  /** Spawn radius. */
  spread?: number;
  /** Bias the velocity upward. */
  up?: number;
}

const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _side = new THREE.Vector3();

export class Trail {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private n: number;
  private head = 0;
  private age: Float32Array;
  private live = 0;
  on = false;
  constructor(
    scene: THREE.Scene,
    private color: [number, number, number] = [3.0, 2.3, 1.4],
    n = 14,
  ) {
    this.n = n;
    this.pos = new Float32Array(n * 2 * 3);
    this.col = new Float32Array(n * 2 * 4);
    this.age = new Float32Array(n).fill(9);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 color; varying vec4 vC; void main(){ vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `precision highp float; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * vC.a, 0.0); }`,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        depthWrite: false,
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);
  }

  /** Feed the two ends of the edge each frame while `on`. */
  update(dt: number, base: THREE.Vector3, tip: THREE.Vector3): void {
    const n = this.n;
    for (let i = 0; i < n; i++) this.age[i] = this.age[i]! + dt;
    if (this.on) {
      // shift history
      this.pos.copyWithin(6, 0, (n - 1) * 6);
      this.age.copyWithin(1, 0, n - 1);
      this.pos[0] = base.x;
      this.pos[1] = base.y;
      this.pos[2] = base.z;
      this.pos[3] = tip.x;
      this.pos[4] = tip.y;
      this.pos[5] = tip.z;
      this.age[0] = 0;
      this.live = 0.22;
    } else this.live -= dt;
    if (this.live <= 0) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    const [r, g, b] = this.color;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, 1 - this.age[i]! / 0.16);
      const k = a * a;
      const o = i * 8;
      this.col[o] = r * 0.4;
      this.col[o + 1] = g * 0.3;
      this.col[o + 2] = b * 0.3;
      this.col[o + 3] = k * 0.15;
      this.col[o + 4] = r;
      this.col[o + 5] = g;
      this.col[o + 6] = b;
      this.col[o + 7] = k;
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    void this.head;
  }

  /** Forget the history (weapon changed hands, teleport). */
  reset(p: THREE.Vector3): void {
    for (let i = 0; i < this.n * 2; i++) {
      this.pos[i * 3] = p.x;
      this.pos[i * 3 + 1] = p.y;
      this.pos[i * 3 + 2] = p.z;
    }
    this.age.fill(9);
  }
}

export class Vfx {
  private ps: P[] = [];
  private free: number[] = [];
  private livePs: number[] = [];
  private geo: THREE.BufferGeometry;
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  // tracers
  private tPos: Float32Array;
  private tCol: Float32Array;
  private tracers: { a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; w: number; r: number; g: number; bl: number; live: boolean }[] = [];
  private tMesh: THREE.Mesh;
  // rings
  private rings: { mesh: THREE.Mesh; t: number; life: number; r0: number; r1: number; live: boolean }[] = [];
  private fires: THREE.Vector3[] = [];
  private fireAcc = 0;
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    for (let i = 0; i < MAX; i++) {
      this.ps.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s0: 1, s1: 1, r: 1, g: 1, b: 1, a: 1, add: false, grav: 0, drag: 0 });
      this.free.push(MAX - 1 - i);
    }
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 4);
    this.size = new Float32Array(MAX);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);

    // tracers: camera-facing streaks
    this.tPos = new Float32Array(MAX_TRACERS * 4 * 3);
    this.tCol = new Float32Array(MAX_TRACERS * 4 * 4);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tPos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(this.tCol, 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < MAX_TRACERS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    tg.setIndex(idx);
    this.tMesh = new THREE.Mesh(
      tg,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 color; varying vec4 vC; void main(){ vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `precision highp float; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * vC.a, 0.0); }`,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        depthWrite: false,
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    this.tMesh.frustumCulled = false;
    this.tMesh.renderOrder = 21;
    scene.add(this.tMesh);
    for (let i = 0; i < MAX_TRACERS; i++) this.tracers.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, life: 0.1, w: 0.03, r: 1, g: 1, bl: 1, live: false });

    // shock rings
    const ringGeo = new THREE.RingGeometry(0.82, 1, 28, 1);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_RINGS; i++) {
      const mesh = new THREE.Mesh(
        ringGeo,
        new THREE.ShaderMaterial({
          uniforms: { uCol: { value: new THREE.Vector4(1, 1, 1, 1) } },
          vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `precision highp float; uniform vec4 uCol; void main(){ gl_FragColor = vec4(uCol.rgb * uCol.a, 0.0); }`,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          depthWrite: false,
          side: THREE.DoubleSide,
          transparent: true,
        }),
      );
      mesh.visible = false;
      mesh.renderOrder = 9;
      scene.add(mesh);
      this.rings.push({ mesh, t: 0, life: 0.4, r0: 0.5, r1: 4, live: false });
    }
  }

  setFires(f: THREE.Vector3[]): void {
    this.fires = f;
  }

  // ------------------------------------------------------------ emitters
  burst(at: THREE.Vector3, o: Burst): void {
    for (let i = 0; i < o.n; i++) {
      const id = this.free.pop();
      if (id === undefined) return;
      const p = this.ps[id]!;
      // direction
      let dx: number;
      let dy: number;
      let dz: number;
      if (o.dir && o.cone !== undefined) {
        const u = Math.random();
        const ang = Math.random() * Math.PI * 2;
        const ca = 1 - u * (1 - Math.cos(o.cone));
        const sa = Math.sqrt(1 - ca * ca);
        _a.copy(o.dir).normalize();
        _side.set(_a.y, _a.z, -_a.x).cross(_a).normalize();
        _b.crossVectors(_a, _side);
        dx = _a.x * ca + (_side.x * Math.cos(ang) + _b.x * Math.sin(ang)) * sa;
        dy = _a.y * ca + (_side.y * Math.cos(ang) + _b.y * Math.sin(ang)) * sa;
        dz = _a.z * ca + (_side.z * Math.cos(ang) + _b.z * Math.sin(ang)) * sa;
      } else {
        const zz = Math.random() * 2 - 1;
        const ang = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(1 - zz * zz);
        dx = Math.cos(ang) * rr;
        dy = zz;
        dz = Math.sin(ang) * rr;
      }
      const sp = o.speed[0] + Math.random() * (o.speed[1] - o.speed[0]);
      const sr = o.spread ?? 0;
      p.x = at.x + (Math.random() - 0.5) * 2 * sr;
      p.y = at.y + (Math.random() - 0.5) * 2 * sr * 0.5;
      p.z = at.z + (Math.random() - 0.5) * 2 * sr;
      p.vx = dx * sp;
      p.vy = dy * sp + (o.up ?? 0);
      p.vz = dz * sp;
      p.max = o.life[0] + Math.random() * (o.life[1] - o.life[0]);
      p.life = p.max;
      p.s0 = o.size[0] + Math.random() * (o.size[1] - o.size[0]);
      p.s1 = p.s0 * (o.grow ?? 1);
      const k = 1 - (o.vary ?? 0.2) * Math.random();
      p.r = o.color[0] * k;
      p.g = o.color[1] * k;
      p.b = o.color[2] * k;
      p.a = o.alpha ?? 1;
      p.add = !!o.add;
      p.grav = o.gravity ?? 0;
      p.drag = o.drag ?? 0;
      this.livePs.push(id);
    }
  }

  /** Kicked-up dust: footfalls, landings, bullets in dirt. */
  dust(at: THREE.Vector3, amount = 1, tint: [number, number, number] = [0.95, 0.62, 0.38]): void {
    this.burst(at, { n: Math.round(5 * amount), speed: [0.3, 1.6 * Math.sqrt(amount)], life: [0.5, 1.1], size: [0.25, 0.5 * Math.sqrt(amount) + 0.2], grow: 2.6, color: tint, alpha: 0.34, drag: 2.4, up: 0.5, spread: 0.2 * amount, gravity: -0.15 });
  }

  sparks(at: THREE.Vector3, dir: THREE.Vector3, n = 8): void {
    this.burst(at, { n, speed: [3, 11], dir, cone: 1.0, life: [0.12, 0.34], size: [0.035, 0.07], color: [9, 5.2, 1.6], add: true, gravity: 16, drag: 1.2 });
  }

  /** A hit on something alive: a brick-red spray and a puff. */
  hit(at: THREE.Vector3, dir: THREE.Vector3, big = false): void {
    this.burst(at, { n: big ? 16 : 9, speed: [1.5, big ? 8 : 5.5], dir, cone: 0.7, life: [0.22, 0.5], size: [0.05, 0.12], color: [0.75, 0.07, 0.04], gravity: 13, drag: 1.6, alpha: 0.95 });
    this.burst(at, { n: big ? 5 : 3, speed: [0.3, 1.4], life: [0.25, 0.5], size: [0.2, 0.36], grow: 2, color: [0.6, 0.12, 0.08], alpha: 0.3, drag: 3 });
    this.burst(at, { n: 1, speed: [0, 0], life: [0.07, 0.09], size: [big ? 1.1 : 0.7, big ? 1.3 : 0.8], color: [4.5, 3.2, 2.0], add: true, alpha: 0.9 });
  }

  /** Metal on metal, lead on tin plate. */
  clang(at: THREE.Vector3, dir: THREE.Vector3): void {
    this.sparks(at, dir, 14);
    this.burst(at, { n: 1, speed: [0, 0], life: [0.06, 0.08], size: [0.9, 1.0], color: [5, 4.4, 3.4], add: true });
  }

  /** A bullet striking the world. */
  impact(at: THREE.Vector3, normal: THREE.Vector3, kind: 'rock' | 'wood' | 'metal' | 'water' = 'rock'): void {
    if (kind === 'metal') {
      this.clang(at, normal);
      return;
    }
    if (kind === 'water') {
      this.burst(at, { n: 10, speed: [1.5, 5], dir: normal, cone: 0.35, life: [0.3, 0.6], size: [0.06, 0.14], color: [0.75, 0.9, 1.0], gravity: 12, alpha: 0.7 });
      return;
    }
    const c: [number, number, number] = kind === 'wood' ? [0.62, 0.45, 0.28] : [0.9, 0.5, 0.3];
    this.burst(at, { n: 7, speed: [1.2, 5], dir: normal, cone: 0.8, life: [0.25, 0.55], size: [0.04, 0.1], color: c, gravity: 12, drag: 1 });
    this.burst(at, { n: 4, speed: [0.4, 1.8], dir: normal, cone: 0.9, life: [0.4, 0.9], size: [0.22, 0.4], grow: 2.4, color: c, alpha: 0.32, drag: 2.5 });
    if (kind === 'rock') this.sparks(at, normal, 3);
  }

  /** Muzzle blast: flash, smoke, a wink of light. */
  muzzle(at: THREE.Vector3, dir: THREE.Vector3, power = 1, smoke = true): void {
    this.burst(at, { n: 1, speed: [0, 0], life: [0.045, 0.06], size: [0.55 * power, 0.7 * power], color: [8, 5.4, 2.2], add: true });
    this.burst(at, { n: 5, speed: [6, 18], dir, cone: 0.22, life: [0.04, 0.09], size: [0.16 * power, 0.3 * power], color: [8, 4.4, 1.4], add: true });
    if (smoke) this.burst(at, { n: Math.round(4 * power), speed: [0.8, 3.2], dir, cone: 0.4, life: [0.5, 1.2], size: [0.16, 0.3], grow: 3.2, color: [0.8, 0.76, 0.72], alpha: 0.26, drag: 2.6, gravity: -0.5 });
    else this.burst(_b.copy(at).addScaledVector(dir, 0.5), { n: 2, speed: [2, 5], dir, cone: 0.3, life: [0.3, 0.7], size: [0.06, 0.1], grow: 3, color: [0.8, 0.76, 0.72], alpha: 0.16, drag: 3, gravity: -0.6 });
    this.sparks(at, dir, Math.round(3 * power));
    lights.add(_v.copy(at), 0xffb45a, 9 * power, { ttl: 0.07, priority: 5, intensity: 2.2 });
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3, width = 0.03, color: [number, number, number] = [6, 4.2, 2.0]): void {
    const t = this.tracers.find((x) => !x.live);
    if (!t) return;
    t.a.copy(from);
    t.b.copy(to);
    t.t = 0;
    t.life = 0.09 + Math.min(0.08, from.distanceTo(to) / 900);
    t.w = width;
    t.r = color[0];
    t.g = color[1];
    t.bl = color[2];
    t.live = true;
  }

  ring(at: THREE.Vector3, r0: number, r1: number, life = 0.4, color: [number, number, number] = [3, 2.2, 1.4]): void {
    const r = this.rings.find((x) => !x.live);
    if (!r) return;
    r.live = true;
    r.t = 0;
    r.life = life;
    r.r0 = r0;
    r.r1 = r1;
    r.mesh.position.copy(at);
    r.mesh.position.y += 0.08;
    (r.mesh.material as THREE.ShaderMaterial).uniforms.uCol!.value.set(color[0], color[1], color[2], 1);
    r.mesh.visible = true;
  }

  explosion(at: THREE.Vector3, radius = 5): void {
    const k = radius / 5;
    this.burst(at, { n: 2, speed: [0, 0], life: [0.1, 0.14], size: [6 * k, 7.5 * k], color: [9, 6, 2.6], add: true });
    this.burst(at, { n: 26, speed: [3, 13 * k], life: [0.25, 0.6], size: [0.6 * k, 1.5 * k], grow: 1.6, color: [8, 3.2, 0.7], add: true, drag: 3.2, up: 2 });
    this.burst(at, { n: 30, speed: [2, 9 * k], life: [0.9, 2.2], size: [0.9 * k, 1.8 * k], grow: 2.6, color: [0.2, 0.17, 0.16], alpha: 0.6, drag: 2.2, up: 2.4, gravity: -1.2 });
    this.burst(at, { n: 30, speed: [6, 20 * k], life: [0.5, 1.2], size: [0.07, 0.2], color: [0.55, 0.32, 0.2], gravity: 18, drag: 0.4, up: 5 });
    this.burst(at, { n: 24, speed: [6, 22], life: [0.3, 0.8], size: [0.04, 0.08], color: [9, 5, 1.6], add: true, gravity: 12, up: 4 });
    this.burst(at, { n: 18, speed: [2, 6 * k], life: [0.9, 1.7], size: [0.8, 1.6], grow: 2.4, color: [0.95, 0.62, 0.38], alpha: 0.3, drag: 1.8, spread: radius * 0.4 });
    this.ring(at, 0.5, radius * 1.25, 0.32, [5, 3.4, 1.8]);
    lights.add(_v.copy(at).setY(at.y + 1), 0xff9a3a, radius * 5, { ttl: 0.35, priority: 9, intensity: 4 });
  }

  /** A puff where something vanished or appeared (loot, summons, wyrm burrow). */
  poof(at: THREE.Vector3, color: [number, number, number] = [0.95, 0.62, 0.38], size = 1): void {
    this.burst(at, { n: Math.round(14 * size), speed: [0.6, 3 * size], life: [0.5, 1.1], size: [0.3 * size, 0.7 * size], grow: 2.2, color, alpha: 0.4, drag: 2.4, up: 1 });
  }

  /** Gold glitter for loot, XP and level-ups. */
  glitter(at: THREE.Vector3, n = 12, color: [number, number, number] = [7, 5, 1.6]): void {
    this.burst(at, { n, speed: [0.6, 3.2], life: [0.4, 1.0], size: [0.04, 0.09], color, add: true, gravity: -1.5, drag: 1.5, up: 1.5, spread: 0.3 });
  }

  // ------------------------------------------------------------ frame
  update(dt: number, camera: THREE.PerspectiveCamera, viewportH: number): void {
    this.mat.uniforms.uScale!.value = viewportH / (2 * Math.tan((camera.fov * Math.PI) / 360));

    // camp fires near the camera
    this.fireAcc += dt;
    if (this.fireAcc > 0.05) {
      this.fireAcc = 0;
      for (const f of this.fires) {
        if (f.distanceToSquared(camera.position) > 70 * 70) continue;
        this.burst(f, { n: 2, speed: [0.2, 0.7], life: [0.35, 0.7], size: [0.28, 0.5], grow: 0.25, color: [7, 2.6, 0.5], add: true, up: 1.9, spread: 0.16, drag: 0.6 });
        if (Math.random() < 0.5) this.burst(f, { n: 1, speed: [0.3, 1.2], life: [0.8, 1.8], size: [0.03, 0.05], color: [8, 3.4, 0.8], add: true, up: 2.4, spread: 0.2, gravity: -1.2 });
        if (Math.random() < 0.35) this.burst(_v.copy(f).setY(f.y + 0.9), { n: 1, speed: [0.1, 0.4], life: [1.6, 3], size: [0.35, 0.5], grow: 3.4, color: [0.26, 0.22, 0.22], alpha: 0.2, up: 1.4, drag: 0.3 });
      }
    }

    // integrate
    const wind = 0.5 + atmo.uDust.value * 6;
    let n = 0;
    const live = this.livePs;
    for (let i = live.length - 1; i >= 0; i--) {
      const id = live[i]!;
      const p = this.ps[id]!;
      p.life -= dt;
      if (p.life <= 0) {
        live[i] = live[live.length - 1]!;
        live.pop();
        this.free.push(id);
        continue;
      }
      const dr = Math.exp(-p.drag * dt);
      p.vx = p.vx * dr + (p.drag > 1.5 ? wind * dt : 0);
      p.vy = p.vy * dr - p.grav * dt;
      p.vz = p.vz * dr;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const u = 1 - p.life / p.max;
      const o = n * 3;
      this.pos[o] = p.x;
      this.pos[o + 1] = p.y;
      this.pos[o + 2] = p.z;
      const fade = p.add ? 1 - u * u : Math.min(1, u * 8) * (1 - u) * (1 - u) * 1.6;
      const c = n * 4;
      this.col[c] = p.r;
      this.col[c + 1] = p.g;
      this.col[c + 2] = p.b;
      this.col[c + 3] = p.add ? -Math.min(1, fade) * p.a : Math.min(1, fade * p.a);
      this.size[n] = p.s0 + (p.s1 - p.s0) * u;
      n++;
    }
    this.geo.setDrawRange(0, n);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aCol as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;

    // tracers
    let any = false;
    for (let i = 0; i < MAX_TRACERS; i++) {
      const t = this.tracers[i]!;
      const o = i * 12;
      const c = i * 16;
      if (!t.live) {
        for (let k = 0; k < 16; k++) this.tCol[c + k] = 0;
        continue;
      }
      t.t += dt;
      const u = t.t / t.life;
      if (u >= 1) {
        t.live = false;
        for (let k = 0; k < 16; k++) this.tCol[c + k] = 0;
        continue;
      }
      any = true;
      // the streak runs from a moving tail to the head
      _a.lerpVectors(t.a, t.b, Math.min(1, u * 1.6));
      _b.lerpVectors(t.a, t.b, Math.min(1, u * 1.6 + 0.35));
      _v.subVectors(_b, _a);
      _side.subVectors(camera.position, _a).cross(_v).normalize().multiplyScalar(t.w * (1 + _a.distanceTo(camera.position) * 0.02));
      this.tPos[o] = _a.x - _side.x;
      this.tPos[o + 1] = _a.y - _side.y;
      this.tPos[o + 2] = _a.z - _side.z;
      this.tPos[o + 3] = _a.x + _side.x;
      this.tPos[o + 4] = _a.y + _side.y;
      this.tPos[o + 5] = _a.z + _side.z;
      this.tPos[o + 6] = _b.x + _side.x;
      this.tPos[o + 7] = _b.y + _side.y;
      this.tPos[o + 8] = _b.z + _side.z;
      this.tPos[o + 9] = _b.x - _side.x;
      this.tPos[o + 10] = _b.y - _side.y;
      this.tPos[o + 11] = _b.z - _side.z;
      const a = 1 - u;
      for (let k = 0; k < 4; k++) {
        this.tCol[c + k * 4] = t.r;
        this.tCol[c + k * 4 + 1] = t.g;
        this.tCol[c + k * 4 + 2] = t.bl;
        this.tCol[c + k * 4 + 3] = k < 2 ? a * 0.15 : a;
      }
    }
    this.tMesh.visible = any;
    if (any) {
      (this.tMesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.tMesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    // rings
    for (const r of this.rings) {
      if (!r.live) continue;
      r.t += dt;
      const u = r.t / r.life;
      if (u >= 1) {
        r.live = false;
        r.mesh.visible = false;
        continue;
      }
      const e = 1 - (1 - u) * (1 - u);
      const s = r.r0 + (r.r1 - r.r0) * e;
      r.mesh.scale.set(s, 1, s);
      (r.mesh.material as THREE.ShaderMaterial).uniforms.uCol!.value.w = (1 - u) * (1 - u);
    }
  }
}
