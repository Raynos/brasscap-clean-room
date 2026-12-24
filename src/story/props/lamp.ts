// A railwayman's lantern, near enough to read by: tank, burner, globe, guard,
// cap and bail, and one flame that turns to whoever looks at it.
import * as THREE from 'three';
import { at, forge, painted } from './plate';
import { flame, glass, metal } from './stuff';

const IRON = 0x3a3634;
const BRASS = 0xa87c34;

/** Their shapes, one of each for all of them: three stand in a row at the winch. */
let shapes: { body: THREE.BufferGeometry; globe: THREE.BufferGeometry } | null = null;

export class Lantern {
  readonly root = new THREE.Group();
  readonly flame: THREE.Mesh;
  /** Where its light is, in its own space. */
  static readonly LIGHT: [number, number, number] = [0, 0.13, 0];

  /** Stands on its foot at the origin; the bail's top is at 0.36. */
  constructor(scale = 1) {
    shapes ??= Lantern.shape();
    const body = new THREE.Mesh(shapes.body, metal());
    const globe = new THREE.Mesh(shapes.globe, glass());
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.085), flame(5));
    this.flame.position.y = 0.134;
    this.root.add(body, this.flame, globe);
    this.root.scale.setScalar(scale);
  }

  private static shape(): { body: THREE.BufferGeometry; globe: THREE.BufferGeometry } {
    const p: THREE.BufferGeometry[] = [];
    const lathe = (pts: [number, number][], c: number, g: number, n = 26) => painted(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), c, g);
    p.push(lathe([[0.001, 0], [0.074, 0], [0.079, 0.006], [0.079, 0.012], [0.07, 0.018], [0.07, 0.05], [0.062, 0.062], [0.032, 0.068], [0.03, 0.078], [0.02, 0.08], [0.018, 0.092], [0.001, 0.092]], BRASS, 0.72));
    p.push(lathe([[0.001, 0.262], [0.02, 0.262], [0.024, 0.25], [0.05, 0.236], [0.064, 0.212], [0.066, 0.204], [0.05, 0.2]], IRON, 0.5));
    p.push(lathe([[0.03, 0.275], [0.034, 0.268], [0.02, 0.262]], IRON, 0.5, 14));
    // the guard: four uprights and two rings
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const c = new THREE.CatmullRomCurve3([[0.074, 0.012], [0.082, 0.07], [0.082, 0.17], [0.064, 0.21]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r!, y, Math.sin(a) * r!)));
      p.push(painted(new THREE.TubeGeometry(c, 14, 0.0032, 7), IRON, 0.55));
    }
    for (const y of [0.1, 0.165]) p.push(painted(new THREE.TorusGeometry(0.083, 0.0028, 7, 30), IRON, 0.55, at(0, y, 0, Math.PI / 2)));
    // the bail
    const b = new THREE.CatmullRomCurve3([[-0.07, 0.2], [-0.088, 0.25], [-0.06, 0.33], [0, 0.358], [0.06, 0.33], [0.088, 0.25], [0.07, 0.2]].map(([x, y]) => new THREE.Vector3(x!, y!, 0)));
    p.push(painted(new THREE.TubeGeometry(b, 30, 0.0034, 7), IRON, 0.55));
    const body = forge(metal(), p).geometry;
    const globe = new THREE.LatheGeometry([[0.034, 0.074], [0.052, 0.09], [0.06, 0.125], [0.055, 0.165], [0.042, 0.2]].map(([r, y]) => new THREE.Vector2(r!, y!)), 26);
    body.userData.kept = globe.userData.kept = true;
    return { body, globe };
  }

  /** The flame faces the lens. */
  update(cam: THREE.Vector3): void {
    this.flame.getWorldPosition(_v);
    const y = Math.atan2(cam.x - _v.x, cam.z - _v.z);
    this.root.getWorldQuaternion(_q);
    this.flame.quaternion.copy(_q.invert()).multiply(_p.setFromAxisAngle(_u, y));
  }
}
const _v = new THREE.Vector3();
const _u = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _p = new THREE.Quaternion();
