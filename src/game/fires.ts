// Fire that stands on something and spreads, for the bosses' grounds (Bess's
// burning cars, Ma Hobb's wharf, Lou's ring): painted tongues, all of them in
// one draw, smoke and sparks from the common ones, no light and no pass of its
// own. Where it burns and whom it hurts is its owner's business.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import type { Vfx } from './vfx';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** One tongue a metre tall: a dull red skirt, orange over it, a hot heart, and a tip torn off to one side. */
function tongue(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const lick = (r: number, h: number, x: number, z: number, lean: number, a: [number, number, number], b: [number, number, number]) => {
    m.loft(
      [
        { p: [x, 0, z], rx: r * 0.72, rz: r * 0.72, col: a },
        { p: [x + lean * 0.12, h * 0.26, z], rx: r, rz: r, col: a },
        { p: [x + lean * 0.4, h * 0.6, z], rx: r * 0.6, rz: r * 0.6, col: b },
        { p: [x + lean, h, z], rx: 0.012, rz: 0.012, col: b },
      ],
      6,
      false,
      false,
      x * 3,
    );
  };
  lick(0.3, 0.78, 0, 0, 0.12, [2.1, 0.34, 0.05], [3.3, 0.95, 0.1]);
  lick(0.2, 1, 0.1, 0.12, -0.16, [3.4, 0.9, 0.09], [4.6, 2, 0.32]);
  lick(0.15, 0.62, -0.2, -0.1, -0.1, [2.8, 0.6, 0.07], [4, 1.5, 0.2]);
  lick(0.12, 0.5, 0.02, 0.2, 0.05, [5, 3, 0.8], [5, 3.2, 1]);
  return m.geometry();
}

export class Fires {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private t = 0;
  private smoke = 0;

  constructor(scene: THREE.Object3D, readonly most: number, name: string) {
    this.mesh = new THREE.InstancedMesh(tongue(), new THREE.MeshBasicMaterial({ vertexColors: true }), most);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.userData.now = true;
    this.mesh.visible = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  /** Before the tongues of this frame are set down. */
  begin(dt: number): void {
    this.t += dt;
    this.smoke -= dt;
    this.n = 0;
  }

  /** One at `p`, `size` metres tall, blown `lean` radians toward heading `to`. */
  tongue(p: THREE.Vector3, size: number, lean = 0, to = 0): void {
    if (this.n >= this.most || size < 0.05) return;
    const i = this.n++;
    const t = this.t * (7 + (i % 5)) + i * 2.4;
    const h = size * (0.82 + 0.2 * Math.sin(t) + 0.1 * Math.sin(t * 2.3));
    const w = size * (0.95 + 0.14 * Math.sin(t * 1.3 + 1));
    _e.set(Math.cos(to) * lean + 0.1 * Math.sin(t * 0.7), i * 1.9 + 0.3 * Math.sin(t * 0.4), -Math.sin(to) * lean + 0.1 * Math.cos(t * 0.8), 'YXZ');
    _q.setFromEuler(_e);
    if (lean) _q.setFromAxisAngle(_v.set(Math.cos(to), 0, -Math.sin(to)), lean).multiply(_qy.setFromAxisAngle(_up, i * 1.9));
    this.mesh.setMatrixAt(i, _m.compose(p, _q, _s.set(w, h, w)));
  }

  /** Smoke and sparks off one of them now and then, `every` seconds over them all. */
  reek(vfx: Vfx, p: THREE.Vector3, size: number, every: number): void {
    if (this.smoke > 0) return;
    this.smoke = every;
    _v.copy(p).setY(p.y + size * 0.9);
    vfx.burst(_v, SMOKE(size));
    vfx.burst(_v, SPARKS);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const _qy = new THREE.Quaternion();
const DIR = new THREE.Vector3(0, 1, 0);
const smoke = { n: 2, speed: [0.8, 2] as [number, number], dir: DIR, cone: 0.35, life: [0.9, 1.8] as [number, number], size: [0.3, 0.6] as [number, number], grow: 3, color: [0.2, 0.17, 0.17] as [number, number, number], alpha: 0.4, drag: 0.8, gravity: -1.5 };
const SMOKE = (size: number) => {
  smoke.size[0] = 0.25 * size;
  smoke.size[1] = 0.5 * size;
  return smoke;
};
const SPARKS = { n: 3, speed: [1, 3] as [number, number], dir: DIR, cone: 0.7, life: [0.5, 1.1] as [number, number], size: [0.02, 0.05] as [number, number], color: [6, 2.6, 0.5] as [number, number, number], gravity: -1 };
