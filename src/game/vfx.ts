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
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _p4 = new THREE.Vector3();
const _p5 = new THREE.Vector3();
const _p6 = new THREE.Vector3();
const _p7 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();

type Rgb = [number, number, number];
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (i: number, seed: number) => {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Hard-edged triangles in flat colour: the blade's arc, the star of a blow, a
 * muzzle flash, a bullet's streak. The world here is cut from flat facets, and
 * its effects are cut the same way (a soft glow disc at a blow hid the body it
 * landed on; a smooth-shaded ribbon behind the blade read as a banana).
 * Colour is premultiplied by alpha; alpha below zero is added light. Drawn by
 * the render base's `facets` port (src/base/ports.ts).
 */
class Facets {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private n = 0;
  constructor(
    scene: THREE.Scene,
    private max: number,
    order: number,
  ) {
    this.pos = new Float32Array(max * 9);
    this.col = new Float32Array(max * 12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 color; varying vec4 vF; void main(){ vF = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `precision highp float; varying vec4 vF; void main(){ gl_FragColor = vec4(vF.rgb * abs(vF.a), max(vF.a, 0.0)); }`,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        depthWrite: false,
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
  }

  begin(): void {
    this.n = 0;
  }

  /** One triangle, one colour over all of it unless the corners are given their own alpha. */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: Rgb, aa: number, ab = aa, ac = aa): void {
    if (this.n >= this.max) return;
    const o = this.n * 9;
    const p = this.pos;
    p[o] = a.x;
    p[o + 1] = a.y;
    p[o + 2] = a.z;
    p[o + 3] = b.x;
    p[o + 4] = b.y;
    p[o + 5] = b.z;
    p[o + 6] = c.x;
    p[o + 7] = c.y;
    p[o + 8] = c.z;
    const q = this.n * 12;
    const k = this.col;
    for (let i = 0; i < 3; i++) {
      k[q + i * 4] = col[0];
      k[q + i * 4 + 1] = col[1];
      k[q + i * 4 + 2] = col[2];
    }
    k[q + 3] = aa;
    k[q + 7] = ab;
    k[q + 11] = ac;
    this.n++;
  }

  end(): void {
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.geometry.setDrawRange(0, this.n * 3);
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** How long a cut of the blade's arc stays in the air, seconds: five frames, so the arc is the swing and nothing after it. */
const ARC_LIFE = 0.085;

/**
 * The arc a blade cuts: a short fan of flat facets behind the edge, widest at
 * the blade and run out to a point where the swing was a moment ago. It is fed
 * while the blow travels and is gone within `ARC_LIFE` of the blow ending.
 *
 * The cuts are kept about the swinger (`anchor`), not in the world: a lunge or a
 * roll carries the blade six metres in a third of a second, and an arc left in
 * the world behind it was a gold crescent a metre long hanging where he had been.
 * And a frame in which the blade turned far is filled in round the hand, so on a
 * slow frame the arc is still an arc and not one flat plank from shoulder to hand.
 */
export class Trail {
  readonly mesh: THREE.Mesh;
  private facets: Facets;
  private base: Float32Array;
  private tip: Float32Array;
  private age: Float32Array;
  private n: number;
  private count = 0;
  private at = new THREE.Vector3();
  on = false;
  constructor(
    scene: THREE.Scene,
    private color: Rgb = [1.35, 1.1, 0.7],
    n = 16,
  ) {
    this.n = n;
    this.base = new Float32Array(n * 3);
    this.tip = new Float32Array(n * 3);
    this.age = new Float32Array(n).fill(9);
    this.facets = new Facets(scene, (n - 1) * 2, 20);
    this.mesh = this.facets.mesh;
  }

  private push(base: THREE.Vector3, tip: THREE.Vector3, age: number): void {
    const n = this.n;
    this.base.copyWithin(3, 0, (n - 1) * 3);
    this.tip.copyWithin(3, 0, (n - 1) * 3);
    this.age.copyWithin(1, 0, n - 1);
    base.toArray(this.base, 0);
    tip.toArray(this.tip, 0);
    this.age[0] = age;
    this.count = Math.min(n, this.count + 1);
  }

  /**
   * Feed the two ends of the edge each frame while `on`; `eye` is the camera, which the arc thins
   * out toward; `anchor` is where the swinger stands, which the arc is carried with.
   */
  update(dt: number, base: THREE.Vector3, tip: THREE.Vector3, eye?: THREE.Vector3, anchor?: THREE.Vector3): void {
    const n = this.n;
    for (let i = 0; i < n; i++) this.age[i] = this.age[i]! + dt;
    // (left out, the arc stays about where he last was)
    if (anchor) this.at.copy(anchor);
    _p7.copy(this.at);
    if (this.on) {
      _p4.copy(base).sub(_p7);
      _p5.copy(tip).sub(_p7);
      const was = this.age[0]!;
      if (this.count > 0 && was < ARC_LIFE) {
        // the blade as it was a frame ago, and the turn from there to here
        _p0.fromArray(this.base, 0);
        _p1.fromArray(this.tip, 0);
        const steps = Math.min(4, Math.ceil(Math.max(_p1.distanceTo(_p5), _p0.distanceTo(_p4)) / 0.2));
        if (steps > 1) {
          _p2.subVectors(_p1, _p0);
          _p3.subVectors(_p5, _p4);
          const l0 = _p2.length();
          const l1 = _p3.length();
          if (l0 > 1e-4 && l1 > 1e-4) {
            _q1.setFromUnitVectors(_p2.divideScalar(l0), _p3.divideScalar(l1));
            for (let j = 1; j < steps; j++) {
              const f = j / steps;
              _a.lerpVectors(_p0, _p4, f);
              _b.copy(_p2).applyQuaternion(_q.identity().slerp(_q1, f)).multiplyScalar(l0 + (l1 - l0) * f).add(_a);
              this.push(_a, _b, was * (1 - f));
            }
          }
        }
      }
      this.push(_p4, _p5, 0);
    }
    const f = this.facets;
    f.begin();
    const [r, g, b] = this.color;
    for (let i = 0; i + 1 < this.count; i++) {
      if (this.age[i + 1]! >= ARC_LIFE) break;
      const k0 = 1 - this.age[i]! / ARC_LIFE;
      const k1 = 1 - this.age[i + 1]! / ARC_LIFE;
      // the outer edge is the blade's tip; the inner edge closes on it as the cut ages, so the fan ends in a point
      _p0.fromArray(this.tip, i * 3).add(_p7);
      _p1.fromArray(this.tip, i * 3 + 3).add(_p7);
      _p2.fromArray(this.base, i * 3).add(_p7).lerp(_p0, 1 - 0.62 * k0);
      _p3.fromArray(this.base, i * 3 + 3).add(_p7).lerp(_p1, 1 - 0.62 * Math.max(0, k1));
      // It thins out toward the lens: after a lunge the arc's tail lies where the drifter stood, which
      // is where the camera now is, and a blade-wide facet a hand from the lens bars the frame.
      const near = eye ? sstep(0.8, 2.6, _a.addVectors(_p0, _p1).multiplyScalar(0.5).distanceTo(eye)) : 1;
      // two flat tones a cut, stepping down with age: facets, not a gradient
      const al = (k1 > 0.55 ? 0.78 : k1 > 0.25 ? 0.5 : 0.28) * near;
      if (al <= 0.01) continue;
      f.tri(_p0, _p2, _p1, [r, g, b], al);
      f.tri(_p2, _p3, _p1, [r * 0.86, g * 0.78, b * 0.62], al * 0.8);
    }
    f.end();
  }

  /** Forget the history (weapon changed hands, teleport, the blow is over). */
  reset(_p?: THREE.Vector3): void {
    this.age.fill(9);
    this.count = 0;
    this.facets.begin();
    this.facets.end();
  }
}

interface Star {
  live: boolean;
  at: THREE.Vector3;
  dir: THREE.Vector3;
  t: number;
  life: number;
  n: number;
  r: number;
  w: number;
  /** How far out from the centre the spikes start, as a share of their reach: the middle stays open. */
  hole: number;
  /** A long spike along `dir` (a muzzle's tongue), metres; 0 for none. */
  tongue: number;
  /** A hot polygon at the centre (a muzzle's flash), as a share of the reach; 0 for none. */
  core: number;
  c0: Rgb;
  c1: Rgb;
  seed: number;
  add: boolean;
}

export interface StarOpts {
  n: number;
  /** Reach of the longest spike, metres. */
  r: number;
  /** Half-width of a spike at its root, metres. */
  w: number;
  life: number;
  c0: Rgb;
  c1: Rgb;
  hole?: number;
  dir?: THREE.Vector3;
  tongue?: number;
  core?: number;
  /** Added light (a flash) rather than a solid cut-out. */
  add?: boolean;
  /** A fixed turn and cut (0..1) in place of a random one: a glint that keeps its shape from wink to wink. */
  seed?: number;
}

const MAX_STARS = 24;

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
  private tracers: { a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; w: number; r: number; g: number; bl: number; live: boolean }[] = [];
  private facets: Facets;
  /** Where the camera was last frame: effects that are sized on screen ask it. */
  private eye = new THREE.Vector3();
  private stars: Star[] = [];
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

    // stars, flashes and bullet streaks: flat facets, rebuilt each frame
    this.facets = new Facets(scene, MAX_TRACERS * 6 + MAX_STARS * 14, 21);
    for (let i = 0; i < MAX_TRACERS; i++) this.tracers.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, life: 0.1, w: 0.03, r: 1, g: 1, bl: 1, live: false });
    for (let i = 0; i < MAX_STARS; i++)
      this.stars.push({ live: false, at: new THREE.Vector3(), dir: new THREE.Vector3(), t: 0, life: 0.1, n: 5, r: 0.3, w: 0.04, hole: 0.3, tongue: 0, core: 0, c0: [1, 1, 1], c1: [1, 1, 1], seed: 0, add: false });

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

  /** A burst of flat spikes that face the camera, thrown out from a point and gone in a few frames. */
  star(at: THREE.Vector3, o: StarOpts): void {
    const s = this.stars.find((x) => !x.live);
    if (!s) return;
    s.live = true;
    s.at.copy(at);
    if (o.dir) s.dir.copy(o.dir).normalize();
    s.t = 0;
    s.life = o.life;
    s.n = o.n;
    s.r = o.r;
    s.w = o.w;
    s.hole = o.hole ?? 0.3;
    s.tongue = o.dir ? (o.tongue ?? 0) : 0;
    s.core = o.core ?? 0;
    s.c0 = o.c0;
    s.c1 = o.c1;
    s.seed = o.seed ?? Math.random();
    s.add = !!o.add;
  }

  /**
   * A hit on something alive: a brick-red spray, a small puff and a star of
   * hard spikes thrown out from the blow, open in the middle so the body it
   * landed on stays in view. Warm for the drifter's blows, red for the ones he takes.
   */
  hit(at: THREE.Vector3, dir: THREE.Vector3, big = false, taken = false): void {
    this.burst(at, { n: big ? 16 : 9, speed: [1.5, big ? 8 : 5.5], dir, cone: 0.7, life: [0.22, 0.5], size: [0.05, 0.12], color: [0.75, 0.07, 0.04], gravity: 13, drag: 1.6, alpha: 0.95 });
    this.burst(at, { n: big ? 3 : 2, speed: [0.3, 1.2], life: [0.22, 0.4], size: [0.1, 0.18], grow: 1.7, color: [0.6, 0.12, 0.08], alpha: 0.24, drag: 3 });
    this.star(at, {
      n: big ? 7 : 6,
      r: big ? 0.56 : 0.44,
      w: big ? 0.065 : 0.052,
      life: big ? 0.13 : 0.11,
      hole: 0.36,
      c0: taken ? [1.5, 0.3, 0.16] : [1.6, 1.12, 0.4],
      c1: taken ? [1.7, 0.72, 0.5] : [1.6, 0.66, 0.14],
    });
  }

  /** A glint off a barrel or a scope: a four-point star of light, the tell before a shot. `size` is its reach in metres. */
  glint(at: THREE.Vector3, size: number, life: number, color: Rgb): void {
    this.star(at, { n: 4, r: size, w: size * 0.12, life, hole: 0, core: 0.2, c0: color, c1: [color[0] + 1, color[1] + 1, color[2] + 1], add: true, seed: 0.03 });
  }

  /** Metal on metal, lead on tin plate. */
  clang(at: THREE.Vector3, dir: THREE.Vector3): void {
    this.sparks(at, dir, 14);
    this.star(at, { n: 4, r: 0.36, w: 0.035, life: 0.08, hole: 0.2, c0: [2.2, 2.1, 1.9], c1: [1.8, 1.5, 1.0] });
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

  /** Muzzle blast: a cut star of fire for two frames, smoke, a wink of light. */
  muzzle(at: THREE.Vector3, dir: THREE.Vector3, power = 1, smoke = true): void {
    // (sized by how far off it is seen: a hand's breadth at the end of the drifter's own barrel, a man's head across the street)
    const k = THREE.MathUtils.clamp(at.distanceTo(this.eye) * 0.05, 0.085, 0.34) * power;
    this.star(at, { n: 5, r: k, w: k * 0.2, life: 0.042, hole: 0.12, dir, tongue: k * 1.9, core: 0.42, c0: [7, 3.4, 0.9], c1: [8, 6.4, 3.2], add: true });
    if (smoke) this.burst(at, { n: Math.round(4 * power), speed: [0.8, 3.2], dir, cone: 0.4, life: [0.5, 1.2], size: [0.16, 0.3], grow: 3.2, color: [0.8, 0.76, 0.72], alpha: 0.26, drag: 2.6, gravity: -0.5 });
    else this.burst(_b.copy(at).addScaledVector(dir, 0.5), { n: 2, speed: [2, 5], dir, cone: 0.3, life: [0.3, 0.7], size: [0.06, 0.1], grow: 3, color: [0.8, 0.76, 0.72], alpha: 0.16, drag: 3, gravity: -0.6 });
    // (sparks from a barrel a hand from the eye are specks, not the lamps they would be at their size across the street)
    const near = THREE.MathUtils.clamp(at.distanceTo(this.eye) / 6, 0.14, 1);
    this.burst(at, { n: Math.round(3 * power), speed: [3, 11], dir, cone: 0.7, life: [0.12, 0.3], size: [0.035 * near, 0.07 * near], color: [9, 5.2, 1.6], add: true, gravity: 16, drag: 1.2 });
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

    // ---- facets: bullet streaks and stars
    const fc = this.facets;
    fc.begin();
    const scale = this.mat.uniforms.uScale!.value as number; // pixels a metre spans, one metre off
    const eye = this.eye.copy(camera.position);
    camera.getWorldDirection(_f);
    _r.setFromMatrixColumn(camera.matrixWorld, 0);
    _u.setFromMatrixColumn(camera.matrixWorld, 1);
    for (const t of this.tracers) {
      if (!t.live) continue;
      t.t += dt;
      const u = t.t / t.life;
      if (u >= 1) {
        t.live = false;
        continue;
      }
      // the streak runs from a moving tail to the head
      _a.lerpVectors(t.a, t.b, Math.min(1, u * 1.6));
      _b.lerpVectors(t.a, t.b, Math.min(1, u * 1.6 + 0.35));
      // A shot that passes the lens is cut off a little in front of it: carried on behind the eye, its
      // far end came back round as a wedge across the frame.
      const NEAR = 0.3;
      let da = _v.subVectors(_a, eye).dot(_f);
      let db = _v.subVectors(_b, eye).dot(_f);
      if (da < NEAR && db < NEAR) continue;
      if (da < NEAR) {
        _a.lerp(_b, (NEAR - da) / (db - da));
        da = NEAR;
      } else if (db < NEAR) {
        _b.lerp(_a, (NEAR - db) / (da - db));
        db = NEAR;
      }
      _v.subVectors(_b, _a);
      _side.subVectors(eye, _a).cross(_v);
      if (_side.lengthSq() < 1e-10) continue;
      _side.normalize();
      // Its width is held on screen, not in the world: a hot core a pixel or two wide inside a soft
      // edge of its own colour, never more than a dozen pixels across however near the lens it passes
      // (in metres with no limit it was a milky band 60 to 120 px wide beside the drifter).
      const px = (d: number, lo: number, hi: number, k: number) => (THREE.MathUtils.clamp(((t.w * scale) / d) * k, lo, hi) * d) / scale;
      const ca = px(da, 0.5, 1.3, 0.3);
      const cb = px(db, 0.75, 1.8, 0.5);
      const ha = px(da, 1.4, 4, 1);
      const hb = px(db, 2.2, 6, 1.6);
      const fade = 1 - u;
      const col: Rgb = [t.r, t.g, t.bl];
      const hot: Rgb = [t.r + 1.5, t.g + 1.5, t.bl + 1.5];
      _p0.copy(_a).addScaledVector(_side, -ha);
      _p1.copy(_a).addScaledVector(_side, -ca);
      _p2.copy(_a).addScaledVector(_side, ca);
      _p3.copy(_a).addScaledVector(_side, ha);
      _p4.copy(_b).addScaledVector(_side, -hb);
      _p5.copy(_b).addScaledVector(_side, -cb);
      _p6.copy(_b).addScaledVector(_side, cb);
      _p7.copy(_b).addScaledVector(_side, hb);
      const eh = -0.3 * fade; // the soft edge where it meets the core, at the head; nothing at its rim and at the tail
      fc.tri(_p0, _p1, _p5, col, 0, -0.02 * fade, eh);
      fc.tri(_p0, _p5, _p4, col, 0, eh, 0);
      fc.tri(_p2, _p3, _p7, col, -0.02 * fade, 0, 0);
      fc.tri(_p2, _p7, _p6, col, -0.02 * fade, 0, eh);
      fc.tri(_p1, _p2, _p6, hot, -0.08 * fade, -0.08 * fade, -fade);
      fc.tri(_p1, _p6, _p5, hot, -0.08 * fade, -fade, -fade);
    }
    for (const s of this.stars) {
      if (!s.live) continue;
      s.t += dt;
      const u = s.t / s.life;
      if (u >= 1) {
        s.live = false;
        continue;
      }
      const e = 1 - (1 - u) * (1 - u);
      // stand it a little toward the eye, clear of the body it was struck from
      const dist = _v.subVectors(eye, s.at).length();
      _a.copy(s.at).addScaledVector(_v, Math.min(0.35, dist * 0.3) / Math.max(dist, 1e-4));
      const sign = s.add ? -1 : 1;
      for (let i = 0; i < s.n; i++) {
        const ang = s.seed * 6.2832 + ((i + 0.4 * hash(i, s.seed)) / s.n) * 6.2832;
        const reach = s.r * (0.55 + 0.45 * hash(i + 17, s.seed));
        const r0 = reach * (s.hole + (0.62 - s.hole) * e);
        const r1 = reach * (0.6 + 0.4 * e);
        const hw = s.w * (1 - u * 0.9);
        const cx = Math.cos(ang);
        const sy = Math.sin(ang);
        _b.copy(_r).multiplyScalar(cx).addScaledVector(_u, sy);
        _side.copy(_r).multiplyScalar(-sy).addScaledVector(_u, cx);
        _p0.copy(_a).addScaledVector(_b, r0).addScaledVector(_side, hw);
        _p1.copy(_a).addScaledVector(_b, r0).addScaledVector(_side, -hw);
        _p2.copy(_a).addScaledVector(_b, r1);
        fc.tri(_p0, _p1, _p2, i % 2 ? s.c1 : s.c0, sign);
      }
      if (s.tongue > 0) {
        _side.subVectors(eye, _a).cross(s.dir);
        if (_side.lengthSq() > 1e-8) {
          _side.normalize();
          const hw = s.w * 1.5 * (1 - u * 0.7);
          _p0.copy(_a).addScaledVector(_side, hw);
          _p1.copy(_a).addScaledVector(_side, -hw);
          _p2.copy(_a).addScaledVector(s.dir, s.tongue * (0.7 + 0.3 * e));
          fc.tri(_p0, _p1, _p2, s.c0, sign);
          _p0.copy(_a).addScaledVector(_side, hw * 0.45);
          _p1.copy(_a).addScaledVector(_side, -hw * 0.45);
          _p2.copy(_a).addScaledVector(s.dir, s.tongue * 0.55);
          fc.tri(_p0, _p1, _p2, s.c1, sign);
        }
      }
      if (s.core > 0) {
        // the heart of a flash: a five-sided cut of white fire
        const cr = s.r * s.core * (1 - u * 0.6);
        for (let i = 0; i < 5; i++) {
          const a0 = s.seed * 3 + (i / 5) * 6.2832;
          const a1 = s.seed * 3 + ((i + 1) / 5) * 6.2832;
          _p0.copy(_a).addScaledVector(_r, Math.cos(a0) * cr).addScaledVector(_u, Math.sin(a0) * cr);
          _p1.copy(_a).addScaledVector(_r, Math.cos(a1) * cr).addScaledVector(_u, Math.sin(a1) * cr);
          fc.tri(_a, _p0, _p1, i % 2 ? s.c1 : [s.c1[0] * 0.8, s.c1[1] * 0.8, s.c1[2] * 0.8], sign);
        }
      }
    }
    fc.end();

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
