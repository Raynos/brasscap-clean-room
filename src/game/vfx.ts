// Everything that flashes, drifts, flies and fades: one particle pool, bullet
// tracers, blade trails, shock rings and the fires that burn in camps.
import * as THREE from 'three';
import { changedPrefix } from '../render/stream';
import { lights } from '../render/lit';
import { atmo } from '../render/atmosphere';
import { fxLight } from '../base/ports';
import { fireLens } from './fires';
import { bedAt, BEDS, dip } from '../world/beds';
import { RIVER_Y } from '../world/layout';
import { Spent } from './spent';
import { airCuts } from './vfx-air';
import type { Surface } from './vfx-surface';

const MAX = 2600;
const MAX_TRACERS = 40;
const MAX_RINGS = 12;
const FOAM: Rgb = [1.25, 1.63, 1.84];
const SURGE: Rgb = [0.22, 0.56, 0.68];
const MAX_PUFFS = 30;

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

type Cut = 'steam' | 'dust' | 'smoke' | 'fire' | 'soil' | 'chip' | 'splinter' | 'drop' | 'spark' | 'gold';
interface P {
  shape?: Cut;
  /** Height of the contact that raised the dust, including a moving deck. */
  floor: number;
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
  shape?: Cut;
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
const tint: Rgb = [0, 0, 0], shade: Rgb = [0, 0, 0];
const up = new THREE.Vector3(0, 1, 0);
const wet = new THREE.Vector3();
const back = new THREE.Vector3();
const soilColor = new THREE.Color();
const CAMP: Burst[] = [
  { n: 2, speed: [0.2, 0.7], life: [0.35, 0.7], size: [0.28, 0.5], grow: 0.25, color: [7, 2.6, 0.5], add: true, up: 1.9, spread: 0.16, drag: 0.6 },
  { n: 1, speed: [0.3, 1.2], life: [0.8, 1.8], size: [0.03, 0.05], color: [8, 3.4, 0.8], add: true, up: 2.4, spread: 0.2, gravity: -1.2 },
  { n: 1, speed: [0.1, 0.4], life: [1.6, 3], size: [0.35, 0.5], grow: 3.4, color: [0.26, 0.22, 0.22], alpha: 0.2, up: 1.4, drag: 0.3 },
];
type Travel = 'hoof' | 'boot' | 'wheel' | 'dodge';
const travel: Burst = { shape: 'dust', n: 1, dir: back, cone: 0.49, speed: [0, 0], life: [0, 0], size: [0, 0], grow: 1.84, color: [0,0,0], drag: 2.6, spread: 0.055 };
const grit: Burst = { shape: 'soil', n: 2, dir: back, cone: 0.54, speed: [1.3, 3.9], life: [0.2, 0.42], size: [0.015, 0.032], alpha: 0.38, color: travel.color, up: 0.95, gravity: 10 };
function widthAt(w: number, scale: number, d: number, lo: number, hi: number, k: number) {
  return THREE.MathUtils.clamp(w * scale * k / d, lo, hi) * d / scale;
}
function markPoint(m: Mark, out: THREE.Vector3, a: number, b: number) {
  return out.copy(m.at).addScaledVector(m.n, 0.012).addScaledVector(m.u, a * m.size).addScaledVector(_side, b * m.size);
}
function rgb(out: Rgb, r: number, g: number, b: number): Rgb {
  out[0] = r;
  out[1] = g;
  out[2] = b;
  return out;
}
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (i: number, seed: number) => {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// The player trail and loot marks are written before Vfx.update. Collect
// those cuts into the scene's single triangle draw, retaining standalone use.
const writers = new WeakMap<THREE.Scene, Facets[]>();

// Unit rim in the plane of the lens. The same coordinates travel with
// the puff as it grows, so its noise never slides over the ground.
const rim = Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)));

const NO_FEET: THREE.Vector3[] = [];

// A short capsule up each boot or pastern. Sample at the fan's centre
// and rim instead of copying the whole scene's depth on the phone.
function clearOfLegs(p: THREE.Vector3, feet: THREE.Vector3[], n: number) {
  let d2 = 1;
  for (let i = 0; i < n; i++) {
    const f = feet[i]!;
    const x = p.x - f.x, z = p.z - f.z, y = p.y - f.y;
    const dy = y < 0 ? y : Math.max(0, y - 0.48);
    d2 = Math.min(d2, x * x + z * z + dy * dy);
  }
  return 0.1 + 0.9 * sstep(0.065 ** 2, 0.235 ** 2, d2);
}

/**
 * Hard-edged triangles in flat colour: the blade's arc, the star of a blow, a
 * muzzle flash, a bullet's streak. The world here is cut from flat facets, and
 * its effects are cut the same way (a soft glow disc at a blow hid the body it
 * landed on; a smooth-shaded ribbon behind the blade read as a banana).
 * Colour is premultiplied by alpha; alpha below zero is added light. Drawn by
 * the render base's `facets` port (src/base/ports.ts).
 */
