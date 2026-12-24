// Many small things of one model as one instanced mesh. Only the live ones
// near the player are drawn: the visible list is rebuilt a few times a second
// (or when something changes), and the GPU buffer is only touched when that
// list or a pose actually changed. No allocation per frame.
import * as THREE from 'three';
import { castsDynamic } from '../../render/shadows';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class Batch {
  readonly mesh: THREE.InstancedMesh;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly yaw: Float32Array;
  private readonly tilt: Float32Array;
  private readonly sc: Float32Array;
  private readonly live: Uint8Array;
  private n = 0;
  private dirty = true;
  private t = 0;
  private sig = -1;
  /** All of it out of the picture for now, whatever is near (a scene). */
  private away = false;

  constructor(
    scene: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    readonly capacity: number,
    /** Drawn within this many metres (horizontal) and 60 m of height. */
    readonly cull = 110,
    shadow = true,
  ) {
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, capacity));
    this.mesh.count = 0;
    this.mesh.visible = false;
    // the list is already distance-culled; a stale bounding sphere would cull wrongly
    this.mesh.frustumCulled = false;
    if (shadow) castsDynamic(this.mesh);
    scene.add(this.mesh);
    this.px = new Float32Array(capacity);
    this.py = new Float32Array(capacity);
    this.pz = new Float32Array(capacity);
    this.yaw = new Float32Array(capacity);
    this.tilt = new Float32Array(capacity);
    this.sc = new Float32Array(capacity).fill(1);
    this.live = new Uint8Array(capacity);
  }

  get size(): number {
    return this.n;
  }

  /** Add an instance (live). Returns its index, or -1 when full. */
  add(x: number, y: number, z: number, yaw = 0, scale = 1): number {
    if (this.n >= this.capacity) return -1;
    const i = this.n++;
    this.set(i, x, y, z, yaw, 0, scale);
    this.live[i] = 1;
    return i;
  }

  set(i: number, x: number, y: number, z: number, yaw: number, tilt = 0, scale = 1): void {
    if (i < 0 || i >= this.n) return;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.yaw[i] = yaw;
    this.tilt[i] = tilt;
    this.sc[i] = scale;
    if (this.live[i]) this.dirty = true;
  }

  /** Move only the height (settling onto the real ground). */
  setY(i: number, y: number): void {
    if (i < 0 || i >= this.n || this.py[i] === y) return;
    this.py[i] = y;
    if (this.live[i]) this.dirty = true;
  }

  y(i: number): number {
    return this.py[i] ?? 0;
  }

  show(i: number, on: boolean): void {
    if (i < 0 || i >= this.n) return;
    const v = on ? 1 : 0;
    if (this.live[i] === v) return;
    this.live[i] = v;
    this.dirty = true;
  }

  isLive(i: number): boolean {
    return this.live[i] === 1;
  }

  /** The whole of it in the picture or out of it, and what is near goes on being counted. */
  putAway(off: boolean): void {
    this.away = off;
    this.mesh.visible = this.mesh.count > 0 && !off;
  }

  /** Hide every instance. */
  clear(): void {
    for (let i = 0; i < this.n; i++) this.live[i] = 0;
    this.dirty = true;
  }

  /** Forget every instance (pools reused per run). */
  reset(): void {
    this.n = 0;
    this.dirty = true;
  }

  update(dt: number, cx: number, cy: number, cz: number): void {
    this.t -= dt;
    if (!this.dirty && this.t > 0) return;
    this.t = 0.35;
    const c2 = this.cull * this.cull;
    // which ones are in range: cheap signature first, buffer writes only on change
    let sig = 0;
    let count = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.live[i]) continue;
      const dx = this.px[i]! - cx;
      const dz = this.pz[i]! - cz;
      if (dx * dx + dz * dz > c2 || Math.abs(this.py[i]! - cy) > 60) continue;
      sig = (sig * 31 + i + 1) | 0;
      count++;
    }
    if (!this.dirty && sig === this.sig) return;
    this.sig = sig;
    this.dirty = false;
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.live[i]) continue;
      const dx = this.px[i]! - cx;
      const dz = this.pz[i]! - cz;
      if (dx * dx + dz * dz > c2 || Math.abs(this.py[i]! - cy) > 60) continue;
      _e.set(this.tilt[i]!, this.yaw[i]!, 0, 'YXZ');
      _q.setFromEuler(_e);
      const s = this.sc[i]!;
      _m.compose(_p.set(this.px[i]!, this.py[i]!, this.pz[i]!), _q, _s.set(s, s, s));
      this.mesh.setMatrixAt(k++, _m);
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0 && !this.away;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Recompute at once next update (after many pose changes in a frame). */
  touch(): void {
    this.dirty = true;
  }
}

/** The additive light-pillar look of quest posts and loot bags. */
export function beamMaterial(color: THREE.ColorRepresentation): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(color) }, uT: { value: 0 } },
    vertexShader: `varying float vY; void main(){ vY = position.y / 4.0; vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: `precision highp float; varying float vY; uniform vec3 uCol; uniform float uT;
      void main(){ float a = pow(1.0 - vY, 1.8) * (0.5 + 0.2 * sin(uT * 2.6 + vY * 8.0)); gl_FragColor = vec4(uCol * a * 1.8, 0.0); }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthWrite: false,
    side: THREE.DoubleSide,
    transparent: true,
  });
}

/** Pillar geometry for beamMaterial (4 m tall, foot at the origin). */
export function beamGeometry(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.04, 0.18, 4, 8, 1, true).translate(0, 2, 0);
}
