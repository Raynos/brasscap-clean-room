// Sparks that can be looked at: short bright streaks, thrown, falling, and
// cooling from white to red as they go. Each lies along the way it flies.
import * as THREE from 'three';
import { ember } from './stuff';

const MOST = 72;
const G = 5.2;

interface Spark {
  p: THREE.Vector3;
  v: THREE.Vector3;
  age: number;
  life: number;
  size: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _d = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export class Sparks {
  readonly mesh: THREE.InstancedMesh;
  private readonly live: Spark[] = [];
  private seed = 7;

  constructor() {
    // (a streak of a hand's breadth at most: four faces to a point at each end)
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), ember(0xffffff, 1), MOST);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, _c.setRGB(4, 2, 0.6));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  private rnd(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** `n` of them from `at`, the way `to` points (its length their speed), spread by `wide`. */
  burst(n: number, at: THREE.Vector3, to: THREE.Vector3, wide: number, life = 0.8): void {
    for (let i = 0; i < n && this.live.length < MOST; i++) {
      const k = 0.45 + 0.75 * this.rnd();
      const v = to.clone().multiplyScalar(k);
      v.x += (this.rnd() - 0.5) * wide;
      v.y += (this.rnd() - 0.35) * wide;
      v.z += (this.rnd() - 0.5) * wide;
      this.live.push({ p: at.clone(), v, age: 0, life: life * (0.4 + 0.8 * this.rnd()), size: 0.0022 + 0.0034 * this.rnd() ** 2 });
    }
  }

  update(dt: number): void {
    const l = this.live;
    for (let i = l.length - 1; i >= 0; i--) {
      const s = l[i]!;
      s.age += dt;
      if (s.age > s.life) {
        l[i] = l[l.length - 1]!;
        l.pop();
        continue;
      }
      s.v.y -= G * dt;
      s.v.multiplyScalar(1 - 1.1 * dt);
      s.p.addScaledVector(s.v, dt);
    }
    l.forEach((s, i) => {
      const speed = s.v.length();
      const cool = 1 - s.age / s.life;
      _q.setFromUnitVectors(UP, _d.copy(s.v).divideScalar(speed || 1));
      _s.set(s.size * (0.5 + 0.5 * cool), Math.max(s.size, speed * 0.011), s.size * (0.5 + 0.5 * cool));
      this.mesh.setMatrixAt(i, _m.compose(s.p, _q, _s));
      this.mesh.setColorAt(i, _c.setRGB(0.8 + 6 * cool, 0.14 + 3.2 * cool * cool, 0.02 + 1.1 * cool ** 3));
    });
    this.mesh.count = l.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