export class Facets {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private dust: Uint8Array;
  private n = 0;
  /** `lie`: drawn lying on a surface (marks on the ground), pulled a hair toward the eye so it does not fight it. */
  constructor(
    scene: THREE.Scene,
    private max: number,
    order: number,
    lie = false,
  ) {
    this.pos = new Float32Array(max * 9);
    this.col = new Float32Array(max * 12);
    this.dust = new Uint8Array(max * 12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.StreamDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.StreamDrawUsage));
    g.setAttribute('dust', new THREE.BufferAttribute(this.dust, 4, true).setUsage(THREE.StreamDrawUsage));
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
        polygonOffset: lie,
        polygonOffsetFactor: lie ? -2 : 0,
        polygonOffsetUnits: lie ? -4 : 0,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = order;
    const batch = writers.get(scene);
    if (batch) batch.push(this);
    else scene.add(this.mesh);
  }

  append(src: Facets): void {
    const count = Math.min(this.max - this.n, src.n);
    for (let i = 0; i < count * 9; i++) this.pos[this.n * 9 + i] = src.pos[i];
    for (let i = 0; i < count * 12; i++) {
      this.col[this.n * 12 + i] = src.col[i];
      this.dust[this.n * 12 + i] = src.dust[i];
    }
    this.n += count;
  }

  begin(): void {
    // A flash or a blade can reuse last frame's dust vertices.
    this.dust.fill(0, 0, this.n * 12);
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

  /** Four bytes per vertex: local xy, noise seed (zero for ordinary
   * facets), height above contact biased by half a metre. */
  private dustVertex(offset: number, x: number, y: number, seed: number, height: number): void {
    const d = this.dust;
    d[offset] = Math.round(127 * x) + 128;
    d[offset + 1] = Math.round(127 * y) + 128;
    d[offset + 2] = seed;
    d[offset + 3] = Math.min(255, Math.max(0, Math.round(255 * height) + 128));
  }

  dustFan(at: THREE.Vector3, r: number, floor: number, seed: number, col: Rgb, alpha: number, feet: THREE.Vector3[], n: number): void {
    if (this.n + 6 > this.max) return;
    const centre = alpha * clearOfLegs(at, feet, n);
    _p0.copy(at).addScaledVector(_r, r);
    let a = alpha * clearOfLegs(_p0, feet, n);
    for (let i = 0; i < 6; i++) {
      const u = rim[i]!, v = rim[(i + 1) % 6]!;
      _p1.copy(at).addScaledVector(_r, v.x * r).addScaledVector(_u, v.y * r * 0.65);
      const b = alpha * clearOfLegs(_p1, feet, n);
      const k = this.n * 12;
      this.tri(at, _p0, _p1, col, centre, a, b);
      this.dustVertex(k, 0, 0, seed, at.y - floor);
      this.dustVertex(k + 4, u.x, u.y, seed, _p0.y - floor);
      this.dustVertex(k + 8, v.x, v.y, seed, _p1.y - floor);
      _p0.copy(_p1);
      a = b;
    }
  }

  end(): void {
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.geometry.setDrawRange(0, this.n * 3);
    changedPrefix(this.mesh.geometry.attributes.position as THREE.BufferAttribute, this.n * 3);
    changedPrefix(this.mesh.geometry.attributes.color as THREE.BufferAttribute, this.n * 3);
    changedPrefix(this.mesh.geometry.attributes.dust as THREE.BufferAttribute, this.n * 3);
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
      _p2.fromArray(this.base, i * 3).add(_p7).lerp(_p0, 1 - 0.21 * k0);
      _p3.fromArray(this.base, i * 3 + 3).add(_p7).lerp(_p1, 1 - 0.21 * Math.max(0, k1));
      // It thins out toward the lens: after a lunge the arc's tail lies where the drifter stood, which
      // is where the camera now is, and a blade-wide facet a hand from the lens bars the frame.
      const near = eye ? sstep(0.8, 2.6, _a.addVectors(_p0, _p1).multiplyScalar(0.5).distanceTo(eye)) : 1;
      // two flat tones a cut, stepping down with age: facets, not a gradient
      const al = (k1 > 0.55 ? 0.78 : k1 > 0.25 ? 0.5 : 0.28) * near;
      if (al <= 0.01) continue;
      f.tri(_p0, _p2, _p1, this.color, al);
      f.tri(_p2, _p3, _p1, rgb(shade, r * 0.86, g * 0.78, b * 0.62), al * 0.8);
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
  fan: number;
  tip: number;
  near: boolean;
  arc: number;
  cross: number;
}

/** A mark left lying on a surface: a scuff where a body was struck, a boot's print, a bullet's hole, the stain where the dead lay. */
/** One cut of gun smoke: a flat many-sided facet that leaves the barrel small, swells, rises and thins. */
interface Puff {
  live: boolean;
  t: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r0: number;
  r1: number;
  a: number;
  seed: number;
}

interface Mark {
  live: boolean;
  kind: 'scuff' | 'print' | 'pock' | 'stain';
  at: THREE.Vector3;
  /** The surface's normal, and the way the mark points along it. */
  n: THREE.Vector3;
  u: THREE.Vector3;
  size: number;
  t: number;
  life: number;
  seed: number;
  alpha: number;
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
  /** With `dir`: the spikes are thrown that way only, within this half-angle on the screen (radians), not all round. */
  fan?: number;
  /** How much of a spike's light is left at its point, 0..1 (1: one flat tone, a cut-out; 0: a ray that runs out). */
  tip?: number;
  /** false: do not thin it out near the lens (the flash at the end of the drifter's own barrel). */
  near?: boolean;
  /**
   * With `dir`: a crescent of flat cream facets thrown out ahead of the blow, this half-angle wide
   * (radians), thinning as it opens. A blow that goes straight into the screen opens it to one side.
   */
  arc?: number;
  /** Upright (+1) or tilted (-1) glint. */
  cross?: number;
}

const MAX_STARS = 24;
const MAX_MARKS = 96;
/** The earth a mark is drawn in: darker than any ground it lies on, so it only ever takes light away. */
const MARK_COL: Rgb = [0.13, 0.06, 0.04];
const HOLE_COL: Rgb = [0.05, 0.03, 0.02];

export class Vfx {
  readonly spent = new Spent();
  private ps: P[] = [];
  private free = new Uint16Array(MAX);
  private livePs = new Uint16Array(MAX);
  private alive = 0;
  private geo: THREE.BufferGeometry;
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  // tracers
  private tracers: { a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; w: number; r: number; g: number; bl: number; live: boolean; own: boolean }[] = [];
  private facets: Facets;
  /** Where the camera was last frame: effects that are sized on screen ask it. */
  private eye = new THREE.Vector3();
  private stars: Star[] = [];
  private marks: Mark[] = [];
  private puffs: Puff[] = [];
  private puffAt = 0;
  private markAt = 0;
  /**
   * The height of the ground under a point (or -Infinity), set by whoever knows the world. Without it
   * nothing is marked and no dust is kicked from under a blow.
   */
  ground: ((x: number, y: number, z: number) => number) | null = null;
  // rings
  private rings: { at: THREE.Vector3; color: Rgb; t: number; life: number; r0: number; r1: number; lift: number; live: boolean }[] = [];
  private fires: THREE.Vector3[] = [];
  private fireAcc = 0;
  private readonly writers: Facets[] = [];
  /** Read the posed feet only once, on a frame that actually has nearby dust. */
  dustFeet?: (out: THREE.Vector3[]) => number;
  private readonly feet = Array.from({ length: 6 }, () => new THREE.Vector3());
  private footCount = -1;

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < MAX; i++) {
      this.ps.push({ x: 0, y: 0, z: 0, floor: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s0: 1, s1: 1, r: 1, g: 1, b: 1, a: 1, add: false, grav: 0, drag: 0 });
      this.free[i] = i;
    }
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 4);
    this.size = new Float32Array(MAX);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.StreamDrawUsage));
    this.geo.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.StreamDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.StreamDrawUsage));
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
    // 2,600 quads plus at most 5,600 cuts, including marks and ripples.
    this.facets = new Facets(scene, 5600, 21);
    writers.set(scene, this.writers);
    for (let i = 0; i < MAX_PUFFS; i++) this.puffs.push({ live: false, t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r0: 0.1, r1: 0.3, a: 0.5, seed: 0 });
    for (let i = 0; i < MAX_TRACERS; i++) this.tracers.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, life: 0.1, w: 0.03, r: 1, g: 1, bl: 1, live: false, own: false });
    for (let i = 0; i < MAX_STARS; i++)
      this.stars.push({ live: false, at: new THREE.Vector3(), dir: new THREE.Vector3(), t: 0, life: 0.1, n: 5, r: 0.3, w: 0.04, hole: 0.3, tongue: 0, core: 0, c0: [1, 1, 1], c1: [1, 1, 1], seed: 0, add: false, fan: 0, tip: 1, near: true, arc: 0, cross: 0 });
    // marks lie on the ground under everything else that is drawn through
    for (let i = 0; i < MAX_MARKS; i++)
      this.marks.push({ live: false, kind: 'scuff', at: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), u: new THREE.Vector3(1, 0, 0), size: 1, t: 0, life: 1, seed: 0, alpha: 1 });

    for (let i = 0; i < MAX_RINGS; i++)
      this.rings.push({ at: new THREE.Vector3(), color: [0, 0, 0], t: 0, life: 0.4, r0: 0.5, r1: 4, lift: 0, live: false });
  }
  setFires(f: THREE.Vector3[]): void {
    this.fires = f;
  }

  // ------------------------------------------------------------ emitters
  eject(at: THREE.Vector3, side: THREE.Vector3, shell: boolean): void {
    this.spent.toss(at, side, shell);
  }

  burst(at: THREE.Vector3, o: Burst): void {
    for (let i = 0; i < o.n; i++) {
      if (this.alive >= MAX) return;
      const id = this.free[this.alive];
      const p = this.ps[id]!;
      p.shape = o.shape;
      p.floor = at.y;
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
      this.livePs[this.alive++] = id;
    }
  }

  /** A passing section of the Queen's spine, at the bank or waterline.
   * Strength is 0..1. At 70 ms between contacts the rings peak at nine. */
  queenWake(at: THREE.Vector3, water: boolean, strength: number, jaw?: THREE.Vector3,
    breach?: { centre: THREE.Vector3; radius: number }): void {
    const k = THREE.MathUtils.clamp(strength, 0, 1);
    if (!k) return;
    if (water) {
      if (breach && breach.radius > 0) {
        const radius = breach.radius;
        this.ring(breach.centre, radius, radius + 0.62 + 1.4 * k, 0.49, FOAM, Math.min(radius, 1.4) * (0.24 + 0.41 * k));
      } else this.ring(at, 0.25, 0.8 + 1.55 * k, 0.62, [0.56, 1.25, 1.56]);
      // Take the drip from the wake's allowance, even at the weakest stroke.
      if (jaw) this.burst(jaw, {
        shape: 'drop', n: 1, speed: [0.12, 0.55], up: -0.66,
        life: [0.48, 0.7], size: [0.09, 0.12 + 0.06 * k],
        color: [0.64, 1.48, 1.86], gravity: 12, alpha: 0.91,
      });
      const first = this.alive;
      this.burst(at, {
        shape: 'drop', n: Math.ceil(11 * k) - (jaw ? 1 : 0), spread: 0.4, speed: [2, 3 + 4.5 * k],
        dir: up, cone: 1.14, life: [0.34, 0.8], size: [0.105, 0.22 + 0.11 * k],
        color: [0.64, 1.48, 1.86], gravity: 16, alpha: 0.91,
      });
      // Throw spray off the outside of the scales. Leave the jaw drip alone.
      if (breach && breach.radius > 0) {
        const phase = Math.random() * Math.PI * 2;
        for (let j = first; j < this.alive; j++) {
          const p = this.ps[this.livePs[j]];
          const angle = phase + (j - first) * 2.4;
          const x = Math.cos(angle), z = Math.sin(angle);
          const radius = breach.radius + 0.1 + 0.12 * p.s0;
          p.x = breach.centre.x + radius * x;
          p.y = breach.centre.y + 0.18;
          p.z = breach.centre.z + radius * z;
          const out = 0.85 + 0.6 * Math.hypot(p.vx, p.vz);
          p.vx = x * out;
          p.vz = z * out;
          p.vy += 1;
          p.r += 0.55;
        }
      }
      return;
    }
    this.dust(at, k * 1.75);
    this.burst(at, {
      shape: 'chip', n: Math.ceil(6 * k), spread: 0.36, speed: [1.8, 2 + 5.1 * k],
      dir: up, cone: 1.27, up: 1.2, life: [0.34, 0.81], size: [0.08, 0.15 + 0.16 * k],
      color: [0.42, 0.25, 0.17], gravity: 17, drag: 0.41,
    });
  }

  /** Freeze the local sandstone and travel direction at contact. */
  dust(at: THREE.Vector3, amount = 1, color?: Rgb, forward?: THREE.Vector3, kind?: Travel): void {
    const boot = kind === 'boot', hoof = kind === 'hoof', dodge = kind === 'dodge';
    const size = Math.sqrt(amount);
    const gc = atmo.uGroundCol.value;
    soilColor.setHex(BEDS[bedAt(at.y - dip(at.x, at.z))].c);
    const c = travel.color;
    if (color) rgb(c, ...color);
    else rgb(c, 0.21 + 1.65 * soilColor.r + gc.r * 0.52, 0.12 + 1.9 * soilColor.g + gc.g * 0.54, 0.07 + 2.3 * soilColor.b + gc.b * 0.56);
    if (forward) back.set(-forward.x, 0, -forward.z).normalize();
    else back.set(0, 0, 0);
    const directed = back.lengthSq() > 0.01;
    back.y = directed ? (hoof ? 0.46 : 0.16) : 1;
    travel.cone = directed ? 0.43 : 1.44;
    const speed = boot ? 2.8 : hoof ? 4.1 : dodge ? 9.4 : kind === 'wheel' ? 6.6 : 1.8 * size;
    travel.alpha = hoof ? 0.52 : boot ? 0.62 : 0.45;
    travel.n = Math.max(2, Math.round(5 * amount));
    travel.speed[0] = speed * 0.29;
    travel.speed[1] = speed;
    travel.size[0] = 0.09 * size;
    travel.size[1] = 0.17 * size + 0.045;
    travel.up = hoof ? 0.68 : boot ? 0.38 : 0.51;
    travel.life[1] = boot ? 0.6 : hoof ? 0.77 : 0.88;
    travel.life[0] = travel.life[1] * 0.58;
    travel.spread = boot ? 0.075 : 0.133;
    this.burst(at, travel);
    if (kind) this.burst(at, grit);
  }

  /** What a herd throws up behind it: a few slow cuts the size of a steer. `k`: how hard they run, 0..1. */
  trample(at: THREE.Vector3, k: number): void {
    // (paler than the ground it comes from: of its own colour it did not show, sand on sand)
    const l = 0.5 + 0.75 * fxLight.value;
    this.burst(at, { shape: 'dust', n: 7, speed: [0.5, 1.4 + 1.6 * k], dir: up, cone: 1.2, life: [1.1, 2], size: [0.5 + 0.3 * k, 0.8 + 0.5 * k], grow: 2, color: [l, 0.63 * l, 0.36 * l], alpha: 0.42 + 0.26 * k, drag: 1.3, spread: 1.6, up: 0.8, gravity: -0.12 });
  }

  sparks(at: THREE.Vector3, dir: THREE.Vector3, n = 8): void {
    this.burst(at, { shape: 'spark', n, speed: [2.2, 7], dir, cone: 1.22, life: [0.12, 0.34], size: [0.085, 0.24], color: [7, 2.8, 0.41], add: true, gravity: 15, drag: 1.4, up: 1.4 });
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
    s.fan = o.dir ? (o.fan ?? 0) : 0;
    s.tip = o.tip ?? 1;
    s.near = o.near !== false;
    s.cross = o.cross ?? 0;
    s.arc = o.dir ? (o.arc ?? 0) : 0;
  }

  // ------------------------------------------------------------ marks
  /**
   * Leave a mark on a surface at `at`, pointing along `dir` (flattened onto the surface). With no
   * `normal` it is laid on the ground under the point, and not at all if there is none within reach.
   */
  mark(kind: Mark['kind'], at: THREE.Vector3, dir: THREE.Vector3, size: number, life: number, alpha = 1, normal?: THREE.Vector3): void {
    const m = this.marks[this.markAt]!;
    if (normal) {
      m.at.copy(at);
      m.n.copy(normal).normalize();
    } else {
      const g = this.ground;
      if (!g) return;
      const y = g(at.x, at.y, at.z);
      if (!(y > -Infinity) || at.y - y > 2.6) return;
      // the lie of the ground, from two more soundings a stride out
      const e = 0.35;
      const yx = g(at.x + e, at.y, at.z);
      const yz = g(at.x, at.y, at.z + e);
      m.n.set(Math.abs(yx - y) < 0.4 ? y - yx : 0, e, Math.abs(yz - y) < 0.4 ? y - yz : 0).normalize();
      m.at.set(at.x, y, at.z);
    }
    // flat on the surface, along the blow
    m.u.copy(dir).addScaledVector(m.n, -dir.dot(m.n));
    if (m.u.lengthSq() < 1e-6) m.u.set(1, 0, 0).addScaledVector(m.n, -m.n.x);
    if (m.u.lengthSq() < 1e-6) m.u.set(0, 0, 1);
    m.u.normalize();
    m.live = true;
    m.kind = kind;
    m.size = size;
    m.t = 0;
    m.life = life;
    m.alpha = alpha;
    m.seed = Math.random();
    this.markAt = (this.markAt + 1) % MAX_MARKS;
  }

  /** A boot's print: `left` says which foot. */
  print(at: THREE.Vector3, yaw: number, left: boolean): void {
    _a.set(Math.sin(yaw), 0, Math.cos(yaw));
    _side.set(_a.z, 0, -_a.x);
    _b.copy(at).addScaledVector(_side, left ? 0.11 : -0.11);
    this.mark('print', _b, _a, 1, 6, 0.8);
    // (a step is told once a stride: the other boot came down half a stride back)
    _b.copy(at).addScaledVector(_side, left ? -0.11 : 0.11).addScaledVector(_a, -0.85);
    this.mark('print', _b, _a, 1, 5.7, 0.8);
  }

  /** Dry cloth dust and a stroke carried along the blow. A finisher
   * opens a second, longer cut around the shoulder, leaving the face clear. */
  hit(at: THREE.Vector3, dir: THREE.Vector3, big = false, taken = false, finish = false): void {
    this.burst(_p6.copy(at).addScaledVector(dir, 0.24), { n: big ? 4 : 3, speed: [1.6, big ? 4.6 : 3.8], dir, cone: 0.86, life: [0.22, 0.45], size: [0.33, 0.72], grow: 1.7, color: [1, 0.84, 0.68], drag: 2.7, up: 0.28, alpha: 0.46 });
    this.star(at, {
      n: 1, r: (big ? 1.32 : 1.1) * (taken ? 0.72 : 1), w: big ? 0.046 : 0.034,
      life: 0.135, hole: 0.05, dir, fan: 0.02, seed: 0.57, tip: 0.14, add: true,
      c0: taken ? [2.2, 0.9, 0.44] : [3.6, 2.2, 1], c1: [1.4, 1.2, 0.86],
    });
    if (finish) this.star(at, {
      n: 5, r: 0.88, w: 0.019, life: 0.21, hole: 0.37, dir, fan: 0.76, arc: 0.89, tip: 0,
      add: true, c0: [3.5, 1.5, 0.3], c1: [1.6, 1.16, 0.55],
    });
    lights.add(_v.copy(at), taken ? 0xff6a48 : 0xffc37a, big ? 5.5 : 4.2, { ttl: 0.1, priority: 4, intensity: big ? 2.2 : 1.6 });
    // what the blow knocks out of the ground under them: a low plume carried on the way it went
    const g = this.ground;
    if (!g) return;
    const gy = g(at.x, at.y, at.z);
    if (!(gy > -Infinity) || at.y - gy > 2.6) return;
    _p0.set(at.x + dir.x * 0.25, gy + 0.06, at.z + dir.z * 0.25);
    _p1.set(dir.x, 0.55, dir.z).normalize();
    this.burst(_p0, { n: big ? 9 : 6, speed: [0.9, big ? 3.8 : 2.8], dir: _p1, cone: 0.55, life: [0.6, 1.25], size: [0.24, 0.42], grow: 2.6, color: [0.95, 0.62, 0.38], alpha: 0.5, drag: 2.3, spread: 0.2, gravity: -0.12 });
    this.burst(_p0, { n: big ? 6 : 3, speed: [1.6, 4.4], dir: _p1, cone: 0.7, life: [0.3, 0.6], size: [0.035, 0.07], color: [0.6, 0.36, 0.22], gravity: 14, drag: 0.6 });
    this.mark('scuff', _p0, dir, big ? 1.6 : 1.2, 8, 1);
  }

  /**
   * What a maul adds to a hit: a short broad star square to the eye where it landed, and a ring of the
   * blow going out along the ground. (The streak of `hit` lies along the swing, and a maul's swing is
   * straight away from the eye: the heaviest blow in the game showed the least.) `feet`: the ground under them.
   */
  thump(at: THREE.Vector3, feet: THREE.Vector3): void {
    this.star(at, { n: 6, r: 0.62, w: 0.075, life: 0.11, hole: 0.2, tip: 0, add: true, c0: [3.4, 2.1, 0.95], c1: [1.5, 1.1, 0.7] });
    this.ring(feet, 0.35, 1.7, 0.3, [2.2, 1.5, 0.85]);
  }

  /** A glint off a barrel or a scope: a four-point star of light, the tell before a shot. `size` is its reach in metres. */
  glint(at: THREE.Vector3, size: number, life: number, color: Rgb): void {
    // Use coverage for red so even two overlapping refreshes stay red.
    const red = color[0] > 4 * color[1];
    this.star(at, { n: 4, r: size, w: size * 0.095, life, cross: red ? -1 : 1,
      c0: red ? [1.9, 0.018, 0.005] : color, c1: red ? [1, 0.002, 0.001] : color, add: !red, seed: 0 });
  }

  /** Metal on metal, lead on tin plate. */
  clang(at: THREE.Vector3, dir: THREE.Vector3): void {
    this.sparks(at, dir, 14);
    this.star(at, { n: 4, r: 0.36, w: 0.035, life: 0.08, hole: 0.2, c0: [2.2, 2.1, 1.9], c1: [1.8, 1.5, 1.0] });
  }

  /** A bullet striking the world. */
  impact(at: THREE.Vector3, normal: THREE.Vector3, kind: Surface = 'rock', shot?: THREE.Vector3): void {
    if (kind === 'metal') {
      this.clang(at, normal);
      return;
    }
    if (kind === 'water') {
      const p = wet.copy(at);
      // The solid ray hit the bed. Follow the same ray back to the waterline.
      if (shot && shot.y < -0.001 && p.y < RIVER_Y) p.addScaledVector(shot, (RIVER_Y - p.y) / shot.y);
      this.ring(p, 0.045, 0.69, 0.58, [0.38, 0.84, 1.08]);
      this.burst(p, { shape: 'drop', n: 17, speed: [1.5, 4.2], dir: up, cone: 0.78, life: [0.31, 0.6], size: [0.058, 0.142], color: [0.55, 1.34, 1.6], gravity: 15, alpha: 0.9 });
      return;
    }
    const far = THREE.MathUtils.clamp(at.distanceTo(this.eye) / 14, 1, 3.2);
    const wood = kind === 'wood', soil = kind === 'dirt';
    const c: Rgb = wood ? [1, 0.57, 0.2] : soil ? [0.58, 0.26, 0.09] : [0.59, 0.48, 0.46];
    this.burst(at, {
      shape: wood ? 'splinter' : soil ? 'soil' : 'chip', n: wood ? 13 : 10, speed: [1.1, soil ? 3.4 : 4.8],
      dir: normal, cone: soil ? 1.56 : 1.34, life: [0.25, 0.55], size: [0.048 * far, (wood ? 0.21 : soil ? 0.132 : 0.13) * far],
      color: c, gravity: 13, drag: 1.24, up: soil ? 0.2 : 1.65,
    });
    this.burst(at, { n: 5, speed: [0.5, 2.1], dir: normal, cone: 1.1, life: [0.56, soil ? 1.1 : 1.3], size: [0.19 * far, 0.31 * far], grow: 2.3, color: c, alpha: 0.34, drag: 2.3 });
    if (soil) {
      this.burst(at, { n: 4, dir: up, cone: 1.3, speed: [0.35, 1.3], life: [0.36, 0.67], size: [0.34, 0.51], grow: 1.75, color: [0.19, 0.092, 0.046], alpha: 0.63, drag: 2.4 });
      return;
    }
    this.star(at, { n: 4, r: 0.19 * far, w: 0.014 * far, life: 0.07, hole: 0.15, core: 0.17, tip: 0, add: true, c0: [2.4, 1.9, 1.2], c1: [3, 2.6, 2] });
    this.mark('pock', at, _p1.set(normal.z, normal.x, normal.y), 0.07 * far, 14, 0.9, normal);
  }
  /**
   * Muzzle blast: a hot core and a tongue of fire down the barrel for two frames, rays that run out
   * to nothing (a five-point cut-out in full white was an opaque paper star over whoever fired it close
   * to the lens), smoke that hangs for a second, a wink of light. `smoke` false: fired from the
   * drifter's own hands in first person, a hand from the eye.
   */
  muzzle(at: THREE.Vector3, dir: THREE.Vector3, power = 1, smoke: boolean | 'none' = true, gun = ''): void {
    const own = !smoke;
    const dist = at.distanceTo(this.eye);
    const rifle = gun === 'lever' || gun === 'buffalo' || gun === 'rifle';
    const split = gun === 'coachgun' || (!gun && power >= 1.5);
    // (over the shoulder of whoever fires it the star's middle is a flat plate a hand across: rays alone, and small)
    const close = smoke === 'none';
    const k = THREE.MathUtils.clamp(dist * 0.072, 0.078, 0.34) * (split ? 1.58 : close ? 0.55 : own && gun === 'revolvers' ? 1.4 : 1);
    this.star(at, { n: 5, r: k, w: k * (rifle ? 0.077 : 0.13), life: 0.05, hole: 0.06, dir, tongue: close ? k * 0.9 : k * 1.91, core: close ? 0 : own ? 0.34 : 0.23, c0: [2.1, 0.47, 0.05], c1: [4.3, 2.15, 0.54], add: true, tip: 0, near: !own });
    if (split) {
      for (let s = -1; s <= 1; s += 2) {
        _p4.copy(dir).addScaledVector(_u, s * 0.245).normalize();
        this.star(at, { n: 0, r: k, w: k * 0.072, life: 0.049, dir: _p4, tongue: k * 1.55, c0: [2.5, 0.83, 0.125], c1: [3, 1.5, 0.4], add: true, tip: 0, near: !own });
      }
    }
    // Smoke. (The pool's dust is lit in the ground's own colour, as dust should be: gun smoke made of
    // it was sand-coloured on sand, and eight frames of firing showed none. It is cut from flat pale
    // facets of its own.) His own leaves the barrel a hand's breadth across and is thinned to nothing
    // within an arm's length of the lens, so no puff ever blanks the view.
    // ('none': whoever fired it brings a smoke of their own)
    if (smoke === true) this.smoke(at, dir, Math.round(3 * power), 0.06 * power, 0.25 * power, 3.4, 0.36, 0.9);
    else if (!smoke) this.smoke(_b.copy(at).addScaledVector(dir, 0.35), dir, gun === 'crank' ? 1 : Math.round(4 * power), 0.03 * power, 0.13 * power, 5, 0.34, 1.5);
    // (sparks from a barrel a hand from the eye are specks, not the lamps they would be at their size across the street)
    const near = THREE.MathUtils.clamp(dist / 6, 0.14, 1);
    this.burst(at, { n: Math.round(3 * power), speed: [3, 11], dir, cone: 0.7, life: [0.12, 0.3], size: [0.035 * near, 0.07 * near], color: [9, 5.2, 1.6], add: true, gravity: 16, drag: 1.2 });
    // (close by, his own sleeve is a hand from it: burnt white, and held so by a duel's slow time)
    lights.add(_v.copy(at), 0xffb45a, 9 * power, { ttl: 0.07, priority: 5, intensity: close ? 0.7 : 2.2 });
  }

  /** Gun smoke: `n` cuts of it thrown along `dir`, each swelling from `r0` to `r1` metres as it slows and rises. */
  /** Small enough to thin at arm's length, clear of the front sight. */
  barrelSmoke(at: THREE.Vector3, drift: THREE.Vector3) {
    this.smoke(at, drift, 1, 0.012, 0.046, 0.55, 0.24, 0.08, 0.16);
  }

  private smoke(at: THREE.Vector3, dir: THREE.Vector3, n: number, r0: number, r1: number, speed: number, alpha: number, scatter = 0.5, lift = 0.74): void {
    for (let i = 0; i < n; i++) {
      const p = this.puffs[this.puffAt]!;
      this.puffAt = (this.puffAt + 1) % MAX_PUFFS;
      const k = (i + 0.4 + 0.6 * Math.random()) / n;
      const sp = speed * (0.35 + 0.65 * k);
      p.live = true;
      p.t = 0;
      p.life = i < 2 ? 1.35 : 0.75 + 0.48 * Math.random();
      p.x = at.x;
      p.y = at.y;
      p.z = at.z;
      p.vx = dir.x * sp + (Math.random() - 0.5) * scatter;
      p.vy = dir.y * sp + (Math.random() - 0.3) * scatter * 0.8;
      p.vz = dir.z * sp + (Math.random() - 0.5) * scatter;
      if (i < 2) p.vy += lift;
      p.r0 = r0 * (0.8 + 0.4 * Math.random());
      p.r1 = r1 * (0.55 + 0.9 * k);
      p.a = alpha;
      p.seed = Math.random();
    }
  }

  /**
   * `own`: the drifter's own shot, seen down its length from behind the barrel. A streak that runs
   * its path in a tenth of a second is, from there, all in the first frame and a speck at the
   * crosshair after: his holds its tail at the muzzle a moment longer and lives half as long again,
   * so there is a line from the gun to where it lands on every shot.
   */
  tracer(from: THREE.Vector3, to: THREE.Vector3, width = 0.03, color: [number, number, number] = [6, 4.2, 2.0], own = false): void {
    const t = this.tracers.find((x) => !x.live);
    if (!t) return;
    t.a.copy(from);
    t.b.copy(to);
    t.t = 0;
    t.own = own;
    t.life = (own ? 0.15 : 0.09) + Math.min(0.08, from.distanceTo(to) / 900);
    t.w = width;
    t.r = color[0];
    t.g = color[1];
    t.bl = color[2];
    t.live = true;
  }

  ring(at: THREE.Vector3, r0: number, r1: number, life = 0.4, color: [number, number, number] = [3, 2.2, 1.4], lift = 0): void {
    const r = this.rings.find((x) => !x.live);
    if (!r) return;
    r.live = true;
    r.t = 0;
    r.life = life;
    r.r0 = r0;
    r.r1 = r1;
    r.lift = lift;
    r.at.copy(at);
    r.at.y += 0.034;
    rgb(r.color, color[0], color[1], color[2]);
  }
  explosion(at: THREE.Vector3, radius = 5): void {
    const k = radius / 5;
    // The fire is soft cuts with a hot heart, and a ragged tongue thrown out of each; then its smoke; then
    // the ground it took with it. (It was one or two flat orange cards.) No screen-sized billboards
    // between the eye and the blast.
    const near = at.distanceToSquared(this.eye) < 12;
    // Newest particles are visited first. Draw the fire over the smoke.
    this.burst(at, { shape: 'fire', n: near ? 2 : 4, spread: 0.55 * k, speed: [3, 9 * k], dir: up, cone: 1.3, life: [0.26, 0.56], size: [0.4 * k, 0.72 * k], grow: 1.8, color: [1, 1, 1], drag: 5, up: 1.6 });
    this.burst(at, { shape: 'smoke', n: near ? 4 : 5, speed: [2.5, 8 * k], dir: up, cone: 1.45, life: [1.4, 2.2], size: [0.54 * k, 0.94 * k], grow: 2.1, color: [0.26, 0.16, 0.13], drag: 2.4, up: 4.4, gravity: -1.1 });
    this.burst(at, { shape: 'soil', n: 8, spread: 0.45 * k, speed: [4, 9 * k], dir: up, cone: 0.95, life: [0.55, 1.1], size: [0.07, 0.19], color: [0.3, 0.17, 0.09], gravity: 17, drag: 0.3, up: 3 });
    this.burst(at, { shape: 'spark', n: 7, spread: 0.32 * k, speed: [7, 19], dir: up, cone: 1.39, life: [0.23, 0.6], size: [0.41, 1.14], color: [9, 4, 0.52], add: true, gravity: 15, up: 3 });
    this.star(at, { n: 4, r: 1.7 * k, w: 0.2 * k, hole: 0.05, life: 0.1, c0: [7, 4.4, 1.5], c1: [6, 2.2, 0.4], add: true, tip: 0 });
    this.mark('stain', _v.copy(at).setY(at.y + 0.3), _b.set(1, 0, 0), 0.62 * k, 9, 1.7);
    this.ring(at, 0.5, radius * 1.25, 0.32, [5, 3.4, 1.8]);
    lights.add(_v.copy(at).setY(at.y + 1), 0xff9a3a, radius * 3.4, { ttl: 0.42, priority: 9, intensity: 3.8 });
  }

  /** A puff where something vanished or appeared (loot, summons, wyrm burrow). */
  poof(at: THREE.Vector3, color: [number, number, number] = [0.95, 0.62, 0.38], size = 1): void {
    this.burst(at, { n: Math.round(14 * size), speed: [0.6, 3 * size], life: [0.5, 1.1], size: [0.3 * size, 0.7 * size], grow: 2.2, color, alpha: 0.4, drag: 2.4, up: 1 });
  }

  /** Gold glitter for loot, XP and level-ups. */
  glitter(at: THREE.Vector3, n = 12, color: [number, number, number] = [7, 5, 1.6]): void {
    this.burst(at, { shape: 'gold', n, speed: [0.3, 1.35], dir: up, cone: 1.18, life: [0.44, 1], size: [0.026, 0.081], color, add: true, gravity: -0.45, drag: 1.85, up: 0.75, spread: 0.19 });
  }

  /** The marks, each a few flat facets of dark earth laid on its surface, fading out over its last third. */
  private drawMarks(dt: number): void {
    const f = this.facets;
    for (const m of this.marks) {
      if (!m.live) continue;
      m.t += dt;
      if (m.t >= m.life) {
        m.live = false;
        continue;
      }
      // it is pressed in over a moment, lies, and goes slowly
      const al = m.alpha * Math.min(1, m.t / 0.08) * Math.min(1, (m.life - m.t) / (m.life * 0.35));
      const u = m.u;
      const n = m.n;
      _side.crossVectors(n, u);
      if (m.kind === 'scuff') {
        // three drags of a heel side by side, worn away to nothing at both ends and at their edges
        // (one dark kite a metre long, with an edge like cut paper, lay on the street after every blow)
        for (let i = 0; i < 3; i++) {
          const c = (i - 1) * 0.085 + 0.03 * (hash(i, m.seed) - 0.5);
          const from = -0.12 + 0.16 * hash(i + 3, m.seed);
          const to = from + 0.34 + 0.24 * hash(i + 6, m.seed);
          const mid = from + (to - from) * 0.35;
          const w = 0.026 + 0.018 * hash(i + 9, m.seed);
          markPoint(m, _p0, from, c);
          markPoint(m, _p1, mid, c);
          markPoint(m, _p2, mid, c + w);
          markPoint(m, _p3, to, c + 0.02 * (m.seed - 0.5));
          f.tri(_p0, _p1, _p2, MARK_COL, 0, 0.42 * al, 0);
          f.tri(_p1, _p3, _p2, MARK_COL, 0.42 * al, 0, 0);
          markPoint(m, _p2, mid, c - w);
          f.tri(_p0, _p2, _p1, MARK_COL, 0, 0, 0.42 * al);
          f.tri(_p1, _p2, _p3, MARK_COL, 0.42 * al, 0, 0);
        }
      } else if (m.kind === 'print') {
        // a sole cut to a toe, and a heel behind it
        markPoint(m, _p0, 0.02, -0.042);
        markPoint(m, _p1, 0.02, 0.042);
        markPoint(m, _p2, 0.13, 0.055);
        markPoint(m, _p3, 0.13, -0.055);
        f.tri(_p0, _p1, _p2, MARK_COL, 0.56 * al);
        f.tri(_p0, _p2, _p3, MARK_COL, 0.56 * al);
        markPoint(m, _p0, 0.2, 0.012);
        markPoint(m, _p1, 0.2, -0.03);
        f.tri(_p3, _p2, _p0, MARK_COL, 0.56 * al, 0.56 * al, 0.4 * al);
        f.tri(_p3, _p0, _p1, MARK_COL, 0.56 * al, 0.4 * al, 0.4 * al);
        markPoint(m, _p0, -0.1, -0.036);
        markPoint(m, _p1, -0.1, 0.036);
        markPoint(m, _p2, -0.03, 0.04);
        markPoint(m, _p3, -0.03, -0.04);
        f.tri(_p0, _p1, _p2, MARK_COL, 0.62 * al);
        f.tri(_p0, _p2, _p3, MARK_COL, 0.62 * al);
        markPoint(m, _p2, -0.125, 0);
        f.tri(_p0, _p2, _p1, MARK_COL, 0.62 * al);
      } else if (m.kind === 'pock') {
        // the hole, and the cracks it starts
        for (let i = 0; i < 5; i++) {
          const a0 = m.seed * 6 + (i / 5) * 6.2832;
          const a1 = m.seed * 6 + ((i + 1) / 5) * 6.2832;
          markPoint(m, _p0, 0, 0);
          markPoint(m, _p1, Math.cos(a0), Math.sin(a0));
          markPoint(m, _p2, Math.cos(a1), Math.sin(a1));
          f.tri(_p0, _p1, _p2, HOLE_COL, 0.8 * al, 0.6 * al, 0.6 * al);
        }
        for (let i = 0; i < 3; i++) {
          const a0 = m.seed * 9 + (i / 3) * 6.2832 + hash(i, m.seed);
          const r1 = 1.9 + 1.4 * hash(i + 3, m.seed);
          markPoint(m, _p0, Math.cos(a0 - 0.22) * 0.9, Math.sin(a0 - 0.22) * 0.9);
          markPoint(m, _p1, Math.cos(a0 + 0.22) * 0.9, Math.sin(a0 + 0.22) * 0.9);
          markPoint(m, _p2, Math.cos(a0) * r1, Math.sin(a0) * r1);
          f.tri(_p0, _p1, _p2, MARK_COL, 0.5 * al, 0.5 * al, 0.1 * al);
        }
      } else {
        // a stain: an uneven blot, deepest in the middle
        const k = 7;
        for (let i = 0; i < k; i++) {
          const a0 = (i / k) * 6.2832;
          const a1 = ((i + 1) / k) * 6.2832;
          const r0 = 0.7 + 0.3 * hash(i, m.seed);
          const r1 = 0.7 + 0.3 * hash((i + 1) % k, m.seed);
          markPoint(m, _p0, 0, 0);
          markPoint(m, _p1, Math.cos(a0) * r0 * 1.5, Math.sin(a0) * r0);
          markPoint(m, _p2, Math.cos(a1) * r1 * 1.5, Math.sin(a1) * r1);
          f.tri(_p0, _p1, _p2, MARK_COL, 0.34 * al, 0.1 * al, 0.1 * al);
        }
      }
    }
  }

  /**
   * One gout of a blast's fire: white at the start, orange as it opens, red as it goes, in the dust's soft
   * ragged cut, with a hotter heart that is gone first and a tongue thrown out the way it flies.
   */
  private flame(p: P, u: number, id: number, z: number): void {
    const thin = sstep(0.45, 1.6, z);
    const r = Math.min(z * 0.15, p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 2.6));
    if (r < 0.006 || thin < 0.01) return;
    // (fire is its own light: the soft cut is lit as dust is, so that is taken out again)
    const own = 1 / Math.max(0.12, fxLight.value);
    const cool = sstep(0.04, 0.4, u), dark = sstep(0.4, 0.9, u);
    const seed = 1 + (id * 157) % 255;
    // the skin of it, red already, with holes in it; and the heart a little over its middle, that shrinks as it cools
    rgb(tint, own * (4.6 - 2.4 * cool - 1.5 * dark), own * (1.5 - 1.08 * cool - 0.3 * dark), own * (0.3 - 0.25 * cool));
    this.facets.dustFan(_v, r * 1.7, p.y - 9, seed, tint, thin * (1 - sstep(0.6, 1, u)), NO_FEET, 0);
    const heart = 1 - sstep(0.45, 0.85, u);
    if (heart > 0.01) {
      _p4.copy(_v).addScaledVector(_u, r * 0.16);
      this.facets.dustFan(_p4, r * (1.25 - 0.45 * u), p.y - 9, 1 + (seed + 90) % 255, rgb(tint, own * (7 - 1.6 * cool), own * (4.6 - 2.5 * cool - 0.5 * dark), own * (1.7 - 1.5 * cool)), thin * heart * 1.15, NO_FEET, 0);
    }
    // the tongue
    _a.copy(_r).multiplyScalar(p.vx * _r.x + p.vy * _r.y + p.vz * _r.z).addScaledVector(_u, p.vx * _u.x + p.vy * _u.y + p.vz * _u.z);
    if (_a.lengthSq() < 1e-4) _a.copy(_u);
    _a.normalize();
    _b.copy(_a).cross(_f);
    const lick = thin * 0.9 * (1 - sstep(0.12, 0.6, u));
    if (lick < 0.01) return;
    const wag = 0.3 * Math.sin(id * 2.4 + u * 9);
    rgb(shade, 5.5 - 2 * cool, 1.9 - 0.9 * cool, 0.26);
    for (let i = -1; i <= 1; i++) {
      const long = r * (i ? 1.35 : 1.9) * (0.75 + 0.5 * hash(i + 2, id));
      _p0.copy(_v).addScaledVector(_b, (0.36 * i + 0.13) * r);
      _p1.copy(_v).addScaledVector(_b, (0.36 * i - 0.13) * r);
      _p2.copy(_v).addScaledVector(_a, long).addScaledVector(_b, (0.75 * i + wag) * r);
      this.facets.tri(_p0, _p1, _p2, shade, lick, lick, 0);
    }
  }

  /** One velocity-aligned facet, split along its ridge into sun and shade. */
  private cut(p: P, u: number, id: number) {
    _v.set(p.x, p.y, p.z);
    const z = _a.subVectors(_v, this.eye).dot(_f);
    if (z < 0.45) return;
    if (p.shape === 'gold') {
      const wink = Math.sin(u * Math.PI) * (0.69 + 0.31 * Math.cos(id + u * 11));
      const r = Math.min(z * 0.023, p.s0) * wink;
      rgb(tint, p.r, p.g, p.b);
      for (let i = 0; i < 4; i++) {
        const axis = i % 2 ? _u : _r;
        const cross = i % 2 ? _r : _u;
        _p0.copy(_v).addScaledVector(cross, r * 0.16);
        _p1.copy(_v).addScaledVector(cross, -r * 0.16);
        _p2.copy(_v).addScaledVector(axis, i < 2 ? r : -r);
        this.facets.tri(_p0, _p1, _p2, tint, -wink, -wink, 0);
      }
      return;
    }
    if (p.shape === 'dust') {
      // Grow and disperse. Limit both the area and the opacity near the lens.
      const size = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 3);
      const r = Math.min(z * 0.055, size * 0.87) * (1 - sstep(0.62, 1, u) * 0.5);
      const a = p.a * sstep(0.5, 1.45, z) * sstep(0, 0.095, u) * (1 - sstep(0.16, 0.98, u));
      if (r < 0.006 || a < 0.01) return;
      if (z < 14 && this.footCount < 0) this.footCount = this.dustFeet?.(this.feet) ?? 0;
      this.facets.dustFan(_v, r, p.floor, 1 + (id * 157) % 255, rgb(tint, p.r, p.g, p.b), a, this.feet, z < 14 ? this.footCount : 0);
      return;
    }
    if (p.shape === 'smoke') {
      // A blast's smoke: the dust's soft cut, dark, with the fire in it for its first moments. It swells and thins.
      // (six-sided cards in two flat tones hung in the sky after a blast like blocks of concrete)
      const r = Math.min(z * 0.16, p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 2.4));
      const a = 0.78 * sstep(0.45, 1.6, z) * sstep(0, 0.05, u) * (1 - sstep(0.3, 1, u));
      if (r < 0.006 || a < 0.01) return;
      const hot = (1 - sstep(0.02, 0.24, u)) * 1.5;
      const light = 0.3 + 1.2 * fxLight.value;
      this.facets.dustFan(_v, r * 1.5, p.y - 9, 1 + (id * 157) % 255, rgb(tint, p.r * light + hot, p.g * light + hot * 0.36, p.b * light + hot * 0.07), a, NO_FEET, 0);
      return;
    }
    if (p.shape === 'fire') {
      this.flame(p, u, id, z);
      return;
    }
    const steam = p.shape === 'steam';
    if (steam) {
      const r = Math.min(z * 0.128, p.s0 + (p.s1 - p.s0) * Math.min(1, u * 2.3))
        * (1 - sstep(0.43, 1, u)) * sstep(0.45, 1.22, z);
      if (r < 0.006) return;
      const a = p.a * (1 - u);
      const light = fxLight.value;
      const sun = atmo.uSunDir.value;
      const sx = sun.dot(_r), sy = sun.dot(_u);
      const k = (0.19 + 0.81 * light) * p.r;
      rgb(tint, k * 1.4, k * 1.13, k * 0.89);
      rgb(shade, k * 0.55, k * 0.5, k * 0.73);
      const turn = id * 2.4 + u * 0.46;
      const h = 0.91;
      _p0.copy(_v).addScaledVector(_r, Math.cos(turn) * r).addScaledVector(_u, Math.sin(turn) * r * h);
      for (let j = 1; j <= 6; j++) {
        const angle = turn + j * Math.PI / 3;
        const x = Math.cos(angle), y = Math.sin(angle);
        const size = j % 2 === 0 ? r : r * 0.83;
        _p1.copy(_v).addScaledVector(_r, x * size).addScaledVector(_u, y * size * h);
        const lit = x * (sx * 0.866 - sy * 0.5) + y * (sy * 0.866 + sx * 0.5);
        const edge = a * 0.58;
        this.facets.tri(_v, _p0, _p1, lit > 0 ? tint : shade, a, edge, edge);
        _p0.copy(_p1);
      }
      return;
    }
    const alpha = sstep(0.45, 1.42, z) * p.a * (1 - u * u);
    const spark = p.shape === 'spark', drop = p.shape === 'drop';
    const rad = Math.min(p.s0, z * 0.064);
    _a.set(p.vx, p.vy, p.vz);
    let x = _a.dot(_r), y = _a.dot(_u);
    if (Math.abs(x) + Math.abs(y) < 0.001) x = 1;
    const scale = rad / Math.sqrt(x*x + y*y);
    _a.copy(_r).multiplyScalar(x * scale).addScaledVector(_u, y * scale);
    _b.copy(_r).multiplyScalar(-y * scale).addScaledVector(_u, x * scale);
    const w = spark ? 0.065 : drop ? 0.16 : p.shape === 'splinter' ? 0.13 : 0.52;
    _p0.copy(_v).addScaledVector(_a, spark ? 0.09 : 0.62);
    _p1.copy(_v).addScaledVector(_a, -0.63);
    _p2.copy(_v).addScaledVector(_b, w).addScaledVector(_a, id % 2 ? 0.23 : -0.18);
    _p3.copy(_v).addScaledVector(_b, -w * 0.85);
    const light = spark || drop ? 1 : 0.46 + fxLight.value * 0.89;
    rgb(tint, p.r * light, p.g * light, p.b * light);
    rgb(shade, tint[0] * 0.56, tint[1] * 0.48, tint[2] * 0.45);
    if (p.shape === 'soil') {
      if (_b.dot(atmo.uSunDir.value) < 0) {
        _p2.copy(_v).addScaledVector(_b, -w);
        _p3.copy(_v).addScaledVector(_b, w);
      }
      rgb(tint, p.r * light * 1.9, p.g * light * 2.1, p.b * light * 2.3);
      rgb(shade, p.r * light * 0.25, p.g * light * 0.18, p.b * light * 0.14);
    }
    const a = spark ? -alpha : alpha;
    this.facets.tri(_p0, _p1, _p2, tint, a, spark ? 0 : a, a);
    this.facets.tri(_p0, _p1, _p3, shade, a, spark ? 0 : a, a);
    if (drop && u < 0.36) {
      _p4.copy(_v).addScaledVector(_a, -Math.min(4.5, p.vy * u * p.max / rad));
      this.facets.tri(_p2, _p3, _p4, tint, a, a, 0);
    }
  }

  // ------------------------------------------------------------ frame
  /** `viewportH`: the window's height; `sceneH`: the height the scene is drawn at, for a screen of one dot to the pixel. */
  update(dt: number, camera: THREE.PerspectiveCamera, viewportH: number, sceneH = viewportH): void {
    const tall = 2 * Math.tan((camera.fov * Math.PI) / 360);
    // (dust and smoke are sized in the scene's dots: by the window's height they grew when the scene was drawn smaller)
    this.mat.uniforms.uScale!.value = sceneH / tall;

    // camp fires near the camera
    this.fireAcc += dt;
    if (this.fireAcc > 0.05) {
      this.fireAcc = 0;
      for (const f of this.fires) {
        if (f.distanceToSquared(camera.position) > 70 * 70) continue;
        this.burst(f, CAMP[0]);
        if (Math.random() < 0.5) this.burst(f, CAMP[1]);
        if (Math.random() < 0.35) this.burst(_v.copy(f).setY(f.y + 0.9), CAMP[2]);
      }
    }

    const fc = this.facets;
    fc.begin();
    this.footCount = -1;
    const eye = this.eye.copy(camera.position);
    fireLens.copy(eye);
    camera.getWorldDirection(_f);
    _r.setFromMatrixColumn(camera.matrixWorld, 0);
    _u.setFromMatrixColumn(camera.matrixWorld, 1);
    this.drawMarks(dt);
    airCuts(fc, eye, _f, _r, _u);
    this.spent.draw(dt, fc, eye, _f, _r, _u, this.ground);
    for (const writer of this.writers) fc.append(writer);

    // integrate
    const wind = 0.5 + atmo.uDust.value * 6;
    let n = 0;
    const live = this.livePs;
    for (let i = this.alive - 1; i >= 0; i--) {
      const id = live[i]!;
      const p = this.ps[id]!;
      p.life -= dt;
      if (p.life <= 0) {
        live[i] = live[--this.alive];
        this.free[this.alive] = id;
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
      if (p.shape) {
        this.cut(p, u, id);
        continue;
      }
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
    changedPrefix(this.geo.attributes.position as THREE.BufferAttribute, n);
    changedPrefix(this.geo.attributes.aCol as THREE.BufferAttribute, n);
    changedPrefix(this.geo.attributes.aSize as THREE.BufferAttribute, n);

    // (a bullet's streak is held to so many dots of the window)
    const scale = viewportH / tall;
    for (const t of this.tracers) {
      if (!t.live) continue;
      t.t += dt;
      const u = t.t / t.life;
      if (u >= 1) {
        t.live = false;
        continue;
      }
      // the streak runs from a moving tail to the head
      _a.lerpVectors(t.a, t.b, Math.min(1, t.own ? u * u * u * 1.2 : u * 1.6));
      _b.lerpVectors(t.a, t.b, Math.min(1, t.own ? u * 4 + 0.5 : u * 1.6 + 0.35));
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
      const ca = widthAt(t.w, scale, da, 0.5, 1.3, 0.3);
      const cb = widthAt(t.w, scale, db, 0.75, 1.8, 0.5);
      const ha = widthAt(t.w, scale, da, 1.4, 4, 1);
      const hb = widthAt(t.w, scale, db, 2.2, 6, 1.6);
      const fade = 1 - u;
      const col = rgb(tint, t.r, t.g, t.bl);
      const hot = rgb(shade, t.r + 1.5, t.g + 1.5, t.bl + 1.5);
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
    // gun smoke, in the light it hangs in: paler than the ground and a little of its colour
    const gc = atmo.uGroundCol.value;
    // (the shading of the soft cut lights it and dims it below the mesa)
    const day = Math.min(1, Math.max(gc.r, gc.g, gc.b) * 1.45);
    const top = rgb(tint, day * (0.78 + 0.16 * gc.r), day * (0.74 + 0.12 * gc.g), day * (0.7 + 0.1 * gc.b));
    const drift = 0.25 + atmo.uDust.value * 3;
    for (const p of this.puffs) {
      if (!p.live) continue;
      p.t += dt;
      const u = p.t / p.life;
      if (u >= 1) {
        p.live = false;
        continue;
      }
      const dr = Math.exp(-4.2 * dt);
      p.vx = p.vx * dr + drift * dt;
      p.vy = p.vy * dr + 0.5 * dt;
      p.vz *= dr;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      _a.set(p.x, p.y, p.z);
      const dist = _v.subVectors(_a, eye).dot(_f);
      // (the bigger the cut, the further off it thins: a gunman's smoke a stride from the lens is a veil over him)
      const al = p.a * Math.min(1, u * 9) * (1 - u * u * u) * sstep(0.5, 0.8 + p.r1 * 5, dist);
      if (al <= 0.004) continue;
      const rad = p.r0 + (p.r1 - p.r0) * (1 - (1 - u) * (1 - u));
      // The dust's soft cut, well off any floor: flat polygons hung before the target like panes of glass.
      // (its edge is worn away inside the fan, so the fan is wider than the puff and starts denser)
      fc.dustFan(_a, rad * 1.7, p.y - 1, 1 + Math.floor(p.seed * 254), top, Math.min(0.8, al * 1.9), NO_FEET, 0);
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
      // Light thrown in a face a hand from the lens is a white sheet over the frame: it thins out there.
      const sign = (s.add ? -1 : 1) * (s.near ? sstep(0.6, 2.4, dist) : 1);
      if (sign === 0) continue;
      if (s.cross) {
        const pulse = 0.55 + 0.45 * Math.sin(u * Math.PI);
        const w = s.w * pulse;
        const a = sign * Math.min(1, (1 - u) * 5);
        for (let i = 0; i < 4; i++) {
          const angle = i * Math.PI / 2 + (s.cross < 0 ? Math.PI / 4 : 0);
          _b.copy(_r).multiplyScalar(Math.cos(angle)).addScaledVector(_u, Math.sin(angle));
          _side.copy(_u).multiplyScalar(Math.cos(angle)).addScaledVector(_r, -Math.sin(angle));
          _p0.copy(_a).addScaledVector(_b, w).addScaledVector(_side, w);
          _p1.copy(_a).addScaledVector(_b, w).addScaledVector(_side, -w);
          _p2.copy(_a).addScaledVector(_b, s.r * pulse * (i % 2 ? 0.76 : 1));
          fc.tri(_a, _p0, _p1, s.c0, a);
          fc.tri(_p0, _p1, _p2, s.c1, a, a, 0.25 * a);
        }
        continue;
      }
      // thrown the way the blow went: the fan opens about that line as the screen sees it
      let a0 = 0;
      let fan = 0;
      if (s.fan > 0) {
        const fx = s.dir.dot(_r);
        const fy = s.dir.dot(_u);
        if (fx * fx + fy * fy > 0.04) {
          a0 = Math.atan2(fy, fx);
          fan = s.fan;
        }
      }
      for (let i = 0; i < s.n; i++) {
        const ang = fan > 0 ? a0 + ((i + 0.5 + 0.5 * (hash(i, s.seed) - 0.5)) / s.n - 0.5) * 2 * fan : s.seed * 6.2832 + ((i + 0.4 * hash(i, s.seed)) / s.n) * 6.2832;
        const reach = s.r * (0.55 + 0.45 * hash(i + 17, s.seed)) * (fan > 0 ? 1.25 - 0.5 * Math.abs((i + 0.5) / s.n - 0.5) : 1);
        // (off the drifter's own barrel, a hand from the eye, the rays keep their feet in the fire: let go of,
        // they were five loose paper triangles about an empty middle)
        const r0 = reach * (s.hole + (0.62 - s.hole) * e * (s.near ? 1 : 0.3));
        const r1 = reach * (0.6 + 0.4 * e);
        const hw = s.w * (1 - u * 0.9);
        const cx = Math.cos(ang);
        const sy = Math.sin(ang);
        _b.copy(_r).multiplyScalar(cx).addScaledVector(_u, sy);
        _side.copy(_r).multiplyScalar(-sy).addScaledVector(_u, cx);
        _p0.copy(_a).addScaledVector(_b, r0).addScaledVector(_side, hw);
        _p1.copy(_a).addScaledVector(_b, r0).addScaledVector(_side, -hw);
        _p2.copy(_a).addScaledVector(_b, r1);
        fc.tri(_p0, _p1, _p2, i % 2 ? s.c1 : s.c0, sign, sign, sign * s.tip);
      }
      if (s.arc > 0) {
        // the crescent: widest in the middle, run out to a point at each end, two tones a cut
        // (A blow that goes straight into the screen has no side to open toward. It threw a whole
        // ring, and a ring of flat cream facets beside the drifter was a paper plate: it opens to
        // one side of its own choosing, thinner.)
        const blind = fan <= 0;
        const half = s.arc * (blind ? 0.8 : 1);
        const segs = 6;
        if (blind) a0 = s.seed * 6.2832;
        const rr = s.r * (0.34 + 0.5 * e);
        const th = s.r * 0.115 * (1 - u) * (blind ? 0.6 : 1);
        const al = (u < 0.4 ? 0.88 : u < 0.7 ? 0.6 : 0.34) * Math.abs(sign);
        const dim = rgb(tint, s.c1[0] * 0.86, s.c1[1] * 0.78, s.c1[2] * 0.62);
        for (let i = 0; i < segs; i++) {
          const f0 = i / segs;
          const f1 = (i + 1) / segs;
          const b0 = a0 - half + f0 * 2 * half;
          const b1 = a0 - half + f1 * 2 * half;
          const t0 = th * Math.sin(f0 * Math.PI);
          const t1 = th * Math.sin(f1 * Math.PI);
          _b.copy(_r).multiplyScalar(Math.cos(b0)).addScaledVector(_u, Math.sin(b0));
          _side.copy(_r).multiplyScalar(Math.cos(b1)).addScaledVector(_u, Math.sin(b1));
          _p0.copy(_a).addScaledVector(_b, rr + t0 * 0.6);
          _p1.copy(_a).addScaledVector(_b, rr - t0 * 0.4);
          _p2.copy(_a).addScaledVector(_side, rr + t1 * 0.6);
          _p3.copy(_a).addScaledVector(_side, rr - t1 * 0.4);
          fc.tri(_p0, _p1, _p2, s.c1, al);
          fc.tri(_p1, _p3, _p2, dim, al * 0.8);
        }
      }
      if (s.tongue > 0) {
        _side.subVectors(eye, _a).cross(s.dir);
        if (_side.lengthSq() > 1e-8) {
          _side.normalize();
          const hw = s.w * 1.5 * (1 - u * 0.7);
          _p0.copy(_a).addScaledVector(_side, hw);
          _p1.copy(_a).addScaledVector(_side, -hw);
          _p2.copy(_a).addScaledVector(s.dir, s.tongue * (0.7 + 0.3 * e));
          fc.tri(_p0, _p1, _p2, s.c0, sign, sign, sign * Math.max(s.tip, 0.25));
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
          fc.tri(_a, _p0, _p1, i % 2 ? s.c1 : rgb(tint, s.c1[0] * 0.8, s.c1[1] * 0.8, s.c1[2] * 0.8), sign);
        }
      }
    }
    // Ripples and shock waves share the same triangle buffer.
    for (const r of this.rings) {
      if (!r.live) continue;
      r.t += dt;
      const u = r.t / r.life;
      if (u >= 1) {
        r.live = false;
        continue;
      }
      const e = 1 - (1 - u) * (1 - u);
      const s = r.r0 + (r.r1 - r.r0) * e;
      if (r.lift > 0) {
        // One displaced ridge in the ordinary ripple slot. Its uneven white
        // crest rides out on a blue shoulder and settles back into the river.
        const fade = (1 - u) * (1 - u);
        const h = r.lift * fade * (0.71 + Math.min(0.69, u * 5));
        const w = Math.min(r.r0 * 0.57, 0.2 + r.lift * 0.52) * (1 - u * 0.58);
        for (let i = 0; i <= 16; i++) {
          const a = i * Math.PI / 8;
          const chop = Math.sin(5 * a + r.at.x + 3 * u) * 0.45 + Math.sin(7 * a + r.at.z) * 0.34;
          _a.set(Math.cos(a), 0, Math.sin(a));
          const radius = s + 1.4 * w * chop;
          _p4.copy(r.at).addScaledVector(_a, radius - w);
          _p5.copy(r.at).addScaledVector(_a, radius - 0.38 * w);
          _p6.copy(r.at).addScaledVector(_a, radius + (0.47 + chop * 0.48) * w);
          _p7.copy(r.at).addScaledVector(_a, radius + 1.3 * w);
          _p5.y += h * (1 + chop);
          _p6.y += h * (0.67 + 0.8 * chop);
          if (i) {
            fc.tri(_p0, _p1, _p4, SURGE, 0, fade, 0);
            fc.tri(_p4, _p1, _p5, SURGE, 0, fade, fade);
            const froth = fade * THREE.MathUtils.clamp(0.72 + 1.5 * chop, 0.09, 1);
            fc.tri(_p1, _p2, _p5, r.color, froth);
            fc.tri(_p5, _p2, _p6, r.color, froth);
            fc.tri(_p2, _p3, _p6, SURGE, fade, 0, fade);
            fc.tri(_p6, _p3, _p7, SURGE, fade, 0, 0);
          }
          _p0.copy(_p4);
          _p1.copy(_p5);
          _p2.copy(_p6);
          _p3.copy(_p7);
        }
        continue;
      }
      const alpha = -(1 - u) * (1 - u);
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12, next = (i + 1) * Math.PI / 12;
        _a.set(Math.cos(angle), 0, Math.sin(angle));
        _b.set(Math.cos(next), 0, Math.sin(next));
        _p0.copy(r.at).addScaledVector(_a, s);
        _p1.copy(r.at).addScaledVector(_a, s * 0.93);
        _p2.copy(r.at).addScaledVector(_b, s);
        _p3.copy(r.at).addScaledVector(_b, s * 0.93);
        fc.tri(_p0, _p1, _p2, r.color, alpha, 0, alpha);
        fc.tri(_p1, _p2, _p3, r.color, 0, alpha, 0);
      }
    }
    fc.end();
  }
}
