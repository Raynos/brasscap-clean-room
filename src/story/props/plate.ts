// Worked iron and brass for the back of a scene: plates with holes, rivets,
// pipes, a pressure gauge. Shapes with their own normals, painted whole.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rgb } from '../../chars/build';

/** Give a geometry one colour and gloss (it takes the close-up materials then), and stand it where it goes. */
export function painted(g: THREE.BufferGeometry, color: number, gloss: number, m?: THREE.Matrix4): THREE.BufferGeometry {
  const [r, gg, b] = rgb(color);
  const n = g.attributes.position!.count;
  const c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) c.set([r, gg, b, gloss], i * 4);
  const out = g.index ? g : g.toNonIndexed();
  out.setAttribute('color', new THREE.BufferAttribute(c, 4));
  if (!out.attributes.uv) out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (m) out.applyMatrix4(m);
  return out;
}
const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
export { T as at };

/** Several pieces as one mesh. */
export function forge(mat: THREE.Material, pieces: THREE.BufferGeometry[]): THREE.Mesh {
  const all = pieces.map((p) => (p.index ? p.toNonIndexed() : p));
  return new THREE.Mesh(mergeGeometries(all, false)!, mat);
}

/** A plate in the xy plane, `d` thick, its edges broken, with an arched hole in it. */
export function plate(w: number, h: number, d: number, hole?: { x: number; y: number; r: number; drop: number }): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2).lineTo(w / 2, -h / 2).lineTo(w / 2, h / 2).lineTo(-w / 2, h / 2).closePath();
  if (hole) {
    const p = new THREE.Path();
    p.moveTo(hole.x - hole.r, hole.y - hole.drop);
    p.lineTo(hole.x - hole.r, hole.y);
    p.absarc(hole.x, hole.y, hole.r, Math.PI, 0, true);
    p.lineTo(hole.x + hole.r, hole.y - hole.drop);
    p.closePath();
    s.holes.push(p);
  }
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 });
}

/** A row of rivet heads from a to b. */
export function rivets(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, n: number, r: number, color: number, gloss: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0;
    out.push(painted(new THREE.SphereGeometry(r, 10, 6), color, gloss, T(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)));
  }
  return out;
}

export function pipe(pts: THREE.Vector3Tuple[], r: number, color: number, gloss: number): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.08);
  return painted(new THREE.TubeGeometry(c, pts.length * 10, r, 12), color, gloss);
}
